// ============================================================
//   NeuraFix — TaskRunner.ts 
//   Production-Ready Parallel Agent Execution Engine
//
//   Features:
//   ✅ 35-agent support (Phase 1+2+3)
//   ✅ Timeout protection (120s per agent)
//   ✅ Auto-retry (max 2x)
//   ✅ Dependency validation
//   ✅ Priority execution
//   ✅ isRegistered() for PhaseManager
// ============================================================

import { supabaseAdmin } from '../lib/supabase';
import { tokenBudget }   from './TokenBudgetManager';
import { v4 as uuidv4 }  from 'uuid';

const AGENT_TIMEOUT = 120_000; // 2 minutes
const MAX_RETRIES   = 2;

export type Phase = 'planning' | 'development' | 'testing' | 'healing' | 'deployment';

export type AgentName =
  // Core
  | 'orchestrator' | 'intent_analyzer' | 'product_manager' | 'architect'
  | 'frontend' | 'backend' | 'database' | 'devops' | 'mobile'
  | 'indian_integration' | 'qa' | 'self_healing' | 'code_review'
  | 'security' | 'monitoring' | 'deployment'
  // Advanced
  | 'bug_detection' | 'feature_planner' | 'impact_analysis' | 'refactoring'
  | 'codebase_understanding' | 'reverse_engineering' | 'global_integration'
  | 'compliance' | 'figma' | 'growth' | 'nlp_flow'
  // Enterprise
  | 'legacy_migration' | 'cost_optimizer' | 'rag_builder' | 'multi_tenant'
  | 'product_evolution' | 'simulation' | 'startup_builder'
  | 'security_watcher' | 'auto_patch';

export interface Task {
  id:         string;
  agentName:  AgentName;
  phase:      Phase;
  input:      Record<string, any>;
  dependsOn?: string[];
  priority:   number;
}

export interface TaskResult {
  taskId:      string;
  agentName:   AgentName;
  success:     boolean;
  output:      Record<string, any>;
  error?:      string;
  creditsUsed: number;
  durationMs:  number;
}

export interface TaskTree {
  projectId: string;
  userId:    string;
  phases:    Record<Phase, Task[]>;
}

const PHASE_ORDER: Phase[] = ['planning', 'development', 'testing', 'healing', 'deployment'];

export class TaskRunner {

  private handlers: Map<AgentName, (task: Task, pid: string, uid: string) => Promise<Record<string, any>>> = new Map();

  // ── Register ──────────────────────────────────────────────
  registerAgent(name: AgentName, handler: (task: Task, pid: string, uid: string) => Promise<Record<string, any>>) {
    this.handlers.set(name, handler);
  }

  // ── Check if agent is registered ──
  isRegistered(name: AgentName): boolean {
    return this.handlers.has(name);
  }

  // ── Execute full task tree ─────────────────────────────────
  async execute(taskTree: TaskTree): Promise<TaskResult[]> {
    const results: TaskResult[] = [];
    const context:  Record<string, any> = {};

    for (const phase of PHASE_ORDER) {
      const tasks = taskTree.phases[phase];
      if (!tasks || tasks.length === 0) continue;

      console.log(`[TaskRunner] ▶ Phase: ${phase} (${tasks.length} tasks)`);
      await this.setProjectStatus(taskTree.projectId, phase === 'development' ? 'building' : phase);

      // Sort by priority
      const sorted = [...tasks].sort((a, b) => a.priority - b.priority);

      // Filter runnable (dependencies satisfied)
      const runnable = sorted.filter(t => this.depsOk(t, results));

      // Run in parallel
      const phaseResults = await Promise.all(
        runnable.map(t => this.runWithRetry(t, taskTree.projectId, taskTree.userId, context))
      );

      for (const r of phaseResults) {
        results.push(r);
        if (r.success) context[r.agentName] = r.output;
      }

      // Critical phase check
      if (phase === 'planning' && phaseResults.some(r => !r.success)) {
        await this.setProjectStatus(taskTree.projectId, 'failed');
        throw new Error('Planning phase failed. Cannot continue.');
      }
    }

    await this.setProjectStatus(taskTree.projectId, 'completed');
    return results;
  }

