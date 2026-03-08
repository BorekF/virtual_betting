import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { supabase } from '../services/supabase';
import { Bet } from '../types';
import { WinCelebrationOverlay } from '../components/WinCelebrationOverlay';

const CELEBRATED_IDS_KEY = 'win_celebration_shown_ids';
const MAX_CELEBRATED_IDS = 200;

interface WinCelebrationContextType {
  /** Call after fetching bets (e.g. on Bets screen focus) to show full-screen for any new wins. */
  checkForNewWins: () => Promise<void>;
  /** Programmatically show win celebration for a bet (e.g. realtime). */
  showWin: (bet: Bet) => void;
}

const WinCelebrationContext = createContext<WinCelebrationContextType | undefined>(undefined);

export function useWinCelebration(): WinCelebrationContextType {
  const ctx = useContext(WinCelebrationContext);
  if (ctx === undefined) throw new Error('useWinCelebration must be used within WinCelebrationProvider');
  return ctx;
}

export const WinCelebrationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [queue, setQueue] = useState<Bet[]>([]);
  const celebratedIdsRef = useRef<Set<string>>(new Set());
  const loadedRef = useRef(false);

  const persistCelebratedIds = useCallback(async (ids: Set<string>) => {
    try {
      const arr = Array.from(ids).slice(-MAX_CELEBRATED_IDS);
      await AsyncStorage.setItem(CELEBRATED_IDS_KEY, JSON.stringify(arr));
    } catch (e) {
      console.warn('WinCelebration persist ids failed', e);
    }
  }, []);

  const loadCelebratedIds = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(CELEBRATED_IDS_KEY);
      if (raw) {
        const arr = JSON.parse(raw) as string[];
        celebratedIdsRef.current = new Set(arr);
      }
    } catch (e) {
      console.warn('WinCelebration load ids failed', e);
    }
  }, []);

  const showWin = useCallback((bet: Bet) => {
    const isSimulated = bet.id === 'simulated-won-demo';
    if (!isSimulated && celebratedIdsRef.current.has(bet.id)) return;
    if (!isSimulated) {
      celebratedIdsRef.current.add(bet.id);
      persistCelebratedIds(celebratedIdsRef.current);
    }
    setQueue((prev) => [...prev, bet]);
  }, [persistCelebratedIds]);

  const dismissWin = useCallback(() => {
    setQueue((prev) => {
      const next = prev.slice(1);
      return next;
    });
  }, []);

  const checkForNewWins = useCallback(async () => {
    if (!user) return;
    await loadCelebratedIds();
    const { data, error } = await supabase
      .from('bets')
      .select('*, selections:bet_selections(*)')
      .eq('user_id', user.id)
      .eq('status', 'won')
      .order('settled_at', { ascending: false })
      .limit(50);

    if (error) {
      console.warn('WinCelebration checkNewWins fetch failed', error);
      return;
    }
    const wonBets = (data || []) as Bet[];
    const newWins = wonBets.filter((bet) => !celebratedIdsRef.current.has(bet.id));
    newWins.forEach((bet) => celebratedIdsRef.current.add(bet.id));
    if (newWins.length > 0) {
      setQueue((q) => [...q, ...newWins]);
      persistCelebratedIds(celebratedIdsRef.current);
    }
  }, [user, loadCelebratedIds, persistCelebratedIds]);

  useEffect(() => {
    if (!user || loadedRef.current) return;
    loadedRef.current = true;
    loadCelebratedIds();
  }, [user, loadCelebratedIds]);

  useEffect(() => {
    if (!user) return;
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') checkForNewWins();
    });
    return () => sub.remove();
  }, [user, checkForNewWins]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel('bets-won')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'bets',
          filter: `user_id=eq.${user.id}`,
        },
        async (payload) => {
          const newRow = payload.new as { id: string; status: string };
          if (newRow.status !== 'won') return;
          if (celebratedIdsRef.current.has(newRow.id)) return;
          const { data, error } = await supabase
            .from('bets')
            .select('*, selections:bet_selections(*)')
            .eq('id', newRow.id)
            .single();
          if (error || !data) return;
          showWin(data as Bet);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, showWin]);

  return (
    <WinCelebrationContext.Provider value={{ checkForNewWins, showWin }}>
      {children}
      <WinCelebrationOverlay current={queue[0] ?? null} onDismiss={dismissWin} />
    </WinCelebrationContext.Provider>
  );
};
