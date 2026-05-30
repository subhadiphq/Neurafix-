import { Router, Response } from "express";
import { requireAuth, checkPlanLimits, AuthRequest } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
// PLAN_LIMITS defined locally
const PLAN_LIMITS: Record<string, { max_projects: number }> = { free: { max_projects: 3 }, starter: { max_projects: 10 }, builder: { max_projects: 50 }, ai_builder: { max_projects: 200 }, business: { max_projects: 1000 }, enterprise: { max_projects: 99999 } };

const router = Router();

const ALLOWED_PROJECT_TYPES = [
  "web",
  "mobile",
  "api",
  "fullstack",
  "cross_platform"
];


// ─────────────────────────────────────────
// GET /api/projects
// ─────────────────────────────────────────

router.get("/", requireAuth, async (req: AuthRequest, res: Response) => {

  try {

    const { data, error } = await supabaseAdmin
      .from("projects")
      .select("*")
      .eq("user_id", req.user!.id)
      .order("created_at", { ascending: false });

    if (error)
      throw error;

    res.json({ projects: data });

  } catch (err: any) {

    console.error("[Projects] list error:", err);

    res.status(500).json({
      error: "Failed to load projects"
    });
  }
});


// ─────────────────────────────────────────
// POST /api/projects
// ─────────────────────────────────────────

router.post(
  "/",
  requireAuth,
  checkPlanLimits,
  async (req: AuthRequest, res: Response) => {

    try {

      let { name, prompt, project_type = "web" } = req.body;

      if (!name || !prompt) {
        return res.status(400).json({
          error: "Name and prompt required"
        });
      }

      name = name.trim();
      prompt = prompt.trim();

      if (name.length > 120) {
        return res.status(400).json({
          error: "Project name too long"
        });
      }

      if (prompt.length > 5000) {
        return res.status(400).json({
          error: "Prompt too long"
        });
      }

      if (!ALLOWED_PROJECT_TYPES.includes(project_type)) {
        return res.status(400).json({
          error: "Invalid project type"
        });
      }

      const { data: profile } = await supabaseAdmin
        .from('profiles').select('plan').eq('id', req.user!.id).single();

      const limits =
        PLAN_LIMITS[((profile?.plan) ?? 'free') as keyof typeof PLAN_LIMITS]?.max_projects ?? 3;

      if (limits !== -1) {

        const { count } = await supabaseAdmin
          .from("projects")
          .select("*", {
            count: "exact",
            head: true
          })
          .eq("user_id", req.user!.id);

        if ((count || 0) >= limits) {

          return res.status(403).json({
            error: "Project limit reached",
            message:
              `Your ${profile?.plan ?? "free"} plan allows ${limits} projects.`,
            upgrade_url: "/dashboard/billing"
          });
        }
      }

      const { data: project, error } = await supabaseAdmin
        .from("projects")
        .insert({
          user_id: req.user!.id,
          name,
          prompt,
          project_type,
          status: "pending"
        })
        .select()
        .single();

      if (error)
        throw error;

      res.status(201).json({
        project,
        message: "Project created"
      });

    } catch (err: any) {

      console.error("[Projects] create error:", err);

      res.status(500).json({
        error: "Project creation failed"
      });
    }
  }
);


// ─────────────────────────────────────────
// GET /api/projects/:id
// ─────────────────────────────────────────

router.get("/:id", requireAuth, async (req: AuthRequest, res: Response) => {

  try {

    const { data, error } = await supabaseAdmin
      .from("projects")
      .select("*, agent_runs(*)")
      .eq("id", req.params.id)
      .eq("user_id", req.user!.id)
      .single();

    if (error || !data)
      return res.status(404).json({
        error: "Project not found"
      });

    res.json({ project: data });

  } catch (err) {

    console.error("[Projects] detail error:", err);

    res.status(500).json({
      error: "Failed to fetch project"
    });
  }
});


// ─────────────────────────────────────────
// DELETE /api/projects/:id
// ─────────────────────────────────────────

router.delete("/:id", requireAuth, async (req: AuthRequest, res: Response) => {

  try {

    const projectId = req.params.id;

    const { error } = await supabaseAdmin
      .from("projects")
      .delete()
      .eq("id", projectId)
      .eq("user_id", req.user!.id);

    if (error)
      throw error;

    res.json({
      success: true,
      message: "Project deleted"
    });

  } catch (err) {

    console.error("[Projects] delete error:", err);

    res.status(500).json({
      error: "Delete failed"
    });
  }
});


export default router;