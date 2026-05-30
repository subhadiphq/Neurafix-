// ============================================================
//   NeuraFix v1.0 — SelfHealingAgent.ts
//   NeuraFix-এর সবচেয়ে বড় USP!
//   QA Agent-এর error report নিয়ে auto-fix করে।
//   সর্বোচ্চ ৫ বার retry করে।
//   DeepSeek Reasoner + GPT-4o dual validation.
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager, GeneratedFile } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';
import { supabaseAdmin } from '../lib/supabase';
import { v4 as uuidv4 } from 'uuid';

const HEAL_SYSTEM_PROMPT = `You are the Self-Healing Agent of NeuraFix. You fix bugs in generated code.

Given error reports and file contents, generate FIXED versions of the problematic files.

Respond with ONLY valid JSON:
{
  "fixed_files": [
    {
      "filePath": "path/to/file.ts",
      "content": "complete fixed file content",
      "fixes_applied": ["fix1", "fix2"]
    }
  ],
  "fixes_summary": "what was fixed",
  "confidence": 0-100,
  "remaining_issues": ["any issues that could not be fixed"]
}`;

const VALIDATE_SYSTEM_PROMPT = `You are a code validator. Check if the fixed code actually resolves the reported errors.

Respond with ONLY valid JSON:
{
  "validated": boolean,
  "remaining_errors": ["any errors still present"],
  "new_errors_introduced": ["any new errors found"],
  "verdict": "fixed|partial|failed"
}`;

export class SelfHealingAgent {
  private readonly MAX_RETRIES = 5;

  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const context   = task.input._context || {};
    const qaResult  = context.qa || {};
    const analysis  = task.input.analysis || {};

    // Only heal if QA found critical errors
    if (!qaResult.needs_healing && qaResult.passed) {
      console.log(`[SelfHealing] No healing needed, QA passed with score: ${qaResult.score}`);
      return {
        healing_needed: false,
        message: 'No critical errors found, skipping healing.',
        _creditsUsed: 0,
        _inputTokens: 0,
        _outputTokens: 0,
      };
    }

    const criticalErrors = qaResult.critical_errors || [];
    console.log(`[SelfHealing] Starting healing cycle for ${criticalErrors.length} errors`);

    const fileManager = new CodeFileManager();
    const allFiles    = await fileManager.getFiles(projectId);

    let currentErrors = criticalErrors;
    let totalCredits  = 0;
    let cycleCount    = 0;
    const healingLog: any[] = [];

    // ── Self-Healing Loop — max 5 cycles ─────────────────
    while (currentErrors.length > 0 && cycleCount < this.MAX_RETRIES) {
      cycleCount++;
      console.log(`[SelfHealing] Cycle ${cycleCount}/${this.MAX_RETRIES} — ${currentErrors.length} errors`);

      // Update agent run status
      await supabaseAdmin.from('agent_runs').update({
        status: 'retrying',
        retry_count: cycleCount,
      }).eq('project_id', projectId).eq('agent_name', 'self_healing');

      // Get affected files
      const affectedFilePaths = [...new Set(currentErrors.map((e: any) => e.file).filter(Boolean))];
      const affectedFiles = allFiles.filter(f =>
        affectedFilePaths.some((p: unknown) => f.filePath.includes(String(p)) || String(p).includes(f.fileName))
      );

      if (affectedFiles.length === 0) {
        console.log(`[SelfHealing] Cycle ${cycleCount}: No matching files found for errors`);
        break;
      }

      // Step 1: Generate fix with DeepSeek (primary)
      const fixResponse = await this.generateFix(currentErrors, affectedFiles, analysis, cycleCount);
      totalCredits += fixResponse.creditsUsed;

      if (!fixResponse.fixedFiles || fixResponse.fixedFiles.length === 0) {
        console.log(`[SelfHealing] Cycle ${cycleCount}: No fixes generated`);
        break;
      }

      // Step 2: Validate fix with dual validation (GPT-4o)
      const validation = await this.validateFix(currentErrors, fixResponse.fixedFiles);
      totalCredits += validation.creditsUsed;

      healingLog.push({
        cycle: cycleCount,
        errors_before: currentErrors.length,
        fixes_applied: fixResponse.fixesSummary,
        validation: validation.verdict,
        confidence: fixResponse.confidence,
      });

      if (validation.verdict === 'fixed' || validation.verdict === 'partial') {
        // Save fixed files
        const agentRunId = uuidv4();
        const fixedGeneratedFiles: GeneratedFile[] = fixResponse.fixedFiles.map((f: any) => ({
          filePath: f.filePath,
          fileName: f.filePath.split('/').pop() || 'file.ts',
          content: f.content,
          language: CodeFileManager.detectLanguage(f.filePath),
          fileType: 'file',
        }));

        await fileManager.saveFiles(projectId, agentRunId, fixedGeneratedFiles);

        // Update remaining errors
        currentErrors = validation.remainingErrors || [];

        // Update heal count in DB
        await supabaseAdmin.from('projects').update({
          heal_count: cycleCount,
          updated_at: new Date().toISOString(),
        }).eq('id', projectId);

        if (validation.verdict === 'fixed') {
          console.log(`[SelfHealing] ✅ All errors fixed in cycle ${cycleCount}`);
          break;
        }
      } else {
        // Fix failed, try different approach next cycle
        console.log(`[SelfHealing] Cycle ${cycleCount}: Fix validation failed, retrying...`);
      }
    }

