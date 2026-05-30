// ============================================================
//   NeuraFix v1.0 — CloudFinOpsAgent.ts
//   AWS/GCP/Vercel deployment cost analyze ও optimize করে।
//   Right-size recommendations দেয়।
//   Google Gemini Pro use করে — best for analysis।
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../../engine/LLMRouter';
import { CodeFileManager } from '../../engine/CodeFileManager';
import { supabaseAdmin } from '../../lib/supabase';
import { v4 as uuidv4 } from 'uuid';

const SYSTEM_PROMPT = `You are the Cloud FinOps Agent of NeuraFix. Analyze infrastructure and suggest cost optimizations for Indian startups.

Focus areas:
1. Vercel: optimize function regions, edge caching, build optimization
2. Supabase: query optimization, index suggestions, connection pooling
3. AWS: right-sizing EC2, S3 lifecycle policies, CloudFront CDN
4. General: CDN usage, image optimization, lazy loading

Indian context:
- Prefer ap-south-1 (Mumbai) region for low latency in India
- Consider Supabase free tier limits
- Razorpay webhooks need stable endpoints
- WhatsApp API has rate limits

Respond with ONLY valid JSON:
{
  "current_estimated_cost_inr": number,
  "optimized_cost_inr": number,
  "savings_percent": number,
  "recommendations": [
    {
      "category": "vercel|supabase|aws|general",
      "priority": "high|medium|low",
      "title": "short title",
      "description": "what to do",
      "estimated_savings_inr": number,
      "implementation": "step by step"
    }
  ],
  "config_files": [
    { "filePath": "path", "content": "optimized config" }
  ],
  "summary": "overall assessment"
}`;

export class CloudFinOpsAgent {

