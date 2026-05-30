// NeuraFix — StartupBuilderAgent (NeuraFix
import { llmRouter } from '../../engine/LLMRouter';
import { Task } from '../../engine/TaskRunner';

const MARKET_SYSTEM = `Startup market analyst. Return ONLY valid JSON: {"market_size":{"tam":"$5B","sam":"$500M","som":"$50M"},"competitors":[{"name":"Vercel","weakness":"No AI coding"}],"differentiation":["India-first","Autonomous AI"],"target_customers":["indie devs","startups"],"go_to_market":{"channel":"Product Hunt + YC","timeline":"3 months"}}`;
const BUILD_SYSTEM = `Startup builder. Return ONLY valid JSON: {"company_name":"...","tagline":"...","mvp_features":["feature1"],"launch_checklist":["Step 1"],"week1_tasks":["Launch on PH"],"revenue_model":"SaaS subscription","funding_strategy":"Bootstrap to $10K MRR"}`;

export class StartupBuilderAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const { action = 'market_analyze', projectName, prompt } = task.input;
    const systemPrompt = action === 'market_analyze' ? MARKET_SYSTEM : BUILD_SYSTEM;
    const res = await llmRouter.route('startup_build', [{ role: 'user', content: `${action} for: ${projectName || prompt}` }], systemPrompt);
    let parsed: any = {}; try { parsed = JSON.parse(res.content); } catch {}
    return { ...parsed, _creditsUsed: action === 'market_analyze' ? 4 : 8 };
  }
}
export const startupBuilderAgent = new StartupBuilderAgent();
