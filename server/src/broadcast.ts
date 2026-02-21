import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'node:http';
import type { ServerState } from './state.js';
import { buildMessage } from './state.js';

export class Broadcaster {
  #wss: WebSocketServer;
  #state: ServerState;
  #timer: ReturnType<typeof setInterval> | null = null;

  constructor(httpServer: Server, state: ServerState) {
    this.#state = state;
    this.#wss = new WebSocketServer({ noServer: true });

    // Only handle upgrades on /ws/agents
    httpServer.on('upgrade', (req, socket, head) => {
      if (req.url === '/ws/agents') {
        this.#wss.handleUpgrade(req, socket, head, (ws) => {
          this.#wss.emit('connection', ws);
        });
      } else {
        socket.destroy();
      }
    });

    // Send current state to newly connected clients
    this.#wss.on('connection', (ws) => {
      const msg = buildMessage(this.#state);
      ws.send(JSON.stringify(msg));
    });
  }

  /** Start periodic broadcast (1 second interval for uptime updates). */
  startPeriodicBroadcast(): void {
    if (this.#timer) return;
    this.#timer = setInterval(() => {
      this.broadcast();
    }, 1000);
  }

  /** Stop periodic broadcast. */
  stopPeriodicBroadcast(): void {
    if (this.#timer) {
      clearInterval(this.#timer);
      this.#timer = null;
    }
  }

  /** Broadcast current state to all connected clients. */
  broadcast(): void {
    if (this.#wss.clients.size === 0) return;
    const msg = JSON.stringify(buildMessage(this.#state));
    for (const client of this.#wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(msg);
      }
    }
  }

  /** Broadcast a log message to all connected clients. */
  broadcastLog(message: string): void {
    if (this.#wss.clients.size === 0) return;
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const payload = JSON.stringify({ log: `[${ts}] ${message}` });
    for (const client of this.#wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  /** Close all connections and stop broadcasting. */
  close(): void {
    this.stopPeriodicBroadcast();
    for (const client of this.#wss.clients) {
      client.close();
    }
    this.#wss.close();
  }
}
