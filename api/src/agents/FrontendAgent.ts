// ============================================================
//   NeuraFix v1.0 — FrontendAgent.ts
//   সম্পূর্ণ Next.js 14 frontend code generate করে।
//   Claude 3.5 Sonnet use করে — best for UI generation.
//   Fix #4: generatePackageJson() included
//   Fix #5: Monorepo client/ folder structure
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager, GeneratedFile } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';
import { supabaseAdmin } from '../lib/supabase';
import { v4 as uuidv4 } from 'uuid';

const SYSTEM_PROMPT = `You are the Frontend Agent of NeuraFix. You generate complete, production-ready Next.js 14 frontend code.

RULES:
1. Use Next.js 14 App Router, TypeScript, Tailwind CSS
2. Every file must be complete and production-ready — no placeholder comments
3. Use Supabase for auth and data fetching
4. Mobile-first responsive design
5. Dark theme with professional UI
6. Include proper error handling and loading states
7. Use lucide-react for icons

Respond with ONLY valid JSON array of files:
[
  {
    "filePath": "client/src/app/page.tsx",
    "content": "complete file content here",
    "description": "what this file does"
  }
]

Always include these files at minimum:
- Layout and global CSS
- All pages listed in the PRD
- Reusable components
- Type definitions
- API client utility`;

export class FrontendAgent {

  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const analysis   = task.input.analysis || {};
    const context    = task.input._context || {};
    const prd        = context.product_manager || {};
    const arch       = context.architect || {};
    const intentData = context.intent_analyzer || {};

    // Build comprehensive prompt
    const userPrompt = this.buildPrompt(analysis, prd, arch, intentData);

    console.log(`[FrontendAgent] Generating UI for: ${analysis.project_name}`);

    const messages: LLMMessage[] = [
      { role: 'user', content: userPrompt }
    ];

    // Use Claude for frontend — best UI generation
    const response = await llmRouter.route('frontend_code', messages, SYSTEM_PROMPT);

    // Parse generated files
    let files: GeneratedFile[] = [];
    try {
      const cleaned = response.content
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      files = this.normalizeFiles(parsed, 'frontend');
    } catch (e) {
      console.error('[FrontendAgent] Parse error, using fallback structure');
      files = this.generateFallbackFiles(analysis, prd);
    }

    // Fix #4: Generate package.json with auto-detected dependencies
    const packageJson = CodeFileManager.generatePackageJson(files, 'frontend', analysis.project_name || 'project');
    files.push({
      filePath: 'client/package.json',
      fileName: 'package.json',
      content: packageJson,
      language: 'json',
      fileType: 'config',
    });

    // Add Next.js config
    files.push({
      filePath: 'client/next.config.js',
      fileName: 'next.config.js',
      content: this.generateNextConfig(),
      language: 'javascript',
      fileType: 'config',
    });

    // Add Tailwind config
    files.push({
      filePath: 'client/tailwind.config.js',
      fileName: 'tailwind.config.js',
      content: this.generateTailwindConfig(),
      language: 'javascript',
      fileType: 'config',
    });

    // Add tsconfig
    files.push({
      filePath: 'client/tsconfig.json',
      fileName: 'tsconfig.json',
      content: this.generateTsConfig(),
      language: 'json',
      fileType: 'config',
    });

    // Save all files to Supabase
    const agentRunId = uuidv4();
    const fileManager = new CodeFileManager();
    await fileManager.saveFiles(projectId, agentRunId, files);

    // Update project with generated file count
    await supabaseAdmin.from('projects').update({
      generated_files: files.map(f => ({ path: f.filePath, type: f.fileType })),
      updated_at: new Date().toISOString(),
    }).eq('id', projectId);

    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    console.log(`[FrontendAgent] ✅ Generated ${files.length} files, ${creditsUsed} credits`);

