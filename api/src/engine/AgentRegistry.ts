// NeuraFix — AgentRegistry.ts
// UNIFIED RELEASE: All 30 agents registered on startup.

import { taskRunner } from './TaskRunner';
import { phaseManager } from './PhaseManager';

// Core Agents
import { orchestratorAgent }          from '../agents/OrchestratorAgent';
import { intentAnalyzerAgent }         from '../agents/IntentAnalyzerAgent';
import { productManagerAgent }         from '../agents/ProductManagerAgent';
import { architectAgent }              from '../agents/ArchitectAgent';
import { frontendAgent }               from '../agents/FrontendAgent';
import { backendAgent }                from '../agents/BackendAgent';
import { databaseAgent }               from '../agents/DatabaseAgent';
import { mobileAgent }                 from '../agents/mobile/MobileAgent';
import { indianIntegrationAgent }      from '../agents/indian/IndianIntegrationAgent';
import { qaAgent }                     from '../agents/QAAgent';
import { selfHealingAgent }            from '../agents/SelfHealingAgent';
import { codeReviewAgent }             from '../agents/CodeReviewAgent';
import { securityAgent }               from '../agents/advanced/SecurityAgent';
import { monitoringAgent }             from '../agents/advanced/MonitoringAgent';
import { deploymentAgent }             from '../agents/DeploymentAgent';

// Advanced Agents (advanced)
import { bugDetectionAgent }           from '../agents/BugDetectionAgent';
import { featurePlannerAgent }         from '../agents/FeaturePlannerAgent';
import { impactAnalysisAgent }         from '../agents/ImpactAnalysisAgent';
import { refactoringAgent }            from '../agents/RefactoringAgent';
import { codebaseUnderstandingAgent }  from '../agents/CodebaseUnderstandingAgent';
import { reverseEngineeringAgent }     from '../agents/ReverseEngineeringAgent';
import { globalIntegrationAgent }      from '../agents/GlobalIntegrationAgent';
import { complianceAgent }             from '../agents/ComplianceAgent';
import { devOpsAgent }                 from '../agents/DevOpsAgent';
import { figmaAgent }                  from '../agents/advanced/FigmaAgent';
import { growthAgent }                 from '../agents/growth/GrowthAgent';
import { nlpFlowAgent }                from '../agents/growth/NLPFlowAgent';

// Enterprise Agents (enterprise)
import { legacyMigrationAgent }        from '../agents/advanced/LegacyMigrationAgent';
import { cloudFinOpsAgent }            from '../agents/advanced/CloudFinOpsAgent';
import { ragBuilderAgent }             from '../agents/enterprise/RAGBuilderAgent';
import { multiTenantAgent }            from '../agents/enterprise/MultiTenantAgent';
import { productEvolutionAgent }       from '../agents/enterprise/ProductEvolutionAgent';
import { simulationAgent }             from '../agents/automation/SimulationAgent';
import { startupBuilderAgent }         from '../agents/automation/StartupBuilderAgent';
import { securityWatcherAgent }        from '../agents/automation/SecurityWatcherAgent';
import { autoPatchAgent }              from '../agents/automation/AutoPatchAgent';

const AGENTS = [
  { name: 'orchestrator',           agent: orchestratorAgent },
  { name: 'intent_analyzer',        agent: intentAnalyzerAgent },
  { name: 'product_manager',        agent: productManagerAgent },
  { name: 'architect',              agent: architectAgent },
  { name: 'frontend',               agent: frontendAgent },
  { name: 'backend',                agent: backendAgent },
  { name: 'database',               agent: databaseAgent },
  { name: 'mobile',                 agent: mobileAgent },
  { name: 'indian_integration',     agent: indianIntegrationAgent },
  { name: 'qa',                     agent: qaAgent },
  { name: 'self_healing',           agent: selfHealingAgent },
  { name: 'code_review',            agent: codeReviewAgent },
  { name: 'security',               agent: securityAgent },
  { name: 'monitoring',             agent: monitoringAgent },
  { name: 'deployment',             agent: deploymentAgent },
  { name: 'bug_detection',          agent: bugDetectionAgent },
  { name: 'feature_planner',        agent: featurePlannerAgent },
  { name: 'impact_analysis',        agent: impactAnalysisAgent },
  { name: 'refactoring',            agent: refactoringAgent },
  { name: 'codebase_understanding', agent: codebaseUnderstandingAgent },
  { name: 'reverse_engineering',    agent: reverseEngineeringAgent },
  { name: 'global_integration',     agent: globalIntegrationAgent },
  { name: 'compliance',             agent: complianceAgent },
  { name: 'devops',                 agent: devOpsAgent },
  { name: 'figma',                  agent: figmaAgent },
  { name: 'growth',                 agent: growthAgent },
  { name: 'nlp_flow',               agent: nlpFlowAgent },
  { name: 'legacy_migration',       agent: legacyMigrationAgent },
  { name: 'cost_optimizer',         agent: cloudFinOpsAgent },
  { name: 'rag_builder',            agent: ragBuilderAgent },
  { name: 'multi_tenant',           agent: multiTenantAgent },
  { name: 'product_evolution',      agent: productEvolutionAgent },
  { name: 'simulation',             agent: simulationAgent },
  { name: 'startup_builder',        agent: startupBuilderAgent },
  { name: 'security_watcher',       agent: securityWatcherAgent },
  { name: 'auto_patch',             agent: autoPatchAgent },
] as const;

let registered = false;

export function registerAllAgents(): void {
  if (registered) return;
  registered = true;

  for (const { name, agent } of AGENTS) {
    taskRunner.registerAgent(name, async (task, projectId, userId) =>
      (agent as any).run(task, projectId, userId)
    );
  }

  phaseManager.logStartup();
  console.log(`✅ ${AGENTS.length} agents registered\n`);
}

// No-op in unified release — kept for API compatibility
export function checkAndRegisterNewPhase(): void {}
