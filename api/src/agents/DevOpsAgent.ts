// ============================================================
//   NeuraFix v1.0 — DevOpsAgent.ts
//   Docker, CI/CD, Kubernetes setup.
//   GPT-4o / DeepSeek — Layer: L3
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager, GeneratedFile } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';
import { v4 as uuidv4 } from 'uuid';

const DEVOPS_PROMPT = `You are the DevOps Agent of NeuraFix.
You generate Docker, CI/CD, and Kubernetes configurations.

Generate production-ready DevOps files:
1. Dockerfile (multi-stage build, non-root user, health check)
2. docker-compose.yml (full stack: app + db + redis + monitoring)
3. .github/workflows/deploy.yml (CI/CD: test → build → deploy)
4. kubernetes/ (deployment.yaml, service.yaml, ingress.yaml) — Enterprise only
5. .dockerignore
6. nginx.conf (if frontend static)

Respond ONLY with valid JSON:
{
  "files": [
    {
      "filePath": "Dockerfile",
      "content": "complete dockerfile content",
      "description": "Multi-stage production Docker build"
    }
  ],
  "deployment_platforms": ["vercel", "aws", "railway"],
  "estimated_monthly_cost": "$20-50",
  "summary": "Generated Docker + CI/CD pipeline for Node.js + Next.js stack"
}`;

export class DevOpsAgent {
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const context = task.input._context || {};
    const architectOutput = context.architect || {};
    const plannerOutput = context.product_manager || {};

    const deploymentPlan = task.input.deployment_plan ||
      architectOutput.deployment || 'vercel+railway';
    const includeK8s = task.input.include_k8s || false;

    console.log(`[DevOps] Generating configs for: ${deploymentPlan}`);

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Generate DevOps configuration files:

PROJECT: ${plannerOutput.project_name || 'NeuraFix App'}
STACK: ${JSON.stringify(architectOutput.tech_stack || {})}
DEPLOYMENT TARGET: ${deploymentPlan}
INCLUDE KUBERNETES: ${includeK8s}
DATABASE: ${architectOutput.database || 'supabase'}
EXPECTED TRAFFIC: ${plannerOutput.expected_traffic || 'medium'}

Generate Dockerfile, docker-compose.yml, GitHub Actions CI/CD workflow.
${includeK8s ? 'Also include Kubernetes manifests.' : ''}
Use NODE_ENV=production, non-root user, health checks.`,
    }];

    const response = await llmRouter.route('deployment', messages, DEVOPS_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleaned);

      if (parsed.files && parsed.files.length > 0) {
        const fileManager = new CodeFileManager();
        const agentRunId = uuidv4();
        const generatedFiles: GeneratedFile[] = parsed.files.map((f: any) => ({
          filePath: f.filePath,
          fileName: f.filePath.split('/').pop() || 'config',
          content: f.content,
          language: CodeFileManager.detectLanguage(f.filePath),
          fileType: 'config' as const,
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
        message: 'DevOps configuration generated.',
        _creditsUsed: creditsUsed,
        _inputTokens: response.inputTokens,
        _outputTokens: response.outputTokens,
      };
    }
  }
}

export const devOpsAgent = new DevOpsAgent();
