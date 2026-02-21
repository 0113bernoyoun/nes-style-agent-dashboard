import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const HOOK_EVENTS = ['SubagentStart', 'SubagentStop', 'SessionStart', 'Stop'];
const DASHBOARD_MARKER = '/events';

function removeHooks(settingsPath: string): boolean {
  if (!fs.existsSync(settingsPath)) return false;

  let settings: Record<string, unknown>;
  try {
    settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
  } catch {
    return false;
  }

  const hooks = settings.hooks as Record<string, unknown[]> | undefined;
  if (!hooks) return false;

  let changed = false;
  for (const event of HOOK_EVENTS) {
    if (Array.isArray(hooks[event])) {
      // Remove only dashboard-related hooks (contain /events endpoint)
      const filtered = hooks[event].filter((h: unknown) => {
        const cmd = (h as Record<string, string>)?.command ?? '';
        return !cmd.includes(DASHBOARD_MARKER);
      });
      if (filtered.length !== hooks[event].length) {
        changed = true;
        if (filtered.length === 0) {
          delete hooks[event];
        } else {
          hooks[event] = filtered;
        }
      }
    }
  }

  if (changed) {
    // Clean up empty hooks object
    if (Object.keys(hooks).length === 0) {
      delete settings.hooks;
    }
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n');
  }

  return changed;
}

function main() {
  console.log('');
  console.log('  NES Agent Dashboard - Hook Teardown');
  console.log('  ====================================');
  console.log('');

  const projectRoot = path.resolve(import.meta.dirname, '..', '..');
  let removed = false;

  // 1. Check project-level settings
  const projectSettings = path.join(projectRoot, '.claude', 'settings.local.json');
  if (removeHooks(projectSettings)) {
    console.log(`  Removed hooks from ${projectSettings}`);
    removed = true;
  }

  // 2. Check global settings
  const claudeDir = process.env.CLAUDE_DIR
    ? process.env.CLAUDE_DIR.replace(/^~/, os.homedir())
    : path.join(os.homedir(), '.claude');
  const globalSettings = path.join(claudeDir, 'settings.json');
  if (removeHooks(globalSettings)) {
    console.log(`  Removed hooks from ${globalSettings}`);
    removed = true;
  }

  // 3. Remove frontend .env.local
  const frontendEnv = path.join(projectRoot, '.env.local');
  if (fs.existsSync(frontendEnv)) {
    fs.unlinkSync(frontendEnv);
    console.log(`  Removed ${frontendEnv}`);
    removed = true;
  }

  if (removed) {
    console.log('');
    console.log('  Hooks removed. Claude Code is now clean.');
  } else {
    console.log('  No dashboard hooks found to remove.');
  }
  console.log('');
}

main();
