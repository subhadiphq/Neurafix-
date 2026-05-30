-- ============================================================
--   NeuraFix Migration 011: Marketplace (70/30 Split)
--   Template & Agent Marketplace
--   Creator: 70%, NeuraFix Platform: 30%
-- ============================================================

-- ── Marketplace Items ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.marketplace_items (
  id            UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  creator_id    UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  item_type     TEXT NOT NULL CHECK (item_type IN ('template', 'agent', 'workflow')),
  title         TEXT NOT NULL,
  description   TEXT,
  preview_url   TEXT,
  tech_stack    JSONB DEFAULT '{}',
  tags          TEXT[] DEFAULT '{}',
  price_credits INTEGER NOT NULL DEFAULT 10,  -- credits to purchase
  price_inr     DECIMAL(10,2) DEFAULT 0,
  price_usd     DECIMAL(10,2) DEFAULT 0,
  is_free       BOOLEAN DEFAULT false,
  is_published  BOOLEAN DEFAULT false,
  downloads     INTEGER DEFAULT 0,
  rating        DECIMAL(3,2) DEFAULT 0,
  rating_count  INTEGER DEFAULT 0,
  creator_share DECIMAL(5,2) DEFAULT 70.00,   -- 70% to creator
  platform_share DECIMAL(5,2) DEFAULT 30.00, -- 30% to NeuraFix
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- ── Marketplace Transactions (70/30 revenue split) ────────
CREATE TABLE IF NOT EXISTS public.marketplace_transactions (
  id                   UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  item_id              UUID REFERENCES public.marketplace_items(id) ON DELETE SET NULL,
  buyer_id             UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  creator_id           UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount_credits       INTEGER NOT NULL,
  amount_inr           DECIMAL(10,2) DEFAULT 0,
  amount_usd           DECIMAL(10,2) DEFAULT 0,
  creator_payout       DECIMAL(10,2) DEFAULT 0,   -- 70%
  platform_revenue     DECIMAL(10,2) DEFAULT 0,   -- 30%
  payment_method       TEXT CHECK (payment_method IN ('credits', 'inr', 'usd')),
  status               TEXT DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'refunded')),
  created_at           TIMESTAMPTZ DEFAULT now()
);

-- ── Creator Payouts ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.creator_payouts (
  id             UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  creator_id     UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  amount_inr     DECIMAL(10,2) DEFAULT 0,
  amount_usd     DECIMAL(10,2) DEFAULT 0,
  status         TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'paid', 'failed')),
  payout_method  TEXT CHECK (payout_method IN ('bank_transfer', 'upi', 'paypal')),
  payout_details JSONB DEFAULT '{}',
  paid_at        TIMESTAMPTZ,
  created_at     TIMESTAMPTZ DEFAULT now()
);

-- ── Item Reviews ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.marketplace_reviews (
  id         UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  item_id    UUID REFERENCES public.marketplace_items(id) ON DELETE CASCADE NOT NULL,
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review     TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(item_id, reviewer_id)
);

-- ── RLS ───────────────────────────────────────────────────
ALTER TABLE public.marketplace_items         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_transactions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_payouts           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_reviews       ENABLE ROW LEVEL SECURITY;

CREATE POLICY "marketplace_items_public"   ON public.marketplace_items FOR SELECT USING (is_published = true OR creator_id = auth.uid());
CREATE POLICY "marketplace_items_own"      ON public.marketplace_items FOR ALL USING (creator_id = auth.uid());
CREATE POLICY "marketplace_tx_own"         ON public.marketplace_transactions FOR SELECT USING (buyer_id = auth.uid() OR creator_id = auth.uid());
CREATE POLICY "creator_payouts_own"        ON public.creator_payouts FOR SELECT USING (creator_id = auth.uid());
CREATE POLICY "marketplace_reviews_own"    ON public.marketplace_reviews FOR ALL USING (reviewer_id = auth.uid());
CREATE POLICY "marketplace_reviews_public" ON public.marketplace_reviews FOR SELECT USING (true);

-- ── 70/30 Split Function ──────────────────────────────────
CREATE OR REPLACE FUNCTION public.process_marketplace_purchase(
  p_buyer_id    UUID,
  p_item_id     UUID,
  p_payment_method TEXT DEFAULT 'credits'
) RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  v_item          public.marketplace_items%ROWTYPE;
  v_creator_share DECIMAL;
  v_platform_share DECIMAL;
  v_tx_id         UUID;
BEGIN
  SELECT * INTO v_item FROM public.marketplace_items WHERE id = p_item_id AND is_published = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Item not found or not published'; END IF;

  -- Deduct credits from buyer
  PERFORM public.deduct_credits(p_buyer_id, v_item.price_credits, 'Marketplace: ' || v_item.title, NULL, NULL);

  -- Calculate split
  v_creator_share  := v_item.price_credits * 0.70;
  v_platform_share := v_item.price_credits * 0.30;

  -- Add credits to creator (70%)
  UPDATE public.profiles
    SET credits = credits + v_creator_share::INTEGER, updated_at = now()
    WHERE id = v_item.creator_id;

  -- Log transaction
  INSERT INTO public.marketplace_transactions
    (item_id, buyer_id, creator_id, amount_credits, creator_payout, platform_revenue, payment_method)
  VALUES
    (p_item_id, p_buyer_id, v_item.creator_id, v_item.price_credits, v_creator_share, v_platform_share, p_payment_method)
  RETURNING id INTO v_tx_id;

  -- Increment download count
  UPDATE public.marketplace_items SET downloads = downloads + 1 WHERE id = p_item_id;

  RETURN jsonb_build_object(
    'success', true, 'transaction_id', v_tx_id,
    'credits_spent', v_item.price_credits,
    'creator_earned', v_creator_share,
    'platform_earned', v_platform_share
  );
END;
$$;

-- Indexes
CREATE INDEX idx_marketplace_items_type       ON public.marketplace_items(item_type, is_published);
CREATE INDEX idx_marketplace_items_creator_id ON public.marketplace_items(creator_id);
CREATE INDEX idx_marketplace_tx_buyer_id      ON public.marketplace_transactions(buyer_id);
CREATE INDEX idx_marketplace_tx_creator_id    ON public.marketplace_transactions(creator_id);

-- Add auto_recharge columns to profiles
ALTER TABLE public.profiles
  -- auto_recharge columns defined in 012_auto_recharge.sql
