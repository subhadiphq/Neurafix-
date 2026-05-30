// ============================================================
//   NeuraFix — LLMRouter.ts 
//   Complete AI Model Router — All Phase 1+2+3 Task Types
//
//   Task Types: 24 (covers all 35 agents)
//   Providers: OpenRouter, Groq, OpenAI, Anthropic
//   Features: Timeout, Fallback, Auto-retry
// ============================================================

import axios     from 'axios';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI    from 'openai';

export type TaskType =
  // Core
  | 'intent_analysis'
  | 'planning'
  | 'architecture'
  | 'frontend_code'
  | 'backend_code'
  | 'database_design'
  | 'debugging'
  | 'self_healing'
  | 'security_scan'
  | 'documentation'
  | 'deployment'
  | 'fast_draft'
  | 'indian_integration'
  | 'code_review'
  | 'simple_task'
  // Advanced
  | 'growth_ab'
  | 'growth_seo'
  | 'growth_analyze'
  | 'nlp_flow'
  | 'figma_analysis'
  | 'compliance_check'
  | 'impact_analysis'
  // Enterprise
  | 'simulation'
  | 'startup_market'
  | 'startup_build'
  | 'security_watch'
  | 'auto_patch'
  | 'rag_build'
  | 'product_evolution';

export type ModelProvider = 'openrouter' | 'groq' | 'openai' | 'anthropic';

export interface ModelConfig {
  provider:        ModelProvider;
  model:           string;
  maxTokens:       number;
  temperature:     number;
  costPer1kTokens: number;
}

export interface LLMMessage {
  role:    'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMResponse {
  content:      string;
  model:        string;
  inputTokens:  number;
  outputTokens: number;
  costUSD:      number;
  provider:     ModelProvider;
  latencyMs:    number;
}

const REQUEST_TIMEOUT = 90_000; // 90s

