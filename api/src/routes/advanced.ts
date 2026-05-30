// NeuraFix — advanced.ts
// FIX #6: All imports at top, export at bottom, no duplicate routes

import { Router, Response }           from 'express';
import { requireAuth, checkPlanLimits, AuthRequest } from '../middleware/auth';
import { supabaseAdmin }              from '../lib/supabase';
import { tokenBudget }                from '../engine/TokenBudgetManager';
import { figmaAgent }                 from '../agents/advanced/FigmaAgent';
import { legacyMigrationAgent }       from '../agents/advanced/LegacyMigrationAgent';
import { cloudFinOpsAgent }           from '../agents/advanced/CloudFinOpsAgent';
import { securityAgent }              from '../agents/advanced/SecurityAgent';
import { bugDetectionAgent }          from '../agents/BugDetectionAgent';
import { impactAnalysisAgent }        from '../agents/ImpactAnalysisAgent';
import { reverseEngineeringAgent }    from '../agents/ReverseEngineeringAgent';
import { complianceAgent }            from '../agents/ComplianceAgent';
import { globalIntegrationAgent }     from '../agents/GlobalIntegrationAgent';
import { devOpsAgent }                from '../agents/DevOpsAgent';
import { codebaseUnderstandingAgent } from '../agents/CodebaseUnderstandingAgent';
import { featurePlannerAgent }        from '../agents/FeaturePlannerAgent';
import { refactoringAgent }           from '../agents/RefactoringAgent';

const router = Router();

router.post('/figma', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { figma_file_key, figma_access_token, project_id } = req.body;
  if (!figma_file_key || !figma_access_token || !project_id) return res.status(400).json({ error: 'figma_file_key, figma_access_token, project_id required' });
  const check = await tokenBudget.hasCredits(req.user!.id, 5);
  if (!check.allowed) return res.status(402).json({ error: check.reason });
  const { data: project } = await supabaseAdmin.from('projects').select('name').eq('id', project_id).eq('user_id', req.user!.id).single();
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json({ success: true, message: 'Figma conversion started.' });
  // FIX BUG-2: wrap in proper Task object
  figmaAgent.run(
    { id: 'figma-'+Date.now(), agentName: 'figma', phase: 'development', priority: 1,
      input: { figmaFileKey: figma_file_key, figmaAccessToken: figma_access_token, projectName: project.name } },
    project_id, req.user!.id
  )
    .then(r => tokenBudget.deductCredits(req.user!.id, Math.max(r.creditsUsed, 5), 'Figma conversion', project_id))
    .catch(console.error);
});

router.post('/migrate', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { project_id, files } = req.body;
  if (!project_id || !files?.length) return res.status(400).json({ error: 'project_id and files[] required' });
  if (files.length > 20) return res.status(400).json({ error: 'Max 20 files per request' });
  const check = await tokenBudget.hasCredits(req.user!.id, files.length * 2);
  if (!check.allowed) return res.status(402).json({ error: check.reason });
  const { data: project } = await supabaseAdmin.from('projects').select('name').eq('id', project_id).eq('user_id', req.user!.id).single();
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json({ success: true, message: `Migrating ${files.length} files...` });
  // FIX: .migrate() is correct, just missing projectName was fine
  legacyMigrationAgent.migrate({ projectId: project_id, userId: req.user!.id, files, projectName: project.name })
    .then(r => tokenBudget.deductCredits(req.user!.id, Math.max(r.creditsUsed, files.length * 2), `Legacy migration: ${r.files_migrated} files`, project_id))
    .catch(console.error);
});

router.post('/finops', requireAuth, async (req: AuthRequest, res: Response) => {
  const { project_id } = req.body;
  if (!project_id) return res.status(400).json({ error: 'project_id required' });
  const { data: project } = await supabaseAdmin.from('projects').select('*').eq('id', project_id).eq('user_id', req.user!.id).single();
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const result = await cloudFinOpsAgent.analyze({ projectId: project_id, userId: req.user!.id, projectName: project.name, projectType: project.project_type || 'web', features: project.features || [] });
  await tokenBudget.deductCredits(req.user!.id, Math.max(result.creditsUsed, 2), 'FinOps analysis', project_id);
  res.json({ success: true, ...result });
});

router.post('/security', requireAuth, async (req: AuthRequest, res: Response) => {
  const { project_id } = req.body;
  if (!project_id) return res.status(400).json({ error: 'project_id required' });
  const result = await securityAgent.run({ input: { analysis: {} }, id: 'manual', agentName: 'security', phase: 'testing', priority: 1 }, project_id, req.user!.id);
  await tokenBudget.deductCredits(req.user!.id, result._creditsUsed || 2, 'Security scan', project_id);
  res.json({ success: true, ...result });
});

