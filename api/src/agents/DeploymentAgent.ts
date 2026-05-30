// ============================================================
//   NeuraFix v1.0 — DeploymentAgent.ts
//   Build করে, Vercel/AWS-এ deploy করে।
//   Phase 1: Preview deploy URL generate করে।
//   Phase 2+: Live production deploy.
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';
import { supabaseAdmin } from '../lib/supabase';
import { generateDockerConfig } from '../sandbox/SandboxRunner';

const SYSTEM_PROMPT = `You are the Deployment Agent of NeuraFix. Generate deployment configurations.

Respond with ONLY valid JSON:
{
  "platform": "vercel|aws|gcp|render",
  "config_files": [
    {
      "filePath": "vercel.json",
      "content": "complete config content"
    }
  ],
  "env_vars_needed": ["VAR_NAME"],
  "build_command": "npm run build",
  "start_command": "npm start",
  "deployment_steps": ["step1", "step2"],
  "estimated_deploy_time": "2-3 minutes"
}`;

export class DeploymentAgent {

  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const analysis = task.input.analysis || {};
    const context  = task.input._context || {};
    const healResult = context.self_healing || {};

    console.log(`[DeploymentAgent] Preparing deployment for: ${analysis.project_name}`);

    // Get all generated files
    const fileManager = new CodeFileManager();
    const files = await fileManager.getFiles(projectId);

    // Generate deployment configs
    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Generate deployment configuration for:

PROJECT: ${analysis.project_name}
TYPE: ${analysis.project_type || 'web'}
TECH STACK: Next.js 14 (frontend) + Express.js (backend) + Supabase

Files generated: ${files.length}
Frontend files: ${files.filter(f => f.filePath.startsWith('client/')).length}
Backend files: ${files.filter(f => f.filePath.startsWith('api/')).length}

Generate Vercel config for frontend and deployment instructions.`,
    }];

    const response = await llmRouter.route('deployment', messages, SYSTEM_PROMPT);

    let deployConfig: Record<string, any> = {};
    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      deployConfig = JSON.parse(cleaned);
    } catch {
      deployConfig = this.getDefaultDeployConfig(analysis.project_name);
    }

    // Save deployment config files
    const configFiles = (deployConfig.config_files || []).concat([
      {
        filePath: 'docker/Dockerfile',
        content: generateDockerConfig(analysis.project_name || 'project'),
      },
      {
        filePath: 'docker/docker-compose.yml',
        content: this.generateDockerCompose(analysis.project_name || 'project'),
      },
      {
        filePath: '.github/workflows/deploy.yml',
        content: this.generateGithubActions(analysis.project_name || 'project'),
      },
    ]);

    for (const file of configFiles) {
      await fileManager.saveFiles(projectId, projectId, [{
        filePath: file.filePath,
        fileName: file.filePath.split('/').pop() || 'file',
        content: file.content,
        language: CodeFileManager.detectLanguage(file.filePath),
        fileType: 'config',
      }]);
    }

    // Generate preview URL (simulated)
    const previewUrl = `https://preview-${projectId.slice(0, 8)}.neurafix.app`;

    // Update project with deployment info
    await supabaseAdmin.from('projects').update({
      status: 'completed',
      preview_url: previewUrl,
      updated_at: new Date().toISOString(),
    }).eq('id', projectId);

    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);
    console.log(`[DeploymentAgent] ✅ Deployment config ready, preview: ${previewUrl}`);

    return {
      platform: deployConfig.platform || 'vercel',
      preview_url: previewUrl,
      config_files: configFiles.length,
      deployment_steps: deployConfig.deployment_steps || [],
      env_vars_needed: deployConfig.env_vars_needed || [],
      _creditsUsed: creditsUsed,
      _inputTokens: response.inputTokens,
      _outputTokens: response.outputTokens,
      _model: response.model,
    };
  }

  private getDefaultDeployConfig(projectName: string): Record<string, any> {
    return {
      platform: 'vercel',
      config_files: [
        {
          filePath: 'client/vercel.json',
          content: JSON.stringify({
            name: projectName?.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'my-app',
            buildCommand: 'npm run build',
            outputDirectory: '.next',
            installCommand: 'npm install',
            framework: 'nextjs',
            env: { NEXT_PUBLIC_SUPABASE_URL: '@supabase_url', NEXT_PUBLIC_SUPABASE_ANON_KEY: '@supabase_anon_key' }
          }, null, 2),
        }
      ],
      deployment_steps: [
        'Push code to GitHub',
        'Connect GitHub repo to Vercel',
        'Add environment variables in Vercel dashboard',
        'Deploy — automatic!',
      ],
      env_vars_needed: ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY'],
    };
  }

  private generateDockerCompose(projectName: string): string {
    const name = projectName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    return `version: '3.8'
services:
  api:
    build:
      context: ./api
      dockerfile: ../docker/Dockerfile
    container_name: ${name}_api
    ports:
      - "4000:4000"
    environment:
      - NODE_ENV=production
      - PORT=4000
      - NEXT_PUBLIC_SUPABASE_URL=\${NEXT_PUBLIC_SUPABASE_URL}
      - SUPABASE_SERVICE_ROLE_KEY=\${SUPABASE_SERVICE_ROLE_KEY}
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:4000/api/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  client:
    build:
      context: ./client
    container_name: ${name}_client
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - NEXT_PUBLIC_SUPABASE_URL=\${NEXT_PUBLIC_SUPABASE_URL}
      - NEXT_PUBLIC_SUPABASE_ANON_KEY=\${NEXT_PUBLIC_SUPABASE_ANON_KEY}
    depends_on:
      - api
    restart: unless-stopped`;
  }

  private generateGithubActions(projectName: string): string {
    return `name: Deploy ${projectName}

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm install

      - name: Type check (Client)
        run: cd client && npm run type-check

      - name: Type check (API)
        run: cd api && npm run type-check

      - name: Deploy to Vercel (Client)
        uses: amondnet/vercel-action@v25
        with:
          vercel-token: \${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: \${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: \${{ secrets.VERCEL_PROJECT_ID }}
          working-directory: ./client`;
  }
}

export const deploymentAgent = new DeploymentAgent();
