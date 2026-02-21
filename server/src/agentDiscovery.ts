import fs from 'node:fs';
import path from 'node:path';

export interface AgentConfig {
  id: string;
  name: string;
  color: string;
  textColor: string;
  description?: string;
}

/** Color → Tailwind text class mapping */
const COLOR_TEXT_MAP: Record<string, string> = {
  yellow: 'text-yellow-400',
  blue: 'text-blue-400',
  green: 'text-green-400',
  red: 'text-red-400',
  magenta: 'text-pink-400',
  cyan: 'text-cyan-400',
  orange: 'text-orange-400',
  purple: 'text-purple-400',
  white: 'text-white',
};

/** Legacy 4-agent fallback configs */
export const DEFAULT_AGENT_CONFIGS: AgentConfig[] = [
  { id: 'leader', name: 'LEADER', color: 'blue', textColor: 'text-blue-400' },
  { id: 'coder', name: 'CODER', color: 'red', textColor: 'text-red-400' },
  { id: 'tester', name: 'TESTER', color: 'green', textColor: 'text-green-400' },
  { id: 'admin', name: 'ADMIN', color: 'yellow', textColor: 'text-yellow-400' },
];

/** Legacy mapping of built-in agent_type → 4-role IDs (from old agentMapper.ts) */
const LEGACY_ROLE_MAP: Record<string, string> = {
  // Leader — planning, architecture, analysis
  'Plan': 'leader',
  'planner': 'leader',
  'architect': 'leader',
  'analyst': 'leader',
  'critic': 'leader',
  'system-architect': 'leader',
  'architect-medium': 'leader',
  'architect-low': 'leader',

  // Coder — implementation, execution
  'general-purpose': 'coder',
  'Bash': 'coder',
  'executor': 'coder',
  'executor-high': 'coder',
  'executor-low': 'coder',
  'refactoring-expert': 'coder',
  'python-expert': 'coder',
  'backend-architect': 'coder',
  'frontend-architect': 'coder',
  'designer': 'coder',
  'designer-high': 'coder',
  'designer-low': 'coder',
  'writer': 'coder',

  // Tester — QA, testing, review
  'qa-tester': 'tester',
  'qa-tester-high': 'tester',
  'tdd-guide': 'tester',
  'tdd-guide-low': 'tester',
  'code-reviewer': 'tester',
  'code-reviewer-low': 'tester',
  'quality-engineer': 'tester',

  // Admin — explore, build, research, security, devops
  'Explore': 'admin',
  'explore-medium': 'admin',
  'explore-high': 'admin',
  'build-fixer': 'admin',
  'build-fixer-low': 'admin',
  'researcher': 'admin',
  'researcher-low': 'admin',
  'security-reviewer': 'admin',
  'security-reviewer-low': 'admin',
  'security-engineer': 'admin',
  'devops-architect': 'admin',
  'performance-engineer': 'admin',
  'root-cause-analyst': 'admin',
  'scientist': 'admin',
  'scientist-high': 'admin',
  'scientist-low': 'admin',
  'vision': 'admin',
};

/** Hash-based color generation for unknown agents */
const AUTO_COLORS = ['blue', 'red', 'green', 'yellow', 'magenta', 'cyan', 'orange', 'purple'];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/** Generate a config for an unknown agent type with hash-based color */
export function generateConfig(agentType: string): AgentConfig {
  const color = AUTO_COLORS[hashString(agentType) % AUTO_COLORS.length];
  return {
    id: agentType,
    name: agentType.toUpperCase().replace(/-/g, '_'),
    color,
    textColor: COLOR_TEXT_MAP[color] ?? 'text-white',
  };
}

/** Parse simple YAML frontmatter from a markdown file */
function parseFrontmatter(content: string): Record<string, string> | null {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return null;
  const result: Record<string, string> = {};
  const lines = match[1].split('\n');
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const idx = line.indexOf(':');
    if (idx === -1) { i++; continue; }
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();

    // Handle multiline quoted strings: opening quote without closing quote on same line
    if ((value.startsWith('"') && !value.endsWith('"')) || (value.startsWith("'") && !value.endsWith("'"))) {
      const quote = value[0];
      const parts = [value.slice(1)]; // remove opening quote
      i++;
      while (i < lines.length) {
        const nextLine = lines[i];
        if (nextLine.trimEnd().endsWith(quote)) {
          parts.push(nextLine.trimEnd().slice(0, -1)); // remove closing quote
          break;
        }
        parts.push(nextLine);
        i++;
      }
      value = parts.join('\n');
    } else if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      // Single-line quoted string — strip quotes
      value = value.slice(1, -1);
    }

    result[key] = value;
    i++;
  }
  return result;
}

/** Read a single agent .md file and return an AgentConfig */
export function readAgentFile(filePath: string): AgentConfig | null {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const fm = parseFrontmatter(content);
    if (!fm || !fm.name) return null;

    const id = fm.name;
    const color = fm.color ?? 'blue';
    return {
      id,
      name: id.toUpperCase().replace(/-/g, '_'),
      color,
      textColor: COLOR_TEXT_MAP[color] ?? 'text-white',
      description: fm.description,
    };
  } catch {
    return null;
  }
}

/** Resolve the .claude/agents/ directory path */
export function resolveAgentsDir(): string {
  return path.join(process.cwd(), '.claude', 'agents');
}

/** Discover all agent configs from .claude/agents/*.md */
export function discoverAgents(dir: string): AgentConfig[] {
  try {
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
    const configs: AgentConfig[] = [];
    for (const file of files) {
      const config = readAgentFile(path.join(dir, file));
      if (config) configs.push(config);
    }
    return configs;
  } catch {
    return [];
  }
}

/** Resolve an agent_type to an agentId.
 *  - If using defaults (legacy mode): map via LEGACY_ROLE_MAP
 *  - If using custom agents: use agent_type directly as the ID
 */
export function resolveAgentId(agentType: string, configs: AgentConfig[], usingDefaults: boolean): string {
  if (usingDefaults) {
    return LEGACY_ROLE_MAP[agentType] ?? 'coder';
  }
  // In custom mode, check if agentType matches any config id
  const found = configs.find((c) => c.id === agentType);
  if (found) return found.id;
  // Not found — return as-is (will get a generated config)
  return agentType;
}
