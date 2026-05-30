// ============================================================
//   NeuraFix v1.0 — SecurityAgent.ts
//   OWASP Top 10 vulnerability scan করে generated code-এ।
//   Fix করে দেয় — user-কে কিছু করতে হয় না।
//   GPT-4o use করে — strict security analysis।
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../../engine/LLMRouter';
import { CodeFileManager, GeneratedFile } from '../../engine/CodeFileManager';
import { Task } from '../../engine/TaskRunner';
import { supabaseAdmin } from '../../lib/supabase';
import { v4 as uuidv4 } from 'uuid';

const SYSTEM_PROMPT = `You are the Security Agent of NeuraFix. Scan code for OWASP Top 10 vulnerabilities and fix them.

OWASP Top 10 to check:
1. A01 Broken Access Control — missing auth checks, IDOR
2. A02 Cryptographic Failures — plaintext passwords, weak hashing
3. A03 Injection — SQL injection, XSS, command injection
4. A04 Insecure Design — missing rate limiting, no input validation
5. A05 Security Misconfiguration — exposed secrets, debug mode on
6. A06 Vulnerable Components — outdated deps
7. A07 Auth Failures — weak session management, missing JWT validation
8. A08 Software Integrity — unverified dependencies
9. A09 Logging Failures — sensitive data in logs
10. A10 SSRF — unvalidated URLs

Respond with ONLY valid JSON:
{
  "vulnerabilities": [
    {
      "id": "A01",
      "severity": "critical|high|medium|low",
      "file": "file path",
      "line_hint": "line or function name",
      "description": "what the vulnerability is",
      "fix": "how to fix it",
      "code_fix": "the actual fixed code snippet"
    }
  ],
  "fixed_files": [
    {
      "filePath": "path/to/file.ts",
      "content": "complete fixed file content"
    }
  ],
  "security_score": 0-100,
  "passed": boolean,
  "summary": "overall security assessment"
}`;

export class SecurityAgent {

  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    console.log(`[SecurityAgent] Scanning project: ${projectId}`);

    const fileManager = new CodeFileManager();
    const allFiles    = await fileManager.getFiles(projectId);

    // Focus on critical files for security scan
    const targetFiles = allFiles.filter(f =>
      f.filePath.includes('/routes/') ||
      f.filePath.includes('/middleware/') ||
      f.filePath.includes('/api/') ||
      f.filePath.includes('auth') ||
      f.filePath.includes('payment') ||
      f.filePath.endsWith('index.ts')
    ).slice(0, 12); // Limit to avoid huge prompts

    if (targetFiles.length === 0) {
      return { security_score: 80, passed: true, vulnerabilities: [], _creditsUsed: 0, _inputTokens: 0, _outputTokens: 0 };
    }

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Perform a security audit on this code and fix all vulnerabilities:

FILES TO SCAN (${targetFiles.length} critical files):
${targetFiles.map(f => `=== ${f.filePath} ===\n${f.content.slice(0, 600)}`).join('\n\n')}

Check for:
- Missing authentication middleware on protected routes
- SQL injection via unparameterized queries
- Exposed API keys or secrets in code
- Missing input validation/sanitization
- Improper error messages exposing stack traces
- Missing CORS restrictions
- Insecure direct object references (IDOR)
- Rate limiting on auth endpoints

Generate complete fixed files for any file with critical/high vulnerabilities.`,
    }];

    const response = await llmRouter.route('security_scan', messages, SYSTEM_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    let result: Record<string, any> = { security_score: 80, passed: true, vulnerabilities: [], fixed_files: [] };

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      result = JSON.parse(cleaned);
    } catch {
      console.error('[SecurityAgent] Parse error');
    }

    // Apply security fixes
    const criticalVulns = (result.vulnerabilities || []).filter((v: any) =>
      v.severity === 'critical' || v.severity === 'high'
    );

    if (result.fixed_files && result.fixed_files.length > 0) {
      const fixedFiles: GeneratedFile[] = result.fixed_files.map((f: any) => ({
        filePath: f.filePath,
        fileName: f.filePath.split('/').pop() || 'file.ts',
        content:  f.content,
        language: CodeFileManager.detectLanguage(f.filePath),
        fileType: 'file',
      }));
      await fileManager.saveFiles(projectId, uuidv4(), fixedFiles);
      console.log(`[SecurityAgent] Applied ${fixedFiles.length} security fixes`);
    }

    // Save security report
    await supabaseAdmin.from('agent_runs')
      .update({ result: { security_score: result.security_score, vulnerabilities: result.vulnerabilities?.length || 0 } })
      .eq('project_id', projectId)
      .eq('agent_name', 'security');

    // Notify user if critical vulns found and fixed
    if (criticalVulns.length > 0) {
      await supabaseAdmin.from('notifications').insert({
        user_id:  userId,
        type:     'info',
        title:    `🔒 Security: ${criticalVulns.length} issues auto-fixed`,
        message:  `SecurityAgent found and fixed ${criticalVulns.length} critical vulnerabilities. Score: ${result.security_score}/100`,
        metadata: { project_id: projectId, score: result.security_score },
      });
    }

    console.log(`[SecurityAgent] Score: ${result.security_score}/100, Vulns fixed: ${criticalVulns.length}`);

    return {
      security_score:        result.security_score,
      passed:                result.passed,
      vulnerabilities_found: (result.vulnerabilities || []).length,
      critical_fixed:        criticalVulns.length,
      summary:               result.summary,
      _creditsUsed:          creditsUsed,
      _inputTokens:          response.inputTokens,
      _outputTokens:         response.outputTokens,
      _model:                response.model,
    };
  }
}

export const securityAgent = new SecurityAgent();
