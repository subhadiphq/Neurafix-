import { Router } from 'express';
import { requireAuth as requireAuth } from '../middleware/auth';
import { supabaseAdmin } from '../lib/supabase';
const router = Router();

router.get('/', requireAuth, async (req: any, res) => {
  try {
    const { data } = await supabaseAdmin
      .from('notifications')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    res.json({ notifications: data || [] });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

router.patch('/:id/read', requireAuth, async (req: any, res) => {
  try {
    await supabaseAdmin.from('notifications').update({ read: true }).eq('id', req.params.id).eq('user_id', req.user.id);
    res.json({ success: true });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

export default router;
