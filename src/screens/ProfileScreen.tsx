import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Text, Surface, Button, Avatar, TextInput, Switch } from 'react-native-paper';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useWallet } from '../contexts/WalletContext';
import { Language } from '../i18n/translations';
import { supabase } from '../services/supabase';
import { Wallet, LeaderboardEntry } from '../types';
import { COLORS, MYBETS_THEME } from '../utils/constants';
import { formatCurrency } from '../utils/calculations';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { getUserRank, updateLeaderboardPreferences, checkNicknameAvailability } from '../services/leaderboard';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';

export const ProfileScreen: React.FC = () => {
  const { user, session, signOut } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const { balance: walletBalance } = useWallet();
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [loading, setLoading] = useState(true);
  const [languageMenuVisible, setLanguageMenuVisible] = useState(false);
  const [stats, setStats] = useState({
    totalBets: 0,
    wonBets: 0,
    lostBets: 0,
    pendingBets: 0,
  });

  const [nickname, setNickname] = useState('');
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(false);
  const [leaderboardRank, setLeaderboardRank] = useState<LeaderboardEntry | null>(null);
  const [savingLeaderboard, setSavingLeaderboard] = useState(false);
  const languageExpandAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadWalletAndStats();
  }, []);

  const loadWalletAndStats = async () => {
    if (!user) return;

    try {
      let walletData = await supabase
        .from('wallets')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (walletData.error?.code === 'PGRST116' && session?.access_token && SUPABASE_URL) {
        await fetch(`${SUPABASE_URL}/functions/v1/get-profile`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        walletData = await supabase
          .from('wallets')
          .select('*')
          .eq('user_id', user.id)
          .single();
      }

      const { data: wallet, error: walletError } = walletData;
      if (walletError) throw new Error(`Wallet error: ${walletError.message}`);

      setWallet(wallet);
      setNickname(wallet.nickname || '');
      setShowOnLeaderboard(wallet.show_on_leaderboard || false);

      if (wallet.show_on_leaderboard && wallet.nickname) {
        const { data: rank } = await getUserRank(user.id, 'all-time');
        setLeaderboardRank(rank);
      }

      const { data: bets, error: betsError } = await supabase
        .from('bets')
        .select('status')
        .eq('user_id', user.id);

      if (!betsError && bets) {
        setStats({
          totalBets: bets.length,
          wonBets: bets.filter((b) => b.status === 'won').length,
          lostBets: bets.filter((b) => b.status === 'lost').length,
          pendingBets: bets.filter((b) => b.status === 'pending').length,
        });
      }
    } catch (error: any) {
      console.error('Error loading profile:', error);
      Alert.alert(t.common.error, error.message || 'Failed to load profile data');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    Alert.alert(
      t.auth.signOutConfirm,
      t.auth.signOutConfirmMessage,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.auth.signOut,
          style: 'destructive',
          onPress: async () => await signOut(),
        },
      ]
    );
  };

  const toggleLanguageExpand = () => {
    const isOpening = !languageMenuVisible;
    setLanguageMenuVisible(isOpening);
    Animated.timing(languageExpandAnim, {
      toValue: isOpening ? 1 : 0,
      duration: 250,
      useNativeDriver: false,
    }).start();
  };

  const handleLanguageChange = async (newLanguage: Language) => {
    await setLanguage(newLanguage);
    setLanguageMenuVisible(false);
    Animated.timing(languageExpandAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  };

  const getLanguageLabel = (lang: Language): string => {
    return lang === 'en' ? 'English (US)' : 'Polski';
  };

  const handleSaveLeaderboardSettings = async () => {
    if (!user) return;

    if (showOnLeaderboard && (!nickname || nickname.trim().length < 3)) {
      Alert.alert(t.common.error, t.leaderboard.nicknameRequired);
      return;
    }

    if (showOnLeaderboard && nickname.trim() !== wallet?.nickname) {
      const { available } = await checkNicknameAvailability(nickname.trim(), user.id);
      if (!available) {
        Alert.alert(t.common.error, t.leaderboard.nicknameTaken);
        return;
      }
    }

    setSavingLeaderboard(true);
    const { success, message, error } = await updateLeaderboardPreferences(
      user.id,
      nickname.trim(),
      showOnLeaderboard
    );
    setSavingLeaderboard(false);

    if (success) {
      Alert.alert(t.common.success, t.leaderboard.preferencesUpdated);
      await loadWalletAndStats();
    } else {
      Alert.alert(t.common.error, error || message);
    }
  };

  const balanceDisplay = walletBalance !== null ? formatCurrency(walletBalance) : '...';
  // Only use nickname/email after wallet has loaded so we never flash email for a moment
  const displayNickname = loading
    ? ''
    : ((wallet?.nickname && wallet.nickname.trim()) ? wallet.nickname.trim() : (user?.email ?? ''));
  const avatarLetter = loading ? '?' : (displayNickname || user?.email || 'U')[0].toUpperCase();

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
      {/* Header: avatar + nickname + email (small) */}
      <View style={styles.header}>
        <Avatar.Text
          size={112}
          label={avatarLetter}
          style={styles.avatar}
        />
        <Text variant="headlineMedium" style={styles.nickname}>
          {loading ? '...' : (displayNickname || user?.email)}
        </Text>
        {!loading && (wallet?.nickname && wallet.nickname.trim()) ? (
          <Text variant="bodySmall" style={styles.email}>
            {user?.email}
          </Text>
        ) : null}
      </View>

      {/* Virtual Wallet card – $ amount only */}
      <View style={styles.walletCard}>
        <View style={styles.walletHeader}>
          <MaterialCommunityIcons name="wallet-outline" size={20} color="rgba(255,255,255,0.9)" />
          <Text style={styles.walletLabel}>{t.profile.virtualWallet.replace(/^[^\p{L}]+/u, '').trim() || t.profile.virtualWallet}</Text>
        </View>
        <Text style={styles.walletBalance}>
          ${balanceDisplay}
        </Text>
      </View>

      {/* Betting Performance */}
      <Text style={styles.sectionLabel}>{t.profile.bettingStatistics.toUpperCase()}</Text>
      <View style={styles.statsGrid}>
        <Surface style={styles.statCard}>
          <Text style={styles.statLabelTotal}>{t.betHistory.totalBets}</Text>
          <Text style={styles.statValueTotal}>{stats.totalBets}</Text>
        </Surface>
        <Surface style={styles.statCard}>
          <Text style={styles.statLabelPending}>{t.betHistory.pending}</Text>
          <Text style={styles.statValuePending}>{stats.pendingBets}</Text>
        </Surface>
        <View style={[styles.statCard, styles.statCardWon]}>
          <View style={styles.statCardHeader}>
            <Text style={styles.statLabelWon}>{t.betHistory.won}</Text>
            <MaterialCommunityIcons name="trending-up" size={18} color={MYBETS_THEME.success} />
          </View>
          <Text style={[styles.statValue, styles.statValueWon]}>{stats.wonBets}</Text>
        </View>
        <View style={[styles.statCard, styles.statCardLost]}>
          <View style={styles.statCardHeader}>
            <Text style={styles.statLabelLost}>{t.betHistory.lost}</Text>
            <MaterialCommunityIcons name="trending-down" size={18} color={COLORS.error} />
          </View>
          <Text style={[styles.statValue, styles.statValueLost]}>{stats.lostBets}</Text>
        </View>
      </View>

      {/* Leaderboard Profile */}
      <Surface style={styles.leaderboardCard}>
        <View style={styles.leaderboardTitleRow}>
          <Text style={styles.leaderboardTitle}>{t.profile.leaderboardProfile}</Text>
          {leaderboardRank != null && (
            <View style={styles.rankBadge}>
              <Text style={styles.rankBadgeText}>{t.leaderboard.rank} #{leaderboardRank.rank}</Text>
            </View>
          )}
        </View>

        <View style={styles.leaderboardFields}>
          <Text style={styles.inputLabel}>{t.profile.nickname}</Text>
          <View style={styles.nicknameRow}>
            <TextInput
              value={nickname}
              onChangeText={setNickname}
              mode="outlined"
              placeholder={t.leaderboard.enterNickname}
              style={styles.nicknameInput}
              outlineColor={MYBETS_THEME.cardBorder}
              activeOutlineColor={MYBETS_THEME.primary}
              textColor={COLORS.text}
              disabled={savingLeaderboard}
              maxLength={50}
            />
            <MaterialCommunityIcons name="pencil" size={20} color={COLORS.textSecondary} style={styles.nicknameIcon} />
          </View>

          <View style={styles.visibilityRow}>
            <View style={styles.visibilityLabelWrap}>
              <Text style={styles.visibilityLabel}>{t.profile.publicVisibility}</Text>
              <Text style={styles.visibilityDescription}>{t.profile.publicVisibilityDescription}</Text>
            </View>
            <Switch
              value={showOnLeaderboard}
              onValueChange={setShowOnLeaderboard}
              disabled={savingLeaderboard}
              color={MYBETS_THEME.primary}
            />
          </View>

          <View style={styles.leaderboardButtons}>
            <Button
              mode="outlined"
              onPress={() => {
                setNickname(wallet?.nickname || '');
                setShowOnLeaderboard(wallet?.show_on_leaderboard || false);
              }}
              theme={{ colors: { primary: MYBETS_THEME.primary } }}
              textColor={MYBETS_THEME.primary}
              style={[styles.halfButton, { borderColor: MYBETS_THEME.primary }]}
              disabled={savingLeaderboard}
            >
              {t.common.cancel}
            </Button>
            <Button
              mode="contained"
              onPress={handleSaveLeaderboardSettings}
              style={styles.halfButton}
              buttonColor={MYBETS_THEME.primary}
              textColor="#fff"
              loading={savingLeaderboard}
              disabled={savingLeaderboard}
            >
              {t.common.save}
            </Button>
          </View>
        </View>
      </Surface>

      {/* Account: Language with smooth expand */}
      <Surface style={styles.settingsCard}>
        <TouchableOpacity
          style={styles.settingsRow}
          onPress={toggleLanguageExpand}
          activeOpacity={0.7}
        >
          <View style={styles.settingsIconWrap}>
            <MaterialCommunityIcons name="translate" size={22} color={MYBETS_THEME.emptyIconTint} />
          </View>
          <Text style={styles.settingsRowLabel}>{t.profile.language}</Text>
          <View style={styles.settingsRowRight}>
            <Text style={styles.settingsRowValue}>{getLanguageLabel(language)}</Text>
            <MaterialCommunityIcons
              name="chevron-down"
              size={22}
              color={MYBETS_THEME.emptyIconTint}
              style={{ transform: [{ rotate: languageMenuVisible ? '180deg' : '0deg' }] }}
            />
          </View>
        </TouchableOpacity>
        <Animated.View
          style={[
            styles.languageExpandWrap,
            {
              maxHeight: languageExpandAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 112],
              }),
              opacity: languageExpandAnim,
            },
          ]}
        >
          <View style={styles.settingsDivider} />
          <TouchableOpacity
            style={styles.languageOptionRow}
            onPress={() => handleLanguageChange('en')}
            activeOpacity={0.7}
          >
            <Text style={styles.languageOptionText}>English (US)</Text>
            {language === 'en' && <MaterialCommunityIcons name="check" size={22} color={MYBETS_THEME.primary} />}
          </TouchableOpacity>
          <View style={styles.settingsDivider} />
          <TouchableOpacity
            style={styles.languageOptionRow}
            onPress={() => handleLanguageChange('pl')}
            activeOpacity={0.7}
          >
            <Text style={styles.languageOptionText}>Polski</Text>
            {language === 'pl' && <MaterialCommunityIcons name="check" size={22} color={MYBETS_THEME.primary} />}
          </TouchableOpacity>
        </Animated.View>
      </Surface>

      <Button
        mode="contained"
        onPress={handleSignOut}
        style={styles.logoutButton}
        buttonColor={COLORS.error}
        icon="logout"
      >
        {t.profile.logoutAccount}
      </Button>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MYBETS_THEME.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingBottom: 24,
  },
  header: {
    paddingTop: 32,
    paddingBottom: 24,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  avatar: {
    backgroundColor: MYBETS_THEME.primary,
    marginBottom: 20,
  },
  nickname: {
    color: COLORS.text,
    fontWeight: '700',
    marginBottom: 2,
  },
  email: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
  walletCard: {
    marginHorizontal: 16,
    marginBottom: 24,
    padding: 24,
    borderRadius: 16,
    backgroundColor: MYBETS_THEME.primary,
  },
  walletHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  walletLabel: {
    color: 'rgba(255,255,255,0.95)',
    fontSize: 14,
    fontWeight: '600',
  },
  walletBalance: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '700',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    color: 'rgba(255, 255, 255, 0.9)',
    marginHorizontal: 16,
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: 16,
    marginBottom: 24,
    gap: 12,
  },
  statCard: {
    width: '47%',
    padding: 16,
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
  },
  statCardWon: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  statCardLost: {
    backgroundColor: 'rgba(244, 67, 54, 0.1)',
    borderColor: 'rgba(244, 67, 54, 0.25)',
  },
  statCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statLabelTotal: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: '500',
  },
  statValueTotal: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 4,
  },
  statLabelPending: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  statValuePending: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  statLabelWon: {
    fontSize: 12,
    color: MYBETS_THEME.success,
    fontWeight: '500',
  },
  statLabelLost: {
    fontSize: 12,
    color: COLORS.error,
    fontWeight: '500',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 4,
  },
  statValueWon: {
    color: MYBETS_THEME.success,
  },
  statValueLost: {
    color: COLORS.error,
  },
  leaderboardCard: {
    marginHorizontal: 16,
    marginBottom: 24,
    padding: 20,
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
  },
  leaderboardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  leaderboardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  rankBadge: {
    backgroundColor: MYBETS_THEME.progressBadge,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  rankBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: MYBETS_THEME.primary,
    textTransform: 'uppercase',
  },
  leaderboardFields: {
    gap: 16,
  },
  inputLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginBottom: -8,
  },
  nicknameRow: {
    position: 'relative',
  },
  nicknameInput: {
    backgroundColor: MYBETS_THEME.background,
  },
  nicknameIcon: {
    position: 'absolute',
    right: 12,
    top: 14,
  },
  visibilityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: MYBETS_THEME.cardBorder,
  },
  visibilityLabelWrap: {
    flex: 1,
  },
  visibilityLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  visibilityDescription: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  leaderboardButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  halfButton: {
    flex: 1,
  },
  settingsCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
    overflow: 'hidden',
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  settingsIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: MYBETS_THEME.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  settingsRowLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  settingsRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingsRowValue: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  settingsDivider: {
    height: 1,
    backgroundColor: MYBETS_THEME.cardBorder,
    marginLeft: 64,
  },
  languageExpandWrap: {
    overflow: 'hidden',
  },
  languageOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    paddingLeft: 64,
  },
  languageOptionText: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
  },
  logoutButton: {
    marginHorizontal: 16,
    borderRadius: 12,
  },
});