router.post('/refactor', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { project_id, target_files, goal } = req.body;
  if (!project_id) return res.status(400).json({ error: 'project_id required' });
  const check = await tokenBudget.hasCredits(req.user!.id, 3);
  if (!check.allowed) return res.status(402).json({ error: check.reason });
  const result = await refactoringAgent.run({ id: 'manual', agentName: 'code_review', phase: 'testing', priority: 2, input: { target_files: target_files || [], goal: goal || 'General cleanup' } }, project_id, req.user!.id);
  await tokenBudget.deductCredits(req.user!.id, Math.max(result._creditsUsed || 3, 3), 'Refactoring', project_id);
  res.json({ success: true, ...result });
});

// FIX #9: Removed duplicate /impact — only /impact-analysis remains
router.post('/impact-analysis', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { project_id, changed_files, changed_file, proposed_change } = req.body;
  if (!project_id || (!changed_files && !changed_file)) return res.status(400).json({ error: 'project_id and changed_files required' });
  const result = await impactAnalysisAgent.run({ id: '', agentName: 'qa', phase: 'testing', input: { changed_files: changed_files || [changed_file], proposed_change: proposed_change || '' }, priority: 1 }, project_id, req.user!.id);
  await tokenBudget.deductCredits(req.user!.id, result._creditsUsed || 1, 'Impact analysis', project_id);
  res.json({ success: true, ...result });
});

router.post('/bug-detection', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { project_id } = req.body;
  if (!project_id) return res.status(400).json({ error: 'project_id required' });
  res.json({ success: true, message: 'Bug detection started.' });
  bugDetectionAgent.run({ id: '', agentName: 'qa', phase: 'testing', input: {}, priority: 1 }, project_id, req.user!.id).catch(console.error);
});

router.post('/reverse-engineer', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { project_id, legacy_code, files } = req.body;
  if (!project_id) return res.status(400).json({ error: 'project_id required' });
  res.json({ success: true, message: 'Reverse engineering started.' });
  reverseEngineeringAgent.run({ id: '', agentName: 'qa', phase: 'testing', input: { legacy_code, files }, priority: 1 }, project_id, req.user!.id).catch(console.error);
});

router.post('/compliance', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { project_id, region } = req.body;
  if (!project_id) return res.status(400).json({ error: 'project_id required' });
  const result = await complianceAgent.run({ id: '', agentName: 'qa', phase: 'testing', input: { region: region || 'india' }, priority: 1 }, project_id, req.user!.id);
  res.json({ success: true, ...result });
});

router.post('/global-integration', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { project_id, integrations } = req.body;
  if (!project_id) return res.status(400).json({ error: 'project_id required' });
  res.json({ success: true, message: 'Global integrations being added.' });
  globalIntegrationAgent.run({ id: '', agentName: 'qa', phase: 'development', input: { integrations }, priority: 1 }, project_id, req.user!.id).catch(console.error);
});

router.post('/devops', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { project_id, deployment_plan, include_k8s } = req.body;
  if (!project_id) return res.status(400).json({ error: 'project_id required' });
  res.json({ success: true, message: 'DevOps configs being generated.' });
  devOpsAgent.run({ id: '', agentName: 'deployment', phase: 'deployment', input: { deployment_plan, include_k8s }, priority: 1 }, project_id, req.user!.id).catch(console.error);
});

router.post('/understand-codebase', requireAuth, checkPlanLimits, async (req: AuthRequest, res: Response) => {
  const { project_id } = req.body;
  if (!project_id) return res.status(400).json({ error: 'project_id required' });
  res.json({ success: true, message: 'Codebase analysis started.' });
  codebaseUnderstandingAgent.run({ id: '', agentName: 'qa', phase: 'testing', input: {}, priority: 1 }, project_id, req.user!.id).catch(console.error);
});

router.post('/feature-roadmap', requireAuth, async (req: AuthRequest, res: Response) => {
  const { project_id } = req.body;
  if (!project_id) return res.status(400).json({ error: 'project_id required' });
  const result = await featurePlannerAgent.run({ id: '', agentName: 'product_manager', phase: 'planning', input: {}, priority: 1 }, project_id, req.user!.id);
  res.json({ success: true, ...result });
});

// FIX #6: export at the BOTTOM
export default router;
