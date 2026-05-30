// ============================================================
//   NeuraFix v1.0 — gallery.ts route
//   Community project showcase — public + searchable
// ============================================================

import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { supabaseAdmin } from '../lib/supabase';
import { tokenBudget } from '../engine/TokenBudgetManager';

const router = Router();

// GET /api/gallery — public project gallery
router.get('/', async (req, res) => {
  const page     = Number(req.query.page || 1);
  const limit    = 20;
  const rawCat: any = req.query.category; const category = rawCat ? String(Array.isArray(rawCat) ? rawCat[0] : rawCat) : undefined;
  const rawSearch: any = req.query.search; const search = rawSearch ? String(Array.isArray(rawSearch) ? rawSearch[0] : rawSearch) : undefined;
  const sort     = (String(Array.isArray(req.query.sort) ? req.query.sort[0] : req.query.sort ?? '')) || 'recent';

  let query = supabaseAdmin
    .from('projects')
    .select('id, name, description, project_type, preview_url, deployment_url, created_at, likes_count, views_count, profiles(full_name, avatar_url)')
    .eq('is_public', true)
    .not('status', 'eq', 'failed');

  if (category) query = query.eq('project_type', category);
  if (search)   query = query.ilike('name', `%${search}%`);
  if (sort === 'popular') query = query.order('likes_count', { ascending: false });
  else query = query.order('created_at', { ascending: false });

  const { data: projects } = await query.range((page - 1) * limit, page * limit - 1);

  res.json({ projects: projects || [], page });
});

// POST /api/gallery/publish/:id — make project public
router.post('/publish/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const { description } = req.body;

  const { data: project } = await supabaseAdmin
    .from('projects').select('id, user_id, status').eq('id', req.params.id).eq('user_id', req.user!.id).single();

  if (!project) return res.status(404).json({ error: 'Project not found' });
  if (project.status !== 'completed') return res.status(400).json({ error: 'Only completed projects can be published' });

  await supabaseAdmin.from('projects').update({
    is_public:   true,
    description: description || null,
    published_at: new Date().toISOString(),
  }).eq('id', req.params.id);

  // Bonus credits for publishing
  await tokenBudget.addCredits(req.user!.id, 5, 'bonus' as const, 'Published project to gallery (+5 credits)', req.params.id as string);

  res.json({ success: true, message: 'Project published! +5 bonus credits added.' });
});

// POST /api/gallery/like/:id — like a project
router.post('/like/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  // Check not already liked
  const { data: existing } = await supabaseAdmin
    .from('project_likes').select('id').eq('project_id', req.params.id).eq('user_id', req.user!.id).single();

  if (existing) {
    // Unlike
    await supabaseAdmin.from('project_likes').delete().eq('project_id', req.params.id).eq('user_id', req.user!.id);
    await supabaseAdmin.rpc('decrement_likes', { project_id: req.params.id });
    return res.json({ liked: false });
  }

  await supabaseAdmin.from('project_likes').insert({ project_id: req.params.id, user_id: req.user!.id });
  await supabaseAdmin.rpc('increment_likes', { project_id: req.params.id });
  res.json({ liked: true });
});

// POST /api/gallery/view/:id — increment view count
router.post('/view/:id', async (req, res) => {
  await supabaseAdmin.rpc('increment_views', { project_id: req.params.id });
  res.json({ ok: true });
});

export default router;
