-- NeuraFix Step 7 — Enterprise Tables
-- Run in Supabase SQL Editor

-- Product Evolution history
CREATE TABLE IF NOT EXISTS public.project_evolutions (
  id              UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id      UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  user_id         UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  feature_prompt  TEXT NOT NULL,
  feature_summary TEXT,
  files_changed   INT DEFAULT 0,
  credits_used    NUMERIC DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.project_evolutions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "evolutions_own" ON public.project_evolutions USING (auth.uid() = user_id);
CREATE INDEX idx_evolutions_project ON public.project_evolutions(project_id, created_at DESC);

-- RAG vector setup (run after enabling pgvector extension)
-- Note: RAG tables are in supabase/migrations/007_rag_vectors.sql

-- Mobile app tracking
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS has_mobile_app  BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS mobile_platform TEXT;

-- Multi-tenant tracking
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS has_multi_tenant BOOLEAN DEFAULT false;
