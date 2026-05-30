// ============================================================
//   NeuraFix v1.0 — FigmaAgent.ts
//   Figma design → সম্পূর্ণ Next.js + Tailwind code।
//   Figma REST API দিয়ে design extract করে।
//   Claude 3.5 Sonnet use করে — best for UI generation।
// ============================================================

import axios from 'axios';
import { llmRouter, LLMMessage, LLMRouter } from '../../engine/LLMRouter';
import { CodeFileManager, GeneratedFile } from '../../engine/CodeFileManager';
import { supabaseAdmin } from '../../lib/supabase';
import { v4 as uuidv4 } from 'uuid';

const SYSTEM_PROMPT = `You are the Figma Agent of NeuraFix. Convert Figma design JSON into pixel-perfect Next.js + Tailwind CSS code.

RULES:
1. Match the design as closely as possible using Tailwind utility classes
2. Make it responsive (mobile-first)
3. Preserve exact colors, spacing, font sizes from the design
4. Extract and reuse repeated patterns as React components
5. Add smooth hover/active states where appropriate
6. Keep accessibility in mind (aria labels, semantic HTML)

Respond with ONLY valid JSON array of files:
[
  {
    "filePath": "client/src/components/HeroSection.tsx",
    "content": "complete component code",
    "description": "Hero section from Figma frame"
  }
]`;

interface FigmaFrame {
  id:       string;
  name:     string;
  type:     string;
  children?: FigmaFrame[];
  fills?:   any[];
  strokes?: any[];
  style?:   Record<string, any>;
  absoluteBoundingBox?: { x: number; y: number; width: number; height: number };
  constraints?: Record<string, any>;
  characters?: string;
}

export class FigmaAgent {

  // Fetch Figma file via API
  async fetchFigmaFile(fileKey: string, accessToken: string): Promise<any> {
    const res = await axios.get(
      `https://api.figma.com/v1/files/${fileKey}`,
      { headers: { 'X-Figma-Token': accessToken } }
    );
    return res.data;
  }

  // Extract relevant design data (simplified for AI)
  private extractDesignData(figmaData: any): Record<string, any> {
    const doc     = figmaData.document;
    const styles  = figmaData.styles  || {};
    const colors: string[] = [];

    // Walk the frame tree
    const frames: any[] = [];
    this.walkFrames(doc, frames, 0);

    // Extract color palette
    this.extractColors(doc, colors);

    return {
      project_name: figmaData.name,
      frames:       frames.slice(0, 8), // Top 8 frames
      color_palette: [...new Set(colors)].slice(0, 20),
      styles_count:  Object.keys(styles).length,
    };
  }

  private walkFrames(node: FigmaFrame, frames: any[], depth: number) {
    if (depth > 3) return;
    if (node.type === 'FRAME' || node.type === 'COMPONENT' || node.type === 'SECTION') {
      frames.push({
        id:   node.id,
        name: node.name,
        type: node.type,
        size: node.absoluteBoundingBox,
        children_count: (node.children || []).length,
        child_names: (node.children || []).map(c => c.name).slice(0, 10),
      });
    }
    for (const child of node.children || []) {
      this.walkFrames(child, frames, depth + 1);
    }
  }

  private extractColors(node: any, colors: string[]) {
    const fills = node.fills || [];
    for (const fill of fills) {
      if (fill.type === 'SOLID' && fill.color) {
        const { r, g, b } = fill.color;
        const hex = '#' + [r, g, b].map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
        colors.push(hex);
      }
    }
    for (const child of node.children || []) this.extractColors(child, colors);
  }

  // Main agent run — called by TaskRunner
  // ── TaskRunner run() wrapper ─────────────────────────────
  async run(task: any, projectId: string, userId: string): Promise<Record<string, any>> {
    const result = await this.process({
      projectId,
      userId,
      figmaFileKey:     task.input.figmaFileKey     || task.input.figma_url || '',
      figmaAccessToken: task.input.figmaAccessToken || process.env.FIGMA_ACCESS_TOKEN || '',
      projectName:      task.input.projectName      || 'Figma Project',
    });
    return { ...result, _creditsUsed: result.creditsUsed || 8 };
  }

