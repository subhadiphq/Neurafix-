// ============================================================
//   NeuraFix v1.0 — BackendAgent.ts
//   সম্পূর্ণ Express.js + TypeScript backend generate করে।
//   Qwen2.5-Coder-32B use করে — best code, lowest cost.
//   Fix #4: generatePackageJson() included
//   Fix #5: Monorepo api/ folder structure
//   Fix #6: Dynamic PORT=0 for sandbox
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager, GeneratedFile } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';
import { supabaseAdmin } from '../lib/supabase';
import { v4 as uuidv4 } from 'uuid';

const SYSTEM_PROMPT = `You are the Backend Agent of NeuraFix. Generate complete, production-ready Express.js + TypeScript backend code.

RULES:
1. Use Express.js + TypeScript strictly
2. Every route must have proper validation (zod)
3. Every route must have auth middleware where needed
4. Use Supabase for database operations
5. Include proper error handling
6. Use dynamic PORT (process.env.PORT || 0) — Fix #6
7. All endpoints must be RESTful
8. Include rate limiting on sensitive routes
9. Razorpay/Stripe integration where payment is needed

Respond with ONLY valid JSON array of files:
[
  {
    "filePath": "api/src/routes/users.ts",
    "content": "complete file content here",
    "description": "what this file does"
  }
]

Always generate:
- src/index.ts (main server)
- src/lib/supabase.ts
- src/middleware/auth.ts
- All route files
- src/types/index.ts`;

export class BackendAgent {

  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const analysis   = task.input.analysis || {};
    const context    = task.input._context || {};
    const prd        = context.product_manager || {};
    const arch       = context.architect || {};
    const intentData = context.intent_analyzer || {};

    const userPrompt = this.buildPrompt(analysis, prd, arch, intentData);

    console.log(`[BackendAgent] Generating API for: ${analysis.project_name}`);

    const messages: LLMMessage[] = [
      { role: 'user', content: userPrompt }
    ];

    // Qwen2.5-Coder for backend — cost-effective + strong code
    const response = await llmRouter.route('backend_code', messages, SYSTEM_PROMPT);

    let files: GeneratedFile[] = [];
    try {
      const cleaned = response.content
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      files = this.normalizeFiles(parsed);
    } catch (e) {
      console.error('[BackendAgent] Parse error, using fallback');
      files = this.generateFallbackFiles(analysis, prd);
    }

    // Fix #4: Auto-generate package.json from imports
    const packageJson = CodeFileManager.generatePackageJson(files, 'backend', analysis.project_name || 'project');
    files.push({
      filePath: 'api/package.json',
      fileName: 'package.json',
      content: packageJson,
      language: 'json',
      fileType: 'config',
    });

    // Add tsconfig
    files.push({
      filePath: 'api/tsconfig.json',
      fileName: 'tsconfig.json',
      content: JSON.stringify({
        compilerOptions: {
          target: 'ES2020', module: 'commonjs', lib: ['ES2020'],
          outDir: './dist', rootDir: './src', strict: true,
          esModuleInterop: true, skipLibCheck: true, resolveJsonModule: true,
        },
        include: ['src/**/*'], exclude: ['node_modules', 'dist']
      }, null, 2),
      language: 'json',
      fileType: 'config',
    });

    // Save to Supabase
    const agentRunId = uuidv4();
    const fileManager = new CodeFileManager();
    await fileManager.saveFiles(projectId, agentRunId, files);

    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);
    console.log(`[BackendAgent] ✅ Generated ${files.length} files, ${creditsUsed} credits`);

    return {
      files_generated: files.length,
      file_list: files.map(f => f.filePath),
      routes_created: files.filter(f => f.filePath.includes('/routes/')).length,
      _creditsUsed: creditsUsed,
      _inputTokens: response.inputTokens,
      _outputTokens: response.outputTokens,
      _model: response.model,
    };
  }

  private buildPrompt(analysis: any, prd: any, arch: any, intent: any): string {
    return `Generate complete Express.js + TypeScript backend for:

PROJECT: ${analysis.project_name}
TYPE: ${analysis.project_type || 'web'}

API ENDPOINTS NEEDED:
${JSON.stringify(prd.api_endpoints || arch.api_design?.routes || [], null, 2)}

FEATURES:
${JSON.stringify(prd.core_features || analysis.features || [], null, 2)}

DATABASE TABLES (Supabase):
${JSON.stringify(arch.database_schema || [], null, 2)}

INTEGRATIONS:
- Razorpay (Indian payments): ${intent.razorpay_needed || false}
- UPI: ${intent.upi_needed || false}
- WhatsApp API: ${intent.whatsapp_needed || false}
- GST: ${intent.gst_needed || false}
- Auth needed: ${intent.auth_needed || true}

IMPORTANT RULES:
1. PORT = process.env.PORT || 0  (dynamic port — Fix for sandbox)
2. Use Supabase client for all DB operations
3. Validate all inputs with zod
4. Add rate limiting on /auth routes
5. Return proper HTTP status codes
6. All async functions must have try/catch

Generate complete, working backend code.`;
  }

  private normalizeFiles(parsed: any[]): GeneratedFile[] {
    return parsed.map(f => {
      // Fix #5: Ensure api/ monorepo path
      const resolvedPath = CodeFileManager.resolveMonorepoPath(f.filePath || f.path, 'backend');
      return {
        filePath: resolvedPath,
        fileName: resolvedPath.split('/').pop() || 'file.ts',
        content: f.content || '',
        language: CodeFileManager.detectLanguage(resolvedPath),
        fileType: resolvedPath.includes('/routes/') ? 'route' :
                  resolvedPath.includes('/middleware/') ? 'middleware' : 'file',
      };
    });
  }

  private generateFallbackFiles(analysis: any, prd: any): GeneratedFile[] {
    const projectName = analysis.project_name || 'Project';
    return [
      {
        filePath: 'api/src/index.ts',
        fileName: 'index.ts',
        content: `import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
dotenv.config();

const app = express();
// Fix #6: Dynamic PORT — sandbox port conflict fix
const PORT = process.env.PORT || 0;

app.use(helmet());
app.use(cors({ origin: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok', project: '${projectName}' }));

const server = app.listen(PORT, () => {
  const actualPort = (server.address() as any)?.port;
  console.log(\`${projectName} API running on port \${actualPort}\`);
});

export default app;`,
        language: 'typescript',
        fileType: 'entry',
      },
      {
        filePath: 'api/src/lib/supabase.ts',
        fileName: 'supabase.ts',
        content: `import { createClient } from '@supabase/supabase-js';
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);`,
        language: 'typescript',
        fileType: 'lib',
      },
    ];
  }
}

export const backendAgent = new BackendAgent();
