-- ============================================================
--   NeuraFix v1.0 — Complete Database Schema
--   Supabase SQL Editor-এ এই পুরো file paste করে Run করুন
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── TABLE 1: User Profiles ────────────────────────────────
-- Supabase Auth-এর সাথে link করা
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  plan TEXT DEFAULT 'free' CHECK (plan IN ('free', 'starter', 'builder', 'ai_builder', 'business', 'enterprise')),
  credits INTEGER DEFAULT 20,
  total_credits_used INTEGER DEFAULT 0,
  referral_code TEXT UNIQUE DEFAULT upper(substring(gen_random_uuid()::text, 1, 8)),
  referred_by UUID REFERENCES public.profiles(id),
  stripe_customer_id TEXT,
  razorpay_customer_id TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ── TABLE 2: Subscriptions ────────────────────────────────
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  plan TEXT NOT NULL CHECK (plan IN ('starter', 'builder', 'ai_builder', 'business', 'enterprise')),
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'past_due', 'trial')),
  billing_cycle TEXT DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
  currency TEXT DEFAULT 'INR' CHECK (currency IN ('INR', 'USD')),
  amount DECIMAL(10,2) NOT NULL,
  stripe_subscription_id TEXT,
  razorpay_subscription_id TEXT,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  credits_per_month INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ── TABLE 3: Projects ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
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
  credits_used INTEGER DEFAULT 0,
  error_count INTEGER DEFAULT 0,
  heal_count INTEGER DEFAULT 0,
  is_public BOOLEAN DEFAULT false,
  share_token TEXT UNIQUE DEFAULT lower(substring(gen_random_uuid()::text, 1, 12)),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ── TABLE 4: Agent Runs ───────────────────────────────────
-- Real-time agent status tracking (Supabase Realtime)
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
  credits_consumed DECIMAL(10,4) DEFAULT 0,
  retry_count INTEGER DEFAULT 0,
  max_retries INTEGER DEFAULT 5,
  result JSONB DEFAULT '{}',
  error_message TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ── TABLE 5: Generated Files ──────────────────────────────
CREATE TABLE IF NOT EXISTS public.generated_files (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  agent_run_id UUID REFERENCES public.agent_runs(id) ON DELETE SET NULL,
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  content TEXT NOT NULL,
  language TEXT,
  version INTEGER DEFAULT 1,
  is_latest BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ── TABLE 6: Credit Transactions ─────────────────────────
CREATE TABLE IF NOT EXISTS public.credit_transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('earned', 'spent', 'bonus', 'referral', 'share', 'purchase', 'reset', 'refund')),
  amount INTEGER NOT NULL,
  balance_before INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  description TEXT,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  agent_run_id UUID REFERENCES public.agent_runs(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ── TABLE 7: Referrals ────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  referrer_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  referred_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  bonus_credited BOOLEAN DEFAULT false,
  bonus_amount INTEGER DEFAULT 50,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(referrer_id, referred_id)
);

-- ── TABLE 8: Share Events ─────────────────────────────────
CREATE TABLE IF NOT EXISTS public.share_events (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE NOT NULL,
  platform TEXT CHECK (platform IN ('twitter', 'linkedin', 'facebook', 'whatsapp', 'other')),
  bonus_credited BOOLEAN DEFAULT false,
  bonus_amount INTEGER DEFAULT 10,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ── TABLE 9: Payments ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency TEXT DEFAULT 'INR',
  payment_method TEXT CHECK (payment_method IN ('razorpay', 'stripe', 'paypal')),
  payment_id TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed', 'refunded')),
  plan TEXT,
  credits_added INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ── TABLE 10: Notifications ───────────────────────────────
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('build_complete', 'build_failed', 'credits_low', 'heal_triggered', 'payment_success', 'referral_bonus', 'share_bonus')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- ROW LEVEL SECURITY (RLS) — Data Protection
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generated_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.share_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles: নিজের data নিজে দেখতে পারবে
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Projects: নিজের projects দেখবে, public projects সবাই দেখবে
CREATE POLICY "projects_select_own" ON public.projects FOR SELECT USING (auth.uid() = user_id OR is_public = true);
CREATE POLICY "projects_insert_own" ON public.projects FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "projects_update_own" ON public.projects FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "projects_delete_own" ON public.projects FOR DELETE USING (auth.uid() = user_id);

-- Agent Runs: নিজের runs দেখবে
CREATE POLICY "agent_runs_select_own" ON public.agent_runs FOR SELECT USING (auth.uid() = user_id);

-- Generated Files: project owner দেখবে
CREATE POLICY "files_select_own" ON public.generated_files FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.user_id = auth.uid()));

