// ============================================================
//   NeuraFix v1.0 — ProductEvolutionAgent.ts
//   Existing project-এ নতুন feature add করে।
//   "Add dark mode", "Add notification system" বললেই হবে।
//   Existing code analyze করে তারপর surgical changes করে।
//   DeepSeek R1 use করে — best reasoning for code changes।
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../../engine/LLMRouter';
import { CodeFileManager, GeneratedFile } from '../../engine/CodeFileManager';
import { supabaseAdmin } from '../../lib/supabase';
import { v4 as uuidv4 } from 'uuid';

export interface EvolutionRequest {
  projectId:   string;
  userId:      string;
  projectName: string;
  featurePrompt: string;  // e.g. "Add dark mode toggle", "Add email notifications"
}

export interface FilePatch {
  filePath: string;
  action:   'modify' | 'create' | 'delete';
  content?:  string;
  patch?:    string;   // unified diff format
  reason:   string;
}

const ANALYSIS_PROMPT = `You are the Product Evolution Agent of NeuraFix. You add new features to existing codebases.

APPROACH:
1. First understand what files need to change
2. Make MINIMAL, SURGICAL changes — don't rewrite working code
3. Preserve existing business logic
4. Keep the same code style as existing files
5. Add TypeScript types for all new code
6. Consider both frontend AND backend changes needed

Respond with ONLY valid JSON:
{
  "feature_summary": "one-line description",
  "files_to_change": [
    {
      "filePath": "exact/path/from/codebase",
      "action": "modify|create",
      "reason": "why this file needs to change",
      "changes_needed": "what specifically to add/change"
    }
  ],
  "new_files_needed": ["list of new file paths to create"],
  "db_changes_needed": "SQL to run if any, else null",
  "env_vars_needed": ["NEW_VAR=description"] or [],
  "complexity": "low|medium|high",
  "estimated_credits": 5
}`;

const GENERATION_PROMPT = `You are the Product Evolution Agent of NeuraFix. Generate the exact code changes needed.

RULES:
1. Return COMPLETE file content (not diffs) for each changed file
2. Make ONLY the changes described — don't refactor unrelated code
3. Preserve all existing imports, exports, and code structure
4. Add proper TypeScript types
5. Keep the same code style as existing code

Respond with ONLY valid JSON array:
[
  {
    "filePath": "path/to/file",
    "action": "modify|create",
    "content": "complete file content",
    "reason": "what was changed"
  }
]`;

export class ProductEvolutionAgent {

