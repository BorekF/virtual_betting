import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  RefreshControl,
  Alert,
  Share,
  Platform,
  TouchableOpacity,
  Pressable,
} from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getLeague, getLeagueLeaderboard, leaveLeague } from '../services/leagues';
import { LeaderboardEntry, LeaderboardPeriod } from '../types';
import { COLORS, MYBETS_THEME } from '../utils/constants';
import { CurrencyAmount } from '../components/CurrencyAmount';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const PERIODS: LeaderboardPeriod[] = ['all-time', 'monthly', 'daily'];

type LeagueDetailScreenProps = {
  route: { params: { leagueId: string; leagueName?: string } };
  navigation: {
    goBack: () => void;
  };
};

export const LeagueDetailScreen: React.FC<LeagueDetailScreenProps> = ({ route, navigation }) => {
  const { leagueId, leagueName: paramLeagueName } = route.params;
  const { user } = useAuth();
  const { t } = useLanguage();
  const [leagueName, setLeagueName] = useState(paramLeagueName ?? '');
  const [inviteCode, setInviteCode] = useState('');
  const [period, setPeriod] = useState<LeaderboardPeriod>('all-time');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadLeagueAndLeaderboard = useCallback(async () => {
    const [leagueRes, leaderboardRes] = await Promise.all([
      getLeague(leagueId),
      getLeagueLeaderboard(leagueId, period),
    ]);
    if (leagueRes.data) {
      setLeagueName(leagueRes.data.name);
      setInviteCode(leagueRes.data.invite_code);
    }
    if (leaderboardRes.data) {
      setEntries(leaderboardRes.data);
    } else {
      setEntries([]);
    }
    if (leagueRes.error) console.error('League load error:', leagueRes.error);
    if (leaderboardRes.error) console.warn('League leaderboard error:', leaderboardRes.error);
  }, [leagueId, period]);

  useEffect(() => {
    setLoading(true);
    loadLeagueAndLeaderboard().finally(() => setLoading(false));
  }, [loadLeagueAndLeaderboard]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadLeagueAndLeaderboard();
    setRefreshing(false);
  }, [loadLeagueAndLeaderboard]);

  const handleShareCode = () => {
    if (!inviteCode) return;
    if (Platform.OS === 'web') {
      navigator.clipboard.writeText(inviteCode).then(() => {
        Alert.alert(t.common.success, t.privateLeagues.copyCode);
      });
    } else {
      Share.share({ message: inviteCode, title: leagueName });
    }
  };

  const handleLeaveLeague = () => {
    Alert.alert(
      t.privateLeagues.leaveLeague,
      t.privateLeagues.leaveLeagueConfirm,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.common.confirm,
          style: 'destructive',
          onPress: async () => {
            if (!user) return;
            const { success, error } = await leaveLeague(leagueId, user.id);
            if (success) {
              navigation.goBack();
            } else {
              Alert.alert(t.common.error, error ?? 'Failed to leave');
            }
          },
        },
      ]
    );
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

  const getPeriodLabel = (p: LeaderboardPeriod) => {
    switch (p) {
      case 'all-time':
        return t.leaderboard.allTime;
      case 'monthly':
        return t.leaderboard.monthly;
      case 'daily':
        return t.leaderboard.daily;
    }
  };

  const renderEntry = ({ item }: { item: LeaderboardEntry }) => {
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

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconCircle}>
        <MaterialCommunityIcons name="podium" size={48} color={MYBETS_THEME.emptyIconTint} />
      </View>
      <Text style={styles.emptyTitle}>{t.leaderboard.noPlayers}</Text>
      <Text style={styles.emptySubtext}>{t.leaderboard.noPlayersSubtext}</Text>
    </View>
  );

  if (loading && entries.length === 0 && !inviteCode) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={MYBETS_THEME.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.leagueTitle} numberOfLines={1}>
          {leagueName}
        </Text>
        {inviteCode ? (
          <Pressable
            style={({ pressed }) => [styles.codeButton, pressed && styles.buttonPressed]}
            onPress={handleShareCode}
          >
            <MaterialCommunityIcons name="share-variant" size={18} color={MYBETS_THEME.primary} />
            <Text style={styles.codeButtonText}>
              {t.privateLeagues.inviteCode}: {inviteCode}
            </Text>
          </Pressable>
        ) : null}
        <View style={styles.tabContainer}>
          {PERIODS.map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.tab, period === p && styles.tabActive]}
              onPress={() => setPeriod(p)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabLabel, period === p && styles.tabLabelActive]} numberOfLines={1}>
                {getPeriodLabel(p)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={entries}
        renderItem={renderEntry}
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
        ListEmptyComponent={!loading ? renderEmpty : null}
      />

      <View style={styles.footer}>
        <Pressable
          style={({ pressed }) => [styles.leaveButton, pressed && styles.buttonPressed]}
          onPress={handleLeaveLeague}
        >
          <MaterialCommunityIcons name="exit-to-app" size={20} color={COLORS.error} />
          <Text style={styles.leaveButtonText}>{t.privateLeagues.leaveLeague}</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MYBETS_THEME.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: MYBETS_THEME.background,
  },
  header: {
    padding: 16,
    backgroundColor: MYBETS_THEME.background,
    borderBottomWidth: 1,
    borderBottomColor: MYBETS_THEME.cardBorder,
  },
  leagueTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 12,
  },
  codeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: MYBETS_THEME.primary,
  },
  codeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: MYBETS_THEME.primary,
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
  buttonPressed: {
    opacity: 0.9,
  },
  listContent: {
    padding: 16,
    paddingBottom: 88,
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
    paddingVertical: 48,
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
    marginTop: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    backgroundColor: MYBETS_THEME.background,
    borderTopWidth: 1,
    borderTopColor: MYBETS_THEME.cardBorder,
  },
  leaveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.error,
  },
  leaveButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.error,
  },
});
