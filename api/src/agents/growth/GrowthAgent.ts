// NeuraFix — GrowthAgent (NeuraFix
import { llmRouter } from '../../engine/LLMRouter';
import { supabaseAdmin } from '../../lib/supabase';
import { Task } from '../../engine/TaskRunner';

const AB_SYSTEM = `You are NeuraFix Growth Agent. Generate 3 A/B test variants.
Return ONLY valid JSON: {"variants":[{"id":"control","headline":"...","cta":"...","description":"...","colorScheme":"blue"},{"id":"variant_a","headline":"...","cta":"...","description":"...","colorScheme":"green"},{"id":"variant_b","headline":"...","cta":"...","description":"...","colorScheme":"purple"}],"hypothesis":"...","metrics_to_track":["signup_rate","bounce_rate"]}`;

const SEO_SYSTEM = `You are a SEO expert. Return ONLY valid JSON: {"title":"...","description":"...","keywords":["kw1","kw2"],"og_title":"...","og_description":"...","improvements":["improve1"]}`;

export class GrowthAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const { action = 'ab_test', currentPage, goal } = task.input;
    if (action === 'seo_update') {
      const res = await llmRouter.route('growth_seo', [{ role: 'user', content: `Optimize SEO for: ${JSON.stringify(currentPage || {})}` }], SEO_SYSTEM);
      let parsed: any = {}; try { parsed = JSON.parse(res.content); } catch {}
      await supabaseAdmin.from('seo_updates').insert({ project_id: projectId, user_id: userId, meta_data: parsed, applied_at: new Date().toISOString() });
      return { ...parsed, _creditsUsed: 2 };
    }
    const res = await llmRouter.route('growth_ab', [{ role: 'user', content: `Goal: ${goal || 'maximize signups'}. Current page: ${JSON.stringify(currentPage || {})}. Create A/B variants.` }], AB_SYSTEM);
    let parsed: any = {}; try { parsed = JSON.parse(res.content); } catch { parsed = { variants: [] }; }
    await supabaseAdmin.from('ab_tests').insert({ project_id: projectId, user_id: userId, variants: parsed.variants, hypothesis: parsed.hypothesis, status: 'running', created_at: new Date().toISOString() });
    return { ...parsed, _creditsUsed: 3 };
  }
}
export const growthAgent = new GrowthAgent();
