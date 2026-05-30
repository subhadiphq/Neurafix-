-- NeuraFix Migration 008: Multi-Tenant Organizations
-- Run after 007_rag_vectors.sql

CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  plan TEXT DEFAULT 'business' CHECK (plan IN ('business', 'enterprise')),
  logo_url TEXT,
  custom_domain TEXT,
  settings JSONB DEFAULT '{}',
  -- Multi-tenant: each org can have its own subdomain
  subdomain TEXT UNIQUE,
  credits_pool INTEGER DEFAULT 5000,
  max_members INTEGER DEFAULT 10,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org_member_view" ON public.organizations FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.org_members om
    WHERE om.org_id = id AND om.user_id = auth.uid()
  ));
CREATE POLICY "org_owner_update" ON public.organizations FOR UPDATE
  USING (owner_id = auth.uid());

-- Organization members with RBAC
CREATE TABLE IF NOT EXISTS public.org_members (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  role TEXT DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  permissions JSONB DEFAULT '{}',
  joined_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(org_id, user_id)
);

ALTER TABLE public.org_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org_members_own" ON public.org_members FOR SELECT
  USING (user_id = auth.uid());

-- Organization invitations
CREATE TABLE IF NOT EXISTS public.org_invitations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
  email TEXT NOT NULL,
  role TEXT DEFAULT 'member',
  token TEXT DEFAULT encode(gen_random_bytes(32), 'hex'),
  invited_by UUID REFERENCES public.profiles(id),
  accepted BOOLEAN DEFAULT false,
  expires_at TIMESTAMPTZ DEFAULT (now() + INTERVAL '7 days'),
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.org_invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org_inv_admin" ON public.org_invitations FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.org_members om
    WHERE om.org_id = org_id
      AND om.user_id = auth.uid()
      AND om.role IN ('owner', 'admin')
  ));

-- Link orgs to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id);
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id);

-- Org project permission check function
CREATE OR REPLACE FUNCTION public.user_can_access_org_project(p_user_id UUID, p_project_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE
  v_org_id UUID;
BEGIN
  SELECT org_id INTO v_org_id FROM public.projects WHERE id = p_project_id;
  IF v_org_id IS NULL THEN
    -- Not an org project — check direct ownership
    RETURN EXISTS (SELECT 1 FROM public.projects WHERE id = p_project_id AND user_id = p_user_id);
  END IF;
  -- Org project — check membership
  RETURN EXISTS (
    SELECT 1 FROM public.org_members
    WHERE org_id = v_org_id AND user_id = p_user_id
  );
END;
$$;

CREATE INDEX idx_org_members_user_id ON public.org_members(user_id);
CREATE INDEX idx_org_members_org_id ON public.org_members(org_id);
