import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Pressable,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useWinCelebration } from '../contexts/WinCelebrationContext';
import { supabase } from '../services/supabase';
import { Bet, SelectionLiveScoreMap } from '../types';
import { BetCard } from '../components/BetCard';
import { COLORS, MYBETS_THEME } from '../utils/constants';
import { getEventDateStr } from '../utils/calculations';
import { getMatchKeyForLiveScores } from '../utils/teamNameNormalization';

const REFRESH_COOLDOWN_MS = 5000;

/** AKO with any leg lost is treated as settled (show in Settled tab). */
function isEffectivelySettled(bet: Bet): boolean {
  if (bet.status !== 'pending') return true;
  if (bet.bet_type !== 'accumulator' || !bet.selections?.length) return false;
  return bet.selections.some((s) => s.result === 'lost');
}

export const BetHistoryScreen: React.FC = () => {
  const navigation = useNavigation();
  const { user } = useAuth();
  const { t } = useLanguage();
  const { checkForNewWins, showWin } = useWinCelebration();
  const [activeTab, setActiveTab] = useState<'active' | 'settled'>('active');
  const [bets, setBets] = useState<Bet[]>([]);
  const [liveScoreMap, setLiveScoreMap] = useState<SelectionLiveScoreMap>({});
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const lastRefreshAt = useRef(0);

  const loadBets = useCallback(async (isRefresh = false) => {
    if (!user) return;

    if (!isRefresh) setLoading(true);

    try {
      const { data, error } = await supabase
        .from('bets')
        .select(`
          *,
          selections:bet_selections(*)
        `)
        .eq('user_id', user.id)
        .order('placed_at', { ascending: false });

      if (error) throw error;

      const allBets = (data || []) as Bet[];
      setBets(allBets);

      // Fetch team_aliases for match key normalization (same as settle-bets)
      const { data: aliasRows } = await supabase
        .from('team_aliases')
        .select('alias, canonical');
      const aliasMap = new Map<string, string>();
      for (const row of aliasRows ?? []) {
        aliasMap.set(row.alias as string, row.canonical as string);
      }

      // Fetch live_scores for dates that appear in active bets
      const dates = new Set<string>();
      const today = new Date();
      const y = today.getUTCFullYear();
      const m = String(today.getUTCMonth() + 1).padStart(2, '0');
      const d = String(today.getUTCDate()).padStart(2, '0');
      const todayStr = `${y}-${m}-${d}`;
      dates.add(todayStr);
      const yesterday = new Date(today);
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);
      dates.add(yesterday.toISOString().slice(0, 10));
      const tomorrow = new Date(today);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      dates.add(tomorrow.toISOString().slice(0, 10));
      for (const bet of allBets) {
        if (bet.status !== 'pending' || !bet.selections?.length) continue;
        for (const sel of bet.selections) {
          dates.add(getEventDateStr(sel.commence_time));
        }
      }

      const { data: liveRows, error: liveError } = await supabase
        .from('live_scores')
        .select('event_date, match_key, start_timestamp, home_score, away_score, status')
        .in('event_date', [...dates]);

      if (liveError) {
        console.warn('Live scores fetch failed:', liveError);
        setLiveScoreMap({});
        return;
      }

      const rows = liveRows ?? [];
      const map: SelectionLiveScoreMap = {};
      for (const bet of allBets) {
        if (bet.status !== 'pending' || !bet.selections?.length) continue;
        for (const sel of bet.selections) {
          const eventDate = getEventDateStr(sel.commence_time);
          const key = getMatchKeyForLiveScores(sel.home_team, sel.away_team, aliasMap);
          const candidates = rows.filter(
            (r: any) => r.event_date === eventDate && r.match_key === key
          );
          if (candidates.length === 0) continue;
          const targetMs = new Date(sel.commence_time).getTime();
          const best = candidates.reduce((a: any, b: any) =>
            Math.abs((a.start_timestamp || 0) * 1000 - targetMs) <=
            Math.abs((b.start_timestamp || 0) * 1000 - targetMs)
              ? a
              : b
          );
          map[sel.id] = {
            home_score: best.home_score ?? 0,
            away_score: best.away_score ?? 0,
            status: best.status === 'finished' ? 'finished' : 'live',
          };
        }
      }
      setLiveScoreMap(map);
    } catch (error: any) {
      console.error('Error loading bets:', error);
    } finally {
      if (!isRefresh) setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      checkForNewWins();
      if (Date.now() - lastRefreshAt.current < REFRESH_COOLDOWN_MS) return;
      lastRefreshAt.current = Date.now();
      loadBets(true);
    }, [loadBets, checkForNewWins])
  );

  useEffect(() => {
    loadBets();
  }, [loadBets]);

  const onRefresh = () => {
    setRefreshing(true);
    loadBets(true);
  };

  const goToEvents = () => {
    (navigation as any).navigate('Events');
  };

  const activeBets = useMemo(() => {
    return bets
      .filter((b) => !isEffectivelySettled(b))
      .sort((a, b) => new Date(b.placed_at).getTime() - new Date(a.placed_at).getTime());
  }, [bets]);

  const settledBets = useMemo(() => {
    return bets
      .filter((b) => isEffectivelySettled(b))
      .sort(
        (a, b) =>
          new Date(b.settled_at || b.placed_at).getTime() -
          new Date(a.settled_at || a.placed_at).getTime()
      );
  }, [bets]);

  const displayBets =
    activeTab === 'active' ? activeBets : settledBets;

  return (
    <View style={styles.container}>
      <View style={styles.tabRow}>
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'active' && styles.tabActive]}
            onPress={() => setActiveTab('active')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'active' && styles.tabLabelActive,
              ]}
            >
              {t.betHistory.activeBets}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'settled' && styles.tabActive]}
            onPress={() => setActiveTab('settled')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'settled' && styles.tabLabelActive,
              ]}
            >
              {t.betHistory.settled}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {displayBets.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconWrap}>
            <View style={styles.emptyIconCircle}>
              <MaterialCommunityIcons
                name="ticket-outline"
                size={48}
                color={MYBETS_THEME.emptyIconTint}
              />
            </View>
          </View>
          <Text style={styles.emptyTitle}>
            {activeTab === 'active'
              ? t.betHistory.noActiveBets
              : t.betHistory.noHistory}
          </Text>
          <Text style={styles.emptySubtext}>
            {activeTab === 'active'
              ? t.betHistory.noActiveBetsSubtext
              : t.betHistory.noHistorySubtext}
          </Text>
          {activeTab === 'active' && (
            <Pressable
              style={({ pressed }) => [
                styles.browseButton,
                pressed && styles.browseButtonPressed,
              ]}
              onPress={goToEvents}
            >
              <Text style={styles.browseButtonText}>
                {t.betHistory.browseMatches}
              </Text>
            </Pressable>
          )}
        </View>
      ) : (
        <FlatList
          data={displayBets}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <BetCard bet={item} liveScoreBySelectionId={liveScoreMap} />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={MYBETS_THEME.primary}
            />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MYBETS_THEME.background,
  },
  tabRow: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: MYBETS_THEME.tabBg,
    borderRadius: 12,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: MYBETS_THEME.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabLabelActive: {
    color: MYBETS_THEME.background,
    fontWeight: '700',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 24,
  },
  emptyIconWrap: {
    marginBottom: 24,
  },
  emptyIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: MYBETS_THEME.emptyCircleBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  browseButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    backgroundColor: MYBETS_THEME.buttonBg,
    borderRadius: 12,
    shadowColor: MYBETS_THEME.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  browseButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  browseButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  listContent: {
    padding: 16,
    paddingBottom: 24,
  },
});
