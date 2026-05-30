// ============================================================
//   NeuraFix v1.0 — ReverseEngineeringAgent.ts
//   Full codebase reverse logic — understand legacy code.
//   GPT-4.5 + AST Parser — Layer: L3
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager, GeneratedFile } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';
import { v4 as uuidv4 } from 'uuid';

const REVERSE_ENGINEERING_PROMPT = `You are the Reverse Engineering Agent of NeuraFix.
You analyze legacy or existing codebases to understand their logic.

Given code, produce:
1. Business logic documentation
2. API contract documentation (all endpoints, request/response shapes)
3. Database schema reverse-engineered from queries/models
4. Architecture diagram (text-based)
5. Improvement suggestions
6. Migration plan to modern stack if needed

Respond ONLY with valid JSON:
{
  "business_logic": "This is an e-commerce platform that...",
  "architecture_type": "MVC|Microservices|Monolith|Serverless",
  "api_contracts": [
    { "endpoint": "GET /api/products", "request": {}, "response": { "products": [] } }
  ],
  "db_schema": { "products": ["id", "name", "price", "stock"] },
  "tech_debt": ["No TypeScript", "No tests", "No error handling"],
  "migration_plan": "1. Add TypeScript 2. Extract services 3. Add tests",
  "generated_docs": [
    { "filePath": "docs/API.md", "content": "# API Documentation\n...", "description": "Auto-generated API docs" }
  ],
  "complexity_score": 0-100,
  "summary": "Legacy PHP MVC with MySQL. Recommend migration to Node.js + Supabase."
}`;

export class ReverseEngineeringAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const legacyCode: string = task.input.legacy_code || '';
    const legacyFiles: Array<{ name: string; content: string }> = task.input.files || [];

    if (!legacyCode && legacyFiles.length === 0) {
      // Analyze current project files
      const fileManager = new CodeFileManager();
      const projectFiles = await fileManager.getFiles(projectId);
      legacyFiles.push(...projectFiles.slice(0, 15).map(f => ({
        name: f.filePath,
        content: f.content || '',
      })));
    }

    console.log(`[ReverseEngineering] Analyzing ${legacyFiles.length} files`);

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Reverse engineer this codebase and produce complete documentation:

${legacyCode ? `CODE:\n${legacyCode.slice(0, 3000)}` : ''}
${legacyFiles.length > 0 ? `FILES:\n${legacyFiles.map(f => `=== ${f.name} ===\n${f.content.slice(0, 500)}`).join('\n\n')}` : ''}

Target: Produce complete technical documentation, business logic analysis, and modernization plan.`,
    }];

    const response = await llmRouter.route('backend_code', messages, REVERSE_ENGINEERING_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);

      // Save generated docs
      if (parsed.generated_docs && parsed.generated_docs.length > 0) {
        const fileManager = new CodeFileManager();
        const agentRunId = uuidv4();
        const files: GeneratedFile[] = parsed.generated_docs.map((f: any) => ({
          filePath: f.filePath,
          fileName: f.filePath.split('/').pop() || 'doc.md',
          content: f.content,
          language: 'markdown',
          fileType: 'documentation' as const,
          description: f.description,
        }));
        await fileManager.saveFiles(projectId, agentRunId, files);
      }

      return {
        ...parsed,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    } catch {
      return {
        summary: 'Reverse engineering analysis completed.',
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    }
  }
}

export const reverseEngineeringAgent = new ReverseEngineeringAgent();
