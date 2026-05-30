// ============================================================
//   NeuraFix v1.0 — ArchitectAgent.ts
//   DB schema, API design, folder structure তৈরি করে।
//   Mistral Large 2 use করে — complex logic design.
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { Task } from '../engine/TaskRunner';

const SYSTEM_PROMPT = `You are the System Architect Agent of NeuraFix. Design complete technical architecture.

Respond with ONLY valid JSON:
{
  "folder_structure": {
    "client": {
      "src": {
        "app": ["page files"],
        "components": ["component files"],
        "lib": ["utility files"]
      }
    },
    "api": {
      "src": {
        "routes": ["route files"],
        "agents": ["agent files"],
        "lib": ["lib files"]
      }
    }
  },
  "database_schema": [
    {
      "table_name": "string",
      "columns": [
        { "name": "string", "type": "uuid|text|integer|boolean|jsonb|timestamptz", "constraints": "PRIMARY KEY|NOT NULL|UNIQUE|DEFAULT..." }
      ],
      "relationships": ["table_name via column_name"]
    }
  ],
  "api_design": {
    "base_url": "/api",
    "routes": [
      { "file": "filename.ts", "prefix": "/api/...", "endpoints": ["GET /", "POST /create"] }
    ]
  },
  "environment_variables": ["VAR_NAME=description"],
  "tech_decisions": [
    { "decision": "what", "reason": "why" }
  ]
}`;

export class ArchitectAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const analysis = task.input.analysis || {};
    const prd = task.input._context?.product_manager || {};

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Design complete system architecture:
Project: ${analysis.project_name}
Tech stack: ${JSON.stringify(analysis.tech_stack)}
Features: ${JSON.stringify(prd.core_features || analysis.features || [])}
Pages: ${JSON.stringify(prd.pages || [])}
API endpoints: ${JSON.stringify(prd.api_endpoints || [])}
Indian integration: ${analysis.indian_integration}
Complexity: ${analysis.complexity}`
    }];

    const response = await llmRouter.route('architecture', messages, SYSTEM_PROMPT);

    let architecture: Record<string, any> = {};
    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      architecture = JSON.parse(cleaned);
    } catch {
      architecture = { folder_structure: {}, database_schema: [] };
    }

    return {
      ...architecture,
      _creditsUsed: LLMRouter.calculateCredits(response.inputTokens, response.outputTokens),
      _inputTokens: response.inputTokens,
      _outputTokens: response.outputTokens,
      _model: response.model,
    };
  }
}

export const architectAgent = new ArchitectAgent();
