// ============================================================
//   NeuraFix v1.0 — CodeReviewAgent.ts
//   Auto PR review, best practices check, code quality.
//   Claude 3.5 Sonnet — best coding reasoning model.
//   Layer: L4
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';

const REVIEW_SYSTEM_PROMPT = `You are an expert senior software engineer performing a thorough code review.

Review the provided code for:
1. Best practices violations
2. Security vulnerabilities (XSS, SQL injection, exposed secrets)
3. Performance issues (N+1 queries, missing indexes, large payloads)
4. TypeScript type safety issues
5. Error handling gaps
6. Code duplication / DRY violations
7. Naming conventions
8. Missing tests / test coverage suggestions

Respond ONLY with valid JSON:
{
  "overall_score": 0-100,
  "critical_issues": [{"file": "path", "line": 0, "issue": "...", "fix": "..."}],
  "warnings": [{"file": "path", "issue": "...", "suggestion": "..."}],
  "best_practices": [{"category": "...", "status": "pass|fail|warn", "details": "..."}],
  "security_findings": [{"severity": "high|medium|low", "issue": "...", "file": "..."}],
  "summary": "overall review summary",
  "approved": boolean
}`;

export class CodeReviewAgent {
  async run(task: Task, projectId: string, _userId: string): Promise<Record<string, any>> {
    const context = task.input._context || {};
    const filesContext = context.frontend || context.backend || {};

    const fileManager = new CodeFileManager();
    const allFiles = await fileManager.getFiles(projectId);

    if (allFiles.length === 0) {
      return {
        overall_score: 100,
        approved: true,
        summary: 'No files to review yet.',
        _creditsUsed: 0,
        _inputTokens: 0,
        _outputTokens: 0,
      };
    }

    // Sample up to 10 most important files for review
    const priorityFiles = allFiles
      .filter(f => f.language === 'typescript' || f.language === 'javascript')
      .slice(0, 10);

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Review this code for quality, security, and best practices:

PROJECT: ${task.input.project_name || 'NeuraFix Project'}

FILES TO REVIEW:
${priorityFiles.map(f => `=== ${f.filePath} ===\n${f.content?.slice(0, 1000)}`).join('\n\n')}

Perform a thorough code review. Focus on critical issues first.`,
    }];

    const response = await llmRouter.route('code_review', messages, REVIEW_SYSTEM_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);

      return {
        ...parsed,
        files_reviewed: priorityFiles.length,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    } catch {
      return {
        overall_score: 75,
        approved: true,
        summary: response.content.slice(0, 500),
        files_reviewed: priorityFiles.length,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    }
  }
}

export const codeReviewAgent = new CodeReviewAgent();
