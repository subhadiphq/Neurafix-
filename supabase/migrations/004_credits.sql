-- NeuraFix Migration 004: Credits System
-- Run after 003_billing.sql

-- Credit transactions (full audit trail)
CREATE TABLE IF NOT EXISTS public.credit_transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('deduction', 'referral', 'share', 'purchase', 'bonus', 'reset')),
  amount INTEGER NOT NULL, -- positive = add, negative = deduct
  balance_before INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  description TEXT,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  agent_run_id UUID REFERENCES public.agent_runs(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "credit_tx_own" ON public.credit_transactions FOR SELECT USING (user_id = auth.uid());

-- ── CRITICAL: Race-condition-safe credit deduction ────────
-- Fix #3: SELECT...FOR UPDATE row-level lock
-- This prevents double-deduction when multiple agents run in parallel
CREATE OR REPLACE FUNCTION public.deduct_credits(
  p_user_id UUID,
  p_amount INTEGER,
  p_description TEXT,
  p_project_id UUID DEFAULT NULL,
  p_agent_run_id UUID DEFAULT NULL
) RETURNS BOOLEAN LANGUAGE plpgsql AS $$
DECLARE
  v_current_credits INTEGER;
  v_new_credits INTEGER;
BEGIN
  -- Lock the row to prevent race condition
  SELECT credits INTO v_current_credits
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;  -- Row-level lock

  IF v_current_credits < p_amount THEN
    RETURN FALSE; -- Not enough credits
  END IF;

  v_new_credits := v_current_credits - p_amount;

  -- Deduct
  UPDATE public.profiles
  SET credits = v_new_credits,
      total_credits_used = total_credits_used + p_amount,
      updated_at = now()
  WHERE id = p_user_id;

  -- Log transaction
  INSERT INTO public.credit_transactions (
    user_id, transaction_type, amount,
    balance_before, balance_after, description,
    project_id, agent_run_id
  ) VALUES (
    p_user_id, 'deduction', -p_amount,
    v_current_credits, v_new_credits, p_description,
    p_project_id, p_agent_run_id
  );

  RETURN TRUE;
END;
$$;

-- Daily reset for free plan users
-- ============================================================
-- Credit Decay Logic (3-tier) — v5.0 Plan অনুযায়ী
-- Day 1–15  → 10 credits/day  (The Hook)
-- Day 16–20 → 5 credits/day   (The Squeeze)
-- Day 21+   → 0 credits/day   (The Paywall)
-- ============================================================
CREATE OR REPLACE FUNCTION public.reset_free_credits()
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
  v_count INTEGER := 0;
  v_credits INTEGER;
  v_days INTEGER;
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT id, credits, created_at
    FROM public.profiles
    WHERE plan = 'free' AND is_active = true
  LOOP
    -- Account age in days
    v_days := EXTRACT(DAY FROM now() - rec.created_at)::INTEGER;

    IF v_days <= 15 THEN
      v_credits := 10;   -- The Hook
    ELSIF v_days <= 20 THEN
      v_credits := 5;    -- The Squeeze
    ELSE
      v_credits := 0;    -- The Paywall — no free credits after Day 20
    END IF;

    -- Only update if getting credits today
    IF v_credits > 0 THEN
      UPDATE public.profiles
        SET credits    = v_credits,
            updated_at = now()
        WHERE id = rec.id;

      INSERT INTO public.credit_transactions (
        user_id, transaction_type, amount,
        balance_before, balance_after, description
      ) VALUES (
        rec.id, 'reset', v_credits,
        rec.credits, v_credits,
        'Daily free credit reset (Day ' || v_days || ' — ' ||
          CASE WHEN v_days <= 15 THEN 'Hook'
               WHEN v_days <= 20 THEN 'Squeeze'
               ELSE 'Paywall' END || ')'
      );

      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$;

-- Helper: get current free credit allowance for a user
CREATE OR REPLACE FUNCTION public.get_free_credit_allowance(p_user_id UUID)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
  v_created_at TIMESTAMPTZ;
  v_days INTEGER;
BEGIN
  SELECT created_at INTO v_created_at FROM public.profiles WHERE id = p_user_id;
  v_days := EXTRACT(DAY FROM now() - v_created_at)::INTEGER;
  IF v_days <= 15 THEN RETURN 10;
  ELSIF v_days <= 20 THEN RETURN 5;
  ELSE RETURN 0;
  END IF;
END;
$$;

CREATE INDEX idx_credit_tx_user_id ON public.credit_transactions(user_id, created_at DESC);
