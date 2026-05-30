-- NeuraFix Migration 012: Auto-Recharge & Referral Tables

-- Auto-recharge log
CREATE TABLE IF NOT EXISTS public.auto_recharge_logs (
  id            UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id       UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  credits_added INTEGER DEFAULT 0,
  amount        DECIMAL(10,2) NOT NULL,
  currency      TEXT DEFAULT 'INR',
  status        TEXT DEFAULT 'success' CHECK (status IN ('success', 'failed')),
  error         TEXT,
  created_at    TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.auto_recharge_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auto_recharge_own" ON public.auto_recharge_logs FOR SELECT USING (user_id = auth.uid());

-- Ensure profiles has auto_recharge columns
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS auto_recharge_enabled   BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_recharge_threshold INTEGER DEFAULT 50,
  ADD COLUMN IF NOT EXISTS currency                TEXT DEFAULT 'INR' CHECK (currency IN ('INR', 'USD'));

-- Referral stats view
CREATE OR REPLACE VIEW public.referral_stats AS
SELECT
  r.id            AS referrer_id,
  r.referral_code,
  COUNT(u.id)     AS total_referred,
  SUM(CASE WHEN u.plan != 'free' THEN 1 ELSE 0 END) AS paid_referrals,
  COALESCE(SUM(ct.amount), 0) AS total_credits_earned
FROM public.profiles r
LEFT JOIN public.profiles u  ON u.referred_by = r.id
LEFT JOIN public.credit_transactions ct ON ct.user_id = r.id AND ct.transaction_type = 'referral'
GROUP BY r.id, r.referral_code;

CREATE INDEX IF NOT EXISTS idx_auto_recharge_user_id ON public.auto_recharge_logs(user_id, created_at DESC);
