# NES-Style Agent Dashboard

A retro NES/RPG-themed real-time monitoring dashboard for [Claude Code](https://docs.anthropic.com/en/docs/claude-code) agent sessions. Visualizes sub-agent activity, token usage, API costs, and session logs — all in a pixel-art aesthetic powered by [NES.css](https://nostalgicss.github.io/NES.css/).

> [Korean version (한국어)](./README.ko.md)

## Features

- **Live Agent Monitoring** — Each Claude Code sub-agent is displayed as a character in its own "room", with real-time status (idle / busy / thinking / error)
- **Token & Cost Tracking** — Tracks input/output tokens and calculates USD cost based on Claude API model pricing (Opus, Sonnet, Haiku)
- **Session Uptime** — Displays elapsed time since the Claude Code session started
- **Terminal Log** — Color-coded live log stream with legend (SYS / OK / WARN / ERR)
- **Leveling System** — Agents gain levels (+1) each time a sub-agent task completes (SubagentStop event)
- **Auto-Discovery** — Automatically discovers custom agents from `.claude/agents/*.md` files, or falls back to a default 4-agent layout
- **Dual Sprite Mode** — Toggle between image sprites and pure CSS pixel-art characters
- **WebSocket + Mock Fallback** — Connects to a live server via WebSocket; falls back to a mock engine if the server is unavailable

## Screenshots

| Default Mode | CSS Sprite Mode |
|:---:|:---:|
| ![Default](./assets/screenshot-default.png) | ![CSS Sprites](./assets/screenshot-sprites.png) |

## Architecture

```
┌─────────────────────────────────────────────────────┐
│  Claude Code (hooks)                                │
│  SessionStart / SubagentStart / SubagentStop / Stop │
└──────────────┬──────────────────────────────────────┘
               │ POST /events
               ▼
┌──────────────────────────┐      WebSocket /ws/agents
│  server/ (Express + WS)  │ ──────────────────────────► Browser
│  - JSONL transcript tail │
│  - Token/cost accounting │
│  - Agent state mgmt      │
└──────────────────────────┘
               ▲
               │ fs.watch
     ┌─────────┴─────────┐
     │ ~/.claude/*.jsonl  │
     │ (transcript files) │
     └────────────────────┘
```

**Frontend** (React 19 + Zustand + Tailwind CSS + NES.css):
- `StatusBar` — Token progress bar, USD cost, session uptime (with tooltips)
- `OfficeFloor` — Grid of `RoomPanel` → `AgentCard` for each agent
- `Terminal` — Scrollable log output with color legend
- `ErrorBoundary` — NES-styled crash recovery screen

**Backend** (`server/` — Express + ws):
- Receives Claude Code hook events via `POST /events`
- Tail-follows JSONL transcript files for token usage
- Broadcasts state to the browser over WebSocket every second

## Quick Start

### Prerequisites

- Node.js 18+
- npm

### Install

```bash
# Install frontend dependencies
npm install

# Install server dependencies
npm install --prefix server
```

### Set Up Claude Code Hooks

Register the dashboard server as a Claude Code hook receiver:

```bash
npm run setup --prefix server
```

To remove hooks later:

```bash
npm run teardown --prefix server
```

### Run

```bash
# Start both frontend dev server and backend simultaneously
npm run dev:all
```

This runs:
- **Frontend**: Vite dev server at `http://localhost:5173`
- **Backend**: Express + WebSocket server at `http://localhost:8598`

Open `http://localhost:5173` in your browser.

> If the backend server is not running, the dashboard automatically falls back to a mock engine that simulates agent activity.

### Other Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Frontend only (Vite dev server) |
| `npm run server` | Backend only |
| `npm run build` | TypeScript check + production build |
| `npm run lint` | ESLint |
| `npm run preview` | Preview production build |

## Configuration

### Server

Edit `server/.env`:

```env
PORT=8598
CLAUDE_DIR=~/.claude
```

### Custom Agents

Place agent definition files in `.claude/agents/` with YAML frontmatter:

```markdown
---
name: my-agent
color: cyan
description: "My custom agent role"
---

Agent prompt content here...
```

The dashboard auto-discovers these files and creates room panels for each agent. If no `.claude/agents/` directory is found, it uses the default 4-agent layout (Leader, Coder, Tester, Admin).

## Tech Stack

| Layer | Technology |
|-------|-----------|
| UI Framework | React 19 |
| State Management | Zustand |
| Styling | Tailwind CSS 3 + NES.css 2 |
| Build Tool | Vite 7 |
| Language | TypeScript 5.9 |
| Backend | Express 4 + ws 8 |
| Runtime | Node.js (tsx for dev) |

## Project Structure

```
├── src/
│   ├── components/
│   │   ├── ErrorBoundary.tsx      # Crash recovery UI
│   │   ├── StatusBar/             # Token, cost, uptime display
│   │   ├── OfficeFloor/           # Agent grid (RoomPanel, AgentCard, Sprites)
│   │   ├── Terminal/              # Log output
│   │   └── Footer/
│   ├── hooks/
│   │   └── useAgentSocket.ts      # WebSocket + mock fallback
│   ├── services/                  # WebSocket client, mock engine, API
│   ├── store/                     # Zustand store
│   ├── types/                     # TypeScript interfaces
│   └── utils/                     # Formatters, constants
├── server/
│   ├── src/
│   │   ├── index.ts               # Express server + routes
│   │   ├── state.ts               # State management + cost calc
│   │   ├── broadcast.ts           # WebSocket broadcaster
│   │   ├── jsonlReader.ts         # JSONL transcript tail-follow
│   │   └── agentDiscovery.ts      # Agent auto-discovery
│   └── scripts/
│       ├── setup-hooks.ts         # Register Claude Code hooks
│       └── teardown-hooks.ts      # Remove hooks
└── public/                        # Static assets (sprite sheets)
```

## License

MIT
