export type AgentState = 'idle' | 'busy' | 'thinking' | 'error';
export type LogLevel = 'info' | 'warning' | 'error' | 'success' | 'system';

export interface AgentConfig {
  id: string;
  name: string;
  color: string;
  textColor: string;
  description?: string;
}

export interface Agent {
  role: string;
  name: string;
  state: AgentState;
  currentTask: string | null;
  level: number;
  xp: number;
  xpToNextLevel: number;
  tasksCompleted: number;
  errorsFound: number;
}

export interface UsageQuota {
  fiveHourPercent: number;
  weeklyPercent: number;
  fiveHourResetsAt: string | null;
  weeklyResetsAt: string | null;
}

export interface SystemStatus {
  tokenUsage: { used: number; total: number };
  cost: number;
  uptime: number;
  connectionStatus: 'connected' | 'disconnected' | 'reconnecting';
  connectionMode: 'websocket' | 'mock' | 'connecting';
  quota: UsageQuota | null;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  level: LogLevel;
  source: string;
  message: string;
}

export interface DashboardState {
  agents: Record<string, Agent>;
  agentConfigs: AgentConfig[];
  system: SystemStatus;
  logs: LogEntry[];
  ui: {
    menuOpen: boolean;
    useCSSSprites: boolean;
  };
}

export interface ServerMessage {
  system?: {
    tokens: number;
    maxTokens: number;
    cost: number;
    uptime: string; // "HHH:MM:SS"
    quota: UsageQuota | null;
  };
  agents?: {
    id: string;
    status: AgentState;
    level: number;
    message: string;
  }[];
  agentConfigs?: AgentConfig[];
  log?: string; // "[HH:MM:SS] message..."
}
