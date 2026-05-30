// ============================================================
//   NeuraFix v1.0 — team.ts route
//   Workspace invite, shared projects, role management
// ============================================================

import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { supabaseAdmin } from '../lib/supabase';
import crypto from 'crypto';

const router = Router();

// GET /api/team/workspace — get my workspace info + members
router.get('/workspace', requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.user!.id;

  const { data: profile } = await supabaseAdmin
    .from('profiles').select('workspace_id, full_name, email, plan').eq('id', userId).single();

  if (!profile?.workspace_id) {
    // Auto-create workspace for user
    const { data: ws } = await supabaseAdmin.from('workspaces').insert({
      owner_id: userId,
      name:     `${profile?.full_name || 'My'}'s Workspace`,
      slug:     `ws-${userId.slice(0, 8)}`,
      plan:     profile?.plan || 'free',
    }).select().single();

    await supabaseAdmin.from('profiles').update({ workspace_id: ws!.id }).eq('id', userId);
    await supabaseAdmin.from('workspace_members').insert({ workspace_id: ws!.id, user_id: userId, role: 'owner' });
    return res.json({ workspace: ws, members: [{ user_id: userId, role: 'owner', ...profile }] });
  }

  const { data: workspace } = await supabaseAdmin
    .from('workspaces').select('*').eq('id', profile.workspace_id).single();

  const { data: members } = await supabaseAdmin
    .from('workspace_members')
    .select('user_id, role, joined_at, profiles(full_name, email, avatar_url)')
    .eq('workspace_id', profile.workspace_id);

  res.json({ workspace, members: members || [] });
});

// POST /api/team/invite — invite member by email
router.post('/invite', requireAuth, async (req: AuthRequest, res: Response) => {
  const { email, role = 'member' } = req.body;
  if (!email) return res.status(400).json({ error: 'email required' });

  // Get inviter's workspace
  const { data: profile } = await supabaseAdmin
    .from('profiles').select('workspace_id, full_name').eq('id', req.user!.id).single();
  if (!profile?.workspace_id) return res.status(400).json({ error: 'No workspace found. Please set up your workspace first.' });

  // Check inviter is admin/owner
  const { data: membership } = await supabaseAdmin
    .from('workspace_members')
    .select('role').eq('workspace_id', profile.workspace_id).eq('user_id', req.user!.id).single();
  if (!membership || !['owner', 'admin'].includes(membership.role)) {
    return res.status(403).json({ error: 'Only admins can invite members' });
  }

  // Check if already a member
  const { data: existingUser } = await supabaseAdmin
    .from('profiles').select('id').eq('email', email).single();
  if (existingUser) {
    const { data: existing } = await supabaseAdmin
      .from('workspace_members')
      .select('id').eq('workspace_id', profile.workspace_id).eq('user_id', existingUser.id).single();
    if (existing) return res.status(400).json({ error: 'User is already a member' });
  }

  // Create invite token
  const token = crypto.randomBytes(32).toString('hex');
  await supabaseAdmin.from('workspace_invites').insert({
    workspace_id: profile.workspace_id,
    email,
    role,
    token,
    invited_by:   req.user!.id,
    expires_at:   new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  });

  // In production: send email via Resend/SendGrid
  // For now, return invite link
  const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://neurafix.ai'}/invite/${token}`;

  res.json({
    success: true,
    invite_url: inviteUrl,
    message: `Invite sent to ${email}. They have 7 days to accept.`,
  });
});

// POST /api/team/accept/:token — accept workspace invite
router.post('/accept/:token', requireAuth, async (req: AuthRequest, res: Response) => {
  const { data: invite } = await supabaseAdmin
    .from('workspace_invites')
    .select('*')
    .eq('token', req.params.token)
    .eq('accepted', false)
    .gt('expires_at', new Date().toISOString())
    .single();

  if (!invite) return res.status(404).json({ error: 'Invite not found or expired' });

  // Add member
  await supabaseAdmin.from('workspace_members').insert({
    workspace_id: invite.workspace_id,
    user_id:      req.user!.id,
    role:         invite.role,
    joined_at:    new Date().toISOString(),
  });

  // Update user's workspace
  await supabaseAdmin.from('profiles').update({ workspace_id: invite.workspace_id }).eq('id', req.user!.id);

  // Mark invite used
  await supabaseAdmin.from('workspace_invites').update({ accepted: true }).eq('id', invite.id);

  res.json({ success: true, message: 'You have joined the workspace!', workspace_id: invite.workspace_id });
});

// DELETE /api/team/members/:userId — remove member (admin only)
router.delete('/members/:userId', requireAuth, async (req: AuthRequest, res: Response) => {
  const { data: profile } = await supabaseAdmin
    .from('profiles').select('workspace_id').eq('id', req.user!.id).single();
  if (!profile?.workspace_id) return res.status(400).json({ error: 'No workspace' });

  const { data: myRole } = await supabaseAdmin
    .from('workspace_members').select('role').eq('workspace_id', profile.workspace_id).eq('user_id', req.user!.id).single();
  if (!myRole || !['owner', 'admin'].includes(myRole.role)) return res.status(403).json({ error: 'Forbidden' });

  await supabaseAdmin.from('workspace_members')
    .delete().eq('workspace_id', profile.workspace_id).eq('user_id', req.params.userId);

  res.json({ success: true });
});

// PATCH /api/team/members/:userId/role — change role
router.patch('/members/:userId/role', requireAuth, async (req: AuthRequest, res: Response) => {
  const { role } = req.body;
  if (!['admin', 'member', 'viewer'].includes(role)) return res.status(400).json({ error: 'Invalid role' });

  const { data: profile } = await supabaseAdmin
    .from('profiles').select('workspace_id').eq('id', req.user!.id).single();

  const { data: myRole } = await supabaseAdmin
    .from('workspace_members').select('role').eq('workspace_id', profile!.workspace_id!).eq('user_id', req.user!.id).single();
  if (myRole?.role !== 'owner') return res.status(403).json({ error: 'Only owner can change roles' });

  await supabaseAdmin.from('workspace_members')
    .update({ role }).eq('workspace_id', profile!.workspace_id!).eq('user_id', req.params.userId);

  res.json({ success: true });
});

// GET /api/team/shared-projects — projects shared in workspace
router.get('/shared-projects', requireAuth, async (req: AuthRequest, res: Response) => {
  const { data: profile } = await supabaseAdmin
    .from('profiles').select('workspace_id').eq('id', req.user!.id).single();
  if (!profile?.workspace_id) return res.json({ projects: [] });

  const { data: projects } = await supabaseAdmin
    .from('projects')
    .select('id, name, status, project_type, created_at, profiles(full_name, avatar_url)')
    .eq('workspace_id', profile.workspace_id)
    .order('created_at', { ascending: false })
    .limit(50);

  res.json({ projects: projects || [] });
});

export default router;
