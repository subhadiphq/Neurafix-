// NeuraFix — PhaseManager.ts
// UNIFIED RELEASE: All 30 agents are active from day one.
// Phase gating removed — single public production release.

import { TaskRunner } from './TaskRunner';

export type Phase = 'planning' | 'development' | 'testing' | 'healing' | 'deployment';
export type AgentName = string;

// All agents unlocked by default
const ALL_AGENTS = [
  // Core (formerly Phase 1)
  'intent_analyzer','product_manager','architect','frontend','backend',
  'database','mobile','indian_integration','qa','self_healing',
  'code_review','security','monitoring','deployment',
  // Advanced (advanced)
  'bug_detection','feature_planner','impact_analysis','refactoring',
  'codebase_understanding','reverse_engineering','global_integration',
  'compliance','devops','figma','growth','nlp_flow',
  // Enterprise (enterprise)
  'legacy_migration','cost_optimizer','rag_builder','multi_tenant',
  'product_evolution','simulation','startup_builder','security_watcher','auto_patch',
] as const;

export class PhaseManager {
  // Always returns true — all agents unlocked in unified release
  isAgentActive(_agentName: string): boolean { return true; }
  isPhaseActive(_phase: number): boolean { return true; }

  getStatus() {
    return {
      release: 'unified',
      version: '1.0.0',
      totalAgents: ALL_AGENTS.length,
      activeAgents: ALL_AGENTS.length,
      agents: ALL_AGENTS.map(name => ({ name, active: true })),
    };
  }

  logStartup() {
    console.log(`\n🚀 NeuraFix v1.0.0 — All ${ALL_AGENTS.length} agents active`);
  }
}

export const phaseManager = new PhaseManager();
