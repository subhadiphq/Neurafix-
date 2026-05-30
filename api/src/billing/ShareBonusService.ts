// ============================================================
//   NeuraFix v1.0 — ShareBonusService.ts
//   Project share করলে +10 credits।
//   একই project-এ দিনে একবারই পাবে।
//   Viral growth mechanic।
// ============================================================

import { supabaseAdmin } from '../lib/supabase';
import { tokenBudget } from '../engine/TokenBudgetManager';

export type SharePlatform = 'twitter' | 'linkedin' | 'facebook' | 'whatsapp' | 'telegram' | 'copy_link';
const BONUS_CREDITS = 10;

export class ShareBonusService {

  async claimShareBonus(params: {
    userId:    string;
    projectId: string;
    platform:  SharePlatform;
  }): Promise<{ success: boolean; credits?: number; message: string }> {
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    // Check if already claimed today for this project
    const { data: existing } = await supabaseAdmin
      .from('share_events')
      .select('id')
      .eq('user_id',    params.userId)
      .eq('project_id', params.projectId)
      .gte('created_at', `${today}T00:00:00.000Z`)
      .single();

    if (existing) {
      return { success: false, message: 'Share bonus already claimed today for this project. Come back tomorrow!' };
    }

    // Verify project belongs to user
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('id, name')
      .eq('id',      params.projectId)
      .eq('user_id', params.userId)
      .single();

    if (!project) {
      return { success: false, message: 'Project not found' };
    }

    // Record share event
    await supabaseAdmin.from('share_events').insert({
      user_id:    params.userId,
      project_id: params.projectId,
      platform:   params.platform,
      bonus_credits: BONUS_CREDITS,
    });

    // Add credits
    const result = await tokenBudget.addCredits(
      params.userId,
      BONUS_CREDITS,
      'share',
      `+${BONUS_CREDITS} credits for sharing "${project.name}" on ${params.platform}`,
      params.projectId
    );

    // Notification
    await supabaseAdmin.from('notifications').insert({
      user_id:  params.userId,
      type:     'share_bonus',
      title:    `📢 +${BONUS_CREDITS} Credits Earned!`,
      message:  `Thanks for sharing "${project.name}" on ${params.platform}!`,
      metadata: { project_id: params.projectId, platform: params.platform, credits: BONUS_CREDITS },
    });

    return {
      success: true,
      credits: result.newBalance,
      message: `+${BONUS_CREDITS} credits added for sharing on ${params.platform}!`,
    };
  }

  // Generate shareable text for each platform
  generateShareText(projectName: string, previewUrl?: string): Record<SharePlatform, string> {
    const url  = previewUrl || 'https://neurafix.ai';
    const base = `I just built "${projectName}" using NeuraFix — India's AI Software Factory! It wrote all the frontend, backend & database code automatically. 🚀`;

    return {
      twitter:   `${base}\n\nTry it free: ${url}\n\n#NeuraFix #IndianStartup #AIBuilds #MadeInIndia`,
      linkedin:  `${base}\n\nNeuraFix uses 25 AI agents that work in parallel — building full-stack apps in minutes.\n\nCheck it out: ${url}`,
      facebook:  `${base}\n\n${url}`,
      whatsapp:  `${base} Check it out: ${url}`,
      telegram:  `${base}\n${url}`,
      copy_link: url,
    };
  }
}

export const shareBonusService = new ShareBonusService();
