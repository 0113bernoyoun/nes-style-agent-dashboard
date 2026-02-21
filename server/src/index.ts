import http from 'node:http';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { createState, buildMessage, ensureRoleState, type ServerState } from './state.js';
import {
  discoverAgents,
  resolveAgentsDir,
  resolveAgentId,
  generateConfig,
  readAgentFile,
  DEFAULT_AGENT_CONFIGS,
} from './agentDiscovery.js';
import { JsonlReader } from './jsonlReader.js';
import { Broadcaster } from './broadcast.js';
import { fetchUsage } from './usageApi.js';

// ── Config ──────────────────────────────────────────────
const PORT = parseInt(process.env.PORT ?? '8598', 10);

// ── Agent Discovery ─────────────────────────────────────
const agentsDir = resolveAgentsDir();
const discoveredConfigs = discoverAgents(agentsDir);
const usingDefaults = discoveredConfigs.length === 0;
const initialConfigs = usingDefaults ? DEFAULT_AGENT_CONFIGS : discoveredConfigs;

console.log(`[server] Agent discovery: found ${discoveredConfigs.length} agents in ${agentsDir}`);
if (usingDefaults) {
  console.log('[server] Using default 4-agent layout (legacy fallback)');
} else {
  console.log(`[server] Using custom agents: ${initialConfigs.map((c) => c.id).join(', ')}`);
}

// ── State ───────────────────────────────────────────────
const state = createState(initialConfigs, usingDefaults);
const jsonlReaders: JsonlReader[] = [];

// ── Express + HTTP ──────────────────────────────────────
const app = express();
app.use(cors({
  origin: [`http://localhost:8399`, `http://localhost:${PORT}`],
  methods: ['GET', 'POST'],
}));
app.use(express.json({ limit: '10kb' }));

const httpServer = http.createServer(app);
const broadcaster = new Broadcaster(httpServer, state);

// ── Helper ──────────────────────────────────────────────
function startJsonlReader(filePath: string): void {
  const reader = new JsonlReader(filePath, state, {
    onUpdate: () => broadcaster.broadcast(),
  });
  jsonlReaders.push(reader);
  reader.start();
}

function getMostRecentAgent(agentId: string, state: ServerState) {
  let latest: { id: string; agent: { agentId: string; type: string; startTime: number } } | null = null;
  for (const [id, agent] of state.agents) {
    if (agent.agentId === agentId) {
      if (!latest || agent.startTime > latest.agent.startTime) {
        latest = { id, agent };
      }
    }
  }
  return latest;
}

function updateRoleState(agentId: string): void {
  ensureRoleState(state, agentId);
  const mostRecent = getMostRecentAgent(agentId, state);
  if (mostRecent) {
    state.roleState[agentId].status = 'busy';
    state.roleState[agentId].message = mostRecent.agent.type;
  } else {
    state.roleState[agentId].status = 'idle';
    state.roleState[agentId].message = null;
  }
}

// ── Routes ──────────────────────────────────────────────

