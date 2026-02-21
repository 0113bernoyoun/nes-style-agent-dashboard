import { useDashboardStore } from '../store';
import type { ServerMessage } from '../types';
import { parseUptime } from '../utils/formatters';
import type { DashboardEventHandler } from './mockEngine';

interface WebSocketClientOptions {
  url: string;
  maxRetries?: number;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onReconnecting?: (attempt: number) => void;
}

export class WebSocketClient implements DashboardEventHandler {
  #ws: WebSocket | null = null;
  #url: string;
  #maxRetries: number;
  #retryCount = 0;
  #retryTimer: ReturnType<typeof setTimeout> | null = null;
  #stopped = true;
  #onConnect?: () => void;
  #onDisconnect?: () => void;
  #onReconnecting?: (attempt: number) => void;

  constructor(options: WebSocketClientOptions) {
    this.#url = options.url;
    this.#maxRetries = options.maxRetries ?? 10;
    this.#onConnect = options.onConnect;
    this.#onDisconnect = options.onDisconnect;
    this.#onReconnecting = options.onReconnecting;
  }

  start(): void {
    if (!this.#stopped) return;
    this.#stopped = false;
    this.#retryCount = 0;
    this.#connect();
  }

  stop(): void {
    this.#stopped = true;
    if (this.#retryTimer) {
      clearTimeout(this.#retryTimer);
      this.#retryTimer = null;
    }
    if (this.#ws) {
      this.#ws.onopen = null;
      this.#ws.onclose = null;
      this.#ws.onmessage = null;
      this.#ws.onerror = null;
      this.#ws.close();
      this.#ws = null;
    }
  }

  #connect(): void {
    if (this.#stopped) return;

    try {
      this.#ws = new WebSocket(this.#url);
    } catch {
      this.#scheduleReconnect();
      return;
    }

    this.#ws.onopen = () => {
      this.#retryCount = 0;
      this.#onConnect?.();
    };

    this.#ws.onclose = () => {
      if (!this.#stopped) {
        this.#scheduleReconnect();
      }
    };

    this.#ws.onerror = (event) => {
      console.warn('[WebSocket] Connection error:', event);
      // onclose will fire after onerror, reconnect happens there
    };

    this.#ws.onmessage = (event: MessageEvent) => {
      try {
        const msg = JSON.parse(event.data as string) as ServerMessage;
        this.#dispatch(msg);
      } catch {
        // Ignore malformed messages
      }
    };
  }

  #scheduleReconnect(): void {
    if (this.#stopped) return;

    this.#retryCount += 1;
    if (this.#retryCount > this.#maxRetries) {
      this.#onDisconnect?.();
      return;
    }

    this.#onReconnecting?.(this.#retryCount);

    // Exponential backoff: 1s → 2s → 4s → ... → 30s cap
    const delay = Math.min(1000 * Math.pow(2, this.#retryCount - 1), 30000);
    this.#retryTimer = setTimeout(() => {
      this.#retryTimer = null;
      this.#connect();
    }, delay);
  }

  #dispatch(msg: ServerMessage): void {
    const store = useDashboardStore.getState();

    // Agent configs — process before agent states to initialize store
    if (msg.agentConfigs) {
      store.setAgentConfigs(msg.agentConfigs);
    }

    // System metrics
    if (msg.system) {
      store.setTokenUsage(msg.system.tokens, msg.system.maxTokens);
      store.setCost(msg.system.cost);
      store.setUptime(parseUptime(msg.system.uptime));
      store.setQuota(msg.system.quota ?? null);
    }

    // Agent states — auto-generate configs for agents not in agentConfigs
    if (msg.agents) {
      const currentConfigs = useDashboardStore.getState().agentConfigs;
      const configIds = new Set(currentConfigs.map((c) => c.id));
      const missingConfigs: import('../types').AgentConfig[] = [];

      for (const agent of msg.agents) {
        if (!configIds.has(agent.id)) {
          const color = this.#hashColor(agent.id);
          missingConfigs.push({
            id: agent.id,
            name: agent.id.toUpperCase().replace(/-/g, '_'),
            color,
            textColor: `text-${color === 'magenta' ? 'pink' : color}-400`,
          });
          configIds.add(agent.id);
        }
        store.ensureAgent(agent.id);
        store.setAgentState(agent.id, agent.status);
        store.setAgentTask(agent.id, agent.message || null);
        store.setAgentLevel(agent.id, agent.level);
      }

      if (missingConfigs.length > 0) {
        store.setAgentConfigs([...currentConfigs, ...missingConfigs]);
      }
    }

    // Log entry
    if (msg.log) {
      const parsed = this.#parseLogEntry(msg.log);
      store.addLog('info', parsed.source, parsed.message);
    }
  }

  static readonly #AUTO_COLORS = ['blue', 'red', 'green', 'yellow', 'magenta', 'cyan', 'orange', 'purple'] as const;

  #hashColor(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
    }
    return WebSocketClient.#AUTO_COLORS[Math.abs(hash) % WebSocketClient.#AUTO_COLORS.length];
  }

  #parseLogEntry(raw: string): { source: string; message: string } {
    // Expected format: "[HH:MM:SS] AGENT message..." or "[HH:MM:SS] message..."
    const match = raw.match(/^\[\d{2}:\d{2}:\d{2}\]\s+(\S+)\s+(.*)/);
    if (match) {
      const source = match[1];
      return { source, message: match[2] };
    }
    // Fallback: strip timestamp, attribute to system
    const stripped = raw.replace(/^\[\d{2}:\d{2}:\d{2}\]\s*/, '');
    return { source: 'system', message: stripped || raw };
  }
}
