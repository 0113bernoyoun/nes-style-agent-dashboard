import { create } from 'zustand';
import type { Agent, AgentConfig, AgentState, DashboardState, LogEntry, LogLevel, UsageQuota } from '../types';
import { DEFAULT_XP_TO_NEXT_LEVEL, MAX_LOGS } from '../utils/constants';
import { generateId } from '../utils/formatters';

function createDefaultAgent(id: string): Agent {
  return {
    role: id,
    name: id.toUpperCase().replace(/-/g, '_'),
    state: 'idle',
    currentTask: null,
    level: 0,
    xp: 0,
    xpToNextLevel: DEFAULT_XP_TO_NEXT_LEVEL,
    tasksCompleted: 0,
    errorsFound: 0,
  };
}

interface DashboardActions {
  // Agent config actions
  setAgentConfigs: (configs: AgentConfig[]) => void;
  ensureAgent: (id: string) => void;

  // Agent actions
  setAgentState: (role: string, state: AgentState) => void;
  setAgentTask: (role: string, task: string | null) => void;
  incrementAgentXP: (role: string, amount: number) => void;
  incrementErrorsFound: (role: string) => void;
  incrementTasksCompleted: (role: string) => void;

  // System actions
  setTokenUsage: (used: number, total: number) => void;
  incrementCost: (amount: number) => void;
  setCost: (cost: number) => void;
  incrementUptime: () => void;
  setUptime: (seconds: number) => void;
  setConnectionStatus: (status: DashboardState['system']['connectionStatus']) => void;
  setQuota: (quota: UsageQuota | null) => void;
  setConnectionMode: (mode: DashboardState['system']['connectionMode']) => void;

  // Agent absolute setters (for WebSocket client)
  setAgentLevel: (role: string, level: number) => void;

  // Log actions
  addLog: (level: LogLevel, source: string, message: string) => void;

  // UI actions
  toggleMenu: () => void;
  toggleCSSSprites: () => void;
}

export const useDashboardStore = create<DashboardState & DashboardActions>((set) => ({
  // Initial state — empty, populated by server or MockEngine
  agents: {},
  agentConfigs: [],
  system: {
    tokenUsage: { used: 0, total: 200_000 },
    cost: 0,
    uptime: 0,
    connectionStatus: 'reconnecting',
    connectionMode: 'connecting',
    quota: null,
  },
  logs: [],
  ui: {
    menuOpen: false,
    useCSSSprites: false,
  },

  // Agent config actions
  setAgentConfigs: (configs) =>
    set((s) => {
      const agents = { ...s.agents };
      for (const config of configs) {
        if (!agents[config.id]) {
          agents[config.id] = createDefaultAgent(config.id);
        }
      }
      return { agentConfigs: configs, agents };
    }),

  ensureAgent: (id) =>
    set((s) => {
      if (s.agents[id]) return s;
      return { agents: { ...s.agents, [id]: createDefaultAgent(id) } };
    }),

  // Agent actions
  setAgentState: (role, state) =>
    set((s) => {
      const agent = s.agents[role];
      if (!agent) return s;
      return {
        agents: { ...s.agents, [role]: { ...agent, state } },
      };
    }),

  setAgentTask: (role, task) =>
    set((s) => {
      const agent = s.agents[role];
      if (!agent) return s;
      return {
        agents: { ...s.agents, [role]: { ...agent, currentTask: task } },
      };
    }),

  incrementAgentXP: (role, amount) =>
    set((s) => {
      const agent = s.agents[role];
      if (!agent) return s;
      let newXP = agent.xp + amount;
      let newLevel = agent.level;
      let newXPToNext = agent.xpToNextLevel;
      while (newXP >= newXPToNext) {
        newXP -= newXPToNext;
        newLevel += 1;
        newXPToNext = Math.floor(newXPToNext * 1.2);
      }
      return {
        agents: {
          ...s.agents,
          [role]: { ...agent, xp: newXP, level: newLevel, xpToNextLevel: newXPToNext },
        },
      };
    }),

  incrementErrorsFound: (role) =>
    set((s) => {
      const agent = s.agents[role];
      if (!agent) return s;
      return {
        agents: {
          ...s.agents,
          [role]: { ...agent, errorsFound: agent.errorsFound + 1 },
        },
      };
    }),

  incrementTasksCompleted: (role) =>
    set((s) => {
      const agent = s.agents[role];
      if (!agent) return s;
      return {
        agents: {
          ...s.agents,
          [role]: { ...agent, tasksCompleted: agent.tasksCompleted + 1 },
        },
      };
    }),

  // System actions
  setTokenUsage: (used, total) =>
    set((s) => ({
      system: { ...s.system, tokenUsage: { used, total } },
    })),

  incrementCost: (amount) =>
    set((s) => ({
      system: { ...s.system, cost: s.system.cost + amount },
    })),

  setCost: (cost) =>
    set((s) => ({
      system: { ...s.system, cost },
    })),

  incrementUptime: () =>
    set((s) => ({
      system: { ...s.system, uptime: s.system.uptime + 1 },
    })),

  setUptime: (seconds) =>
    set((s) => ({
      system: { ...s.system, uptime: seconds },
    })),

  setConnectionStatus: (status) =>
    set((s) => ({
      system: { ...s.system, connectionStatus: status },
    })),

  setQuota: (quota) =>
    set((s) => ({
      system: { ...s.system, quota },
    })),

  setConnectionMode: (mode) =>
    set((s) => ({
      system: { ...s.system, connectionMode: mode },
    })),

  setAgentLevel: (role, level) =>
    set((s) => {
      const agent = s.agents[role];
      if (!agent) return s;
      return {
        agents: { ...s.agents, [role]: { ...agent, level } },
      };
    }),

  // Log actions
  addLog: (level, source, message) =>
    set((s) => {
      const newLog: LogEntry = {
        id: generateId(),
        timestamp: Date.now(),
        level,
        source,
        message,
      };
      return { logs: [...s.logs, newLog].slice(-MAX_LOGS) };
    }),

  // UI actions
  toggleMenu: () =>
    set((s) => ({
      ui: { ...s.ui, menuOpen: !s.ui.menuOpen },
    })),

  toggleCSSSprites: () =>
    set((s) => ({
      ui: { ...s.ui, useCSSSprites: !s.ui.useCSSSprites },
    })),
}));

// Selector hooks for convenience
export const useAgent = (role: string) =>
  useDashboardStore((s) => s.agents[role] ?? null);

export const useAgentConfigs = () =>
  useDashboardStore((s) => s.agentConfigs);

export const useUptime = () =>
  useDashboardStore((s) => s.system.uptime);

export const useTokenUsage = () =>
  useDashboardStore((s) => s.system.tokenUsage);

export const useCost = () =>
  useDashboardStore((s) => s.system.cost);

export const useConnectionStatus = () =>
  useDashboardStore((s) => s.system.connectionStatus);

export const useConnectionMode = () =>
  useDashboardStore((s) => s.system.connectionMode);

export const useQuota = () =>
  useDashboardStore((s) => s.system.quota);

export const useLogs = () =>
  useDashboardStore((s) => s.logs);
