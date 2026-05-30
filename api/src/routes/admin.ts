// ============================================================
//   NeuraFix v1.0 — admin.ts route
//   Platform admin: usage stats, user management, revenue
//   Only accessible to users with admin role in profiles
// ============================================================

import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { supabaseAdmin } from '../lib/supabase';

const router = Router();

// Admin guard middleware
async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  const { data: profile } = await supabaseAdmin
    .from('profiles').select('is_admin').eq('id', req.user!.id).single();
  if (!profile?.is_admin) return res.status(403).json({ error: 'Admin access required' });
  next();
}

// GET /api/admin/stats — platform overview
router.get('/stats', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const [
    { count: totalUsers },
    { count: totalProjects },
    { count: activeToday },
    { data: revenueData },
    { data: planCounts },
  ] = await Promise.all([
    supabaseAdmin.from('profiles').select('*', { count: 'exact', head: true }),
    supabaseAdmin.from('projects').select('*', { count: 'exact', head: true }),
    supabaseAdmin.from('profiles').select('*', { count: 'exact', head: true })
      .gte('last_active_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
    supabaseAdmin.from('payments').select('amount').eq('status', 'success'),
    supabaseAdmin.from('profiles').select('plan').then(({ data }) => ({
      data: (data || []).reduce((acc: Record<string, number>, p) => {
        acc[p.plan] = (acc[p.plan] || 0) + 1; return acc;
      }, {}),
    })),
  ]);

  const totalRevenue = (revenueData || []).reduce((sum, p) => sum + Number(p.amount), 0);

  // Builds per day (last 7 days)
  const { data: buildTrend } = await supabaseAdmin
    .from('projects')
    .select('created_at')
    .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());

  const dailyBuilds: Record<string, number> = {};
  for (const p of buildTrend || []) {
    const day = p.created_at.slice(0, 10);
    dailyBuilds[day] = (dailyBuilds[day] || 0) + 1;
  }

  res.json({
    users:         { total: totalUsers, active_today: activeToday },
    projects:      { total: totalProjects },
    revenue:       { total_inr: totalRevenue, currency: 'INR' },
    plans:         planCounts,
    daily_builds:  dailyBuilds,
  });
});

// GET /api/admin/users — paginated user list
router.get('/users', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const page  = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 25);
  const search = req.query.search as string | undefined;

  let query = supabaseAdmin
    .from('profiles')
    .select('id, full_name, email, plan, credits, is_admin, created_at, last_active_at')
    .order('created_at', { ascending: false })
    .range((page - 1) * limit, page * limit - 1);

  if (search) query = query.ilike('email', `%${search}%`);

  const { data: users, error } = await query;
  res.json({ users: users || [], page, limit });
});

// PATCH /api/admin/users/:id — update user (credits, plan, admin)
router.patch('/users/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const { credits, plan, is_admin } = req.body;
  const updates: Record<string, any> = {};
  if (credits  !== undefined) updates.credits  = credits;
  if (plan     !== undefined) updates.plan     = plan;
  if (is_admin !== undefined) updates.is_admin = is_admin;

  const { data, error } = await supabaseAdmin
    .from('profiles').update(updates).eq('id', req.params.id).select().single();
  if (error) return res.status(500).json({ error: error.message });

  res.json({ success: true, user: data });
});

// GET /api/admin/projects — all projects with agent stats
router.get('/projects', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const page  = Number(req.query.page || 1);
  const limit = 20;

  const { data: projects } = await supabaseAdmin
    .from('projects')
    .select('id, name, status, project_type, credits_used, created_at, profiles(email, full_name)')
    .order('created_at', { ascending: false })
    .range((page - 1) * limit, page * limit - 1);

  res.json({ projects: projects || [], page });
});

// GET /api/admin/revenue — revenue breakdown
router.get('/revenue', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const { data: payments } = await supabaseAdmin
    .from('payments')
    .select('amount, currency, plan, gateway, created_at')
    .eq('status', 'success')
    .order('created_at', { ascending: false })
    .limit(100);

  const byPlan: Record<string, number> = {};
  const byGateway: Record<string, number> = {};
  let total = 0;

  for (const p of payments || []) {
    const amt = Number(p.amount);
    total += amt;
    byPlan[p.plan]       = (byPlan[p.plan] || 0) + amt;
    byGateway[p.gateway] = (byGateway[p.gateway] || 0) + amt;
  }

  res.json({ total, by_plan: byPlan, by_gateway: byGateway, recent: (payments || []).slice(0, 20) });
});

// POST /api/admin/broadcast — send notification to all users
router.post('/broadcast', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const { title, message, type = 'info' } = req.body;
  if (!title || !message) return res.status(400).json({ error: 'title and message required' });

  const { data: users } = await supabaseAdmin.from('profiles').select('id');
  const notifications = (users || []).map(u => ({ user_id: u.id, type, title, message }));

  // Batch insert in chunks of 500
  for (let i = 0; i < notifications.length; i += 500) {
    await supabaseAdmin.from('notifications').insert(notifications.slice(i, i + 500));
  }

  res.json({ success: true, sent_to: notifications.length });
});

export default router;
