import { useAgentConfigs } from '../../store';
import { RoomPanel } from './RoomPanel';

function getGridColumns(count: number): number {
  if (count <= 1) return 1;
  if (count <= 4) return 2;
  if (count <= 9) return 3;
  return 4;
}

export function OfficeFloor() {
  const configs = useAgentConfigs();
  const cols = getGridColumns(configs.length);

  if (configs.length === 0) {
    return (
      <section className="flex-grow room-grid" style={{ gridTemplateColumns: '1fr' }}>
        <div className="nes-container is-dark flex items-center justify-center" style={{ minHeight: 200 }}>
          <p className="text-gray-400 animate-pulse">LOADING AGENTS...</p>
        </div>
      </section>
    );
  }

  return (
    <section
      className="flex-grow room-grid"
      style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
    >
      {configs.map((config, index) => (
        <RoomPanel key={config.id} agentId={config.id} config={config} index={index} />
      ))}
    </section>
  );
}
