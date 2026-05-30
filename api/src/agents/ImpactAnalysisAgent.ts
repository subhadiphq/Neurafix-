// ============================================================
//   NeuraFix v1.0 — ImpactAnalysisAgent.ts
//   File change impact detection — "এই file বদলালে কোথায় ভাঙবে?"
//   GPT-4.5 — Layer: L4
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';

const IMPACT_PROMPT = `You are the Impact Analysis Agent of NeuraFix.
You analyze what breaks when a file changes.

Given a list of changed files and the full codebase structure, identify:
1. Which files IMPORT or DEPEND on the changed files
2. Which API endpoints are affected
3. Which database tables/queries are affected
4. Which frontend components need re-testing
5. Risk level of the change

Respond ONLY with valid JSON:
{
  "changed_files": ["api/src/engine/LLMRouter.ts"],
  "impact_map": [
    {
      "affected_file": "api/src/agents/FrontendAgent.ts",
      "dependency_type": "direct_import",
      "impact": "Uses llmRouter.route() — will break if LLMRouter interface changes",
      "risk": "high"
    }
  ],
  "affected_endpoints": ["POST /api/build/start"],
  "affected_db_tables": [],
  "affected_components": [],
  "total_affected": 0,
  "overall_risk": "low|medium|high|critical",
  "recommendation": "Run full test suite before deploying",
  "safe_to_deploy": true
}`;

export class ImpactAnalysisAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const changedFiles: string[] = task.input.changed_files || [];
    if (changedFiles.length === 0) {
      return {
        changed_files: [],
        impact_map: [],
        overall_risk: 'low',
        safe_to_deploy: true,
        message: 'No changed files provided for analysis.',
        _creditsUsed: 0, _inputTokens: 0, _outputTokens: 0,
      };
    }

    const fileManager = new CodeFileManager();
    const allFiles = await fileManager.getFiles(projectId);

    // Build import graph: find all files that import changed files
    const fileList = allFiles.map(f => f.filePath).join('\n');

    console.log(`[ImpactAnalysis] Analyzing impact of ${changedFiles.length} changed files`);

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Analyze the impact of these file changes:

CHANGED FILES:
${changedFiles.join('\n')}

ALL PROJECT FILES:
${fileList}

SAMPLE OF CHANGED FILE CONTENTS:
${allFiles
  .filter(f => changedFiles.some(c => f.filePath.includes(c)))
  .slice(0, 3)
  .map(f => `=== ${f.filePath} ===\n${f.content?.slice(0, 400)}`)
  .join('\n\n')}

Identify all ripple effects and risk level.`,
    }];

    const response = await llmRouter.route('backend_code', messages, IMPACT_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        ...parsed,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    } catch {
      return {
        changed_files: changedFiles,
        overall_risk: 'medium',
        safe_to_deploy: false,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    }
  }
}

export const impactAnalysisAgent = new ImpactAnalysisAgent();
