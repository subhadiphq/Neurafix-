// ============================================================
//   NeuraFix NLPFlowAgent.ts
//   Natural Language Programming
//   "When user signs up → send email → create subscription"
//   // ============================================================
import { llmRouter } from '../../engine/LLMRouter';
import { Task } from '../../engine/TaskRunner';

export class NLPFlowAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const { naturalLanguage, context } = task.input;

    const res = await llmRouter.route('nlp_flow', [
      { role: 'system', content: `You are NeuraFix NLP Flow Agent. Convert natural language business logic into production-ready TypeScript code.

Parse statements like:
- "When user signs up, send welcome email and create trial subscription"
- "Every night at midnight, reset free credits"
- "When payment fails, retry 3 times then notify user"

Return ONLY valid JSON:
{
  "trigger": { "type": "event|schedule|webhook", "event": "user.signup", "schedule": "0 0 * * *" },
  "steps": [
    { "order": 1, "action": "sendEmail", "params": { "template": "welcome", "to": "user.email" } },
    { "order": 2, "action": "createSubscription", "params": { "plan": "trial", "duration": 14 } }
  ],
  "generated_code": "// TypeScript code here\nexport async function handleUserSignup(user: User) {\n  await sendEmail(...);\n  await createSubscription(...);\n}",
  "file_path": "api/src/workflows/userSignup.ts",
  "explanation": "When a user signs up, we send a welcome email and create a 14-day trial subscription."
}` },
      { role: 'user', content: `Convert to code: "${naturalLanguage}"\nProject context: ${JSON.stringify(context || {})}` }
    ]);

    let parsed: any = {};
    try { parsed = JSON.parse(res.content); } catch {
      parsed = { generated_code: '// Could not parse', explanation: 'Parse error' };
    }

    return { ...parsed, _creditsUsed: 5, source_text: naturalLanguage };
  }
}

export const nlpFlowAgent = new NLPFlowAgent();
