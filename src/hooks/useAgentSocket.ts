import { useEffect, useRef, useState } from 'react';
import { useDashboardStore } from '../store';
import { MockEngine } from '../services/mockEngine';
import { WebSocketClient } from '../services/wsClient';

type ConnectionMode = 'websocket' | 'mock' | 'connecting';

const WS_URL = import.meta.env.VITE_WS_URL as string | undefined;
const CONNECT_TIMEOUT_MS = 3000;

function deriveWsUrl(): string {
  if (WS_URL) return WS_URL;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/agents`;
}

export function useAgentSocket(): { mode: ConnectionMode } {
  const [mode, setMode] = useState<ConnectionMode>('connecting');
  const mockRef = useRef<MockEngine | null>(null);
  const wsRef = useRef<WebSocketClient | null>(null);
  const addLog = useDashboardStore((s) => s.addLog);
  const setConnectionStatus = useDashboardStore((s) => s.setConnectionStatus);
  const setConnectionMode = useDashboardStore((s) => s.setConnectionMode);

  useEffect(() => {
    const startMock = () => {
      if (mockRef.current) return;
      mockRef.current = new MockEngine();
      mockRef.current.start();
      setMode('mock');
      setConnectionMode('mock');
      setConnectionStatus('disconnected');
    };

    const stopMock = () => {
      if (!mockRef.current) return;
      mockRef.current.stop();
      mockRef.current = null;
    };

    // Always attempt WebSocket connection; fall back to mock on timeout
    const wsUrl = deriveWsUrl();
    setConnectionStatus('reconnecting');
    addLog('info', 'system', `Connecting to ${wsUrl}...`);

    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const ws = new WebSocketClient({
      url: wsUrl,
      maxRetries: 10,
      onConnect: () => {
        // Cancel fallback timer
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        // Stop mock if it was running as fallback
        stopMock();
        setMode('websocket');
        setConnectionMode('websocket');
        setConnectionStatus('connected');
        addLog('success', 'system', 'WebSocket connected — live data active.');
      },
      onDisconnect: () => {
        addLog('warning', 'system', 'WebSocket disconnected. Falling back to mock engine.');
        startMock();
      },
      onReconnecting: (attempt) => {
        setConnectionStatus('reconnecting');
        addLog('info', 'system', `Reconnecting... attempt ${attempt}`);
      },
    });

    wsRef.current = ws;
    ws.start();

    // Start mock fallback after timeout if WS hasn't connected (500ms debounce)
    fallbackTimer = setTimeout(() => {
      fallbackTimer = null;
      setMode((current) => {
        if (current === 'connecting') {
          ws.stop();
          addLog('warning', 'system', 'WebSocket timeout — starting mock engine as fallback.');
          setTimeout(() => startMock(), 500);
          return 'mock';
        }
        return current;
      });
    }, CONNECT_TIMEOUT_MS);

    return () => {
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
      }
      ws.stop();
      wsRef.current = null;
      stopMock();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { mode };
}