    const finalStatus = currentErrors.length === 0 ? 'healed' : 'partial';

    if (currentErrors.length > 0) {
      // After 5 retries, alert human
      await supabaseAdmin.from('notifications').insert({
        user_id: userId,
        type: 'heal_triggered',
        title: '⚠️ Manual Review Needed',
        message: `After ${cycleCount} auto-fix attempts, ${currentErrors.length} issue(s) remain in your project. Please review.`,
        metadata: { project_id: projectId, remaining_errors: currentErrors, cycles: cycleCount },
      });
    }

    console.log(`[SelfHealing] Done — ${cycleCount} cycles, status: ${finalStatus}, ${currentErrors.length} remaining errors`);

    return {
      healing_status: finalStatus,
      cycles_used: cycleCount,
      errors_fixed: criticalErrors.length - currentErrors.length,
      remaining_errors: currentErrors.length,
      healing_log: healingLog,
      _creditsUsed: totalCredits,
      _inputTokens: 0,
      _outputTokens: 0,
    };
  }

  private async generateFix(
    errors: any[],
    affectedFiles: GeneratedFile[],
    analysis: any,
    cycle: number
  ): Promise<{ fixedFiles: any[]; fixesSummary: string; confidence: number; creditsUsed: number }> {
    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Fix these errors in the code (Healing Cycle ${cycle}):

ERRORS TO FIX:
${JSON.stringify(errors, null, 2)}

AFFECTED FILES:
${affectedFiles.map(f => `=== ${f.filePath} ===\n${f.content}`).join('\n\n')}

PROJECT: ${analysis.project_name}

Generate fixed versions of all affected files. Fix ALL critical errors.`,
    }];

    const response = await llmRouter.route('self_healing', messages, HEAL_SYSTEM_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        fixedFiles: parsed.fixed_files || [],
        fixesSummary: parsed.fixes_summary || '',
        confidence: parsed.confidence || 50,
        creditsUsed,
      };
    } catch {
      return { fixedFiles: [], fixesSummary: 'Parse failed', confidence: 0, creditsUsed };
    }
  }

  private async validateFix(
    originalErrors: any[],
    fixedFiles: any[]
  ): Promise<{ verdict: string; remainingErrors: any[]; creditsUsed: number }> {
    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Validate if these fixes resolve the original errors:

ORIGINAL ERRORS:
${JSON.stringify(originalErrors, null, 2)}

FIXED CODE:
${fixedFiles.map((f: any) => `=== ${f.filePath} ===\n${f.content?.slice(0, 800)}`).join('\n\n')}

Do the fixes actually resolve the errors? Are there new errors introduced?`,
    }];

    // Dual validation with GPT-4o (different from DeepSeek used for fixing)
    const response = await llmRouter.route('debugging', messages, VALIDATE_SYSTEM_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        verdict: parsed.verdict || 'failed',
        remainingErrors: parsed.remaining_errors || [],
        creditsUsed,
      };
    } catch {
      return { verdict: 'failed', remainingErrors: originalErrors, creditsUsed };
    }
  }
}

export const selfHealingAgent = new SelfHealingAgent();