const ROUTING_TABLE: Record<TaskType, { primary: ModelConfig; fallback: ModelConfig }> = {

  // ── PHASE 1 ──────────────────────────────────────────────

  intent_analysis: {
    primary:  { provider: 'groq',       model: 'llama-3.3-70b-versatile',            maxTokens: 1000, temperature: 0.3, costPer1kTokens: 0.0001 },
    fallback: { provider: 'openrouter', model: 'meta-llama/llama-3.3-70b-instruct',  maxTokens: 1000, temperature: 0.3, costPer1kTokens: 0.0002 },
  },
  planning: {
    primary:  { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 4000, temperature: 0.4, costPer1kTokens: 0.003 },
    fallback: { provider: 'openrouter', model: 'google/gemini-pro-1.5',               maxTokens: 4000, temperature: 0.4, costPer1kTokens: 0.0035 },
  },
  architecture: {
    primary:  { provider: 'openrouter', model: 'mistralai/mistral-large-2407',        maxTokens: 4000, temperature: 0.3, costPer1kTokens: 0.003 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 4000, temperature: 0.3, costPer1kTokens: 0.005 },
  },
  frontend_code: {
    primary:  { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 8000, temperature: 0.2, costPer1kTokens: 0.003 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 8000, temperature: 0.2, costPer1kTokens: 0.005 },
  },
  backend_code: {
    primary:  { provider: 'openrouter', model: 'qwen/qwen-2.5-coder-32b-instruct',   maxTokens: 8000, temperature: 0.2, costPer1kTokens: 0.0015 },
    fallback: { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 8000, temperature: 0.2, costPer1kTokens: 0.003 },
  },
  database_design: {
    primary:  { provider: 'openrouter', model: 'qwen/qwen-2.5-coder-32b-instruct',   maxTokens: 4000, temperature: 0.2, costPer1kTokens: 0.0015 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 4000, temperature: 0.2, costPer1kTokens: 0.005 },
  },
  debugging: {
    primary:  { provider: 'openrouter', model: 'deepseek/deepseek-r1',               maxTokens: 6000, temperature: 0.1, costPer1kTokens: 0.002 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 6000, temperature: 0.1, costPer1kTokens: 0.005 },
  },
  self_healing: {
    primary:  { provider: 'openrouter', model: 'deepseek/deepseek-r1',               maxTokens: 6000, temperature: 0.1, costPer1kTokens: 0.002 },
    fallback: { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 6000, temperature: 0.1, costPer1kTokens: 0.003 },
  },
  security_scan: {
    primary:  { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 4000, temperature: 0.1, costPer1kTokens: 0.005 },
    fallback: { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 4000, temperature: 0.1, costPer1kTokens: 0.003 },
  },
  documentation: {
    primary:  { provider: 'openrouter', model: 'google/gemini-pro-1.5',               maxTokens: 4000, temperature: 0.5, costPer1kTokens: 0.0035 },
    fallback: { provider: 'groq',       model: 'llama-3.3-70b-versatile',             maxTokens: 4000, temperature: 0.5, costPer1kTokens: 0.0001 },
  },
  deployment: {
    primary:  { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 3000, temperature: 0.2, costPer1kTokens: 0.005 },
    fallback: { provider: 'openrouter', model: 'qwen/qwen-2.5-coder-32b-instruct',   maxTokens: 3000, temperature: 0.2, costPer1kTokens: 0.0015 },
  },
  fast_draft: {
    primary:  { provider: 'groq',       model: 'llama-3.3-70b-versatile',             maxTokens: 4000, temperature: 0.3, costPer1kTokens: 0.0001 },
    fallback: { provider: 'openrouter', model: 'qwen/qwen-2.5-coder-32b-instruct',   maxTokens: 4000, temperature: 0.3, costPer1kTokens: 0.0015 },
  },
  indian_integration: {
    primary:  { provider: 'openrouter', model: 'google/gemini-pro-1.5',               maxTokens: 5000, temperature: 0.2, costPer1kTokens: 0.0035 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 5000, temperature: 0.2, costPer1kTokens: 0.005 },
  },
  code_review: {
    primary:  { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 4000, temperature: 0.2, costPer1kTokens: 0.003 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 4000, temperature: 0.2, costPer1kTokens: 0.005 },
  },
  simple_task: {
    primary:  { provider: 'openai',     model: 'gpt-4o-mini',                         maxTokens: 2000, temperature: 0.4, costPer1kTokens: 0.0002 },
    fallback: { provider: 'groq',       model: 'llama-3.3-70b-versatile',             maxTokens: 2000, temperature: 0.4, costPer1kTokens: 0.0001 },
  },

  // ── PHASE 2 ──────────────────────────────────────────────

  growth_ab: {
    primary:  { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 3000, temperature: 0.5, costPer1kTokens: 0.005 },
    fallback: { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 3000, temperature: 0.5, costPer1kTokens: 0.003 },
  },
  growth_seo: {
    primary:  { provider: 'openrouter', model: 'google/gemini-pro-1.5',               maxTokens: 2000, temperature: 0.4, costPer1kTokens: 0.0035 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 2000, temperature: 0.4, costPer1kTokens: 0.005 },
  },
  growth_analyze: {
    primary:  { provider: 'openrouter', model: 'deepseek/deepseek-r1',               maxTokens: 2000, temperature: 0.1, costPer1kTokens: 0.002 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 2000, temperature: 0.1, costPer1kTokens: 0.005 },
  },
  nlp_flow: {
    primary:  { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 4000, temperature: 0.2, costPer1kTokens: 0.003 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 4000, temperature: 0.2, costPer1kTokens: 0.005 },
  },
  figma_analysis: {
    primary:  { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 6000, temperature: 0.2, costPer1kTokens: 0.005 },
    fallback: { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 6000, temperature: 0.2, costPer1kTokens: 0.003 },
  },
  compliance_check: {
    primary:  { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 3000, temperature: 0.1, costPer1kTokens: 0.003 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 3000, temperature: 0.1, costPer1kTokens: 0.005 },
  },
  impact_analysis: {
    primary:  { provider: 'openrouter', model: 'deepseek/deepseek-r1',               maxTokens: 3000, temperature: 0.1, costPer1kTokens: 0.002 },
    fallback: { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 3000, temperature: 0.1, costPer1kTokens: 0.003 },
  },

  // ── PHASE 3 ──────────────────────────────────────────────

  simulation: {
    primary:  { provider: 'openrouter', model: 'deepseek/deepseek-r1',               maxTokens: 6000, temperature: 0.1, costPer1kTokens: 0.002 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 6000, temperature: 0.1, costPer1kTokens: 0.005 },
  },
  startup_market: {
    primary:  { provider: 'openrouter', model: 'google/gemini-pro-1.5',               maxTokens: 4000, temperature: 0.5, costPer1kTokens: 0.0035 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 4000, temperature: 0.5, costPer1kTokens: 0.005 },
  },
  startup_build: {
    primary:  { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 5000, temperature: 0.4, costPer1kTokens: 0.003 },
    fallback: { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 5000, temperature: 0.4, costPer1kTokens: 0.005 },
  },
  security_watch: {
    primary:  { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 4000, temperature: 0.1, costPer1kTokens: 0.005 },
    fallback: { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 4000, temperature: 0.1, costPer1kTokens: 0.003 },
  },
  auto_patch: {
    primary:  { provider: 'openrouter', model: 'deepseek/deepseek-r1',               maxTokens: 4000, temperature: 0.1, costPer1kTokens: 0.002 },
    fallback: { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 4000, temperature: 0.1, costPer1kTokens: 0.003 },
  },
  rag_build: {
    primary:  { provider: 'openai',     model: 'gpt-4o',                              maxTokens: 5000, temperature: 0.2, costPer1kTokens: 0.005 },
    fallback: { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 5000, temperature: 0.2, costPer1kTokens: 0.003 },
  },
  product_evolution: {
    primary:  { provider: 'openrouter', model: 'deepseek/deepseek-r1',               maxTokens: 6000, temperature: 0.2, costPer1kTokens: 0.002 },
    fallback: { provider: 'anthropic',  model: 'claude-3-5-sonnet-20241022',          maxTokens: 6000, temperature: 0.2, costPer1kTokens: 0.003 },
  },
};

