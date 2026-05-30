// ============================================================
//   NeuraFix v1.0 — BugDetectionAgent.ts
//   Deep bug analysis & root cause detection.
//   DeepSeek Reasoner — Layer: L4
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';

const BUG_DETECTION_PROMPT = `You are the Bug Detection Agent of NeuraFix.
You perform deep static analysis to find bugs before runtime.

Analyze code for:
1. Null/undefined reference errors
2. Async/await mistakes (missing await, unhandled promises)
3. Memory leaks (event listeners not removed, intervals not cleared)
4. Race conditions (shared state, concurrent mutations)
5. SQL injection vulnerabilities
6. Infinite loops / recursion risks
7. Wrong type assumptions
8. Missing error boundaries
9. Off-by-one errors
10. Improper error propagation

Respond ONLY with valid JSON:
{
  "bugs_found": [
    {
      "id": "BUG-001",
      "severity": "critical|high|medium|low",
      "type": "null_reference|async_error|memory_leak|race_condition|security|logic",
      "file": "api/src/routes/build.ts",
      "line_hint": "approximate location",
      "description": "Missing null check before accessing user.id",
      "root_cause": "User object could be undefined if auth middleware fails silently",
      "fix_suggestion": "Add null check: if (!req.user) return res.status(401)...",
      "auto_fixable": true
    }
  ],
  "total_bugs": 0,
  "critical_count": 0,
  "files_analyzed": 0,
  "analysis_summary": "Found X bugs across Y files"
}`;

export class BugDetectionAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const context = task.input._context || {};
    const fileManager = new CodeFileManager();
    const allFiles = await fileManager.getFiles(projectId);

    if (allFiles.length === 0) {
      return {
        bugs_found: [],
        total_bugs: 0,
        message: 'No files to analyze.',
        _creditsUsed: 0, _inputTokens: 0, _outputTokens: 0,
      };
    }

    // Analyze in batches of 5 files for deep analysis
    const criticalFiles = allFiles.filter(f =>
      f.filePath.includes('routes/') ||
      f.filePath.includes('agents/') ||
      f.filePath.includes('engine/') ||
      f.filePath.includes('middleware/')
    ).slice(0, 10);

    console.log(`[BugDetection] Analyzing ${criticalFiles.length} critical files`);

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Perform deep bug detection on these files:

FILES TO ANALYZE:
${criticalFiles.map(f => `=== ${f.filePath} ===\n${f.content?.slice(0, 600)}`).join('\n\n')}

PROJECT TYPE: ${context.architect?.project_type || 'fullstack'}
Focus on critical and high severity bugs that would cause runtime failures.`,
    }];

    const response = await llmRouter.route('debugging', messages, BUG_DETECTION_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);

      return {
        ...parsed,
        files_analyzed: criticalFiles.length,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    } catch {
      return {
        bugs_found: [],
        total_bugs: 0,
        files_analyzed: criticalFiles.length,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    }
  }
}

export const bugDetectionAgent = new BugDetectionAgent();
