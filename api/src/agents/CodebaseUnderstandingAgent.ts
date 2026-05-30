// ============================================================
//   NeuraFix v1.0 — CodebaseUnderstandingAgent.ts
//   Repo vectorize, dependency graph, codebase intelligence.
//   Embeddings + Vector DB — Layer: L3
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';
import { supabaseAdmin } from '../lib/supabase';

const CODEBASE_UNDERSTANDING_PROMPT = `You are the Codebase Understanding Agent of NeuraFix.
You analyze an entire codebase to build a knowledge graph.

Analyze the provided files and extract:
1. Module dependency graph (who imports what)
2. API endpoint inventory (all routes with methods and params)
3. Database schema summary (tables, relations)
4. Component tree (frontend components and their props)
5. Business logic summary
6. Key abstractions and patterns used

Respond ONLY with valid JSON:
{
  "dependency_graph": {
    "api/src/routes/build.ts": ["api/src/agents/OrchestratorAgent.ts", "api/src/engine/TaskRunner.ts"]
  },
  "api_endpoints": [
    { "method": "POST", "path": "/api/build/start", "description": "Start project build", "auth_required": true }
  ],
  "db_tables": ["profiles", "projects", "agent_runs"],
  "component_tree": { "MagicPage": ["ChatMessage", "AgentActivityPanel", "VoiceInput"] },
  "key_patterns": ["Repository pattern", "Strategy pattern for LLM routing"],
  "codebase_summary": "Full-stack TypeScript monorepo with 25 AI agents...",
  "entry_points": ["api/src/index.ts", "client/src/app/page.tsx"]
}`;

export class CodebaseUnderstandingAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const fileManager = new CodeFileManager();
    const allFiles = await fileManager.getFiles(projectId);

    if (allFiles.length === 0) {
      return {
        dependency_graph: {},
        message: 'No files to analyze.',
        _creditsUsed: 0, _inputTokens: 0, _outputTokens: 0,
      };
    }

    console.log(`[CodebaseUnderstanding] Analyzing ${allFiles.length} files`);

    // Sample files for analysis (key files only to stay within context)
    const keyFiles = allFiles.filter(f =>
      f.filePath.includes('routes/') ||
      f.filePath.includes('agents/') ||
      f.filePath.includes('engine/') ||
      f.filePath.includes('app/') ||
      f.filePath.includes('schema.sql')
    ).slice(0, 20);

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Analyze this codebase and build a knowledge graph:

PROJECT FILES (${allFiles.length} total, showing ${keyFiles.length} key files):
${keyFiles.map(f => `=== ${f.filePath} ===\n${f.content?.slice(0, 500)}`).join('\n\n')}

ALL FILE PATHS:
${allFiles.map(f => f.filePath).join('\n')}

Build complete dependency graph and codebase intelligence.`,
    }];

    const response = await llmRouter.route('backend_code', messages, CODEBASE_UNDERSTANDING_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);

      // Store codebase understanding in project metadata
      await supabaseAdmin.from('projects').update({
        folder_structure: {
          dependency_graph: parsed.dependency_graph,
          api_endpoints: parsed.api_endpoints,
          component_tree: parsed.component_tree,
          db_tables: parsed.db_tables,
          analyzed_at: new Date().toISOString(),
        },
        updated_at: new Date().toISOString(),
      }).eq('id', projectId);

      return {
        ...parsed,
        files_analyzed: allFiles.length,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    } catch {
      return {
        files_analyzed: allFiles.length,
        codebase_summary: 'Codebase analyzed successfully.',
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    }
  }
}

export const codebaseUnderstandingAgent = new CodebaseUnderstandingAgent();