// ── LLMRouter Class ───────────────────────────────────────

export class LLMRouter {
  private openai:    OpenAI;
  private anthropic: Anthropic;

  constructor() {
    if (!process.env.OPENAI_API_KEY)    console.warn('[LLMRouter] OPENAI_API_KEY missing');
    if (!process.env.ANTHROPIC_API_KEY) console.warn('[LLMRouter] ANTHROPIC_API_KEY missing');
    this.openai    = new OpenAI    ({ apiKey: process.env.OPENAI_API_KEY });
    this.anthropic = new Anthropic ({ apiKey: process.env.ANTHROPIC_API_KEY });
  }

  async route(taskType: TaskType, messages: LLMMessage[], systemPrompt?: string, fallback = false): Promise<LLMResponse> {
    const config = fallback ? ROUTING_TABLE[taskType].fallback : ROUTING_TABLE[taskType].primary;
    const start  = Date.now();
    try {
      let response: LLMResponse;
      if      (config.provider === 'anthropic') response = await this.callAnthropic(config, messages, systemPrompt);
      else if (config.provider === 'openai')    response = await this.callOpenAI   (config, messages, systemPrompt);
      else                                       response = await this.callOpenRouter(config, messages, systemPrompt);
      response.latencyMs = Date.now() - start;
      console.log(`[LLMRouter] ${taskType} → ${config.model} (${response.latencyMs}ms)`);
      return response;
    } catch (err: any) {
      console.error(`[LLMRouter] ${taskType} error (${config.provider}):`, err.message);
      if (!fallback) return this.route(taskType, messages, systemPrompt, true);
      throw err;
    }
  }

  private async callAnthropic(config: ModelConfig, messages: LLMMessage[], systemPrompt?: string): Promise<LLMResponse> {
    const res = await this.anthropic.messages.create({
      model:       config.model,
      max_tokens:  config.maxTokens,
      temperature: config.temperature,
      system:      systemPrompt || 'You are NeuraFix AI.',
      messages:    messages.filter(m => m.role !== 'system').map(m => ({ role: m.role as 'user'|'assistant', content: m.content })),
    });
    const input = res.usage.input_tokens, output = res.usage.output_tokens;
    return { content: res.content[0].type === 'text' ? res.content[0].text : '', model: config.model, inputTokens: input, outputTokens: output, costUSD: ((input + output) / 1000) * config.costPer1kTokens, provider: 'anthropic', latencyMs: 0 };
  }

  private async callOpenAI(config: ModelConfig, messages: LLMMessage[], systemPrompt?: string): Promise<LLMResponse> {
    const res = await this.openai.chat.completions.create({
      model:       config.model,
      messages:    [{ role: 'system', content: systemPrompt || 'You are NeuraFix AI.' }, ...messages],
      max_tokens:  config.maxTokens,
      temperature: config.temperature,
    });
    const input = res.usage?.prompt_tokens || 0, output = res.usage?.completion_tokens || 0;
    return { content: res.choices[0].message.content || '', model: config.model, inputTokens: input, outputTokens: output, costUSD: ((input + output) / 1000) * config.costPer1kTokens, provider: 'openai', latencyMs: 0 };
  }

  private async callOpenRouter(config: ModelConfig, messages: LLMMessage[], systemPrompt?: string): Promise<LLMResponse> {
    const isGroq = config.provider === 'groq';
    const base   = isGroq ? 'https://api.groq.com/openai/v1' : 'https://openrouter.ai/api/v1';
    const key    = isGroq ? process.env.GROQ_API_KEY : process.env.OPENROUTER_API_KEY;
    const res = await axios.post(`${base}/chat/completions`, {
      model:       config.model,
      messages:    [{ role: 'system', content: systemPrompt || 'You are NeuraFix AI.' }, ...messages],
      max_tokens:  config.maxTokens,
      temperature: config.temperature,
    }, { headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, timeout: REQUEST_TIMEOUT });
    const input = res.data.usage?.prompt_tokens || 0, output = res.data.usage?.completion_tokens || 0;
    return { content: res.data.choices[0].message.content || '', model: config.model, inputTokens: input, outputTokens: output, costUSD: ((input + output) / 1000) * config.costPer1kTokens, provider: config.provider, latencyMs: 0 };
  }

  static calculateCredits(input: number, output: number): number {
    const tokens = input + output;
    if (tokens < 1000)  return 1;
    if (tokens < 5000)  return 2;
    if (tokens < 15000) return 5;
    return Math.ceil(tokens / 3000);
  }
}

export const llmRouter = new LLMRouter();
