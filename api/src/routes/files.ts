// ============================================================
//   NeuraFix v1.0 — files.ts route
//   Generated files view and download করার API
// ============================================================

import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { supabaseAdmin } from '../lib/supabase';

const router = Router();

// GET /api/files/:projectId — list all files
router.get('/:projectId', requireAuth, async (req: AuthRequest, res: Response) => {
  // Verify ownership
  const { data: project } = await supabaseAdmin
    .from('projects')
    .select('id, name, user_id')
    .eq('id', req.params.projectId)
    .eq('user_id', req.user!.id)
    .single();

  if (!project) return res.status(404).json({ error: 'Project not found' });

  const { data: files } = await supabaseAdmin
    .from('generated_files')
    .select('file_path, file_name, file_type, language, created_at')
    .eq('project_id', req.params.projectId)
    .eq('is_latest', true)
    .order('file_path');

  // Group by directory
  const tree: Record<string, any[]> = {};
  for (const file of files || []) {
    const dir = file.file_path.split('/').slice(0, -1).join('/') || '/';
    if (!tree[dir]) tree[dir] = [];
    tree[dir].push(file);
  }

  res.json({ files: files || [], tree, total: files?.length || 0 });
});

// GET /api/files/:projectId/content?path=filepath
router.get('/:projectId/content', requireAuth, async (req: AuthRequest, res: Response) => {
  const filePath = req.query.path as string;
  if (!filePath) return res.status(400).json({ error: 'path query param required' });

  const { data: project } = await supabaseAdmin
    .from('projects').select('id').eq('id', req.params.projectId).eq('user_id', req.user!.id).single();
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const { data: file } = await supabaseAdmin
    .from('generated_files')
    .select('*')
    .eq('project_id', req.params.projectId)
    .eq('file_path', filePath)
    .eq('is_latest', true)
    .single();

  if (!file) return res.status(404).json({ error: 'File not found' });
  res.json({ file });
});

export default router;