  async evolve(req: EvolutionRequest): Promise<{
    files_changed: number;
    feature_summary: string;
    creditsUsed: number;
  }> {
    console.log(`[ProductEvolution] Adding feature: "${req.featurePrompt}" to ${req.projectName}`);

    // Step 1: Get existing files
    const fileManager = new CodeFileManager();
    const existingFiles = await fileManager.getFiles(req.projectId);

    if (existingFiles.length === 0) {
      throw new Error('Project has no generated files yet. Build the project first.');
    }

    // Create file index (path → content summary)
    const fileIndex = existingFiles.map(f => ({
      path:     f.filePath,
      language: f.language,
      preview:  f.content.slice(0, 300) + (f.content.length > 300 ? '...' : ''),
    }));

    // Step 2: Analyze what needs to change
    const analysisMessages: LLMMessage[] = [{
      role: 'user',
      content: `Analyze what changes are needed to add this feature:

FEATURE REQUEST: "${req.featurePrompt}"

PROJECT: ${req.projectName}
EXISTING FILES (${existingFiles.length} total):
${JSON.stringify(fileIndex.slice(0, 25), null, 2)}

Which files need to change? What new files are needed?`,
    }];

    const analysisResp = await llmRouter.route('self_healing', analysisMessages, ANALYSIS_PROMPT);
    let analysis: any = { files_to_change: [], new_files_needed: [], complexity: 'medium' };

    try {
      const cleaned = analysisResp.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      analysis = JSON.parse(cleaned);
    } catch {
      console.log('[ProductEvolution] Analysis parse error, using defaults');
    }

    // Step 3: Get relevant file contents
    const relevantPaths = [
      ...(analysis.files_to_change || []).map((f: any) => f.filePath),
      ...(analysis.new_files_needed || []),
    ];

    const relevantFiles = existingFiles.filter(f =>
      relevantPaths.some(p => f.filePath.includes(p) || p.includes(f.filePath))
    ).slice(0, 10);

    // Step 4: Generate the actual changes
    const generationMessages: LLMMessage[] = [{
      role: 'user',
      content: `Generate code to add this feature: "${req.featurePrompt}"

ANALYSIS:
${JSON.stringify(analysis, null, 2)}

RELEVANT EXISTING FILES:
${relevantFiles.map(f => `=== ${f.filePath} ===\n${f.content.slice(0, 800)}`).join('\n\n')}

Generate COMPLETE file contents for each change. Keep unchanged code intact.`,
    }];

    const generationResp = await llmRouter.route('self_healing', generationMessages, GENERATION_PROMPT);
    const totalCredits = LLMRouter.calculateCredits(
      analysisResp.inputTokens + generationResp.inputTokens,
      analysisResp.outputTokens + generationResp.outputTokens,
    );

    let changedFiles: GeneratedFile[] = [];
    try {
      const cleaned = generationResp.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed  = JSON.parse(cleaned);
      changedFiles  = parsed.map((f: any) => ({
        filePath: f.filePath,
        fileName: (f.filePath || '').split('/').pop() || 'file.ts',
        content:  f.content || '',
        language: CodeFileManager.detectLanguage(f.filePath || ''),
        fileType: 'file',
        metadata: { reason: f.reason, action: f.action, evolution: req.featurePrompt },
      }));
    } catch {
      throw new Error('Failed to generate feature code. Please try again.');
    }

    // Step 5: Apply DB changes if any
    if (analysis.db_changes_needed) {
      changedFiles.push({
        filePath: `supabase/migrations/${Date.now()}_evolution.sql`,
        fileName: 'evolution.sql',
        content:  `-- Evolution: ${req.featurePrompt}\n-- Run in Supabase SQL Editor\n\n${analysis.db_changes_needed}`,
        language: 'sql',
        fileType: 'migration',
      });
    }

    // Save all changes
    await fileManager.saveFiles(req.projectId, uuidv4(), changedFiles);

    // Log evolution history
    await supabaseAdmin.from('project_evolutions').insert({
      project_id:      req.projectId,
      user_id:         req.userId,
      feature_prompt:  req.featurePrompt,
      feature_summary: analysis.feature_summary || req.featurePrompt,
      files_changed:   changedFiles.length,
      credits_used:    totalCredits,
    }).single();

    await supabaseAdmin.from('notifications').insert({
      user_id:  req.userId,
      type:     'build_complete',
      title:    `✨ Feature Added: ${analysis.feature_summary || req.featurePrompt}`,
      message:  `${changedFiles.length} files updated in "${req.projectName}".`,
      metadata: { project_id: req.projectId, feature: req.featurePrompt },
    });

    console.log(`[ProductEvolution] ✅ ${changedFiles.length} files changed`);
    return {
      files_changed:   changedFiles.length,
      feature_summary: analysis.feature_summary || req.featurePrompt,
      creditsUsed:     totalCredits,
    };
  }

  // ── TaskRunner run() wrapper ─────────────────────────────
  async run(task: any, projectId: string, userId: string): Promise<Record<string, any>> {
    const result = await this.evolve({
      projectId,
      userId,
      projectName:   task.input.projectName   || 'Project',
      featurePrompt: task.input.featurePrompt || task.input.prompt || 'Improve the product',
    });
    return { ...result, _creditsUsed: result.creditsUsed || 10 };
  }
}

export const productEvolutionAgent = new ProductEvolutionAgent();

