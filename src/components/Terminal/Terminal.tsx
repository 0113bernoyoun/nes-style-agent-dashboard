import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useLogs, useDashboardStore } from '../../store';
import { LOG_COLORS } from '../../utils/constants';
import { formatTimestamp } from '../../utils/formatters';
import { isApiAvailable, saveState, stopService } from '../../services/api';
import type { LogEntry } from '../../types';

const AUTO_SCROLL_THRESHOLD = 150;

const LogLine = memo(function LogLine({ log }: { log: LogEntry }) {
  return (
    <p className={LOG_COLORS[log.level] || 'text-white'}>
      [{formatTimestamp(log.timestamp)}] {log.message}
    </p>
  );
});

export function Terminal() {
  const logs = useLogs();
  const addLog = useDashboardStore((s) => s.addLog);
  const logsEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const userScrolledRef = useRef(false);
  const [showScrollButton, setShowScrollButton] = useState(false);

  // Auto-scroll logic: scroll to bottom unless user has scrolled up
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      const isScrolledUp = scrollHeight - scrollTop - clientHeight > AUTO_SCROLL_THRESHOLD;
      userScrolledRef.current = isScrolledUp;
      setShowScrollButton(isScrolledUp);
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!userScrolledRef.current && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  const scrollToBottom = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
      userScrolledRef.current = false;
      setShowScrollButton(false);
    }
  }, []);

  const handleSaveState = async () => {
    if (!isApiAvailable()) {
      addLog('system', 'system', 'STATE SAVED! Game progress recorded.');
      return;
    }
    try {
      await saveState();
      addLog('success', 'system', 'Server confirmed: state saved.');
    } catch (err) {
      addLog('error', 'system', `Save failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleStopService = async () => {
    if (!isApiAvailable()) {
      addLog('warning', 'system', 'SERVICE STOP requested. Shutting down agents...');
      return;
    }
    try {
      await stopService();
      addLog('success', 'system', 'Server confirmed: service stopped.');
    } catch (err) {
      addLog('error', 'system', `Stop failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <aside className="w-80 flex flex-col gap-2 dashboard-sidebar h-full min-h-0" aria-label="Terminal log panel">
      <div className="nes-container is-dark with-title flex-grow flex flex-col min-h-0 relative">
        <p className="title">
          TERMINAL{' '}
          <span className="text-[8px] font-normal ml-2">
            <span className="text-cyan-400">&#9679;</span> SYS{' '}
            <span className="text-green-500">&#9679;</span> OK{' '}
            <span className="text-yellow-500">&#9679;</span> WARN{' '}
            <span className="text-red-500">&#9679;</span> ERR
          </span>
        </p>
        <div
          ref={containerRef}
          role="log"
          aria-live="polite"
          aria-label="System log output"
          className="text-[8px] leading-relaxed overflow-y-auto flex-grow pr-2"
        >
          {logs.map((log) => (
            <LogLine key={log.id} log={log} />
          ))}
          <div ref={logsEndRef} />
        </div>

        {/* Scroll-to-bottom indicator */}
        {showScrollButton && (
          <button
            type="button"
            className="absolute bottom-2 right-4 nes-btn is-primary text-[8px] py-1 px-2 z-10"
            onClick={scrollToBottom}
            aria-label="Scroll to latest log entries"
          >
            &#9660; LIVE
          </button>
        )}
      </div>

      {/* Quick Actions */}
      <div className="nes-container is-dark p-2">
        <div className="flex flex-col gap-2">
          <button
            type="button"
            className="nes-btn is-warning text-[8px]"
            onClick={handleSaveState}
            aria-label="Save current application state"
          >
            SAVE STATE
          </button>
          <button
            type="button"
            className="nes-btn is-error text-[8px]"
            onClick={handleStopService}
            aria-label="Stop the agent service"
          >
            STOP SERVICE
          </button>
        </div>
      </div>
    </aside>
  );
}
