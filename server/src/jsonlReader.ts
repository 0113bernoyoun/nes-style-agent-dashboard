import fs from 'node:fs';
import path from 'node:path';
import type { ServerState } from './state.js';
import { accumulateUsage } from './state.js';

interface JsonlReaderOptions {
  onUpdate: () => void;
}

/** Tail-follow a JSONL file using byte-offset tracking. */
export class JsonlReader {
  #filePath: string;
  #bytesRead = 0;
  #lineBuffer = '';
  #watcher: fs.FSWatcher | null = null;
  #parentWatcher: fs.FSWatcher | null = null;
  #state: ServerState;
  #onUpdate: () => void;
  #debounceTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(filePath: string, state: ServerState, options: JsonlReaderOptions) {
    this.#filePath = filePath;
    this.#state = state;
    this.#onUpdate = options.onUpdate;
  }

  start(): void {
    if (fs.existsSync(this.#filePath)) {
      // Read from current position (skip existing content for fresh sessions)
      const stat = fs.statSync(this.#filePath);
      this.#bytesRead = stat.size;
      this.#watchFile();
    } else {
      // Watch parent directory for file creation
      this.#watchParent();
    }
  }

  stop(): void {
    if (this.#watcher) {
      this.#watcher.close();
      this.#watcher = null;
    }
    if (this.#parentWatcher) {
      this.#parentWatcher.close();
      this.#parentWatcher = null;
    }
    if (this.#debounceTimer) {
      clearTimeout(this.#debounceTimer);
      this.#debounceTimer = null;
    }
  }

  #watchParent(): void {
    const dir = path.dirname(this.#filePath);
    try {
      this.#parentWatcher = fs.watch(dir, (eventType, filename) => {
        if (filename === path.basename(this.#filePath) && fs.existsSync(this.#filePath)) {
          this.#parentWatcher?.close();
          this.#parentWatcher = null;
          this.#bytesRead = 0;
          this.#watchFile();
          this.#readNewData(); // Read initial content
        }
      });
    } catch {
      // Directory doesn't exist yet — silently ignore
    }
  }

  #watchFile(): void {
    try {
      this.#watcher = fs.watch(this.#filePath, (eventType) => {
        if (eventType === 'change') {
          // Debounce rapid writes
          if (this.#debounceTimer) clearTimeout(this.#debounceTimer);
          this.#debounceTimer = setTimeout(() => {
            this.#debounceTimer = null;
            this.#readNewData();
          }, 50);
        }
      });
    } catch {
      // File may have been deleted
    }
  }

  #readNewData(): void {
    let fd: number;
    try {
      fd = fs.openSync(this.#filePath, 'r');
    } catch {
      return;
    }

    try {
      const stat = fs.fstatSync(fd);
      const fileSize = stat.size;

      if (fileSize <= this.#bytesRead) return;

      const bytesToRead = fileSize - this.#bytesRead;
      const buffer = Buffer.alloc(bytesToRead);
      fs.readSync(fd, buffer, 0, bytesToRead, this.#bytesRead);
      this.#bytesRead = fileSize;

      const text = this.#lineBuffer + buffer.toString('utf-8');
      const lines = text.split('\n');

      // Last element may be incomplete — keep it in buffer
      this.#lineBuffer = lines.pop() ?? '';

      let updated = false;
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const entry = JSON.parse(trimmed);
          if (this.#processEntry(entry)) {
            updated = true;
          }
        } catch {
          // Skip malformed lines
        }
      }

      if (updated) {
        this.#onUpdate();
      }
    } finally {
      fs.closeSync(fd);
    }
  }

  /** Process a single JSONL entry. Returns true if state was updated. */
  #processEntry(entry: Record<string, unknown>): boolean {
    // Look for usage field in the entry (assistant messages contain it)
    const usage = entry.usage as Record<string, number> | undefined;
    if (usage && typeof usage === 'object') {
      const model = (entry.model as string) ?? undefined;
      accumulateUsage(this.#state, usage, model);
      return true;
    }

    // Also check for nested message.usage pattern
    const message = entry.message as Record<string, unknown> | undefined;
    if (message?.usage && typeof message.usage === 'object') {
      const msgUsage = message.usage as Record<string, number>;
      const model = (message.model as string) ?? (entry.model as string) ?? undefined;
      accumulateUsage(this.#state, msgUsage, model);
      return true;
    }

    return false;
  }
}
