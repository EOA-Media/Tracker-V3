import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { Bet, AppSettings } from '../types';
import {
  getBets, saveBets, getSettings, saveSettings,
  getDemoBets, saveDemoBets, restoreBackup,
} from '../utils/storage';
import type { BackupData } from '../utils/storage';
import { generateDemoData } from '../utils/demoData';
import { computeProfitLoss } from '../utils/calculations';

interface AppContextValue {
  bets: Bet[];
  settings: AppSettings;
  activeBets: Bet[];
  addBet: (bet: Bet) => void;
  updateBet: (id: string, updates: Partial<Bet>) => void;
  deleteBet: (id: string) => void;
  clearBets: () => void;
  setSettings: (s: AppSettings) => void;
  regenerateDemo: () => void;
  restoreData: (backup: BackupData) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettingsState] = useState<AppSettings>(getSettings);
  const [realBets, setRealBets] = useState<Bet[]>(getBets);
  const [demoBets, setDemoBets] = useState<Bet[]>(() => {
    const existing = getDemoBets();
    if (existing.length > 0) return existing;
    const generated = generateDemoData(getSettings().startingBankroll);
    saveDemoBets(generated);
    return generated;
  });

  const activeBets = settings.demoMode ? demoBets : realBets;

  const setSettings = useCallback((s: AppSettings) => {
    setSettingsState(s);
    saveSettings(s);
  }, []);

  const addBet = useCallback((bet: Bet) => {
    if (settings.demoMode) return;
    setRealBets(prev => {
      const next = [bet, ...prev];
      saveBets(next);
      return next;
    });
  }, [settings.demoMode]);

  const updateBet = useCallback((id: string, updates: Partial<Bet>) => {
    const applyUpdate = (prev: Bet[]): Bet[] => {
      return prev.map(b => {
        if (b.id !== id) return b;
        const updated = { ...b, ...updates };
        // Recalculate derived fields if any settlement-related field changed
        if (
          updates.status !== undefined ||
          updates.idealStake !== undefined ||
          updates.realStake !== undefined ||
          updates.payoutIfWin !== undefined
        ) {
          // kalshiFee is always derived: totalSpent - actuallyPlaced
          updated.kalshiFee = Math.max(0, updated.idealStake - updated.realStake);
          // payoutIfWin: realStake / price (only auto-derive when not explicitly set)
          if (updates.payoutIfWin === undefined && updated.price > 0) {
            updated.payoutIfWin = updated.realStake / updated.price;
          }
          updated.grossProfitIfWin = updated.payoutIfWin - updated.idealStake;
          updated.profitLoss = computeProfitLoss(
            updated.status,
            updated.idealStake,
            updated.payoutIfWin,
          );
          updated.roiOnStake =
            (updated.status === 'Won' || updated.status === 'Lost') && updated.idealStake > 0
              ? updated.profitLoss / updated.idealStake
              : 0;
          if (updated.status === 'Skipped') {
            updated.realStake = 0;
            updated.payoutIfWin = 0;
            updated.kalshiFee = 0;
            updated.profitLoss = 0;
            updated.roiOnStake = 0;
          }
        }
        return updated;
      });
    };

    if (settings.demoMode) {
      setDemoBets(prev => {
        const next = applyUpdate(prev);
        saveDemoBets(next);
        return next;
      });
    } else {
      setRealBets(prev => {
        const next = applyUpdate(prev);
        saveBets(next);
        return next;
      });
    }
  }, [settings.demoMode]);

  const deleteBet = useCallback((id: string) => {
    if (settings.demoMode) {
      setDemoBets(prev => {
        const next = prev.filter(b => b.id !== id);
        saveDemoBets(next);
        return next;
      });
    } else {
      setRealBets(prev => {
        const next = prev.filter(b => b.id !== id);
        saveBets(next);
        return next;
      });
    }
  }, [settings.demoMode]);

  const clearBets = useCallback(() => {
    if (settings.demoMode) return;
    setRealBets([]);
    saveBets([]);
  }, [settings.demoMode]);

  const regenerateDemo = useCallback(() => {
    const generated = generateDemoData(settings.startingBankroll);
    saveDemoBets(generated);
    setDemoBets(generated);
  }, [settings.startingBankroll]);

  const restoreData = useCallback((backup: BackupData) => {
    restoreBackup(backup);
    setRealBets(backup.bets);
    setSettingsState(backup.settings);
  }, []);

  // Sync real bets from storage on focus
  useEffect(() => {
    const handler = () => setRealBets(getBets());
    window.addEventListener('focus', handler);
    return () => window.removeEventListener('focus', handler);
  }, []);

  return (
    <AppContext.Provider value={{
      bets: activeBets,
      settings,
      activeBets,
      addBet,
      updateBet,
      deleteBet,
      clearBets,
      setSettings,
      regenerateDemo,
      restoreData,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
