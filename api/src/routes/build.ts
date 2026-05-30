// ============================================================
// NeuraFix v1.2 — build.ts
// Project build trigger (AgentRegistry enabled)
// ============================================================

import { v4 as uuidv4 } from "uuid";
import { Router, Response } from "express";

import { requireAuth, checkPlanLimits, AuthRequest } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";

import { orchestratorAgent } from "../agents/OrchestratorAgent";
import { taskRunner } from "../engine/TaskRunner";
import { tokenBudget } from "../engine/TokenBudgetManager";

import { registerAllAgents } from "../engine/AgentRegistry";

import { mobileAgent } from "../agents/mobile/MobileAgent";

const router = Router();


// ─────────────────────────────────────────
// Register all agents from AgentRegistry
// ─────────────────────────────────────────

registerAllAgents();


// ─────────────────────────────────────────
// START BUILD
// ─────────────────────────────────────────

router.post(
  "/start",
  requireAuth,
  checkPlanLimits,
  async (req: AuthRequest, res: Response) => {

    const { project_id, prompt } = req.body;

    if (!project_id || !prompt) {
      return res.status(400).json({
        error: "project_id and prompt required"
      });
    }

    const { data: project } = await supabaseAdmin
      .from("projects")
      .select("*")
      .eq("id", project_id)
      .eq("user_id", req.user!.id)
      .single();

    if (!project)
      return res.status(404).json({ error: "Project not found" });

    if (project.status === "building")
      return res.status(409).json({ error: "Already building" });

    res.json({
      success: true,
      message: "Build started",
      project_id
    });

    runBuildAsync(project_id, req.user!.id, prompt)
      .catch(console.error);
  }
);


// ─────────────────────────────────────────
// Build Worker
// ─────────────────────────────────────────

async function runBuildAsync(
  projectId: string,
  userId: string,
  prompt: string
) {

  console.log("[Build] Starting", projectId);

  // FIX BUG-1: orchestratorAgent.analyze() returns {taskTree, projectName, analysis}
  // NOT the taskTree directly — must extract .taskTree
  const orchestration = await orchestratorAgent.analyze(prompt, userId, 'builder', projectId);
  const taskTree = orchestration.taskTree;

  await supabaseAdmin
    .from("projects")
    .update({
      status: "planning",
      updated_at: new Date().toISOString()
    })
    .eq("id", projectId);

  const results = await taskRunner.execute(taskTree);

  const successCount = results.filter(r => r.success).length;

  await supabaseAdmin.from("notifications").insert({
    user_id: userId,
    type: "build_complete",
    title: "Build Complete",
    message: `${successCount} agents finished.`,
    metadata: { project_id: projectId }
  });

  console.log("[Build] Done");
}


// ─────────────────────────────────────────
// BUILD STATUS
// ─────────────────────────────────────────

router.get(
  "/status/:projectId",
  requireAuth,
  async (req: AuthRequest, res: Response) => {

    const { data: project } = await supabaseAdmin
      .from("projects")
      .select("*")
      .eq("id", req.params.projectId)
      .eq("user_id", req.user!.id)
      .single();

    if (!project)
      return res.status(404).json({ error: "Not found" });

    const { data: agentRuns } = await supabaseAdmin
      .from("agent_runs")
      .select("*")
      .eq("project_id", req.params.projectId)
      .order("created_at", { ascending: false })
      .limit(20);

    res.json({
      project,
      agent_runs: agentRuns
    });
  }
);


// ─────────────────────────────────────────
// MOBILE GENERATOR
// ─────────────────────────────────────────

router.post(
  "/mobile",
  requireAuth,
  checkPlanLimits,
  async (req: AuthRequest, res: Response) => {

    const { project_id } = req.body;

    if (!project_id)
      return res.status(400).json({
        error: "project_id required"
      });

    const credit = await tokenBudget.hasCredits(
      req.user!.id,
      10
    );

    if (!credit.allowed)
      return res.status(402).json({
        error: credit.reason
      });

    res.json({
      success: true,
      message: "Mobile build started"
    });

    const task = {
      id: uuidv4(),
      agentName: "mobile",
      phase: "development" as any,
      input: {},
      priority: 1
    };

    mobileAgent
      .run(task as any, project_id, req.user!.id)
      .catch(console.error);
  }
);

export default router;