  // ── Dependency check ──────────────────────────────────────
  private depsOk(task: Task, results: TaskResult[]): boolean {
    if (!task.dependsOn) return true;
    return task.dependsOn.every(dep => results.some(r => r.taskId === dep && r.success));
  }

  // ── Retry wrapper ─────────────────────────────────────────
  private async runWithRetry(task: Task, pid: string, uid: string, ctx: Record<string, any>): Promise<TaskResult> {
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      const result = await this.runTask(task, pid, uid, ctx);
      if (result.success) return result;
      if (attempt < MAX_RETRIES) console.log(`[TaskRunner] Retry ${attempt + 1}/${MAX_RETRIES}: ${task.agentName}`);
    }
    return { taskId: task.id, agentName: task.agentName, success: false, output: {}, error: 'Max retries reached', creditsUsed: 0, durationMs: 0 };
  }

  // ── Execute single task ───────────────────────────────────
  private async runTask(task: Task, pid: string, uid: string, ctx: Record<string, any>): Promise<TaskResult> {
    const start = Date.now();
    const runId = uuidv4();

    await supabaseAdmin.from('agent_runs').insert({
      id: runId, project_id: pid, user_id: uid,
      agent_name: task.agentName, agent_layer: this.getLayer(task.agentName),
      status: 'running', started_at: new Date().toISOString(),
    });

    try {
      const creditOk = await tokenBudget.hasCredits(uid, 1);
      if (!creditOk.allowed) throw new Error('Insufficient credits');

      const handler = this.handlers.get(task.agentName);
      if (!handler) throw new Error(`Agent not registered: ${task.agentName}`);

      task.input._context = ctx;

      const output = await Promise.race([
        handler(task, pid, uid),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error(`Timeout: ${task.agentName}`)), AGENT_TIMEOUT)),
      ]);

      const duration = Date.now() - start;
      const credits  = (output as any)._creditsUsed || 1;

      await tokenBudget.deductCredits(uid, credits, `Agent: ${task.agentName}`, pid, runId);
      await supabaseAdmin.from('agent_runs').update({
        status: 'completed', result: output, credits_consumed: credits,
        input_tokens: (output as any)._inputTokens || 0,
        output_tokens: (output as any)._outputTokens || 0,
        completed_at: new Date().toISOString(),
      }).eq('id', runId);

      return { taskId: task.id, agentName: task.agentName, success: true, output, creditsUsed: credits, durationMs: duration };

    } catch (err: any) {
      await supabaseAdmin.from('agent_runs').update({
        status: 'failed', error_message: err.message, completed_at: new Date().toISOString(),
      }).eq('id', runId);

      return { taskId: task.id, agentName: task.agentName, success: false, output: {}, error: err.message, creditsUsed: 0, durationMs: Date.now() - start };
    }
  }

  private async setProjectStatus(pid: string, status: string) {
    await supabaseAdmin.from('projects').update({ status, updated_at: new Date().toISOString() }).eq('id', pid);
  }

  private getLayer(name: AgentName): string {
    const map: Record<string, string> = {
      orchestrator: 'L1', intent_analyzer: 'L1',
      product_manager: 'L2', architect: 'L2', feature_planner: 'L2',
      frontend: 'L3', backend: 'L3', database: 'L3', devops: 'L3', mobile: 'L3',
      codebase_understanding: 'L3', reverse_engineering: 'L3',
      qa: 'L4', self_healing: 'L4', bug_detection: 'L4', impact_analysis: 'L4',
      code_review: 'L4', refactoring: 'L4', auto_patch: 'L4',
      security: 'L5', compliance: 'L5', security_watcher: 'L5',
      indian_integration: 'L6', global_integration: 'L6',
      figma: 'L6', growth: 'L6', nlp_flow: 'L6', startup_builder: 'L6',
      deployment: 'L7',
      monitoring: 'L8', cost_optimizer: 'L8', product_evolution: 'L8',
      legacy_migration: 'L8', rag_builder: 'L8', multi_tenant: 'L8',
      simulation: 'L8',
    };
    return map[name] || 'L1';
  }
}

export const taskRunner = new TaskRunner();
