-- NeuraFix Step 8 — Team, Gallery, Admin Tables
-- Run in Supabase SQL Editor

-- Workspaces
CREATE TABLE IF NOT EXISTS public.workspaces (
  id         UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  owner_id   UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  slug       TEXT NOT NULL UNIQUE,
  plan       TEXT DEFAULT 'free',
  logo_url   TEXT,
  settings   JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
CREATE POLICY "workspaces_member_view" ON public.workspaces FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.workspace_members wm WHERE wm.workspace_id = id AND wm.user_id = auth.uid()));
CREATE POLICY "workspaces_owner_update" ON public.workspaces FOR UPDATE
  USING (owner_id = auth.uid());

-- Workspace members
CREATE TABLE IF NOT EXISTS public.workspace_members (
  id           UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id      UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  role         TEXT DEFAULT 'member' CHECK (role IN ('owner','admin','member','viewer')),
  joined_at    TIMESTAMPTZ,
  created_at   TIMESTAMPTZ DEFAULT now(),
  UNIQUE(workspace_id, user_id)
);

ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "wm_own" ON public.workspace_members FOR SELECT USING (user_id = auth.uid());

-- Workspace invitations
CREATE TABLE IF NOT EXISTS public.workspace_invites (
  id           UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  email        TEXT NOT NULL,
  role         TEXT DEFAULT 'member',
  token        TEXT DEFAULT encode(gen_random_bytes(32), 'hex'),
  invited_by   UUID REFERENCES public.profiles(id),
  accepted     BOOLEAN DEFAULT false,
  expires_at   TIMESTAMPTZ DEFAULT (now() + INTERVAL '7 days'),
  created_at   TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.workspace_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "invites_own" ON public.workspace_invites FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.workspace_members wm WHERE wm.workspace_id = workspace_id AND wm.user_id = auth.uid() AND wm.role IN ('owner','admin'))
);

-- Add workspace_id to profiles and projects
ALTER TABLE public.profiles  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id);
ALTER TABLE public.profiles  ADD COLUMN IF NOT EXISTS is_admin    BOOLEAN DEFAULT false;
ALTER TABLE public.profiles  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE public.projects  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id);
ALTER TABLE public.projects  ADD COLUMN IF NOT EXISTS is_public   BOOLEAN DEFAULT false;
ALTER TABLE public.projects  ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.projects  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;
ALTER TABLE public.projects  ADD COLUMN IF NOT EXISTS likes_count INT DEFAULT 0;
ALTER TABLE public.projects  ADD COLUMN IF NOT EXISTS views_count INT DEFAULT 0;
ALTER TABLE public.projects  ADD COLUMN IF NOT EXISTS github_repo TEXT;

-- Project likes
CREATE TABLE IF NOT EXISTS public.project_likes (
  id         UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id    UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(project_id, user_id)
);

ALTER TABLE public.project_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "likes_auth" ON public.project_likes USING (auth.uid() IS NOT NULL);

-- Like/view increment functions
CREATE OR REPLACE FUNCTION public.increment_likes(project_id UUID)
RETURNS void LANGUAGE sql AS $$
  UPDATE public.projects SET likes_count = likes_count + 1 WHERE id = project_id;
$$;

CREATE OR REPLACE FUNCTION public.decrement_likes(project_id UUID)
RETURNS void LANGUAGE sql AS $$
  UPDATE public.projects SET likes_count = GREATEST(0, likes_count - 1) WHERE id = project_id;
$$;

CREATE OR REPLACE FUNCTION public.increment_views(project_id UUID)
RETURNS void LANGUAGE sql AS $$
  UPDATE public.projects SET views_count = views_count + 1 WHERE id = project_id;
$$;

-- Gallery index
CREATE INDEX IF NOT EXISTS idx_projects_public  ON public.projects(is_public, likes_count DESC, created_at DESC) WHERE is_public = true;
CREATE INDEX IF NOT EXISTS idx_projects_workspace ON public.projects(workspace_id) WHERE workspace_id IS NOT NULL;
