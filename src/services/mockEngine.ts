import { useDashboardStore } from '../store';
import type { AgentConfig, AgentState, LogLevel } from '../types';
import { getTaskPool } from '../utils/constants';

export interface DashboardEventHandler {
  start(): void;
  stop(): void;
}

/** Default mock configs — used when no agentConfigs are set in store */
const DEFAULT_MOCK_CONFIGS: AgentConfig[] = [
  { id: 'leader', name: 'LEADER', color: 'blue', textColor: 'text-blue-400' },
  { id: 'coder', name: 'CODER', color: 'red', textColor: 'text-red-400' },
  { id: 'tester', name: 'TESTER', color: 'green', textColor: 'text-green-400' },
  { id: 'admin', name: 'ADMIN', color: 'yellow', textColor: 'text-yellow-400' },
];

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class MockEngine implements DashboardEventHandler {
  private timers: ReturnType<typeof setInterval>[] = [];
  private running = false;

  start(): void {
    if (this.running) return;
    this.running = true;
    const getStore = useDashboardStore.getState;
    const {
      setAgentConfigs,
      setAgentState,
      setAgentTask,
      incrementAgentXP,
      incrementErrorsFound,
      incrementTasksCompleted,
      incrementCost,
      incrementUptime,
      setTokenUsage,
      addLog,
    } = useDashboardStore.getState();

    // Initialize configs if empty
    const currentConfigs = getStore().agentConfigs;
    if (currentConfigs.length === 0) {
      setAgentConfigs(DEFAULT_MOCK_CONFIGS);
    }

    const getAgentIds = () => getStore().agentConfigs.map((c) => c.id);

    // Set initial mock state
    const initialIds = getAgentIds();
    for (const id of initialIds) {
      setAgentState(id, pickRandom<AgentState>(['idle', 'busy', 'thinking']));
      setAgentTask(id, pickRandom(getTaskPool(id)));
    }

    // Initial logs
    addLog('success', 'system', 'System boot successful.');
    addLog('info', 'system', 'Mock engine activated.');

    // Uptime counter: every 1s
    this.timers.push(
      setInterval(() => {
        incrementUptime();
      }, 1000)
    );

    // Agent state transitions: every 3-8s
    this.timers.push(
      setInterval(() => {
        const agentIds = getAgentIds();
        if (agentIds.length === 0) return;
        const role = pickRandom(agentIds);
        const agent = getStore().agents[role];
        if (!agent) return;

        // Weighted state transitions
        let newState: AgentState;
        const rand = Math.random();
        if (rand < 0.05) {
          newState = 'error';
        } else if (rand < 0.35) {
          newState = 'idle';
        } else if (rand < 0.65) {
          newState = 'busy';
        } else {
          newState = 'thinking';
        }

        if (newState !== agent.state) {
          setAgentState(role, newState);

          // Assign task based on new state
          if (newState === 'idle') {
            setAgentTask(role, null);
          } else {
            setAgentTask(role, pickRandom(getTaskPool(role)));
          }

          // Generate log for state change
          const stateLogMap: Record<AgentState, { level: LogLevel; msg: string }> = {
            idle: { level: 'info', msg: `${agent.name} is now idle.` },
            busy: { level: 'info', msg: `${agent.name} started working.` },
            thinking: { level: 'info', msg: `${agent.name} is analyzing...` },
            error: { level: 'error', msg: `${agent.name} encountered an error!` },
          };

          const logInfo = stateLogMap[newState];
          addLog(logInfo.level, role, logInfo.msg);

          // XP gain and task completion on transitioning away from busy
          if (agent.state === 'busy' && newState !== 'busy') {
            incrementAgentXP(role, randomInt(10, 50));
            incrementTasksCompleted(role);
          }

          // Error tracking — any agent can have errors
          if (newState === 'error') {
            incrementErrorsFound(role);
          }
        }
      }, randomInt(3000, 8000))
    );

    // Log generation: every 1-3s
    this.timers.push(
      setInterval(() => {
        const agentIds = getAgentIds();
        const sources = [...agentIds, 'system'];
        const source = pickRandom(sources);
        const messages: { level: LogLevel; message: string }[] = [
          { level: 'info', message: 'Agent gained 50 EXP.' },
          { level: 'success', message: 'New feature deployed to staging.' },
          { level: 'info', message: 'Strategy initiated.' },
          { level: 'warning', message: 'High memory usage detected.' },
          { level: 'info', message: 'Tokens consumed: 5 units.' },
          { level: 'success', message: 'Checkpoint saved.' },
          { level: 'info', message: 'Sprint planning complete.' },
          { level: 'warning', message: 'Disk usage at 78%.' },
          { level: 'error', message: 'Test suite failed: 3 assertions.' },
          { level: 'success', message: 'Pull request merged successfully.' },
          { level: 'info', message: 'Server health: all nodes green.' },
          { level: 'info', message: 'Roadmap milestone unlocked.' },
          { level: 'warning', message: 'Rate limit approaching.' },
          { level: 'success', message: 'All regression tests passed!' },
        ];
        const msg = pickRandom(messages);
        addLog(msg.level, source, msg.message);
      }, randomInt(1000, 3000))
    );

    // Token/cost increments: every 5s
    this.timers.push(
      setInterval(() => {
        const sys = getStore().system;
        const newUsed = Math.min(
          sys.tokenUsage.total,
          sys.tokenUsage.used + randomInt(1, 10)
        );

        // Reset tokens when full (simulating refill)
        if (newUsed >= sys.tokenUsage.total) {
          setTokenUsage(randomInt(100, 300), sys.tokenUsage.total);
          addLog('success', 'system', 'Token pool refilled!');
        } else {
          setTokenUsage(newUsed, sys.tokenUsage.total);
        }

        incrementCost(randomInt(1, 15));
      }, 5000)
    );
  }

  stop(): void {
    this.running = false;
    this.timers.forEach(clearInterval);
    this.timers = [];
  }
}
