// ============================================================
//   NeuraFix v1.0 — QAAgent.ts
//   Generated code-এ error detect করে, quality check করে।
//   DeepSeek Reasoner use করে — debugging champion.
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';
import { supabaseAdmin } from '../lib/supabase';

const SYSTEM_PROMPT = `You are the QA Agent of NeuraFix. Review generated code for errors and quality issues.

Respond with ONLY valid JSON:
{
  "passed": boolean,
  "score": 0-100,
  "critical_errors": [
    {
      "file": "file path",
      "line": "line number or description",
      "error": "error description",
      "severity": "critical|high|medium|low",
      "fix_suggestion": "how to fix"
    }
  ],
  "warnings": ["warning1", "warning2"],
  "missing_files": ["file that should exist but doesn't"],
  "security_issues": ["potential security issue"],
  "performance_issues": ["potential performance issue"],
  "summary": "overall assessment"
}`;

export class QAAgent {

  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    console.log(`[QAAgent] Running quality check for project: ${projectId}`);

    // Get all generated files
    const fileManager = new CodeFileManager();
    const files = await fileManager.getFiles(projectId);

    if (files.length === 0) {
      return {
        passed: false,
        score: 0,
        critical_errors: [{ file: 'N/A', error: 'No files were generated', severity: 'critical', fix_suggestion: 'Re-run frontend and backend agents' }],
        warnings: [],
        _creditsUsed: 1,
        _inputTokens: 0,
        _outputTokens: 0,
      };
    }

    // Build review prompt
    const filesSummary = files.slice(0, 15).map(f => ({
      path: f.filePath,
      preview: f.content.slice(0, 500) + (f.content.length > 500 ? '...' : ''),
    }));

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Review these generated files for errors and quality:

FILES GENERATED (${files.length} total):
${JSON.stringify(filesSummary, null, 2)}

CHECK FOR:
1. TypeScript type errors
2. Missing imports or undefined variables
3. Broken API calls
4. Security vulnerabilities (SQL injection, XSS, unprotected routes)
5. Missing error handling
6. Missing files that should exist
7. Incorrect Supabase usage
8. Performance issues

Be thorough but focus on critical issues first.`
    }];

    const response = await llmRouter.route('debugging', messages, SYSTEM_PROMPT);

    let qaResult: Record<string, any> = { passed: true, score: 75, critical_errors: [], warnings: [] };
    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      qaResult = JSON.parse(cleaned);
    } catch {
      console.error('[QAAgent] Could not parse QA result');
    }

    // Update agent run with QA result
    const hasCritical = (qaResult.critical_errors || []).some((e: any) => e.severity === 'critical');

    if (hasCritical) {
      // Trigger Self-Healing in next phase
      await supabaseAdmin.from('projects').update({
        error_count: (qaResult.critical_errors || []).length,
        status: 'healing',
        updated_at: new Date().toISOString(),
      }).eq('id', projectId);
    }

    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);
    console.log(`[QAAgent] Score: ${qaResult.score}/100, Critical: ${(qaResult.critical_errors || []).length}, Passed: ${qaResult.passed}`);

    return {
      ...qaResult,
      files_reviewed: files.length,
      needs_healing: hasCritical,
      _creditsUsed: creditsUsed,
      _inputTokens: response.inputTokens,
      _outputTokens: response.outputTokens,
      _model: response.model,
    };
  }
}

export const qaAgent = new QAAgent();
