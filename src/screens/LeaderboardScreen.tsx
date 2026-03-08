import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Text } from 'react-native-paper';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getLeaderboard } from '../services/leaderboard';
import { LeaderboardEntry, LeaderboardPeriod } from '../types';
import { COLORS, MYBETS_THEME } from '../utils/constants';
import { CurrencyAmount } from '../components/CurrencyAmount';
import { HeaderRightWithProfile } from '../components/HeaderRightWithProfile';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const PERIODS: { value: LeaderboardPeriod; labelKey: 'allTime' | 'monthly' | 'daily' }[] = [
  { value: 'all-time', labelKey: 'allTime' },
  { value: 'monthly', labelKey: 'monthly' },
  { value: 'daily', labelKey: 'daily' },
];

export const LeaderboardScreen: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigation = useNavigation();
  const [period, setPeriod] = useState<LeaderboardPeriod>('all-time');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadLeaderboard();
  }, [period]);

  const loadLeaderboard = async () => {
    setLoading(true);
    const { data, error } = await getLeaderboard(period, 100);
    setLoading(false);

    if (data) {
      setEntries(data);
    } else {
      console.error('Error loading leaderboard:', error);
      setEntries([]);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadLeaderboard();
    setRefreshing(false);
  }, [period]);

  const goToMyLeagues = () => {
    (navigation as { navigate: (s: string) => void }).navigate('LeagueList');
  };

  const getMedalEmoji = (rank: number): string => {
    switch (rank) {
      case 1:
        return '🥇';
      case 2:
        return '🥈';
      case 3:
        return '🥉';
      default:
        return '';
    }
  };

  const renderLeaderboardEntry = ({ item, index }: { item: LeaderboardEntry; index: number }) => {
    const isCurrentUser = item.user_id === user?.id;
    const medal = getMedalEmoji(item.rank);
    const profitColor = item.net_profit >= 0 ? MYBETS_THEME.success : COLORS.error;

    return (
      <View
        style={[
          styles.entryCard,
          isCurrentUser && styles.currentUserCard,
          item.rank <= 3 && styles.topThreeCard,
        ]}
      >
        <View style={styles.rankContainer}>
          {medal ? (
            <Text style={styles.medal}>{medal}</Text>
          ) : (
            <Text style={styles.rankNumber}>#{item.rank}</Text>
          )}
        </View>

        <View style={styles.entryContent}>
          <View style={styles.entryHeader}>
            <Text
              variant="titleMedium"
              style={[styles.nickname, isCurrentUser && styles.currentUserText]}
              numberOfLines={1}
            >
              {item.nickname ?? t.leaderboard.player}
              {isCurrentUser && ' (You)'}
            </Text>
            <CurrencyAmount
              amount={item.net_profit}
              iconSize={18}
              textStyle={[styles.profit, { color: profitColor }]}
            />
          </View>

          <View style={styles.entryStats}>
            <View style={styles.stat}>
              <MaterialCommunityIcons name="trophy" size={14} color={COLORS.textSecondary} />
              <Text variant="bodySmall" style={styles.statText}>
                {item.win_rate.toFixed(1)}% {t.leaderboard.winRate}
              </Text>
            </View>
            <View style={styles.stat}>
              <MaterialCommunityIcons name="ticket" size={14} color={COLORS.textSecondary} />
              <Text variant="bodySmall" style={styles.statText}>
                {item.total_bets} {t.leaderboard.bets}
              </Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconCircle}>
        <MaterialCommunityIcons name="podium" size={48} color={MYBETS_THEME.emptyIconTint} />
      </View>
      <Text style={styles.emptyTitle}>{t.leaderboard.noPlayers}</Text>
      <Text style={styles.emptySubtext}>{t.leaderboard.noPlayersSubtext}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header: title + profile only */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.headerContent}>
            <View style={styles.titleIconWrap}>
              <MaterialCommunityIcons name="trophy" size={28} color={MYBETS_THEME.primary} />
            </View>
            <View style={styles.titleWrap}>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
                {t.leaderboard.title}
              </Text>
            </View>
          </View>
          <HeaderRightWithProfile />
        </View>

        {/* My Leagues – above period tabs so it’s visible first */}
        <Pressable
          style={({ pressed }) => [styles.myLeaguesRow, pressed && styles.myLeaguesRowPressed]}
          onPress={goToMyLeagues}
        >
          <MaterialCommunityIcons name="account-group" size={22} color={MYBETS_THEME.primary} />
          <Text style={styles.myLeaguesText}>{t.privateLeagues.myLeagues}</Text>
          <MaterialCommunityIcons name="chevron-right" size={22} color={COLORS.textSecondary} />
        </Pressable>

        {/* Period tabs – same style as BetHistoryScreen */}
        <View style={styles.tabRow}>
          <View style={styles.tabContainer}>
            {PERIODS.map(({ value, labelKey }) => (
              <TouchableOpacity
                key={value}
                style={[styles.tab, period === value && styles.tabActive]}
                onPress={() => setPeriod(value)}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.tabLabel, period === value && styles.tabLabelActive]}
                  numberOfLines={1}
                >
                  {t.leaderboard[labelKey]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      <FlatList
        data={entries}
        renderItem={renderLeaderboardEntry}
        keyExtractor={(item) => item.user_id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[MYBETS_THEME.primary]}
            tintColor={MYBETS_THEME.primary}
          />
        }
        ListEmptyComponent={!loading ? renderEmptyState : null}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MYBETS_THEME.background,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    backgroundColor: MYBETS_THEME.background,
    borderBottomWidth: 1,
    borderBottomColor: MYBETS_THEME.cardBorder,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  titleIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: MYBETS_THEME.iconBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  tabRow: {
    marginTop: 12,
    marginBottom: 12,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: MYBETS_THEME.tabBg,
    borderRadius: 12,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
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
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabLabelActive: {
    color: MYBETS_THEME.background,
    fontWeight: '700',
  },
  myLeaguesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: MYBETS_THEME.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
    gap: 10,
  },
  myLeaguesRowPressed: {
    opacity: 0.9,
  },
  myLeaguesText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  listContent: {
    padding: 16,
    paddingBottom: 24,
  },
  entryCard: {
    flexDirection: 'row',
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
  },
  topThreeCard: {
    borderColor: MYBETS_THEME.primary,
    borderWidth: 2,
  },
  currentUserCard: {
    borderColor: MYBETS_THEME.primary,
    borderWidth: 2,
    backgroundColor: MYBETS_THEME.tabBg,
  },
  rankContainer: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medal: {
    fontSize: 28,
  },
  rankNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  entryContent: {
    flex: 1,
    minWidth: 0,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  nickname: {
    color: COLORS.text,
    fontWeight: '600',
    flex: 1,
  },
  currentUserText: {
    color: MYBETS_THEME.primary,
    fontWeight: '700',
  },
  profit: {
    fontWeight: '700',
  },
  entryStats: {
    flexDirection: 'row',
    gap: 16,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    color: COLORS.textSecondary,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: MYBETS_THEME.emptyCircleBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});
