import { memo } from 'react';
import { getSpritePosition } from '../../utils/constants';
import spriteSheet from '../../assets/sprites/icons.png';

interface AgentSpriteProps {
  index: number;
  agentName?: string;
}

export const AgentSprite = memo(function AgentSprite({ index, agentName }: AgentSpriteProps) {
  const pos = getSpritePosition(index);

  // Use background-image sprite technique for reliable extraction
  // Each character occupies roughly 384x512 in the 1536x1024 sheet (4 cols x 2 rows)
  // We show it at 0.25x scale: 384*0.25 = 96px display
  return (
    <div
      role="img"
      aria-label={agentName ? `${agentName} character sprite` : 'Agent character sprite'}
      style={{
        width: 96,
        height: 96,
        backgroundImage: `url(${spriteSheet})`,
        backgroundSize: `${1536 * 0.25}px ${1024 * 0.25}px`,
        backgroundPosition: `${pos.x * 0.25}px ${pos.y * 0.25}px`,
        backgroundRepeat: 'no-repeat',
        imageRendering: 'pixelated',
      }}
    />
  );
});
