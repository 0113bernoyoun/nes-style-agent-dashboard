import { useUptime, useTokenUsage, useCost, useQuota, useConnectionMode, useDashboardStore } from '../../store';
import { formatUptime, formatCost } from '../../utils/formatters';

function formatResetTime(isoString: string | null): string {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function getProgressClass(percent: number): string {
  if (percent >= 80) return 'is-error';
  if (percent >= 50) return 'is-warning';
  return 'is-success';
}

function ConnectionBadge() {
  const mode = useConnectionMode();

  const config = {
    websocket: { label: 'LIVE', className: 'is-success', pulse: false },
    mock: { label: 'MOCK', className: 'is-warning', pulse: false },
    connecting: { label: '...', className: 'is-primary', pulse: true },
  }[mode];

  return (
    <span
      className={`nes-badge ${config.pulse ? 'animate-pulse' : ''}`}
      aria-label={`Connection mode: ${mode}`}
    >
      <span className={config.className} style={{ fontSize: '8px', padding: '2px 6px' }}>
        {config.label}
      </span>
    </span>
  );
}

export function StatusBar() {
  const uptime = useUptime();
  const tokenUsage = useTokenUsage();
  const cost = useCost();
  const quota = useQuota();
  const toggleMenu = useDashboardStore((s) => s.toggleMenu);
  const toggleCSSSprites = useDashboardStore((s) => s.toggleCSSSprites);
  const useCSSSprites = useDashboardStore((s) => s.ui.useCSSSprites);

  const tokenPercent = Math.round(
    (tokenUsage.used / tokenUsage.total) * 100
  );

  // Build quota tooltip
  const quotaTooltip = quota
    ? [
        `5h usage: ${quota.fiveHourPercent}%${quota.fiveHourResetsAt ? ` (resets at ${formatResetTime(quota.fiveHourResetsAt)})` : ''}`,
        `Weekly: ${quota.weeklyPercent}%${quota.weeklyResetsAt ? ` (resets at ${formatResetTime(quota.weeklyResetsAt)})` : ''}`,
      ].join('\n')
    : 'Input + Output tokens consumed by Claude API (max 200K context window)';

  return (
    <header className="nes-container is-dark with-title flex-none">
      <p className="title">SYSTEM STATUS [PLAYER 1]</p>
      <div className="flex flex-wrap justify-between items-center gap-2 sm:gap-4 text-[10px] sm:text-xs">
        {/* Quota or Token Usage */}
        {quota ? (
          <div
            className="flex items-center gap-2 sm:gap-4"
            title={quotaTooltip}
          >
            <span>QUOTA:</span>
            <div className="hp-bar-container">
              <progress
                className={`nes-progress ${getProgressClass(quota.fiveHourPercent)}`}
                value={Math.round(quota.fiveHourPercent)}
                max={100}
                aria-label={`Quota usage: ${Math.round(quota.fiveHourPercent)}%`}
              />
            </div>
            <span>{Math.round(quota.fiveHourPercent)}%</span>
          </div>
        ) : (
          <div
            className="flex items-center gap-2 sm:gap-4"
            title="Input + Output tokens consumed by Claude API (max 200K context window)"
          >
            <span>TOKENS:</span>
            <div className="hp-bar-container">
              <progress
                className="nes-progress is-success"
                value={tokenPercent}
                max={100}
                aria-label={`Token usage: ${tokenPercent}%`}
              />
            </div>
            <span>
              {tokenUsage.used}/{tokenUsage.total}
            </span>
          </div>
        )}

        {/* Dollar Cost */}
        <div
          className="flex items-center gap-2"
          title="Actual USD cost based on Claude API pricing (Opus: $15/$75 per 1M tokens, Sonnet: $3/$15, Haiku: $0.80/$4)"
        >
          <i className="nes-icon coin is-small" />
          <span>COST: {formatCost(cost)}</span>
        </div>

        {/* Uptime Clock + Connection Badge */}
        <div
          className="flex items-center gap-2"
          title="Time elapsed since current Claude Code session started"
        >
          <i className="nes-icon trophy is-small" />
          <span>UPTIME: {formatUptime(uptime)}</span>
          <ConnectionBadge />
        </div>

        <div className="flex items-center gap-2">
          {/* CSS Sprites Toggle */}
          <button
            type="button"
            className={`nes-btn ${useCSSSprites ? 'is-success' : ''} text-[8px]`}
            onClick={toggleCSSSprites}
            title="Toggle between image sprites and CSS pixel art"
            aria-label={`Sprite mode: ${useCSSSprites ? 'CSS pixel art' : 'Image sprites'}. Click to toggle.`}
          >
            SPRITES
          </button>

          {/* Menu Button */}
          <button
            type="button"
            className="nes-btn is-primary"
            onClick={toggleMenu}
            aria-label="Open menu panel"
          >
            MENU
          </button>
        </div>
      </div>
    </header>
  );
}
