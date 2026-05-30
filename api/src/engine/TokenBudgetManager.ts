// ============================================================
//   NeuraFix v1.1 — TokenBudgetManager.ts
//   Production Credit Manager
//   Improvements:
//   1. Atomic credit operations
//   2. Safety checks
//   3. Low credit alerts
//   4. Token → Credit calculator
// ============================================================

import { supabaseAdmin } from '../lib/supabase';

export interface CreditCheckResult {
  allowed: boolean;
  currentCredits: number;
  reason?: string;
}

export interface CreditDeductResult {
  success: boolean;
  newBalance: number;
  error?: string;
}

export class TokenBudgetManager {

  // ─────────────────────────────────────────
  // Check if user has enough credits
  // ─────────────────────────────────────────
  async hasCredits(userId: string, required: number): Promise<CreditCheckResult> {

    const { data: profile, error } = await supabaseAdmin
      .from('profiles')
      .select('credits')
      .eq('id', userId)
      .single();

    if (error || !profile) {
      return {
        allowed: false,
        currentCredits: 0,
        reason: 'Profile not found'
      };
    }

    if (profile.credits < required) {
      return {
        allowed: false,
        currentCredits: profile.credits,
        reason: `Need ${required} credits, only ${profile.credits} available`
      };
    }

    return {
      allowed: true,
      currentCredits: profile.credits
    };
  }

  // ─────────────────────────────────────────
  // Deduct credits safely (DB-level lock)
  // ─────────────────────────────────────────
  async deductCredits(
    userId: string,
    amount: number,
    description: string,
    projectId?: string,
    agentRunId?: string
  ): Promise<CreditDeductResult> {

    if (amount <= 0) {
      return { success: false, newBalance: 0, error: 'Invalid credit amount' };
    }

    const { data, error } = await supabaseAdmin.rpc('deduct_credits', {
      p_user_id: userId,
      p_amount: amount,
      p_description: description,
      p_project_id: projectId || null,
      p_agent_run_id: agentRunId || null,
    });

    if (error) {
      console.error('[TokenBudget] Deduct error:', error.message);
      return {
        success: false,
        newBalance: 0,
        error: error.message
      };
    }

    if (!data) {
      return {
        success: false,
        newBalance: 0,
        error: 'Insufficient credits'
      };
    }

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('credits')
      .eq('id', userId)
      .single();

    const newBalance = profile?.credits || 0;

    if (newBalance <= 5) {
      await this.sendLowCreditNotification(userId, newBalance);
    }

    return {
      success: true,
      newBalance
    };
  }

  // ─────────────────────────────────────────
  // Add credits (referral, purchase, bonus)
  // ─────────────────────────────────────────
  async addCredits(
    userId: string,
    amount: number,
    type: 'referral' | 'share' | 'purchase' | 'bonus' | 'reset',
    description: string,
    projectId?: string
  ): Promise<{ success: boolean; newBalance: number }> {

    if (amount <= 0) {
      throw new Error('Credit amount must be positive');
    }

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('credits')
      .eq('id', userId)
      .single();

    const currentCredits = profile?.credits || 0;
    const newCredits = currentCredits + amount;

    await supabaseAdmin
      .from('profiles')
      .update({
        credits: newCredits,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId);

    await supabaseAdmin
      .from('credit_transactions')
      .insert({
        user_id: userId,
        transaction_type: type,
        amount,
        balance_before: currentCredits,
        balance_after: newCredits,
        description,
        project_id: projectId || null,
      });

    return {
      success: true,
      newBalance: newCredits
    };
  }

  // ─────────────────────────────────────────
  // Token → Credit conversion helper
  // ─────────────────────────────────────────
  calculateCreditsFromTokens(inputTokens: number, outputTokens: number): number {

    const totalTokens = inputTokens + outputTokens;

    if (totalTokens < 1000) return 1;
    if (totalTokens < 5000) return 2;
    if (totalTokens < 15000) return 5;

    return Math.ceil(totalTokens / 3000);
  }

  // ─────────────────────────────────────────
  // Low credit notification
  // ─────────────────────────────────────────
  private async sendLowCreditNotification(userId: string, credits: number) {

    await supabaseAdmin.from('notifications').insert({
      user_id: userId,
      type: 'credits_low',
      title: '⚡ Credits Running Low',
      message: `You have only ${credits} credits left. Upgrade your plan or wait for daily reset.`,
      metadata: { credits }
    });
  }

  // ─────────────────────────────────────────
  // Reset free plan credits (daily cron)
  // ─────────────────────────────────────────
  async resetFreeCredits(): Promise<{ updated: number }> {

    const { data, error } = await supabaseAdmin.rpc('reset_free_credits');

    if (error) throw error;

    console.log('[TokenBudget] Free credits reset done');

    return {
      updated: data || 0
    };
  }
}

export const tokenBudget = new TokenBudgetManager();