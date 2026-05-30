// ============================================================
//   NeuraFix v1.0 — MarketplaceService.ts
//   Template & Agent Marketplace — 70/30 Revenue Split
//   Creator: 70% | NeuraFix Platform: 30%
// ============================================================

import { supabaseAdmin } from '../lib/supabase';

export interface MarketplaceItem {
  id:            string;
  creator_id:    string;
  item_type:     'template' | 'agent' | 'workflow';
  title:         string;
  description:   string;
  preview_url?:  string;
  tech_stack:    Record<string, any>;
  tags:          string[];
  price_credits: number;
  is_free:       boolean;
  downloads:     number;
  rating:        number;
}

export class MarketplaceService {

  // ── Publish a new item ────────────────────────────────────
  async publishItem(creatorId: string, item: Partial<MarketplaceItem>): Promise<MarketplaceItem> {
    const { data, error } = await supabaseAdmin
      .from('marketplace_items')
      .insert({
        creator_id:    creatorId,
        item_type:     item.item_type || 'template',
        title:         item.title,
        description:   item.description,
        tech_stack:    item.tech_stack || {},
        tags:          item.tags || [],
        price_credits: item.price_credits || 10,
        is_free:       item.is_free || false,
        is_published:  true,
        creator_share: 70,
        platform_share: 30,
      })
      .select().single();

    if (error) throw new Error(error.message);
    return data;
  }

  // ── Browse marketplace ────────────────────────────────────
  async browse(params: {
    type?: 'template' | 'agent' | 'workflow';
    tags?: string[];
    sortBy?: 'downloads' | 'rating' | 'newest';
    page?: number;
    limit?: number;
  }): Promise<{ items: MarketplaceItem[]; total: number }> {
    let query = supabaseAdmin
      .from('marketplace_items')
      .select('*, profiles(full_name, avatar_url)', { count: 'exact' })
      .eq('is_published', true);

    if (params.type)   query = query.eq('item_type', params.type);
    if (params.tags?.length) query = query.overlaps('tags', params.tags);

    const sortMap = { downloads: 'downloads', rating: 'rating', newest: 'created_at' };
    query = query.order(sortMap[params.sortBy || 'downloads'] || 'downloads', { ascending: false });

    const limit = params.limit || 20;
    const page  = params.page  || 0;
    query = query.range(page * limit, (page + 1) * limit - 1);

    const { data, count, error } = await query;
    if (error) throw new Error(error.message);

    return { items: data || [], total: count || 0 };
  }

  // ── Purchase item (70/30 split via DB function) ────────────
  async purchaseItem(buyerId: string, itemId: string): Promise<{
    success: boolean;
    credits_spent: number;
    creator_earned: number;
    platform_earned: number;
  }> {
    const { data, error } = await supabaseAdmin.rpc('process_marketplace_purchase', {
      p_buyer_id:       buyerId,
      p_item_id:        itemId,
      p_payment_method: 'credits',
    });

    if (error) throw new Error(error.message);
    return data;
  }

  // ── Creator earnings summary ──────────────────────────────
  async getCreatorEarnings(creatorId: string): Promise<{
    total_sales:    number;
    total_earned:   number;
    pending_payout: number;
    items:          Array<{ title: string; downloads: number; earned: number }>;
  }> {
    const { data: items } = await supabaseAdmin
      .from('marketplace_items')
      .select('id, title, downloads')
      .eq('creator_id', creatorId);

    const { data: transactions } = await supabaseAdmin
      .from('marketplace_transactions')
      .select('item_id, creator_payout')
      .eq('creator_id', creatorId)
      .eq('status', 'completed');

    const totalEarned = transactions?.reduce((sum, t) => sum + Number(t.creator_payout), 0) || 0;

    return {
      total_sales:    transactions?.length || 0,
      total_earned:   totalEarned,
      pending_payout: totalEarned * 0.5, // example: 50% pending
      items: (items || []).map(item => ({
        title:     item.title,
        downloads: item.downloads,
        earned:    transactions?.filter(t => t.item_id === item.id)
                               .reduce((s, t) => s + Number(t.creator_payout), 0) || 0,
      })),
    };
  }

  // ── Submit review ─────────────────────────────────────────
  async submitReview(reviewerId: string, itemId: string, rating: number, review: string): Promise<void> {
    await supabaseAdmin.from('marketplace_reviews').upsert({
      item_id:     itemId,
      reviewer_id: reviewerId,
      rating,
      review,
    });

    // Update item average rating
    const { data: reviews } = await supabaseAdmin
      .from('marketplace_reviews').select('rating').eq('item_id', itemId);

    if (reviews?.length) {
      const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
      await supabaseAdmin.from('marketplace_items')
        .update({ rating: Math.round(avg * 100) / 100, rating_count: reviews.length })
        .eq('id', itemId);
    }
  }
}

export const marketplaceService = new MarketplaceService();
