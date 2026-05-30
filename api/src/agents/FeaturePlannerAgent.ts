// ============================================================
//   NeuraFix v1.0 — FeaturePlannerAgent.ts
//   Future feature roadmap planning.
//   Claude 3.5 — Layer: L2
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { Task } from '../engine/TaskRunner';
import { supabaseAdmin } from '../lib/supabase';

const FEATURE_PLANNER_PROMPT = `You are the Feature Planner Agent of NeuraFix.
You create a detailed future feature roadmap based on the MVP that was just built.

Analyze the current project and suggest:
1. Near-term features (months 2-3) — quick wins to increase engagement
2. Growth features (months 4-6) — growth features
3. Phase 4 features (6+ months) — advanced enterprise features

For each feature include effort estimate, business impact, and technical approach.

Respond ONLY with valid JSON:
{
  "roadmap": {
    "near_term": [
      {
        "feature": "Dark mode",
        "description": "System-wide dark theme",
        "effort": "1 day",
        "impact": "high",
        "technical_approach": "CSS variables + localStorage preference",
        "prompt_to_build": "Add dark mode toggle with system preference detection"
      }
    ],
    "growth": [],
    "future": []
  },
  "quick_wins": ["Dark mode", "Email notifications", "Export to PDF"],
  "revenue_features": ["Annual plan discount", "Referral program", "Team workspace"],
  "summary": "15 features planned across 3 phases"
}`;

export class FeaturePlannerAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const context = task.input._context || {};
    const plannerOutput = context.product_manager || {};
    const architectOutput = context.architect || {};

    console.log(`[FeaturePlanner] Planning future roadmap for: ${plannerOutput.project_name}`);

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Create a future feature roadmap for this project:

PROJECT: ${plannerOutput.project_name || 'Project'}
TYPE: ${architectOutput.project_type || 'web'}
CURRENT FEATURES: ${JSON.stringify(plannerOutput.features || [])}
TARGET AUDIENCE: ${plannerOutput.target_audience || 'general'}
MONETIZATION: ${plannerOutput.monetization || 'subscription'}

Suggest 15-20 future features that will drive growth and retention.
Prioritize by business impact and implementation effort.`,
    }];

    const response = await llmRouter.route('planning', messages, FEATURE_PLANNER_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);

      // Save roadmap to project metadata
      await supabaseAdmin.from('projects').update({
        tech_stack: {
          ...architectOutput,
          feature_roadmap: parsed.roadmap,
        },
        updated_at: new Date().toISOString(),
      }).eq('id', projectId);

      return {
        ...parsed,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    } catch {
      return {
        roadmap: { short_term: [], mid_term: [], long_term: [] },
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    }
  }
}

export const featurePlannerAgent = new FeaturePlannerAgent();
