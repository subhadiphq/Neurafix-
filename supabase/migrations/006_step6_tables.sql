-- NeuraFix Step 6 — Share Events + Security Reports
-- Run এই file-টি Supabase SQL Editor-এ

-- Share events table (for +10 credits per share)
CREATE TABLE IF NOT EXISTS public.share_events (
  id              UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id         UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  project_id      UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  platform        TEXT NOT NULL,
  bonus_credits   INT DEFAULT 10,
  created_at      TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.share_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "share_events_own" ON public.share_events USING (auth.uid() = user_id);
CREATE INDEX idx_share_events_user_project ON public.share_events(user_id, project_id, created_at);

-- Security scan results table
CREATE TABLE IF NOT EXISTS public.security_scans (
  id               UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id       UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  user_id          UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  security_score   INT DEFAULT 0,
  vulnerabilities  JSONB DEFAULT '[]',
  files_scanned    INT DEFAULT 0,
  critical_fixed   INT DEFAULT 0,
  passed           BOOLEAN DEFAULT false,
  created_at       TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.security_scans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "security_scans_own" ON public.security_scans USING (auth.uid() = user_id);
CREATE INDEX idx_security_scans_project ON public.security_scans(project_id);

-- Add monitoring_setup column to projects
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS monitoring_setup BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS security_score   INT,
  ADD COLUMN IF NOT EXISTS last_health_check TIMESTAMPTZ;

-- Figma imports tracking
CREATE TABLE IF NOT EXISTS public.figma_imports (
  id               UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id       UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  user_id          UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  figma_file_key   TEXT NOT NULL,
  files_generated  INT DEFAULT 0,
  status           TEXT DEFAULT 'processing',
  created_at       TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.figma_imports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "figma_imports_own" ON public.figma_imports USING (auth.uid() = user_id);
