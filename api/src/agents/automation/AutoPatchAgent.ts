// NeuraFix — AutoPatchAgent (NeuraFix
import { llmRouter } from '../../engine/LLMRouter';
import { supabaseAdmin } from '../../lib/supabase';
import { Task } from '../../engine/TaskRunner';

const SYSTEM = `You are NeuraFix Auto-Patch Agent. Fix production errors silently.
Return ONLY valid JSON: {"root_cause":"...","patch":{"file":"...","original":"...","fixed":"...","explanation":"..."},"risk_level":"LOW","test_cases":["test1"],"confidence":95,"deploy_strategy":"silent"}`;

export class AutoPatchAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const { error, stackTrace, affectedFile, context } = task.input;
    const res = await llmRouter.route('auto_patch', [{ role: 'user', content: `Error: ${error}\nStack: ${stackTrace}\nFile: ${affectedFile}\nContext: ${JSON.stringify(context || {})}` }], SYSTEM);
    let parsed: any = {}; try { parsed = JSON.parse(res.content); } catch { parsed = { root_cause: 'Unknown', confidence: 0 }; }
    await supabaseAdmin.from('auto_patches').insert({ project_id: projectId, user_id: userId, error_message: error, patch: parsed.patch, confidence: parsed.confidence, status: parsed.confidence > 85 ? 'auto_applied' : 'pending_review', created_at: new Date().toISOString() });
    return { ...parsed, _creditsUsed: 5 };
  }
}
export const autoPatchAgent = new AutoPatchAgent();
