import type { AgentConfig } from './agentDiscovery.js';
import type { UsageQuota } from './usageApi.js';

export interface ActiveAgent {
  agentId: string;
  type: string;
  startTime: number;
}

export interface RoleSnapshot {
  status: 'idle' | 'busy';
  message: string | null;
  level: number;
}

export interface SessionState {
  id: string | null;
  transcriptPath: string | null;
  startTime: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costUsd: number;
  model: string | null;
  maxTokens: number;
  quota: UsageQuota | null;
}

export interface ServerState {
  agents: Map<string, ActiveAgent>;
  roleState: Record<string, RoleSnapshot>;
  agentConfigs: AgentConfig[];
  usingDefaults: boolean;
  session: SessionState;
}

// Model pricing: USD per 1M tokens
const MODEL_PRICING: Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }> = {
  'claude-opus-4': { input: 15, output: 75, cacheRead: 1.5, cacheWrite: 18.75 },
  'claude-opus-4-6': { input: 15, output: 75, cacheRead: 1.5, cacheWrite: 18.75 },
  'claude-sonnet-4': { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
  'claude-sonnet-4-6': { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
  'claude-haiku-4-5': { input: 0.8, output: 4, cacheRead: 0.08, cacheWrite: 1.0 },
};

function defaultRoleSnapshot(): RoleSnapshot {
  return { status: 'idle', message: null, level: 0 };
}

/** Ensure a roleState entry exists for the given agentId */
export function ensureRoleState(state: ServerState, agentId: string): void {
  if (!state.roleState[agentId]) {
    state.roleState[agentId] = defaultRoleSnapshot();
  }
}

export function createState(initialConfigs: AgentConfig[], usingDefaults: boolean): ServerState {
  const roleState: Record<string, RoleSnapshot> = {};
  for (const config of initialConfigs) {
    roleState[config.id] = defaultRoleSnapshot();
  }

  return {
    agents: new Map(),
    roleState,
    agentConfigs: initialConfigs,
    usingDefaults,
    session: {
      id: null,
      transcriptPath: null,
      startTime: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      costUsd: 0,
      model: null,
      maxTokens: 200_000,
      quota: null,
    },
  };
}

/** Get pricing for a model. Falls back to Sonnet pricing. */
function getPricing(model: string | null) {
  if (!model) return MODEL_PRICING['claude-sonnet-4'];
  // Try exact match first, then prefix match
  if (MODEL_PRICING[model]) return MODEL_PRICING[model];
  for (const key of Object.keys(MODEL_PRICING)) {
    if (model.startsWith(key)) return MODEL_PRICING[key];
  }
  return MODEL_PRICING['claude-sonnet-4'];
}

/** Accumulate token usage from a JSONL entry's usage field. */
export function accumulateUsage(
  state: ServerState,
  usage: {
    input_tokens?: number;
    output_tokens?: number;
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
  },
  model?: string,
): void {
  if (model && !state.session.model) {
    state.session.model = model;
  }

  const input = usage.input_tokens ?? 0;
  const output = usage.output_tokens ?? 0;
  const cacheRead = usage.cache_read_input_tokens ?? 0;
  const cacheWrite = usage.cache_creation_input_tokens ?? 0;

  state.session.inputTokens += input;
  state.session.outputTokens += output;
  state.session.cacheReadTokens += cacheRead;
  state.session.cacheWriteTokens += cacheWrite;

  const pricing = getPricing(model ?? state.session.model);
  state.session.costUsd +=
    (input / 1_000_000) * pricing.input +
    (output / 1_000_000) * pricing.output +
    (cacheRead / 1_000_000) * pricing.cacheRead +
    (cacheWrite / 1_000_000) * pricing.cacheWrite;
}

/** Format uptime in seconds to "HHH:MM:SS". */
export function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(3, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Build the ServerMessage payload for WebSocket broadcast. */
export function buildMessage(state: ServerState) {
  const uptimeSeconds = state.session.startTime > 0
    ? Math.floor((Date.now() - state.session.startTime) / 1000)
    : 0;

  return {
    system: {
      tokens: state.session.inputTokens + state.session.outputTokens,
      maxTokens: state.session.maxTokens,
      cost: Math.round(state.session.costUsd * 10000) / 10000, // 4 decimal places
      uptime: formatUptime(uptimeSeconds),
      quota: state.session.quota,
    },
    agents: Object.keys(state.roleState).map((agentId) => ({
      id: agentId,
      status: state.roleState[agentId].status,
      level: state.roleState[agentId].level,
      message: state.roleState[agentId].message ?? '',
    })),
    agentConfigs: state.agentConfigs,
  };
}
