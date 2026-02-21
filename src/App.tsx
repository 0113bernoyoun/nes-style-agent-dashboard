import { StatusBar } from './components/StatusBar/StatusBar';
import { OfficeFloor } from './components/OfficeFloor/OfficeFloor';
import { Terminal } from './components/Terminal/Terminal';
import { Footer } from './components/Footer/Footer';
import { MenuPanel } from './components/MenuPanel/MenuPanel';
import { useAgentSocket } from './hooks/useAgentSocket';

function App() {
  useAgentSocket();

  return (
    <div className="flex flex-col gap-4 h-full">
      <StatusBar />
      <main className="flex-grow flex gap-4 overflow-hidden min-h-0 dashboard-main">
        <OfficeFloor />
        <Terminal />
      </main>
      <Footer />
      <MenuPanel />
    </div>
  );
}

export default App;
