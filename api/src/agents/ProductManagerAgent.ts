// ============================================================
//   NeuraFix v1.0 — ProductManagerAgent.ts
//   PRD তৈরি করে, features scope করে, milestones বানায়।
//   Claude 3.5 use করে — best for planning.
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { Task } from '../engine/TaskRunner';

const SYSTEM_PROMPT = `You are the Product Manager Agent of NeuraFix. Create detailed PRDs for software projects.

Respond with ONLY valid JSON:
{
  "project_name": "string",
  "tagline": "string",
  "overview": "2-3 sentence description",
  "target_audience": "string",
  "core_features": [
    {
      "name": "feature name",
      "description": "what it does",
      "priority": "must-have|should-have|nice-to-have",
      "pages": ["page1", "page2"]
    }
  ],
  "user_flows": [
    {
      "name": "flow name",
      "steps": ["step1", "step2", "step3"]
    }
  ],
  "pages": ["list of all pages/screens needed"],
  "api_endpoints": [
    { "method": "GET|POST|PUT|DELETE", "path": "/api/...", "description": "what it does" }
  ],
  "success_metrics": ["metric1", "metric2"]
}`;

export class ProductManagerAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const analysis = task.input.analysis || {};
    const intentContext = task.input._context?.intent_analyzer || {};

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Create a detailed PRD for this project:
Project: ${analysis.project_name || 'Software Project'}
Description: ${analysis.project_description || ''}
Features needed: ${JSON.stringify(analysis.features || [])}
Intent analysis: ${JSON.stringify(intentContext)}
Type: ${analysis.project_type || 'web'}
Indian integration needed: ${analysis.indian_integration || false}`
    }];

    const response = await llmRouter.route('planning', messages, SYSTEM_PROMPT);

    let prd: Record<string, any> = {};
    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      prd = JSON.parse(cleaned);
    } catch {
      prd = { project_name: analysis.project_name || 'Project', core_features: [] };
    }

    return {
      ...prd,
      _creditsUsed: LLMRouter.calculateCredits(response.inputTokens, response.outputTokens),
      _inputTokens: response.inputTokens,
      _outputTokens: response.outputTokens,
      _model: response.model,
    };
  }
}

export const productManagerAgent = new ProductManagerAgent();
