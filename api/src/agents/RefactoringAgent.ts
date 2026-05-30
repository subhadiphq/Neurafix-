// ============================================================
//   NeuraFix v1.0 — RefactoringAgent.ts
//   Large codebase cleanup & modernization.
//   Claude 3.5 / GPT-4o — refactoring specialist.
//   Layer: L4
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager, GeneratedFile } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';
import { v4 as uuidv4 } from 'uuid';

const REFACTOR_SYSTEM_PROMPT = `You are an expert software architect specializing in code refactoring.

Given legacy or messy code, produce clean, modern, maintainable refactored versions.

Apply these patterns:
- Extract reusable functions / hooks
- Remove code duplication (DRY)
- Improve TypeScript type safety
- Add proper error handling
- Modernize syntax (async/await, optional chaining, etc.)
- Add JSDoc comments for complex functions
- Split large files into smaller modules

Respond ONLY with valid JSON:
{
  "refactored_files": [
    {
      "filePath": "path/to/file.ts",
      "content": "complete refactored file content",
      "changes": ["list of changes made"]
    }
  ],
  "summary": "what was refactored",
  "improvements": ["improvement 1", "improvement 2"],
  "lines_reduced": 0
}`;

export class RefactoringAgent {
  async run(task: Task, projectId: string, _userId: string): Promise<Record<string, any>> {
    const targetFiles: string[] = task.input.target_files || [];
    const refactorGoal: string = task.input.goal || 'General cleanup and modernization';

    const fileManager = new CodeFileManager();
    const allFiles = await fileManager.getFiles(projectId);

    const filesToRefactor = targetFiles.length > 0
      ? allFiles.filter(f => targetFiles.some(t => f.filePath.includes(t)))
      : allFiles.filter(f => f.language === 'typescript').slice(0, 5);

    if (filesToRefactor.length === 0) {
      return {
        summary: 'No files selected for refactoring.',
        _creditsUsed: 0, _inputTokens: 0, _outputTokens: 0,
      };
    }

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Refactor these files. Goal: ${refactorGoal}

FILES TO REFACTOR:
${filesToRefactor.map(f => `=== ${f.filePath} ===\n${f.content}`).join('\n\n')}

Apply clean code principles. Return complete refactored file contents.`,
    }];

    const response = await llmRouter.route('code_review', messages, REFACTOR_SYSTEM_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);

      // Save refactored files
      if (parsed.refactored_files && parsed.refactored_files.length > 0) {
        const agentRunId = uuidv4();
        const refactoredGeneratedFiles: GeneratedFile[] = parsed.refactored_files.map((f: any) => ({
          filePath: f.filePath,
          fileName: f.filePath.split('/').pop() || 'file.ts',
          content: f.content,
          language: CodeFileManager.detectLanguage(f.filePath),
          fileType: 'file',
        }));
        await fileManager.saveFiles(projectId, agentRunId, refactoredGeneratedFiles);
      }

      return {
        ...parsed,
        files_refactored: filesToRefactor.length,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    } catch {
      return {
        summary: response.content.slice(0, 500),
        files_refactored: 0,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    }
  }
}

export const refactoringAgent = new RefactoringAgent();