-- Credit Transactions: নিজেরটা দেখবে
CREATE POLICY "credits_select_own" ON public.credit_transactions FOR SELECT USING (auth.uid() = user_id);

-- Notifications: নিজেরটা দেখবে
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);

-- ============================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================

-- নতুন user signup করলে auto profile তৈরি হবে
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Credit deduction with row-level lock (Race Condition Fix #3)
CREATE OR REPLACE FUNCTION public.deduct_credits(
  p_user_id UUID,
  p_amount INTEGER,
  p_description TEXT,
  p_project_id UUID DEFAULT NULL,
  p_agent_run_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
  v_current_credits INTEGER;
  v_new_credits INTEGER;
BEGIN
  -- Row-level lock — একটি transaction শেষ না হওয়া পর্যন্ত অন্যটি wait করবে
  SELECT credits INTO v_current_credits
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF v_current_credits < p_amount THEN
    RETURN FALSE;
  END IF;

  v_new_credits := v_current_credits - p_amount;

  -- Credits update
  UPDATE public.profiles
  SET
    credits = v_new_credits,
    total_credits_used = total_credits_used + p_amount,
    updated_at = now()
  WHERE id = p_user_id;

  -- Transaction log
  INSERT INTO public.credit_transactions
    (user_id, transaction_type, amount, balance_before, balance_after, description, project_id, agent_run_id)
  VALUES
    (p_user_id, 'spent', p_amount, v_current_credits, v_new_credits, p_description, p_project_id, p_agent_run_id);

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Daily credit reset (Cron job দিয়ে call করতে হবে)
-- Credit Decay: Day 1-15 -> 10, Day 16-20 -> 5, Day 21+ -> 0
CREATE OR REPLACE FUNCTION public.reset_free_credits()
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_count INTEGER := 0;
  v_credits INTEGER;
  v_days INTEGER;
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT id, credits, created_at FROM public.profiles
    WHERE plan = 'free' AND is_active = true
  LOOP
    v_days := EXTRACT(DAY FROM now() - rec.created_at)::INTEGER;
    IF v_days <= 15 THEN v_credits := 10;
    ELSIF v_days <= 20 THEN v_credits := 5;
    ELSE v_credits := 0;
    END IF;
    IF v_credits > 0 THEN
      UPDATE public.profiles SET credits = v_credits, updated_at = now() WHERE id = rec.id;
      INSERT INTO public.credit_transactions (user_id, transaction_type, amount, balance_before, balance_after, description)
        VALUES (rec.id, 'reset', v_credits, rec.credits, v_credits,
          'Daily reset Day ' || v_days || ' (' || CASE WHEN v_days <= 15 THEN 'Hook' WHEN v_days <= 20 THEN 'Squeeze' ELSE 'Paywall' END || ')');
      v_count := v_count + 1;
    END IF;
  END LOOP;
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_free_credit_allowance(p_user_id UUID)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE v_days INTEGER;
BEGIN
  SELECT EXTRACT(DAY FROM now() - created_at)::INTEGER INTO v_days FROM public.profiles WHERE id = p_user_id;
  IF v_days <= 15 THEN RETURN 10;
  ELSIF v_days <= 20 THEN RETURN 5;
  ELSE RETURN 0;
  END IF;
END;
$$;

-- updated_at auto update trigger
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER projects_updated_at BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER subscriptions_updated_at BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ============================================================
-- INDEXES (Performance)
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_projects_user_id ON public.projects(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);
CREATE INDEX IF NOT EXISTS idx_agent_runs_project_id ON public.agent_runs(project_id);
CREATE INDEX IF NOT EXISTS idx_agent_runs_status ON public.agent_runs(status);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_user_id ON public.credit_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id, is_read);

-- ============================================================
-- REALTIME (Agent status live update)
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_runs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.projects;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
