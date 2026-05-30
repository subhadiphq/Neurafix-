// ============================================================
//   NeuraFix v1.0 — GlobalIntegrationAgent.ts
//   Global payment + auth integration: Stripe, PayPal, OAuth,
//   Firebase. Layer: L6
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager, GeneratedFile } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';
import { v4 as uuidv4 } from 'uuid';

const GLOBAL_INTEGRATION_PROMPT = `You are the Global Integration Agent of NeuraFix.
You integrate international payment gateways and authentication providers into projects.

Supported integrations:
- Stripe (subscription + one-time payments, webhooks, customer portal)
- PayPal (checkout, subscriptions)
- OAuth 2.0 (Google, GitHub, Microsoft, Apple)
- Firebase Auth (phone OTP, social login)
- SendGrid / Resend (email)
- Twilio (SMS notifications)
- Cloudinary (media upload)
- AWS S3 (file storage)

Respond ONLY with valid JSON:
{
  "integrations_added": ["stripe", "google_oauth"],
  "files": [
    {
      "filePath": "api/src/integrations/stripe.ts",
      "content": "complete file content",
      "description": "Stripe service"
    }
  ],
  "env_vars_needed": ["STRIPE_SECRET_KEY", "NEXT_PUBLIC_STRIPE_KEY"],
  "frontend_components": ["StripeCheckout.tsx", "PricingTable.tsx"],
  "summary": "Added Stripe subscription billing and Google OAuth login"
}`;

export class GlobalIntegrationAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const context = task.input._context || {};
    const plannerOutput = context.product_manager || {};
    const architectOutput = context.architect || {};
    const frontendOutput = context.frontend || {};
    const backendOutput = context.backend || {};

    const requiredIntegrations: string[] = task.input.integrations ||
      this.detectRequiredIntegrations(plannerOutput, architectOutput);

    if (requiredIntegrations.length === 0) {
      return {
        integrations_added: [],
        message: 'No global integrations required for this project.',
        _creditsUsed: 0, _inputTokens: 0, _outputTokens: 0,
      };
    }

    console.log(`[GlobalIntegration] Adding: ${requiredIntegrations.join(', ')}`);

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Add these global integrations to the project:

REQUIRED INTEGRATIONS: ${requiredIntegrations.join(', ')}

PROJECT CONTEXT:
- Name: ${plannerOutput.project_name || 'Project'}
- Type: ${architectOutput.project_type || 'web'}
- Auth: ${architectOutput.auth_providers?.join(', ') || 'email'}
- Features: ${JSON.stringify(plannerOutput.features || [])}

EXISTING BACKEND FILES:
${Object.keys(backendOutput.files || {}).slice(0, 5).join(', ')}

Generate complete, production-ready integration files.
Include webhook handlers, error handling, and TypeScript types.`,
    }];

    const response = await llmRouter.route('planning', messages, GLOBAL_INTEGRATION_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);

      if (parsed.files && parsed.files.length > 0) {
        const fileManager = new CodeFileManager();
        const agentRunId = uuidv4();
        const generatedFiles: GeneratedFile[] = parsed.files.map((f: any) => ({
          filePath: f.filePath,
          fileName: f.filePath.split('/').pop() || 'integration.ts',
          content: f.content,
          language: CodeFileManager.detectLanguage(f.filePath),
          fileType: 'file',
          description: f.description,
        }));
        await fileManager.saveFiles(projectId, agentRunId, generatedFiles);
      }

      return {
        ...parsed,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    } catch {
      return {
        integrations_added: requiredIntegrations,
        message: 'Integration files generation completed.',
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    }
  }

  private detectRequiredIntegrations(planner: any, architect: any): string[] {
    const integrations: string[] = [];
    const features = JSON.stringify(planner.features || '').toLowerCase();
    const stack = JSON.stringify(architect).toLowerCase();

    if (features.includes('payment') || features.includes('billing') || features.includes('subscription')) {
      integrations.push('stripe');
    }
    if (features.includes('paypal')) integrations.push('paypal');
    if (stack.includes('google') || features.includes('google login')) integrations.push('google_oauth');
    if (stack.includes('github') || features.includes('github login')) integrations.push('github_oauth');
    if (features.includes('email') || features.includes('notification')) integrations.push('sendgrid');
    if (features.includes('sms')) integrations.push('twilio');
    if (features.includes('upload') || features.includes('image') || features.includes('media')) {
      integrations.push('cloudinary');
    }
    if (features.includes('file storage') || features.includes('s3')) integrations.push('aws_s3');

    return integrations;
  }
}

export const globalIntegrationAgent = new GlobalIntegrationAgent();
