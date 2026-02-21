import { memo } from 'react';
import type { AgentState } from '../../types';
import { STATUS_SPRITE_POSITIONS } from '../../utils/constants';
import spriteSheet from '../../assets/sprites/icons.png';

interface StatusIconProps {
  state: AgentState;
  agentName?: string;
}

const STATE_LABELS: Record<AgentState, string> = {
  idle: 'Zzz',
  busy: 'Fire',
  thinking: 'Thinking',
  error: 'Error',
};

export const StatusIcon = memo(function StatusIcon({ state, agentName }: StatusIconProps) {
  const pos = STATUS_SPRITE_POSITIONS[state];

  // Prototype positions are in 0.4x coordinate system (614.4x409.6 canvas)
  // Use scale 0.18 for visible 24x24 icons
  const bgScale = 0.18;
  const bgW = 614.4 * bgScale;
  const bgH = 409.6 * bgScale;

  return (
    <div
      className="status-icon"
      role="img"
      aria-label={`Agent status: ${state}${agentName ? ` (${agentName})` : ''}`}
      title={STATE_LABELS[state]}
      style={{
        position: 'absolute',
        top: -20,
        left: '50%',
        width: 28,
        height: 28,
        backgroundImage: `url(${spriteSheet})`,
        backgroundSize: `${bgW}px ${bgH}px`,
        backgroundPosition: `${pos.x * bgScale}px ${pos.y * bgScale}px`,
        backgroundRepeat: 'no-repeat',
        imageRendering: 'pixelated',
      }}
    />
  );
});
