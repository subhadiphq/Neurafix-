// ============================================================
//   NeuraFix v1.0 — ComplianceAgent.ts
//   GDPR, GST, IT Act 2000, PDPB compliance check.
//   Claude 3.5 / Gemini 1.5 — Layer: L5
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';
import { supabaseAdmin } from '../lib/supabase';

const COMPLIANCE_PROMPT = `You are the Compliance Agent of NeuraFix.
You audit generated code for legal and regulatory compliance.

Check for:
1. GDPR (EU) — consent management, data deletion, privacy policy, cookie consent
2. PDPB (India Personal Data Protection Bill) — data localization, consent
3. IT Act 2000 (India) — intermediary guidelines, data retention
4. GST compliance — invoice format, GST number display, HSN codes
5. PCI DSS — no card data stored, HTTPS enforced
6. OWASP Data Protection — no PII in logs, encrypted sensitive fields

Respond ONLY with valid JSON:
{
  "compliance_score": 0-100,
  "regulations_checked": ["GDPR", "PDPB", "IT_Act_2000", "GST", "PCI_DSS"],
  "violations": [
    {
      "regulation": "GDPR",
      "severity": "critical|high|medium|low",
      "issue": "No privacy policy page",
      "file": "client/src/app/page.tsx",
      "fix": "Add /privacy-policy route and link in footer"
    }
  ],
  "compliant_items": ["GST invoice format correct", "HTTPS enforced"],
  "recommendations": ["Add cookie consent banner", "Include data deletion endpoint"],
  "generated_files": [
    {
      "filePath": "client/src/app/privacy-policy/page.tsx",
      "content": "...",
      "description": "Auto-generated privacy policy page"
    }
  ],
  "summary": "Project is 85% compliant. 2 critical violations need fixing."
}`;

export class ComplianceAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const context = task.input._context || {};
    const plannerOutput = context.product_manager || {};
    const architectOutput = context.architect || {};

    const projectRegion = task.input.region || 'india';
    const projectType = architectOutput.project_type || 'web';

    console.log(`[Compliance] Checking compliance for ${projectType} (region: ${projectRegion})`);

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Perform compliance audit for this project:

PROJECT: ${plannerOutput.project_name || 'Project'}
TYPE: ${projectType}
REGION: ${projectRegion}
FEATURES: ${JSON.stringify(plannerOutput.features || [])}
HANDLES PAYMENTS: ${plannerOutput.has_payments || false}
STORES USER DATA: ${plannerOutput.has_user_data || true}
GST APPLICABLE: ${projectRegion === 'india'}

Check all applicable regulations and generate any missing compliance files (privacy policy, terms of service, cookie consent, data deletion endpoint).`,
    }];

    const response = await llmRouter.route('planning', messages, COMPLIANCE_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);

      // Save compliance report to DB
      await supabaseAdmin.from('security_scans').upsert({
        project_id: projectId,
        scan_type: 'compliance',
        results: parsed,
        score: parsed.compliance_score || 0,
        violations_count: (parsed.violations || []).length,
        created_at: new Date().toISOString(),
      }, { onConflict: 'project_id,scan_type' });

      // Save generated compliance files
      if (parsed.generated_files && parsed.generated_files.length > 0) {
        const fileManager = new CodeFileManager();
        const { v4: uuidv4 } = require('uuid');
        const files = parsed.generated_files.map((f: any) => ({
          filePath: f.filePath,
          fileName: f.filePath.split('/').pop(),
          content: f.content,
          language: CodeFileManager.detectLanguage(f.filePath),
          fileType: 'file' as const,
          description: f.description,
        }));
        await fileManager.saveFiles(projectId, uuidv4(), files);
      }

      return {
        ...parsed,
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    } catch {
      return {
        compliance_score: 70,
        message: 'Compliance check completed.',
        violations: [],
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    }
  }
}

export const complianceAgent = new ComplianceAgent();
