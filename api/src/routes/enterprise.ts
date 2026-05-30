// ============================================================
//   NeuraFix v1.0 — enterprise.ts route
//   RAG, Product Evolution, Multi-tenant, Mobile
// ============================================================

import { Router, Response } from 'express';
import { requireAuth, checkPlanLimits, AuthRequest } from '../middleware/auth';
import { ragBuilderAgent }       from '../agents/enterprise/RAGBuilderAgent';
import { productEvolutionAgent } from '../agents/enterprise/ProductEvolutionAgent';
import { multiTenantAgent }      from '../agents/enterprise/MultiTenantAgent';
import { tokenBudget }           from '../engine/TokenBudgetManager';
import { supabaseAdmin }         from '../lib/supabase';

const router = Router();

// ── POST /api/enterprise/rag ──────────────────────────────
// Add RAG knowledge base to a project
router.post('/rag', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { project_id, use_case, data_source = 'documents' } = req.body;
  if (!project_id || !use_case) {
    return res.status(400).json({ error: 'project_id and use_case required' });
  }

  const check = await tokenBudget.hasCredits(req.user!.id, 8);
  if (!check.allowed) return res.status(402).json({ error: check.reason });

  const { data: project } = await supabaseAdmin
    .from('projects').select('name, features').eq('id', project_id).eq('user_id', req.user!.id).single();
  if (!project) return res.status(404).json({ error: 'Project not found' });

  res.json({ success: true, message: 'RAG system is being built. Check project files in ~1 minute.' });

  // FIX BUG-3: wrap in proper Task object matching run(task, projectId, userId)
  ragBuilderAgent.run(
    { id: 'rag-'+Date.now(), agentName: 'rag_builder', phase: 'development', priority: 1,
      input: { projectName: project.name, dataSource: data_source, useCase: use_case, features: project.features || [], projectType: 'customer-support' } },
    project_id, req.user!.id
  ).then(r => tokenBudget.deductCredits(req.user!.id, Math.max(r._creditsUsed || 15, 8),
    `RAG system: ${r.files_generated} files`, project_id))
   .catch(console.error);
});

// ── POST /api/enterprise/evolve ───────────────────────────
// Add a feature to existing project
router.post('/evolve', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { project_id, feature_prompt } = req.body;
  if (!project_id || !feature_prompt) {
    return res.status(400).json({ error: 'project_id and feature_prompt required' });
  }
  if (feature_prompt.length < 5) {
    return res.status(400).json({ error: 'feature_prompt is too short' });
  }

  const check = await tokenBudget.hasCredits(req.user!.id, 5);
  if (!check.allowed) return res.status(402).json({ error: check.reason });

  const { data: project } = await supabaseAdmin
    .from('projects').select('name').eq('id', project_id).eq('user_id', req.user!.id).single();
  if (!project) return res.status(404).json({ error: 'Project not found' });

  try {
    const result = await productEvolutionAgent.evolve({
      projectId:     project_id,
      userId:        req.user!.id,
      projectName:   project.name,
      featurePrompt: feature_prompt,
    });

    await tokenBudget.deductCredits(req.user!.id, Math.max(result.creditsUsed, 5),
      `Evolution: ${result.feature_summary}`, project_id);

    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/enterprise/evolutions/:projectId ─────────────
// Evolution history
router.get('/evolutions/:projectId', requireAuth, async (req: AuthRequest, res: Response) => {
  const { data } = await supabaseAdmin
    .from('project_evolutions')
    .select('*')
    .eq('project_id', req.params.projectId)
    .eq('user_id', req.user!.id)
    .order('created_at', { ascending: false })
    .limit(20);

  res.json({ evolutions: data || [] });
});

// ── POST /api/enterprise/multi-tenant ─────────────────────
// Add multi-tenant to a project
router.post('/multi-tenant', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { project_id } = req.body;
  if (!project_id) return res.status(400).json({ error: 'project_id required' });

  const check = await tokenBudget.hasCredits(req.user!.id, 10);
  if (!check.allowed) return res.status(402).json({ error: check.reason });

  const { data: project } = await supabaseAdmin
    .from('projects').select('name, features').eq('id', project_id).eq('user_id', req.user!.id).single();
  if (!project) return res.status(404).json({ error: 'Project not found' });

  res.json({ success: true, message: 'Multi-tenant system being added. Check project files shortly.' });

  // FIX BUG-3: wrap in proper Task object
  multiTenantAgent.run(
    { id: 'mt-'+Date.now(), agentName: 'multi_tenant', phase: 'development', priority: 1,
      input: { projectName: project.name, features: project.features || [], isolationModel: 'row-level' } },
    project_id, req.user!.id
  ).then(r => tokenBudget.deductCredits(req.user!.id, Math.max(r._creditsUsed || 12, 10),
    'Multi-tenant system', project_id))
   .catch(console.error);
});

export default router;
