// ============================================================
//   NeuraFix v1.0 — chat.ts route
//   Magic Chat-এর conversational AI backend।
//   Build না করলেও user-এর questions answer করে।
//   Share bonus claim route ও এখানে আছে।
// ============================================================

import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { llmRouter, LLMMessage } from '../engine/LLMRouter';
import { shareBonusService, SharePlatform } from '../billing/ShareBonusService';
import { supabaseAdmin } from '../lib/supabase';

const router = Router();

const NEURAFIX_CHAT_SYSTEM = `You are NeuraFix — India's first Autonomous AI Software Factory assistant.

You help users:
1. Plan their software projects (describe features, tech stack, timeline)
2. Understand NeuraFix agents and how they work
3. Answer questions about their generated code
4. Suggest Indian-specific integrations (Razorpay, WhatsApp, GST)
5. Provide pricing advice

You are friendly, concise, and technically accurate.
You speak both English and Hinglish naturally.
You always encourage users to build with NeuraFix.

Keep responses under 200 words unless explaining something technical.`;

// POST /api/chat/message — conversational AI (not build)
router.post('/message', requireAuth, async (req: AuthRequest, res: Response) => {
  const { message, history = [] } = req.body;
  if (!message) return res.status(400).json({ error: 'message required' });

  // Build message history (last 10 turns max)
  const messages: LLMMessage[] = [
    ...history.slice(-10).map((h: any) => ({ role: h.role, content: h.content })),
    { role: 'user', content: message },
  ];

  try {
    // Use fast Groq for chat — cheap + quick
    const response = await llmRouter.route('fast_draft', messages, NEURAFIX_CHAT_SYSTEM);

    res.json({
      reply:         response.content,
      model:         response.model,
      latency_ms:    response.latencyMs,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/chat/share-bonus — claim +10 credits for sharing
router.post('/share-bonus', requireAuth, async (req: AuthRequest, res: Response) => {
  const { project_id, platform } = req.body;

  if (!project_id || !platform) {
    return res.status(400).json({ error: 'project_id and platform required' });
  }

  const result = await shareBonusService.claimShareBonus({
    userId:    req.user!.id,
    projectId: project_id,
    platform:  platform as SharePlatform,
  });

  res.json(result);
});

// GET /api/chat/share-text/:projectId — get pre-written share text
router.get('/share-text/:projectId', requireAuth, async (req: AuthRequest, res: Response) => {
  const { data: project } = await supabaseAdmin
    .from('projects')
    .select('name, preview_url, deployment_url')
    .eq('id',      req.params.projectId)
    .eq('user_id', req.user!.id)
    .single();

  if (!project) return res.status(404).json({ error: 'Project not found' });

  const texts = shareBonusService.generateShareText(
    project.name,
    project.deployment_url || project.preview_url
  );

  res.json({ texts, project_name: project.name });
});

export default router;