    return {
      files_generated: files.length,
      file_list: files.map(f => f.filePath),
      pages_created: files.filter(f => f.filePath.includes('/app/') && f.filePath.endsWith('page.tsx')).length,
      components_created: files.filter(f => f.filePath.includes('/components/')).length,
      _creditsUsed: creditsUsed,
      _inputTokens: response.inputTokens,
      _outputTokens: response.outputTokens,
      _model: response.model,
    };
  }

  private buildPrompt(analysis: any, prd: any, arch: any, intent: any): string {
    return `Generate complete Next.js 14 frontend code for this project:

PROJECT: ${analysis.project_name || 'Software Project'}
DESCRIPTION: ${analysis.project_description || ''}
TYPE: ${analysis.project_type || 'web'}

FEATURES TO BUILD:
${JSON.stringify(prd.core_features || analysis.features || [], null, 2)}

PAGES NEEDED:
${JSON.stringify(prd.pages || [], null, 2)}

USER FLOWS:
${JSON.stringify(prd.user_flows || [], null, 2)}

TECH STACK:
- Frontend: Next.js 14, TypeScript, Tailwind CSS
- Auth: Supabase Auth (Google + Email)
- Database: Supabase (PostgreSQL)
- State: Zustand
- Icons: lucide-react
- Forms: react-hook-form + zod validation

INDIAN INTEGRATIONS NEEDED:
- Razorpay: ${intent.razorpay_needed || false}
- UPI: ${intent.upi_needed || false}
- WhatsApp: ${intent.whatsapp_needed || false}

REQUIREMENTS:
1. Dark theme, professional design
2. Mobile-first responsive
3. Full error handling + loading states
4. Supabase integration for all data
5. Indian users in mind (Hindi/English support ready)
6. "Built with NeuraFix" subtle footer badge

Generate ALL pages, components, and utilities needed.`;
  }

  private normalizeFiles(parsed: any[], agentType: 'frontend'): GeneratedFile[] {
    return parsed.map(f => {
      // Fix #5: Ensure monorepo path
      const resolvedPath = CodeFileManager.resolveMonorepoPath(f.filePath || f.path, agentType);
      const fileName = resolvedPath.split('/').pop() || 'file.ts';

      return {
        filePath: resolvedPath,
        fileName,
        content: f.content || '',
        language: CodeFileManager.detectLanguage(resolvedPath),
        fileType: this.detectFileType(resolvedPath),
      };
    });
  }

  private detectFileType(filePath: string): string {
    if (filePath.includes('/components/')) return 'component';
    if (filePath.includes('/app/') && filePath.endsWith('page.tsx')) return 'page';
    if (filePath.includes('/app/') && filePath.endsWith('layout.tsx')) return 'layout';
    if (filePath.includes('/lib/') || filePath.includes('/utils/')) return 'utility';
    if (filePath.includes('/types/')) return 'types';
    if (filePath.endsWith('.json') || filePath.endsWith('.js') && filePath.includes('config')) return 'config';
    return 'file';
  }

  // Fallback: generate basic structure if AI response fails
  private generateFallbackFiles(analysis: any, prd: any): GeneratedFile[] {
    const projectName = analysis.project_name || 'Project';
    return [
      {
        filePath: 'client/src/app/layout.tsx',
        fileName: 'layout.tsx',
        content: `import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: '${projectName}', description: 'Built with NeuraFix' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body className="bg-gray-950 text-white">{children}</body></html>;
}`,
        language: 'typescript',
        fileType: 'layout',
      },
      {
        filePath: 'client/src/app/globals.css',
        fileName: 'globals.css',
        content: '@tailwind base;\n@tailwind components;\n@tailwind utilities;\nbody { background: #030712; }',
        language: 'css',
        fileType: 'style',
      },
      {
        filePath: 'client/src/app/page.tsx',
        fileName: 'page.tsx',
        content: `export default function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-white">${projectName}</h1>
        <p className="text-slate-400 mt-2">Built with NeuraFix</p>
      </div>
    </main>
  );
}`,
        language: 'typescript',
        fileType: 'page',
      },
    ];
  }

  private generateNextConfig(): string {
    return `/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { serverActions: { allowedOrigins: ['localhost:3000'] } },
  images: { remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co' }] },
};
module.exports = nextConfig;`;
  }

  private generateTailwindConfig(): string {
    return `/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: { extend: {} },
  plugins: [],
};`;
  }

  private generateTsConfig(): string {
    return JSON.stringify({
      compilerOptions: {
        target: 'es5', lib: ['dom', 'dom.iterable', 'esnext'],
        allowJs: true, skipLibCheck: true, strict: true, noEmit: true,
        esModuleInterop: true, module: 'esnext', moduleResolution: 'bundler',
        resolveJsonModule: true, isolatedModules: true, jsx: 'preserve',
        incremental: true, plugins: [{ name: 'next' }], paths: { '@/*': ['./src/*'] }
      },
      include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
      exclude: ['node_modules']
    }, null, 2);
  }
}

export const frontendAgent = new FrontendAgent();
