// ============================================================
// NeuraFix v1.1 — IntentAnalyzerAgent.ts
// Analyze user prompt → structured intent
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from "../engine/LLMRouter";
import { Task } from "../engine/TaskRunner";

const SYSTEM_PROMPT = `
You are the Intent Analyzer of NeuraFix.

Analyze user requests and extract structured intent.

Respond ONLY with valid JSON.

{
  "intent_type": "web_app|mobile_app|api|ecommerce|saas|crm|dashboard|chatbot|automation|other",
  "primary_features": ["feature1","feature2"],
  "target_users": "string",
  "indian_features_needed": boolean,
  "razorpay_needed": boolean,
  "upi_needed": boolean,
  "gst_needed": boolean,
  "whatsapp_needed": boolean,
  "auth_needed": boolean,
  "admin_panel_needed": boolean,
  "mobile_app_needed": boolean,
  "complexity_score": number,
  "estimated_files": number,
  "clarification_needed": boolean,
  "clarification_question": "string or null"
}
`;

export class IntentAnalyzerAgent {

  async run(
    task: Task,
    projectId: string,
    userId: string
  ): Promise<Record<string, any>> {

    const prompt =
      task.input.prompt ||
      task.input.analysis?.prompt ||
      "";

    if (!prompt.trim()) {
      throw new Error("IntentAnalyzer: empty prompt");
    }

    const messages: LLMMessage[] = [
      {
        role: "user",
        content: `Analyze this software request:\n${prompt}`
      }
    ];

    const response = await llmRouter.route(
      "intent_analysis",
      messages,
      SYSTEM_PROMPT
    );

    const intent = this.parseIntent(response.content);

    return {
      ...intent,
      _creditsUsed: LLMRouter.calculateCredits(
        response.inputTokens,
        response.outputTokens
      ),
      _inputTokens: response.inputTokens,
      _outputTokens: response.outputTokens,
      _model: response.model
    };
  }


  // ─────────────────────────────────────────
  // Safe JSON parsing
  // ─────────────────────────────────────────
  private parseIntent(content: string) {

    try {

      const cleaned = content
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim();

      const parsed = JSON.parse(cleaned);

      return this.normalizeIntent(parsed);

    } catch {

      return this.defaultIntent();
    }
  }


  // ─────────────────────────────────────────
  // Normalize structure
  // ─────────────────────────────────────────
  private normalizeIntent(intent: any) {

    const features = Array.isArray(intent.primary_features)
      ? intent.primary_features
      : [];

    const complexity = Math.max(
      1,
      Math.min(10, intent.complexity_score || 5)
    );

    return {

      intent_type:
        intent.intent_type || "web_app",

      primary_features: features,

      target_users:
        intent.target_users || "general users",

      indian_features_needed:
        Boolean(intent.indian_features_needed),

      razorpay_needed:
        Boolean(intent.razorpay_needed),

      upi_needed:
        Boolean(intent.upi_needed),

      gst_needed:
        Boolean(intent.gst_needed),

      whatsapp_needed:
        Boolean(intent.whatsapp_needed),

      auth_needed:
        Boolean(intent.auth_needed ?? true),

      admin_panel_needed:
        Boolean(intent.admin_panel_needed ?? true),

      mobile_app_needed:
        Boolean(intent.mobile_app_needed),

      complexity_score: complexity,

      estimated_files:
        intent.estimated_files || complexity * 5,

      clarification_needed:
        Boolean(intent.clarification_needed),

      clarification_question:
        intent.clarification_question || null
    };
  }


  // ─────────────────────────────────────────
  // Default fallback
  // ─────────────────────────────────────────
  private defaultIntent() {

    return {

      intent_type: "web_app",

      primary_features: [],

      target_users: "general users",

      indian_features_needed: false,

      razorpay_needed: false,

      upi_needed: false,

      gst_needed: false,

      whatsapp_needed: false,

      auth_needed: true,

      admin_panel_needed: true,

      mobile_app_needed: false,

      complexity_score: 5,

      estimated_files: 25,

      clarification_needed: false,

      clarification_question: null
    };
  }

}

export const intentAnalyzerAgent =
  new IntentAnalyzerAgent();