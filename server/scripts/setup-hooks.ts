import readline from 'node:readline';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function ask(question: string, defaultValue: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(`${question} [${defaultValue}]: `, (answer) => {
      resolve(answer.trim() || defaultValue);
    });
  });
}

function askChoice(question: string, options: string[]): Promise<number> {
  return new Promise((resolve) => {
    console.log(`\n${question}`);
    options.forEach((opt, i) => console.log(`  ${i === 0 ? '>' : ' '} ${i + 1}. ${opt}`));
    rl.question(`Choose (1-${options.length}): `, (answer) => {
      const idx = parseInt(answer.trim(), 10) - 1;
      resolve(idx >= 0 && idx < options.length ? idx : 0);
    });
  });
}

function expandHome(p: string): string {
  if (p.startsWith('~')) {
    return path.join(os.homedir(), p.slice(1));
  }
  return p;
}

function buildHooks(port: number) {
  const curlCmd = `curl -s -X POST http://localhost:${port}/events -H 'Content-Type: application/json' -d @- 2>/dev/null || true`;
  const hookEntry = [{ hooks: [{ type: 'command', command: curlCmd }] }];
  return {
    SubagentStart: hookEntry,
    SubagentStop: hookEntry,
    SessionStart: hookEntry,
    Stop: hookEntry,
  };
}

function mergeSettings(existing: Record<string, unknown>, hooks: Record<string, unknown>): Record<string, unknown> {
  const result = { ...existing };
  const existingHooks = (result.hooks ?? {}) as Record<string, unknown>;
  result.hooks = { ...existingHooks, ...hooks };
  return result;
}

async function main() {
  console.log('');
  console.log('  NES Agent Dashboard - Hook Setup');
  console.log('  ================================');
  console.log('');

  // 1. Claude config directory
  const claudeDir = expandHome(await ask('? Claude config directory', '~/.claude'));

  if (!fs.existsSync(claudeDir)) {
    console.log(`\n  Warning: Directory ${claudeDir} does not exist.`);
    console.log('  It will be created when Claude Code runs.\n');
  }

  // 2. Server port
  const portStr = await ask('? Dashboard server port', '8598');
  const port = parseInt(portStr, 10) || 8598;

  // 3. Install scope
  const scopeIdx = await askChoice('? Install hooks globally or for this project only?', [
    'Project only (.claude/settings.local.json)',
    `Global (${claudeDir}/settings.json)`,
  ]);

  const projectRoot = path.resolve(import.meta.dirname, '..', '..');
  let settingsPath: string;

  if (scopeIdx === 0) {
    // Project-level
    const projectClaudeDir = path.join(projectRoot, '.claude');
    if (!fs.existsSync(projectClaudeDir)) {
      fs.mkdirSync(projectClaudeDir, { recursive: true });
    }
    settingsPath = path.join(projectClaudeDir, 'settings.local.json');
  } else {
    // Global
    if (!fs.existsSync(claudeDir)) {
      fs.mkdirSync(claudeDir, { recursive: true });
    }
    settingsPath = path.join(claudeDir, 'settings.json');
  }

  // 4. Merge hooks into existing settings
  let existing: Record<string, unknown> = {};
  if (fs.existsSync(settingsPath)) {
    try {
      existing = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    } catch {
      console.log(`  Warning: Could not parse existing ${settingsPath}, starting fresh.`);
    }
  }

  const hooks = buildHooks(port);
  const merged = mergeSettings(existing, hooks);
  fs.writeFileSync(settingsPath, JSON.stringify(merged, null, 2) + '\n');

  // 5. Write server .env
  const serverDir = path.resolve(import.meta.dirname, '..');
  const envPath = path.join(serverDir, '.env');
  const envContent = `PORT=${port}\nCLAUDE_DIR=${claudeDir.replace(os.homedir(), '~')}\n`;
  fs.writeFileSync(envPath, envContent);

  // 6. Write frontend .env.local
  const frontendEnvPath = path.join(projectRoot, '.env.local');
  const frontendEnv = `VITE_WS_URL=ws://localhost:${port}/ws/agents\nVITE_API_BASE_URL=http://localhost:${port}/api\n`;
  fs.writeFileSync(frontendEnvPath, frontendEnv);

  console.log('');
  console.log('  Hooks installed! 4 events configured:');
  console.log('    SubagentStart, SubagentStop, SessionStart, Stop');
  console.log('');
  console.log(`  Settings: ${settingsPath}`);
  console.log(`  Server .env: ${envPath}`);
  console.log(`  Frontend .env.local: ${frontendEnvPath}`);
  console.log('');
  console.log("  Run 'npm run dev:all' from project root to start dashboard + server.");
  console.log('');

  rl.close();
}

main().catch((err) => {
  console.error('Setup failed:', err);
  rl.close();
  process.exit(1);
});
