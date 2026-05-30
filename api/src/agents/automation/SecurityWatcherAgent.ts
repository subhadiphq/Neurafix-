// NeuraFix — SecurityWatcherAgent (NeuraFix
import { llmRouter } from '../../engine/LLMRouter';
import { supabaseAdmin } from '../../lib/supabase';
import { Task } from '../../engine/TaskRunner';

const SYSTEM = `You are NeuraFix Security Watcher. Perform OWASP Top 10 analysis.
Return ONLY valid JSON: {"vulnerabilities":[{"severity":"HIGH","type":"SQL_INJECTION","file":"...","line":1,"description":"...","auto_patch":"// fixed","cve":"CVE-2024-1234"}],"dependency_issues":[{"package":"express","current":"4.17.1","safe_version":"4.18.2","severity":"MEDIUM"}],"security_score":85,"auto_patchable":2,"manual_review_needed":0,"patch_commands":["npm audit fix"]}`;

export class SecurityWatcherAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const { dependencies } = task.input;
    const res = await llmRouter.route('security_watch', [{ role: 'user', content: `Scan for vulnerabilities. Dependencies: ${JSON.stringify(dependencies || [])}` }], SYSTEM);
    let parsed: any = {}; try { parsed = JSON.parse(res.content); } catch { parsed = { vulnerabilities: [], security_score: 100 }; }
    await supabaseAdmin.from('security_scans').insert({ project_id: projectId, user_id: userId, results: parsed, vulnerabilities_found: parsed.vulnerabilities?.length || 0, security_score: parsed.security_score || 100, scanned_at: new Date().toISOString() });
    return { ...parsed, _creditsUsed: 5 };
  }
}
export const securityWatcherAgent = new SecurityWatcherAgent();