  async analyze(params: {
    projectId:    string;
    userId:       string;
    projectName:  string;
    projectType:  string;
    features:     string[];
    currentPlan?: string;
  }): Promise<{ recommendations: any[]; savings_percent: number; creditsUsed: number }> {
    console.log(`[CloudFinOps] Analyzing costs for: ${params.projectName}`);

    const fileManager = new CodeFileManager();
    const files = await fileManager.getFiles(params.projectId);

    // Analyze code for expensive patterns
    const expensivePatterns: string[] = [];
    const allCode = files.map(f => f.content).join('\n');

    if (allCode.includes('select(\'*\')'))         expensivePatterns.push('SELECT * queries detected — add column selection');
    if (allCode.includes('.forEach') && allCode.includes('await'))  expensivePatterns.push('Sequential awaits in loop — parallelize with Promise.all');
    if (allCode.includes('new Date()') && !allCode.includes('cache')) expensivePatterns.push('No caching detected — add Redis/edge caching');
    if (!allCode.includes('Image') && allCode.includes('<img'))     expensivePatterns.push('Using raw <img> tags — switch to next/image for optimization');
    if (files.some(f => f.filePath.includes('api/') && !f.content.includes('rate'))) {
      expensivePatterns.push('Missing rate limiting on some routes — add to prevent abuse costs');
    }

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Analyze cloud costs and suggest optimizations for:

PROJECT: ${params.projectName}
TYPE: ${params.projectType}
FEATURES: ${params.features.join(', ')}
TOTAL FILES: ${files.length}
FRONTEND FILES: ${files.filter(f => f.filePath.startsWith('client/')).length}
BACKEND FILES: ${files.filter(f => f.filePath.startsWith('api/')).length}

CODE ISSUES DETECTED:
${expensivePatterns.map(p => `- ${p}`).join('\n') || 'None detected'}

DEPLOYMENT TARGET: Vercel (frontend) + Vercel/Railway (backend) + Supabase

Generate cost optimization recommendations for an Indian startup.
Assume monthly traffic: 10,000 users, 100,000 API calls.
Provide realistic INR cost estimates.`,
    }];

    const response = await llmRouter.route('documentation', messages, SYSTEM_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    let result: any = { recommendations: [], savings_percent: 15, config_files: [] };
    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      result = JSON.parse(cleaned);
    } catch { /* use defaults */ }

    // Save optimization config files
    if (result.config_files && result.config_files.length > 0) {
      const configFiles = result.config_files.map((f: any) => ({
        filePath: f.filePath,
        fileName: f.filePath.split('/').pop() || 'config.json',
        content:  f.content || '',
        language: CodeFileManager.detectLanguage(f.filePath),
        fileType: 'config' as const,
      }));
      await fileManager.saveFiles(params.projectId, uuidv4(), configFiles);
    }

    // Always generate these optimization files
    await fileManager.saveFiles(params.projectId, uuidv4(), [
      {
        filePath: 'client/next.config.optimized.js',
        fileName: 'next.config.optimized.js',
        content: `/** @type {import('next').NextConfig} */
// Optimized config by NeuraFix CloudFinOpsAgent
const nextConfig = {
  // Image optimization
  images: {
    remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co' }],
    formats: ['image/avif', 'image/webp'],
  },
  // Compression
  compress: true,
  // Production source maps off (saves bandwidth)
  productionBrowserSourceMaps: false,
  // Strict mode
  reactStrictMode: true,
  // SWC minification
  swcMinify: true,
  // Bundle analyzer (run: ANALYZE=true npm run build)
  ...(process.env.ANALYZE === 'true' ? {
    webpack: (config: any) => {
      const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');
      config.plugins.push(new BundleAnalyzerPlugin({ analyzerMode: 'static' }));
      return config;
    }
  } : {}),
};
module.exports = nextConfig;`,
        language: 'javascript',
        fileType: 'config',
      },
      {
        filePath: 'FINOPS_REPORT.md',
        fileName: 'FINOPS_REPORT.md',
        content: `# Cloud FinOps Report
Generated by NeuraFix CloudFinOpsAgent

## Estimated Monthly Costs (10K users)
| Service | Current | Optimized |
|---------|---------|-----------|
| Vercel  | ₹0 (Hobby) | ₹0 |
| Supabase | ₹0 (Free) → ₹1,750 (Pro) | ₹1,750 |
| Total | ~₹1,750/mo | ~₹1,750/mo |

## Recommendations
${(result.recommendations || []).map((r: any) =>
  `### ${r.priority === 'high' ? '🔴' : r.priority === 'medium' ? '🟡' : '🟢'} ${r.title}\n${r.description}\n\n**Savings:** ~₹${r.estimated_savings_inr || 0}/mo`
).join('\n\n')}

## Code Issues Found
${expensivePatterns.map(p => `- ⚠️ ${p}`).join('\n') || '✅ No major issues found'}

## Quick Wins
1. Enable Vercel Edge Caching for API routes returning static data
2. Add \`Cache-Control: s-maxage=60\` headers on GET endpoints  
3. Use Supabase connection pooling (already configured via Supabase JS)
4. Enable Next.js Image optimization for all \`<img>\` tags
5. Deploy API to \`ap-south-1\` region for Indian users
`,
        language: 'markdown',
        fileType: 'documentation',
      },
    ]);

    await supabaseAdmin.from('notifications').insert({
      user_id:  params.userId,
      type:     'info',
      title:    '💰 FinOps Report Ready',
      message:  `${(result.recommendations || []).length} cost optimizations found. Potential savings: ${result.savings_percent || 15}%.`,
      metadata: { project_id: params.projectId },
    });

    return {
      recommendations: result.recommendations || [],
      savings_percent:  result.savings_percent || 15,
      creditsUsed,
    };
  }


  // ── TaskRunner run() wrapper ─────────────────────────────
  async run(task: any, projectId: string, userId: string): Promise<Record<string, any>> {
    const result = await this.analyze({
      projectId,
      userId,
      projectName: task.input.projectName || 'Project',
      projectType: task.input.projectType  || 'fullstack',
      features:    task.input.features     || [],
      currentPlan: task.input.currentPlan,
    });
    return { ...result, _creditsUsed: result.creditsUsed || 8 };
  }
}

export const cloudFinOpsAgent = new CloudFinOpsAgent();