  async process(params: {
    projectId: string;
    userId:    string;
    figmaFileKey:    string;
    figmaAccessToken: string;
    projectName:     string;
  }): Promise<{ files_generated: number; pages_created: number; creditsUsed: number }> {
    console.log(`[FigmaAgent] Processing Figma file: ${params.figmaFileKey}`);

    let figmaData: any;
    try {
      figmaData = await this.fetchFigmaFile(params.figmaFileKey, params.figmaAccessToken);
    } catch (err: any) {
      throw new Error(`Figma API error: ${err.response?.data?.err || err.message}`);
    }

    const designData = this.extractDesignData(figmaData);
    console.log(`[FigmaAgent] Extracted ${designData.frames.length} frames, ${designData.color_palette.length} colors`);

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Convert this Figma design to Next.js code:

PROJECT: ${designData.project_name}
FRAMES (pages/sections):
${JSON.stringify(designData.frames, null, 2)}

COLOR PALETTE: ${designData.color_palette.join(', ')}

Generate:
1. A Next.js page for each top-level frame
2. Reusable React components for repeated patterns
3. A tailwind.config.js with the extracted color palette
4. An index page that imports all sections

Use Tailwind CSS classes. Match the design as closely as possible.
Make it responsive (mobile-first). Add smooth transitions.`,
    }];

    const response = await llmRouter.route('frontend_code', messages, SYSTEM_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    let files: GeneratedFile[] = [];
    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed  = JSON.parse(cleaned);
      files = parsed.map((f: any) => {
        const resolvedPath = CodeFileManager.resolveMonorepoPath(f.filePath, 'frontend');
        return {
          filePath: resolvedPath,
          fileName: resolvedPath.split('/').pop() || 'file.tsx',
          content:  f.content || '',
          language: CodeFileManager.detectLanguage(resolvedPath),
          fileType: resolvedPath.includes('/components/') ? 'component' : 'page',
        };
      });
    } catch {
      files = this.generateFallbackFromDesign(designData);
    }

    // Tailwind config with Figma colors
    const colorEntries = designData.color_palette.slice(0, 8).reduce((acc: any, hex: string, i: number) => {
      acc[`figma-${i + 1}`] = hex;
      return acc;
    }, {});

    files.push({
      filePath: 'client/tailwind.figma.js',
      fileName: 'tailwind.figma.js',
      content: `// Auto-generated Figma color palette\n// Merge with tailwind.config.js\nmodule.exports = { theme: { extend: { colors: ${JSON.stringify(colorEntries, null, 2)} } } };`,
      language: 'javascript',
      fileType: 'config',
    });

    const fileManager = new CodeFileManager();
    await fileManager.saveFiles(params.projectId, uuidv4(), files);

    const pages = files.filter(f => f.filePath.includes('/app/') && f.filePath.endsWith('page.tsx')).length;
    const comps = files.filter(f => f.filePath.includes('/components/')).length;

    await supabaseAdmin.from('notifications').insert({
      user_id:  params.userId,
      type:     'build_complete',
      title:    '🎨 Figma → Code Complete!',
      message:  `${files.length} files generated from "${designData.project_name}" (${pages} pages, ${comps} components).`,
      metadata: { project_id: params.projectId, figma_file: params.figmaFileKey },
    });

    console.log(`[FigmaAgent] ✅ ${files.length} files from Figma design`);
    return { files_generated: files.length, pages_created: pages, creditsUsed };
  }

  private generateFallbackFromDesign(designData: any): GeneratedFile[] {
    const frames = designData.frames.filter((f: any) => f.type === 'FRAME').slice(0, 4);
    return frames.map((frame: any) => ({
      filePath: `client/src/app/${frame.name.toLowerCase().replace(/\s+/g, '-')}/page.tsx`,
      fileName: 'page.tsx',
      content: `// Generated from Figma frame: ${frame.name}
// Frame size: ${frame.size?.width}×${frame.size?.height}px
// Children: ${frame.children_count} elements

export default function ${frame.name.replace(/\s+/g, '')}Page() {
  return (
    <section className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-4 py-16">
        <h1 className="text-4xl font-bold text-gray-900">${frame.name}</h1>
        <p className="text-gray-500 mt-4">Generated from Figma — customize as needed</p>
      </div>
    </section>
  );
}`,
      language: 'typescript',
      fileType: 'page',
    }));
  }
}

export const figmaAgent = new FigmaAgent();
