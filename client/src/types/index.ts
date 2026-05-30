// NeuraFix — Global TypeScript Types

export type Plan = 'free' | 'starter' | 'builder' | 'ai_builder' | 'business' | 'enterprise';

export type ProjectStatus =
  | 'pending' | 'planning' | 'building' | 'testing'
  | 'healing' | 'deploying' | 'completed' | 'failed' | 'paused';

export type AgentStatus = 'queued' | 'running' | 'completed' | 'failed' | 'retrying' | 'skipped';

export type AgentLayer = 'L1' | 'L2' | 'L3' | 'L4' | 'L5' | 'L6' | 'L7' | 'L8';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  plan: Plan;
  credits: number;
  total_credits_used: number;
  referral_code: string;
  referred_by: string | null;
  stripe_customer_id: string | null;
  razorpay_customer_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  prompt: string;
  status: ProjectStatus;
  project_type: 'web' | 'mobile' | 'api' | 'fullstack' | 'cross_platform';
  tech_stack: Record<string, any>;
  folder_structure: Record<string, any>;
  generated_files: any[];
  deployment_url: string | null;
  preview_url: string | null;
  credits_used: number;
  error_count: number;
  heal_count: number;
  is_public: boolean;
  share_token: string;
  created_at: string;
  updated_at: string;
}

export interface AgentRun {
  id: string;
  project_id: string;
  user_id: string;
  agent_name: string;
  agent_layer: AgentLayer;
  status: AgentStatus;
  model_used: string | null;
  input_tokens: number;
  output_tokens: number;
  credits_consumed: number;
  retry_count: number;
  max_retries: number;
  result: Record<string, any>;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface CreditTransaction {
  id: string;
  user_id: string;
  transaction_type: 'earned' | 'spent' | 'bonus' | 'referral' | 'share' | 'purchase' | 'reset' | 'refund';
  amount: number;
  balance_before: number;
  balance_after: number;
  description: string | null;
  project_id: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: 'build_complete' | 'build_failed' | 'credits_low' | 'heal_triggered' | 'payment_success' | 'referral_bonus' | 'share_bonus';
  title: string;
  message: string;
  is_read: boolean;
  metadata: Record<string, any>;
  created_at: string;
}

// Plan limits configuration
export const PLAN_LIMITS: Record<Plan, {
  credits_per_month: number;
  max_projects: number;
  agents: string[];
  features: string[];
  price_inr: number;
  price_usd: number;
}> = {
  free: {
    credits_per_month: 20,
    max_projects: 3,
    agents: ['orchestrator', 'intent_analyzer', 'frontend'],
    features: ['magic_mode', 'preview_deploy'],
    price_inr: 0,
    price_usd: 0,
  },
  starter: {
    credits_per_month: 100,
    max_projects: 10,
    agents: ['orchestrator', 'intent_analyzer', 'frontend', 'backend'],
    features: ['magic_mode', 'preview_deploy', 'static_sites'],
    price_inr: 399,
    price_usd: 9,
  },
  builder: {
    credits_per_month: 1000,
    max_projects: -1, // unlimited
    agents: ['orchestrator', 'intent_analyzer', 'frontend', 'backend', 'database', 'qa', 'self_healing', 'deployment'],
    features: ['magic_mode', 'pro_ide', 'full_deploy', 'self_healing', 'voice_ide'],
    price_inr: 1499,
    price_usd: 39,
  },
  ai_builder: {
    credits_per_month: 5000,
    max_projects: -1,
    agents: ['all'],
    features: ['magic_mode', 'pro_ide', 'full_deploy', 'self_healing', 'voice_ide', 'rag_builder', 'vector_db'],
    price_inr: 3999,
    price_usd: 99,
  },
  business: {
    credits_per_month: 15000,
    max_projects: -1,
    agents: ['all'],
    features: ['all', 'figma_to_stack', 'post_deploy_monitoring', 'finops_agent', 'indian_integration'],
    price_inr: 9999,
    price_usd: 199,
  },
  enterprise: {
    credits_per_month: -1, // custom
    max_projects: -1,
    agents: ['all'],
    features: ['all', 'private_llm', 'on_premise', 'product_evolution', 'legacy_migration', 'custom_sla'],
    price_inr: 50000,
    price_usd: 999,
  },
};
