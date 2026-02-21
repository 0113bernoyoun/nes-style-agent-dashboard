# NES 스타일 에이전트 대시보드

[Claude Code](https://docs.anthropic.com/en/docs/claude-code) 에이전트 세션을 실시간으로 모니터링하는 레트로 NES/RPG 테마 대시보드입니다. 서브에이전트 활동, 토큰 사용량, API 비용, 세션 로그를 픽셀 아트 스타일로 시각화합니다. [NES.css](https://nostalgicss.github.io/NES.css/) 기반.

> [English version](./README.md)

## 주요 기능

- **실시간 에이전트 모니터링** — 각 Claude Code 서브에이전트가 개별 "방"에 캐릭터로 표시되며, 상태(idle / busy / thinking / error)가 실시간 반영됩니다
- **토큰 & 비용 추적** — Input/Output 토큰을 추적하고 Claude API 모델별 가격(Opus, Sonnet, Haiku)에 기반하여 USD 비용을 계산합니다
- **세션 업타임** — Claude Code 세션 시작 이후 경과 시간을 표시합니다
- **터미널 로그** — 색상별 구분이 있는 실시간 로그 스트림 + 레전드 (SYS / OK / WARN / ERR)
- **레벨링 시스템** — 서브에이전트 작업이 완료(SubagentStop 이벤트)될 때마다 해당 에이전트의 레벨이 +1 증가합니다
- **자동 탐색** — `.claude/agents/*.md` 파일에서 커스텀 에이전트를 자동으로 발견하거나, 기본 4에이전트 레이아웃으로 폴백합니다
- **듀얼 스프라이트 모드** — 이미지 스프라이트와 순수 CSS 픽셀 아트 캐릭터 간 전환 가능
- **WebSocket + Mock 폴백** — WebSocket으로 라이브 서버에 연결하고, 서버를 사용할 수 없으면 목 엔진으로 자동 전환합니다

## 스크린샷

| 기본 모드 | CSS 스프라이트 모드 |
|:---:|:---:|
| ![Default](./assets/screenshot-default.png) | ![CSS Sprites](./assets/screenshot-sprites.png) |

## 아키텍처

```
┌─────────────────────────────────────────────────────┐
│  Claude Code (hooks)                                │
│  SessionStart / SubagentStart / SubagentStop / Stop │
└──────────────┬──────────────────────────────────────┘
               │ POST /events
               ▼
┌──────────────────────────┐      WebSocket /ws/agents
│  server/ (Express + WS)  │ ──────────────────────────► 브라우저
│  - JSONL 트랜스크립트 추적│
│  - 토큰/비용 계산         │
│  - 에이전트 상태 관리      │
└──────────────────────────┘
               ▲
               │ fs.watch
     ┌─────────┴─────────┐
     │ ~/.claude/*.jsonl  │
     │ (트랜스크립트 파일)  │
     └────────────────────┘
```

**프론트엔드** (React 19 + Zustand + Tailwind CSS + NES.css):
- `StatusBar` — 토큰 프로그레스 바, USD 비용, 세션 업타임 (툴팁 포함)
- `OfficeFloor` — `RoomPanel` → `AgentCard`로 구성된 에이전트 그리드
- `Terminal` — 색상 레전드가 있는 스크롤 가능한 로그 출력
- `ErrorBoundary` — NES 스타일 크래시 복구 화면

**백엔드** (`server/` — Express + ws):
- `POST /events`로 Claude Code 훅 이벤트 수신
- JSONL 트랜스크립트 파일을 tail-follow하여 토큰 사용량 추적
- 매초 WebSocket으로 브라우저에 상태 브로드캐스트

## 빠른 시작

### 사전 요구사항

- Node.js 18+
- npm

### 설치

```bash
# 프론트엔드 의존성 설치
npm install

# 서버 의존성 설치
npm install --prefix server
```

### Claude Code 훅 설정

대시보드 서버를 Claude Code 훅 수신기로 등록합니다:

```bash
npm run setup --prefix server
```

훅을 해제하려면:

```bash
npm run teardown --prefix server
```

### 실행

```bash
# 프론트엔드 개발 서버와 백엔드를 동시에 실행
npm run dev:all
```

이 명령은 다음을 실행합니다:
- **프론트엔드**: Vite 개발 서버 (`http://localhost:5173`)
- **백엔드**: Express + WebSocket 서버 (`http://localhost:8598`)

브라우저에서 `http://localhost:5173`을 엽니다.

> 백엔드 서버가 실행 중이지 않으면, 대시보드는 에이전트 활동을 시뮬레이션하는 목 엔진으로 자동 전환됩니다.

### 기타 명령어

| 명령어 | 설명 |
|--------|------|
| `npm run dev` | 프론트엔드만 실행 (Vite 개발 서버) |
| `npm run server` | 백엔드만 실행 |
| `npm run build` | TypeScript 검사 + 프로덕션 빌드 |
| `npm run lint` | ESLint 실행 |
| `npm run preview` | 프로덕션 빌드 미리보기 |

## 설정

### 서버

`server/.env` 파일을 편집합니다:

```env
PORT=8598
CLAUDE_DIR=~/.claude
```

### 커스텀 에이전트

`.claude/agents/`에 YAML 프론트매터가 있는 에이전트 정의 파일을 배치합니다:

```markdown
---
name: my-agent
color: cyan
description: "나만의 커스텀 에이전트 역할"
---

에이전트 프롬프트 내용...
```

대시보드는 이 파일들을 자동으로 탐색하여 각 에이전트의 룸 패널을 생성합니다. `.claude/agents/` 디렉터리가 없으면 기본 4에이전트 레이아웃(Leader, Coder, Tester, Admin)을 사용합니다.

## 기술 스택

| 레이어 | 기술 |
|--------|------|
| UI 프레임워크 | React 19 |
| 상태 관리 | Zustand |
| 스타일링 | Tailwind CSS 3 + NES.css 2 |
| 빌드 도구 | Vite 7 |
| 언어 | TypeScript 5.9 |
| 백엔드 | Express 4 + ws 8 |
| 런타임 | Node.js (tsx 개발용) |

## 프로젝트 구조

```
├── src/
│   ├── components/
│   │   ├── ErrorBoundary.tsx      # 크래시 복구 UI
│   │   ├── StatusBar/             # 토큰, 비용, 업타임 표시
│   │   ├── OfficeFloor/           # 에이전트 그리드 (RoomPanel, AgentCard, Sprites)
│   │   ├── Terminal/              # 로그 출력
│   │   └── Footer/
│   ├── hooks/
│   │   └── useAgentSocket.ts      # WebSocket + 목 폴백
│   ├── services/                  # WebSocket 클라이언트, 목 엔진, API
│   ├── store/                     # Zustand 스토어
│   ├── types/                     # TypeScript 인터페이스
│   └── utils/                     # 포맷터, 상수
├── server/
│   ├── src/
│   │   ├── index.ts               # Express 서버 + 라우트
│   │   ├── state.ts               # 상태 관리 + 비용 계산
│   │   ├── broadcast.ts           # WebSocket 브로드캐스터
│   │   ├── jsonlReader.ts         # JSONL 트랜스크립트 tail-follow
│   │   └── agentDiscovery.ts      # 에이전트 자동 탐색
│   └── scripts/
│       ├── setup-hooks.ts         # Claude Code 훅 등록
│       └── teardown-hooks.ts      # 훅 해제
└── public/                        # 정적 에셋 (스프라이트 시트)
```

## 라이선스

MIT
