import type { Agent } from '../../types';
import { AgentSprite } from './AgentSprite';
import { CSSPixelSprite } from './CSSPixelSprite';
import { StatusIcon } from './StatusIcon';

interface AgentCardProps {
  agent: Agent;
  useCSSSprites?: boolean;
  spriteIndex?: number;
}

function getStatusText(agent: Agent): string {
  if (agent.currentTask) return agent.currentTask;
  switch (agent.state) {
    case 'idle':
      return 'IDLE';
    case 'busy':
      return 'BUSY';
    case 'thinking':
      return 'THINKING...';
    case 'error':
      return 'ERROR!';
  }
}

function getStatusColor(agent: Agent): string {
  switch (agent.state) {
    case 'idle':
      return 'text-gray-500';
    case 'busy':
      return 'text-red-500';
    case 'thinking':
      return 'text-white';
    case 'error':
      return 'text-red-500';
  }
}

export function AgentCard({ agent, useCSSSprites = false, spriteIndex = 0 }: AgentCardProps) {
  return (
    <div className="room-content border-4 border-double border-white rounded">
      <StatusIcon state={agent.state} agentName={agent.name} />
      {useCSSSprites ? (
        <CSSPixelSprite index={spriteIndex} agentName={agent.name} />
      ) : (
        <AgentSprite index={spriteIndex} agentName={agent.name} />
      )}
      <div className="mt-4 text-[10px] text-center">
        <span className="truncate max-w-[100px] inline-block align-bottom" title={agent.name}>
          {agent.name}
        </span>{' '}
        <span title="Level = completed subtasks. Each SubagentStop event grants +1 level.">
          LV.{agent.level}
        </span>
        <br />
        <span className={getStatusColor(agent)}>{getStatusText(agent)}</span>
        {agent.errorsFound > 0 && (
          <>
            <br />
            <span className="text-red-400 text-[8px]">
              <i className="nes-icon is-small heart" /> x {agent.errorsFound}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