/** POST /events — Receive Claude Code hook events */
app.post('/events', (req, res) => {
  const body = req.body as Record<string, unknown>;
  const hookEvent = body.hook_event_name as string | undefined;

  if (!hookEvent) {
    res.status(400).json({ error: 'Missing hook_event_name' });
    return;
  }

  // Initialize session startTime on first event
  if (state.session.startTime === 0) {
    state.session.startTime = Date.now();
  }

  switch (hookEvent) {
    case 'SubagentStart': {
      const agentInstanceId = body.agent_id as string;
      const agentType = body.agent_type as string ?? 'unknown';
      const transcriptPath = body.transcript_path as string | undefined;
      const resolvedId = resolveAgentId(agentType, state.agentConfigs, state.usingDefaults);

      // If the resolved agent is not in our configs, try to discover it
      if (!state.agentConfigs.find((c) => c.id === resolvedId)) {
        // Try reading the .md file for this agent
        const agentFilePath = path.join(agentsDir, `${resolvedId}.md`);
        const discovered = readAgentFile(agentFilePath);
        const newConfig = discovered ?? generateConfig(resolvedId);
        state.agentConfigs.push(newConfig);
        ensureRoleState(state, resolvedId);
      }

      state.agents.set(agentInstanceId, { agentId: resolvedId, type: agentType, startTime: Date.now() });
      updateRoleState(resolvedId);

      if (transcriptPath) {
        startJsonlReader(transcriptPath);
      }

      broadcaster.broadcastLog(`SYSTEM ${agentType} agent started → ${resolvedId.toUpperCase()}`);
      broadcaster.broadcast();
      break;
    }

    case 'SubagentStop': {
      const agentInstanceId = body.agent_id as string;
      const existing = state.agents.get(agentInstanceId);
      if (existing) {
        state.agents.delete(agentInstanceId);
        ensureRoleState(state, existing.agentId);
        state.roleState[existing.agentId].level += 1;
        updateRoleState(existing.agentId);
        broadcaster.broadcastLog(`SYSTEM ${existing.type} agent stopped (${existing.agentId.toUpperCase()} lvl ${state.roleState[existing.agentId].level})`);
      }
      broadcaster.broadcast();
      break;
    }

    case 'SessionStart': {
      const sessionId = body.session_id as string | undefined;
      const transcriptPath = body.transcript_path as string | undefined;

      if (sessionId) state.session.id = sessionId;
      if (transcriptPath) {
        state.session.transcriptPath = transcriptPath;
        startJsonlReader(transcriptPath);
      }
      state.session.startTime = Date.now();

      broadcaster.broadcastLog('SYSTEM Session started');
      broadcaster.broadcast();
      break;
    }

    case 'Stop': {
      // Final usage/cost update
      const totalCost = body.total_cost_usd as number | undefined;
      if (typeof totalCost === 'number') {
        state.session.costUsd = totalCost;
      }

      const usage = body.usage as Record<string, number> | undefined;
      if (usage) {
        if (typeof usage.input_tokens === 'number') state.session.inputTokens = usage.input_tokens;
        if (typeof usage.output_tokens === 'number') state.session.outputTokens = usage.output_tokens;
      }

      // Set all agents idle
      state.agents.clear();
      for (const agentId of Object.keys(state.roleState)) {
        state.roleState[agentId].status = 'idle';
        state.roleState[agentId].message = null;
      }

      broadcaster.broadcastLog('SYSTEM Session stopped');
      broadcaster.broadcast();
      break;
    }

    default: {
      // Unknown hook event — log and accept
      broadcaster.broadcastLog(`SYSTEM Unknown hook event: ${hookEvent}`);
      broadcaster.broadcast();
    }
  }

  res.json({ ok: true });
});

/** GET /api/status — Current state snapshot */
app.get('/api/status', (_req, res) => {
  res.json(buildMessage(state));
});

/** POST /api/control/save — Save state snapshot */
app.post('/api/control/save', (_req, res) => {
  // Omit sensitive fields from the save response
  const { transcriptPath, id, ...safeSession } = state.session;
  void transcriptPath; void id;
  const snapshot = {
    timestamp: Date.now(),
    state: buildMessage(state),
    session: safeSession,
  };
  console.log('[save]', JSON.stringify(snapshot));
  res.json({ ok: true, snapshot });
});

/** POST /api/control/stop — Graceful shutdown (localhost only) */
app.post('/api/control/stop', (req, res) => {
  const remoteAddr = req.socket.remoteAddress;
  if (remoteAddr !== '127.0.0.1' && remoteAddr !== '::1' && remoteAddr !== '::ffff:127.0.0.1') {
    res.status(403).json({ error: 'Forbidden: localhost only' });
    return;
  }
  res.json({ ok: true, message: 'Shutting down...' });
  setTimeout(() => {
    cleanup();
    process.exit(0);
  }, 500);
});

// ── Periodic Usage Polling ──────────────────────────────
let usageInterval: ReturnType<typeof setInterval> | null = null;

async function pollUsage(): Promise<void> {
  try {
    const quota = await fetchUsage();
    state.session.quota = quota;
  } catch (err) {
    console.log('[server] Usage poll error:', (err as Error).message);
  }
}

function startUsagePolling(): void {
  // Fetch immediately, then every 60 seconds
  void pollUsage();
  usageInterval = setInterval(() => void pollUsage(), 60_000);
}

// ── Cleanup ─────────────────────────────────────────────
function cleanup(): void {
  if (usageInterval) {
    clearInterval(usageInterval);
    usageInterval = null;
  }
  broadcaster.close();
  for (const reader of jsonlReaders) {
    reader.stop();
  }
}

process.on('SIGINT', () => {
  console.log('\n[server] Shutting down...');
  cleanup();
  process.exit(0);
});

process.on('SIGTERM', () => {
  cleanup();
  process.exit(0);
});

// ── Start ───────────────────────────────────────────────
httpServer.listen(PORT, () => {
  console.log(`[server] NES Dashboard server running on http://localhost:${PORT}`);
  console.log(`[server] WebSocket endpoint: ws://localhost:${PORT}/ws/agents`);
  console.log(`[server] Hook endpoint: POST http://localhost:${PORT}/events`);
  broadcaster.startPeriodicBroadcast();
  startUsagePolling();
});
