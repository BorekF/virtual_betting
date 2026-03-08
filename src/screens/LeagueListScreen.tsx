import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getMyLeagues } from '../services/leagues';
import { League } from '../types';
import { COLORS, MYBETS_THEME } from '../utils/constants';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type LeagueListScreenProps = {
  navigation: {
    navigate: (screen: string, params?: object) => void;
  };
};

export const LeagueListScreen: React.FC<LeagueListScreenProps> = ({ navigation }) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [leagues, setLeagues] = useState<League[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadLeagues = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await getMyLeagues(user.id);
    setLoading(false);
    if (error) {
      console.error('Error loading leagues:', error);
      setLeagues([]);
    } else {
      setLeagues(data ?? []);
    }
  }, [user]);

  useEffect(() => {
    loadLeagues();
  }, [loadLeagues]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadLeagues();
    setRefreshing(false);
  }, [loadLeagues]);

  const handleCreateLeague = () => {
    navigation.navigate('CreateLeague');
  };

  const handleJoinLeague = () => {
    navigation.navigate('JoinLeague');
  };

  const handleLeaguePress = (league: League) => {
    navigation.navigate('LeagueDetail', { leagueId: league.id, leagueName: league.name });
  };

  const renderLeagueItem = ({ item }: { item: League }) => (
    <TouchableOpacity activeOpacity={0.7} onPress={() => handleLeaguePress(item)}>
      <View style={styles.leagueCard}>
        <View style={styles.leagueCardContent}>
          <View style={styles.leagueIconWrap}>
            <MaterialCommunityIcons name="trophy" size={24} color={MYBETS_THEME.primary} />
          </View>
          <View style={styles.leagueInfo}>
            <Text variant="titleMedium" style={styles.leagueName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text variant="bodySmall" style={styles.inviteCode}>
              {t.privateLeagues.inviteCode}: {item.invite_code}
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={24} color={COLORS.textSecondary} />
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconCircle}>
        <MaterialCommunityIcons name="trophy-outline" size={48} color={MYBETS_THEME.emptyIconTint} />
      </View>
      <Text style={styles.emptyTitle}>{t.privateLeagues.noLeagues}</Text>
      <Text style={styles.emptySubtext}>{t.privateLeagues.createFirstLeague}</Text>
      <View style={styles.emptyButtons}>
        <Pressable
          style={({ pressed }) => [styles.emptyButtonPrimary, pressed && styles.emptyButtonPressed]}
          onPress={handleCreateLeague}
        >
          <Text style={styles.emptyButtonPrimaryText}>{t.privateLeagues.createLeague}</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.emptyButtonSecondary, pressed && styles.emptyButtonPressed]}
          onPress={handleJoinLeague}
        >
          <Text style={styles.emptyButtonSecondaryText}>{t.privateLeagues.joinWithCode}</Text>
        </Pressable>
      </View>
    </View>
  );

  if (loading && leagues.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={MYBETS_THEME.primary} />
        <Text style={styles.loadingText}>{t.common.loading}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {leagues.length === 0 ? (
        renderEmpty()
      ) : (
        <>
          <FlatList
            data={leagues}
            renderItem={renderLeagueItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[MYBETS_THEME.primary]}
                tintColor={MYBETS_THEME.primary}
              />
            }
          />
          <View style={styles.fabRow}>
            <Pressable
              style={({ pressed }) => [styles.joinButton, pressed && styles.buttonPressed]}
              onPress={handleJoinLeague}
            >
              <Text style={styles.joinButtonText}>{t.privateLeagues.joinWithCode}</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.fab, pressed && styles.buttonPressed]}
              onPress={handleCreateLeague}
            >
              <MaterialCommunityIcons name="plus" size={24} color={MYBETS_THEME.background} />
              <Text style={styles.fabLabel}>{t.privateLeagues.createLeague}</Text>
            </Pressable>
          </View>
        </>
      )}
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
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  leagueCard: {
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
  },
  leagueCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  leagueIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: MYBETS_THEME.iconBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leagueInfo: {
    flex: 1,
    marginLeft: 14,
    minWidth: 0,
  },
  leagueName: {
    color: COLORS.text,
    fontWeight: '600',
  },
  inviteCode: {
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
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
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  emptyButtons: {
    width: '100%',
    gap: 12,
  },
  emptyButtonPrimary: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    backgroundColor: MYBETS_THEME.buttonBg,
    borderRadius: 12,
    alignItems: 'center',
  },
  emptyButtonSecondary: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    backgroundColor: 'transparent',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: MYBETS_THEME.primary,
    alignItems: 'center',
  },
  emptyButtonPrimaryText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  emptyButtonSecondaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: MYBETS_THEME.primary,
  },
  emptyButtonPressed: {
    opacity: 0.9,
  },
  fabRow: {
    position: 'absolute',
    bottom: 24,
    right: 16,
    left: 16,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 12,
  },
  joinButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: MYBETS_THEME.primary,
  },
  joinButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: MYBETS_THEME.primary,
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 20,
    backgroundColor: MYBETS_THEME.primary,
    borderRadius: 12,
    shadowColor: MYBETS_THEME.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  fabLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: MYBETS_THEME.background,
  },
  buttonPressed: {
    opacity: 0.9,
  },
});
