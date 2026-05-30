-- NeuraFix Migration 002: Projects & Agent Runs
-- Run after 001_profiles.sql

CREATE TABLE IF NOT EXISTS public.projects (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  workspace_id UUID,
  name TEXT NOT NULL,
  description TEXT,
  prompt TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'planning', 'building', 'testing', 'healing', 'deploying', 'completed', 'failed', 'paused')),
  project_type TEXT DEFAULT 'web' CHECK (project_type IN ('web', 'mobile', 'api', 'fullstack', 'cross_platform')),
  tech_stack JSONB DEFAULT '{}',
  folder_structure JSONB DEFAULT '{}',
  generated_files JSONB DEFAULT '[]',
  deployment_url TEXT,
  preview_url TEXT,
  github_repo TEXT,
  credits_used INTEGER DEFAULT 0,
  error_count INTEGER DEFAULT 0,
  heal_count INTEGER DEFAULT 0,
  is_public BOOLEAN DEFAULT false,
  share_token TEXT UNIQUE DEFAULT lower(substring(gen_random_uuid()::text, 1, 12)),
  published_at TIMESTAMPTZ,
  likes_count INT DEFAULT 0,
  views_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "projects_own" ON public.projects FOR ALL USING (user_id = auth.uid());
CREATE POLICY "projects_public_read" ON public.projects FOR SELECT USING (is_public = true);

-- Agent runs (for Supabase Realtime tracking)
CREATE TABLE IF NOT EXISTS public.agent_runs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  agent_name TEXT NOT NULL,
  agent_layer TEXT NOT NULL CHECK (agent_layer IN ('L1','L2','L3','L4','L5','L6','L7','L8')),
  status TEXT DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed', 'retrying', 'skipped')),
  model_used TEXT,
  input_tokens INTEGER DEFAULT 0,
  output_tokens INTEGER DEFAULT 0,
  credits_consumed INTEGER DEFAULT 0,
  retry_count INTEGER DEFAULT 0,
  result JSONB DEFAULT '{}',
  error_message TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agent_runs_own" ON public.agent_runs FOR ALL USING (user_id = auth.uid());

-- Generated files table
CREATE TABLE IF NOT EXISTS public.generated_files (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  agent_run_id UUID REFERENCES public.agent_runs(id) ON DELETE SET NULL,
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  content TEXT,
  language TEXT,
  file_type TEXT DEFAULT 'file',
  size_bytes INTEGER DEFAULT 0,
  version INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.generated_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "files_own" ON public.generated_files FOR ALL
  USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.user_id = auth.uid()));

-- Indexes
CREATE INDEX idx_projects_user_id ON public.projects(user_id);
CREATE INDEX idx_projects_status ON public.projects(status);
CREATE INDEX idx_projects_public ON public.projects(is_public, likes_count DESC, created_at DESC) WHERE is_public = true;
CREATE INDEX idx_agent_runs_project_id ON public.agent_runs(project_id);
CREATE INDEX idx_generated_files_project_id ON public.generated_files(project_id);

-- Enable Realtime for agent_runs (for live dashboard updates)
ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_runs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.projects;
