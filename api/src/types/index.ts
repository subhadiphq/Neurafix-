// ============================================================
//   NeuraFix — types/index.ts
//   Central Type Definitions
// ============================================================

// ── Plans ─────────────────────────────────────────────────
export type Plan     = 'free' | 'starter' | 'builder' | 'ai_builder' | 'business' | 'enterprise';
export type Currency = 'INR' | 'USD';
export type Gateway  = 'razorpay' | 'stripe';

// ── Project ───────────────────────────────────────────────
export type ProjectStatus =
  | 'draft' | 'planning' | 'building' | 'testing'
  | 'healing' | 'deploying' | 'completed' | 'failed';

export type ProjectType = 'web' | 'mobile' | 'fullstack' | 'api' | 'ai';

export interface Project {
  id:          string;
  user_id:     string;
  name:        string;
  description: string;
  status:      ProjectStatus;
  project_type: ProjectType;
  tech_stack:  Record<string, any>;
  features:    string[];
  deploy_url?:  string;
  repo_url?:    string;
  credits_used: number;
  org_id?:      string;
  created_at:  string;
  updated_at:  string;
}

// ── User Profile ──────────────────────────────────────────
export interface Profile {
  id:                     string;
  email:                  string;
  full_name:              string;
  avatar_url?:            string;
  plan:                   Plan;
  credits:                number;
  credits_used_today:     number;
  credits_used_month:     number;
  currency:               Currency;
  stripe_customer_id?:    string;
  razorpay_customer_id?:  string;
  referral_code:          string;
  referred_by?:           string;
  auto_recharge_enabled:  boolean;
  auto_recharge_threshold: number;
  org_id?:                string;
  created_at:             string;
}

// ── Agent Run ────────────────────────────────────────────
export type AgentStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface AgentRun {
  id:               string;
  project_id:       string;
  user_id:          string;
  agent_name:       string;
  agent_layer:      string;
  status:           AgentStatus;
  result?:          Record<string, any>;
  error_message?:   string;
  credits_consumed: number;
  input_tokens:     number;
  output_tokens:    number;
  started_at:       string;
  completed_at?:    string;
}

// ── Billing ───────────────────────────────────────────────
export type TransactionType = 'plan_purchase' | 'topup' | 'referral' | 'share_bonus' | 'auto_recharge' | 'refund';

export interface CreditTransaction {
  id:          string;
  user_id:     string;
  amount:      number;
  type:        TransactionType;
  description: string;
  project_id?: string;
  agent_run_id?: string;
  created_at:  string;
}

// ── Notification ─────────────────────────────────────────
export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export interface Notification {
  id:         string;
  user_id:    string;
  type:       NotificationType;
  title:      string;
  message:    string;
  read:       boolean;
  metadata?:  Record<string, any>;
  created_at: string;
}

// ── API Request/Response ──────────────────────────────────
export interface BuildRequest {
  prompt:       string;
  project_type: ProjectType;
  name?:        string;
}

export interface BuildResponse {
  project_id: string;
  status:     string;
  message:    string;
}

export interface ApiError {
  error:   string;
  code?:   string;
  details?: Record<string, any>;
}
