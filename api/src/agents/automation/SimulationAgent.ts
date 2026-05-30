// NeuraFix — SimulationAgent (NeuraFix
import { llmRouter } from '../../engine/LLMRouter';
import { supabaseAdmin } from '../../lib/supabase';
import { Task } from '../../engine/TaskRunner';

const SYSTEM = `You are NeuraFix Simulation Agent. Generate k6 load test scripts.
Return ONLY valid JSON: {"k6_script":"import http from 'k6/http';\nexport default function() { http.get('http://test.k6.io'); }","test_scenarios":[{"name":"normal_load","vus":100,"duration":"5m"},{"name":"spike_test","vus":500,"duration":"1m"}],"expected_rps":1000,"bottlenecks":["db connection pool"],"recommendations":["Add Redis caching"]}`;

export class SimulationAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const { projectName, features } = task.input;
    const res = await llmRouter.route('simulation', [{ role: 'user', content: `Generate k6 load test for: ${projectName}. Features: ${JSON.stringify(features || [])}` }], SYSTEM);
    let parsed: any = {}; try { parsed = JSON.parse(res.content); } catch { parsed = { k6_script: '// error', bottlenecks: [] }; }
    await supabaseAdmin.from('simulation_runs').insert({ project_id: projectId, user_id: userId, config: parsed, status: 'generated', created_at: new Date().toISOString() });
    return { ...parsed, _creditsUsed: 6 };
  }
}
export const simulationAgent = new SimulationAgent();
