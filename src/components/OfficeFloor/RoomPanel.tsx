import type { Agent, AgentConfig } from '../../types';
import { useAgent, useDashboardStore } from '../../store';
import { DEFAULT_XP_TO_NEXT_LEVEL, getRoomConfig } from '../../utils/constants';
import { AgentCard } from './AgentCard';

function createFallbackAgent(agentId: string, config: AgentConfig): Agent {
  return {
    role: agentId,
    name: config.name,
    state: 'idle',
    currentTask: null,
    level: 0,
    xp: 0,
    xpToNextLevel: DEFAULT_XP_TO_NEXT_LEVEL,
    tasksCompleted: 0,
    errorsFound: 0,
  };
}

interface RoomPanelProps {
  agentId: string;
  config: AgentConfig;
  index: number;
}

export function RoomPanel({ agentId, config, index }: RoomPanelProps) {
  const agent = useAgent(agentId);
  const useCSSSprites = useDashboardStore((s) => s.ui.useCSSSprites);
  const roomConfig = getRoomConfig(agentId, config);
  const displayAgent = agent ?? createFallbackAgent(agentId, config);

  return (
    <div className="nes-container is-rounded is-dark p-2 flex flex-col">
      <h3 className={`text-[10px] mb-2 ${roomConfig.textColor}`}>{roomConfig.title}</h3>
      <AgentCard agent={displayAgent} useCSSSprites={useCSSSprites} spriteIndex={index} />
    </div>
  );
}
