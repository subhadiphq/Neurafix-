// ============================================================
//   NeuraFix v1.0 — DatabaseAgent.ts
//   Supabase PostgreSQL schema, migrations, RLS policies
//   এবং seed data generate করে।
//   GPT-4o use করে — strong structured output.
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../engine/LLMRouter';
import { CodeFileManager, GeneratedFile } from '../engine/CodeFileManager';
import { Task } from '../engine/TaskRunner';
import { v4 as uuidv4 } from 'uuid';

const SYSTEM_PROMPT = `You are the Database Agent of NeuraFix. Generate complete Supabase PostgreSQL schemas.

RULES:
1. Always use UUID primary keys with uuid_generate_v4()
2. Add created_at and updated_at to every table
3. Add Row Level Security (RLS) policies for every table
4. Add proper indexes for frequently queried columns
5. Enable Supabase Realtime on important tables
6. Add foreign key constraints with proper CASCADE rules
7. Include seed data for testing (optional tables)
8. Create helper functions for complex operations

Respond with ONLY valid JSON array of files:
[
  {
    "filePath": "supabase/migrations/001_initial_schema.sql",
    "content": "complete SQL content",
    "description": "what this migration does"
  }
]

Always generate:
- Main schema migration file
- RLS policies file  
- Indexes file
- Seed data file (for demo data)
- Helper functions file`;

export class DatabaseAgent {

  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const analysis   = task.input.analysis || {};
    const context    = task.input._context || {};
    const prd        = context.product_manager || {};
    const arch       = context.architect || {};
    const intentData = context.intent_analyzer || {};

    const userPrompt = this.buildPrompt(analysis, prd, arch, intentData);

    console.log(`[DatabaseAgent] Generating schema for: ${analysis.project_name}`);

    const messages: LLMMessage[] = [
      { role: 'user', content: userPrompt }
    ];

    // Qwen2.5-Coder for DB schema
    const response = await llmRouter.route('database_design', messages, SYSTEM_PROMPT);

    let files: GeneratedFile[] = [];
    try {
      const cleaned = response.content
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      files = parsed.map((f: any) => ({
        filePath: f.filePath || f.path,
        fileName: (f.filePath || f.path).split('/').pop() || 'schema.sql',
        content: f.content || '',
        language: 'sql',
        fileType: 'migration',
      }));
    } catch (e) {
      console.error('[DatabaseAgent] Parse error, using fallback schema');
      files = this.generateFallbackSchema(analysis, prd);
    }

    // Save files
    const agentRunId = uuidv4();
    const fileManager = new CodeFileManager();
    await fileManager.saveFiles(projectId, agentRunId, files);

    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);
    console.log(`[DatabaseAgent] ✅ Generated ${files.length} SQL files, ${creditsUsed} credits`);

    return {
      files_generated: files.length,
      tables_created: this.countTables(files),
      file_list: files.map(f => f.filePath),
      _creditsUsed: creditsUsed,
      _inputTokens: response.inputTokens,
      _outputTokens: response.outputTokens,
      _model: response.model,
    };
  }

  private buildPrompt(analysis: any, prd: any, arch: any, intent: any): string {
    return `Generate complete Supabase PostgreSQL schema for:

PROJECT: ${analysis.project_name}
TYPE: ${analysis.project_type}

FEATURES:
${JSON.stringify(prd.core_features || analysis.features || [], null, 2)}

ARCHITECT'S SCHEMA DESIGN:
${JSON.stringify(arch.database_schema || [], null, 2)}

USER FLOWS (to understand data relationships):
${JSON.stringify(prd.user_flows || [], null, 2)}

SPECIAL REQUIREMENTS:
- Auth needed: ${intent.auth_needed !== false}
- Razorpay payments: ${intent.razorpay_needed || false}
- GST invoices: ${intent.gst_needed || false}
- Multi-tenant: ${analysis.complexity === 'enterprise'}
- Indian users: true (add phone number support)

GENERATE:
1. Complete CREATE TABLE statements
2. RLS policies (users see only their data)
3. Indexes for performance
4. Supabase Realtime enable for live tables
5. Helper functions (deduct_credits pattern)
6. Seed data with 3-5 sample records per table

Make it production-ready for an Indian startup.`;
  }

  private countTables(files: GeneratedFile[]): number {
    const allSQL = files.map(f => f.content).join('\n');
    const matches = allSQL.match(/CREATE TABLE/gi);
    return matches ? matches.length : 0;
  }

  private generateFallbackSchema(analysis: any, prd: any): GeneratedFile[] {
    const projectName = analysis.project_name || 'project';
    const tableName = projectName.toLowerCase().replace(/[^a-z0-9]/g, '_');

    return [
      {
        filePath: 'supabase/migrations/001_initial_schema.sql',
        fileName: '001_initial_schema.sql',
        content: `-- ${projectName} — Initial Database Schema
-- Generated by NeuraFix DatabaseAgent

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- User profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  role TEXT DEFAULT 'user' CHECK (role IN ('user', 'admin', 'moderator')),
  is_active BOOLEAN DEFAULT true,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Main data table
CREATE TABLE IF NOT EXISTS public.${tableName}_items (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'archived')),
  data JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'info',
  is_read BOOLEAN DEFAULT false,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- RLS Policies
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.${tableName}_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_own" ON public.profiles USING (auth.uid() = id);
CREATE POLICY "${tableName}_own" ON public.${tableName}_items USING (auth.uid() = user_id);
CREATE POLICY "notifications_own" ON public.notifications USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX idx_${tableName}_user ON public.${tableName}_items(user_id);
CREATE INDEX idx_${tableName}_status ON public.${tableName}_items(status);
CREATE INDEX idx_notifications_user ON public.notifications(user_id, is_read);

-- Auto update trigger
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER items_updated BEFORE UPDATE ON public.${tableName}_items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Auto profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'avatar_url');
  RETURN NEW;
END; $$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_signup AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.${tableName}_items;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;`,
        language: 'sql',
        fileType: 'migration',
      },
      {
        filePath: 'supabase/migrations/002_seed_data.sql',
        fileName: '002_seed_data.sql',
        content: `-- ${projectName} — Sample Seed Data
-- Run this AFTER 001_initial_schema.sql
-- Note: Replace UUIDs with real user IDs from your auth.users table

-- Sample notification (will auto-create when users sign up)
-- INSERT INTO public.notifications (user_id, title, message, type)
-- VALUES ('your-user-uuid', 'Welcome!', 'Welcome to ${projectName}', 'welcome');

SELECT 'Seed data ready. Add real user UUIDs to populate sample data.' as message;`,
        language: 'sql',
        fileType: 'seed',
      },
    ];
  }
}

export const databaseAgent = new DatabaseAgent();
