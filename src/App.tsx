import { useState } from 'react';
import { AppProvider } from './context/AppContext';
import LockScreen from './components/LockScreen';
import Header from './components/Header';
import Navigation from './components/Navigation';
import Calculator from './components/Calculator';
import BetSpreadsheet from './components/BetSpreadsheet';
import StatsDashboard from './components/StatsDashboard';
import { isUnlocked } from './utils/storage';
import { useApp } from './context/AppContext';

type Tab = 'calculator' | 'bets' | 'stats';

function AppInner() {
  const [tab, setTab] = useState<Tab>('calculator');
  const { settings } = useApp();

  return (
    <div className="min-h-screen bg-navy-950">
      <Header onLock={() => window.location.reload()} />
      {settings.demoMode && (
        <div className="flex items-center justify-center gap-2 py-2 bg-amber-500/10 border-b border-amber-500/20 text-amber-400 text-xs font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
          Demo Mode Active — Showing sample data only
        </div>
      )}
      <Navigation activeTab={tab} onChange={setTab} />
      {/* pb-20 sm:pb-8 gives clearance for the mobile bottom nav */}
      <main className="max-w-7xl mx-auto px-4 py-4 sm:py-6 pb-24 sm:pb-10">
        {tab === 'calculator' && <Calculator />}
        {tab === 'bets' && <BetSpreadsheet />}
        {tab === 'stats' && <StatsDashboard />}
      </main>
    </div>
  );
}

export default function App() {
  const [unlocked, setUnlocked] = useState(isUnlocked);

  if (!unlocked) {
    return <LockScreen onUnlock={() => setUnlocked(true)} />;
  }

  return (
    <AppProvider>
      <AppInner />
    </AppProvider>
  );
}
