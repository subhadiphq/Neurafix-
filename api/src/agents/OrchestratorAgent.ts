// NeuraFix — OrchestratorAgent.ts
// FIX: run() method now correctly inside class body

import { llmRouter, LLMMessage } from "../engine/LLMRouter";
import { Task, TaskTree, Phase } from "../engine/TaskRunner";
import { v4 as uuidv4 } from "uuid";

const SYSTEM_PROMPT = `You are the Master Orchestrator of NeuraFix AI Platform.
Analyze the user request and produce a project plan.
Return ONLY valid JSON:
{
  "project_name":"string",
  "project_description":"string",
  "project_type":"web|mobile|fullstack|api|saas",
  "features":[],
  "tech_stack":{"frontend":"Next.js","backend":"Node.js","database":"PostgreSQL"},
  "indian_integration":true,
  "complexity":"simple|medium|complex",
  "estimated_credits":10
}`;

export class OrchestratorAgent {
  async analyze(prompt: string, userId: string, plan: string, projectId: string) {
    const messages: LLMMessage[] = [
      { role: "user", content: `User Plan: ${plan}\nRequest: ${prompt}` }
    ];
    const response = await llmRouter.route("planning", messages, SYSTEM_PROMPT);
    let analysis: Record<string, any>;
    try {
      analysis = JSON.parse(response.content.replace(/```json|```/g, "").trim());
    } catch {
      analysis = { project_name: "AI Project", project_type: "web", features: [], complexity: "medium", indian_integration: false };
    }
    return { taskTree: this.buildTaskTree(projectId, userId, analysis), projectName: analysis.project_name || "My Project", analysis };
  }

  // FIX #1: run() is now INSIDE the class
  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const result = await this.analyze(task.input.prompt || '', userId, task.input.plan || 'builder', projectId);
    return { ...result, _creditsUsed: 2 };
  }

  private buildTaskTree(projectId: string, userId: string, analysis: Record<string, any>): TaskTree {
    const phases: Record<Phase, Task[]> = { planning: [], development: [], testing: [], healing: [], deployment: [] };
    const intentTask = uuidv4(); const pmTask = uuidv4();
    phases.planning.push(
      { id: intentTask, agentName: "intent_analyzer", phase: "planning", input: { analysis }, priority: 1 },
      { id: pmTask, agentName: "product_manager", phase: "planning", input: { analysis }, dependsOn: [intentTask], priority: 2 },
      { id: uuidv4(), agentName: "architect", phase: "planning", input: { analysis }, dependsOn: [pmTask], priority: 3 }
    );
    phases.development.push(
      { id: uuidv4(), agentName: "frontend", phase: "development", input: { analysis }, priority: 1 },
      { id: uuidv4(), agentName: "backend", phase: "development", input: { analysis }, priority: 1 },
      { id: uuidv4(), agentName: "database", phase: "development", input: { analysis }, priority: 1 }
    );
    if (analysis.indian_integration) phases.development.push({ id: uuidv4(), agentName: "indian_integration", phase: "development", input: { analysis }, priority: 1 });
    if (analysis.project_type === "mobile") phases.development.push({ id: uuidv4(), agentName: "mobile", phase: "development", input: { analysis }, priority: 1 });
    phases.testing.push(
      { id: uuidv4(), agentName: "qa", phase: "testing", input: { analysis }, priority: 1 },
      { id: uuidv4(), agentName: "security", phase: "testing", input: { analysis }, priority: 2 }
    );
    phases.healing.push({ id: uuidv4(), agentName: "self_healing", phase: "healing", input: { analysis }, priority: 1 });
    phases.deployment.push(
      { id: uuidv4(), agentName: "deployment", phase: "deployment", input: { analysis }, priority: 1 },
      { id: uuidv4(), agentName: "monitoring", phase: "deployment", input: { analysis }, priority: 2 }
    );
    return { projectId, userId, phases };
  }
}
export const orchestratorAgent = new OrchestratorAgent();
