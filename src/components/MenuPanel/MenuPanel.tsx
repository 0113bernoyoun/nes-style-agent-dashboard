import { useDashboardStore, useLogs, useConnectionMode } from '../../store';
import { formatTimestamp } from '../../utils/formatters';

export function MenuPanel() {
  const menuOpen = useDashboardStore((s) => s.ui.menuOpen);
  const toggleMenu = useDashboardStore((s) => s.toggleMenu);
  const logs = useLogs();
  const connectionMode = useConnectionMode();

  if (!menuOpen) return null;

  const handleExportLogs = () => {
    const lines = logs.map(
      (log) => `[${formatTimestamp(log.timestamp)}] [${log.level.toUpperCase()}] [${log.source}] ${log.message}`
    );
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agent-dashboard-logs-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
      onClick={(e) => {
        if (e.target === e.currentTarget) toggleMenu();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Menu panel"
    >
      <div className="nes-container is-dark is-rounded w-[90%] max-w-md">
        <h2 className="text-sm mb-4 text-center">MENU</h2>

        {/* Connection Info */}
        <div className="nes-container is-dark with-title mb-4 text-[10px]">
          <p className="title text-[10px]">CONNECTION</p>
          <p>
            Mode:{' '}
            <span className={connectionMode === 'websocket' ? 'text-green-400' : 'text-yellow-400'}>
              {connectionMode.toUpperCase()}
            </span>
          </p>
          <p className="mt-1 text-gray-400">
            {connectionMode === 'websocket'
              ? 'Receiving live data from server.'
              : connectionMode === 'mock'
                ? 'Using simulated data (no server connection).'
                : 'Attempting to connect...'}
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-3">
          <button
            type="button"
            className="nes-btn is-warning text-[10px]"
            onClick={handleExportLogs}
            aria-label="Export all logs as a text file"
          >
            EXPORT LOGS (TXT)
          </button>
          <button
            type="button"
            className="nes-btn is-error text-[10px]"
            onClick={toggleMenu}
            aria-label="Close menu panel"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
