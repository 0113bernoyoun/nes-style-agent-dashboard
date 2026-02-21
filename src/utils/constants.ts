import type { AgentConfig, AgentState } from '../types';

// Legacy room configs (used for fallback)
const ROOM_CONFIG: Record<string, {
  title: string;
  color: string;
  textColor: string;
}> = {
  leader: { title: '<STRATEGY_ROOM>', color: 'blue', textColor: 'text-blue-400' },
  coder: { title: '<DEV_LAB>', color: 'red', textColor: 'text-red-400' },
  tester: { title: '<QA_TEST_ROOM>', color: 'green', textColor: 'text-green-400' },
  admin: { title: '<DATA_CENTER>', color: 'yellow', textColor: 'text-yellow-400' },
};

// Sprite positions for character extraction (object-position at scale(0.4) on 1536x1024)
const CHARACTER_SPRITE_POSITIONS: { x: number; y: number }[] = [
  { x: -180, y: -120 },   // index 0 (leader)
  { x: -460, y: -120 },   // index 1 (coder)
  { x: -770, y: -120 },   // index 2 (tester)
  { x: -1080, y: -120 },  // index 3 (admin)
];

// Status icon positions (at scale(0.1) from 614.4x409.6)
export const STATUS_SPRITE_POSITIONS: Record<AgentState, { x: number; y: number }> = {
  idle: { x: -45, y: -250 },
  busy: { x: -130, y: -250 },
  thinking: { x: -200, y: -250 },
  error: { x: -275, y: -250 },
};

export const LOG_COLORS: Record<string, string> = {
  info: 'text-white',
  warning: 'text-yellow-500',
  error: 'text-red-500',
  success: 'text-green-500',
  system: 'text-cyan-400',
};

export const MAX_LOGS = 200;

export const DEFAULT_XP_TO_NEXT_LEVEL = 1000;

// Legacy task pools (used for fallback)
export const TASK_POOLS: Record<string, string[]> = {
  leader: [
    '"Analyzing market..."',
    '"Planning sprint..."',
    '"Reviewing roadmap..."',
    '"Strategy meeting..."',
    '"Resource allocation..."',
    '"Setting priorities..."',
  ],
  coder: [
    'BUSY (COMPILING)',
    'Refactoring auth module',
    'Writing unit tests',
    'Debugging memory leak',
    'Deploying to staging',
    'Code review in progress',
  ],
  tester: [
    'Running test suite',
    'Bug hunting...',
    'Regression testing',
    'Load test active',
    'Validating edge cases',
    'Writing test reports',
  ],
  admin: [
    'Server maintenance',
    'Monitoring logs',
    'Backup in progress',
    'Scaling instances',
    'Certificate renewal',
    'Network diagnostics',
  ],
};

/** Generic task pool for unknown agents */
const GENERIC_TASK_POOL = [
  'Processing request...',
  'Analyzing data...',
  'Generating output...',
  'Reviewing context...',
  'Running task...',
];

/** Get room config for an agent, with fallback chain: legacy map → AgentConfig → default */
export function getRoomConfig(agentId: string, config?: AgentConfig): {
  title: string;
  color: string;
  textColor: string;
} {
  // Legacy match
  const legacy = ROOM_CONFIG[agentId];
  if (legacy) return legacy;

  // From AgentConfig
  if (config) {
    return {
      title: `<${config.name.replace(/_/g, '_')}>`,
      color: config.color,
      textColor: config.textColor,
    };
  }

  // Default
  return {
    title: `<${agentId.toUpperCase().replace(/-/g, '_')}>`,
    color: 'blue',
    textColor: 'text-blue-400',
  };
}

/** Get sprite position by index (cycles through 4 sprites) */
export function getSpritePosition(index: number): { x: number; y: number } {
  return CHARACTER_SPRITE_POSITIONS[index % CHARACTER_SPRITE_POSITIONS.length];
}

/** Get task pool for an agent, with legacy fallback → generic pool */
export function getTaskPool(agentId: string): string[] {
  return TASK_POOLS[agentId] ?? GENERIC_TASK_POOL;
}
