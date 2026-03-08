import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Text as RNText } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Bet, SelectionLiveScoreMap } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { COLORS, MYBETS_THEME } from '../utils/constants';
import { formatDateTime, formatOdds } from '../utils/calculations';
import { CurrencyAmount } from './CurrencyAmount';

interface BetCardProps {
  bet: Bet;
  /** When true, show the won animation and styling (for testing). */
  simulateWon?: boolean;
  /** Map from selection id to live score for "Live X-Y" / "FT X-Y" display. */
  liveScoreBySelectionId?: SelectionLiveScoreMap;
}

function ScoreBadge({
  home_score,
  away_score,
  status,
  liveLabel,
  ftLabel,
}: {
  home_score: number;
  away_score: number;
  status: 'live' | 'finished';
  liveLabel: string;
  ftLabel: string;
}) {
  const isLive = status === 'live';
  const prefix = status === 'finished' ? ftLabel : liveLabel;
  return (
    <View
      style={[
        styles.scoreBadgeContainer,
        isLive ? styles.scoreBadgeLive : styles.scoreBadgeFinished,
      ]}
    >
      {isLive && <View style={styles.liveDot} />}
      <Text
        style={[styles.scoreBadgeText, isLive && styles.scoreBadgeTextLive]}
        numberOfLines={1}
      >
        {prefix} {home_score}-{away_score}
      </Text>
    </View>
  );
}

export const BetCard: React.FC<BetCardProps> = ({
  bet,
  simulateWon = false,
  liveScoreBySelectionId,
}) => {
  const { t } = useLanguage();
  const isWon = bet.status === 'won' || simulateWon;
  const isSingle = bet.bet_type === 'single' || (bet.selections?.length ?? 0) <= 1;
  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const opacityAnim = useRef(new Animated.Value(0.6)).current;

  const settledCount = bet.selections?.filter((s: any) => s.result !== 'pending').length ?? 0;
  const totalSelections = bet.selections?.length ?? 0;

  const hasLiveSelection =
    !!bet.selections?.some(
      (s: any) => liveScoreBySelectionId?.[s.id]?.status === 'live'
    );

  useEffect(() => {
    if (isWon) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 8,
          tension: 60,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isWon]);

  const isExpired = bet.status === 'expired';
  const cardStyles = [
    styles.card,
    isWon && styles.cardWon,
    bet.status === 'lost' && styles.cardLost,
    isExpired && styles.cardExpired,
    hasLiveSelection && !isExpired && styles.cardLive,
  ].filter(Boolean);

  const content = isSingle ? (
    <>
      {/* Single: header with icon, event, date */}
      <View style={styles.cardHeader}>
        <View style={styles.iconWrap}>
          <MaterialCommunityIcons name="soccer" size={22} color={MYBETS_THEME.primary} />
        </View>
        <View style={styles.headerCenter}>
          <Text style={styles.eventTitle} numberOfLines={1}>
            {bet.selections?.[0]?.home_team} {t.events.vs} {bet.selections?.[0]?.away_team}
          </Text>
          <View style={styles.subtitleRow}>
            <Text style={styles.eventSubtitle}>
              {bet.selections?.[0]?.sport_key?.replace(/_/g, ' ') ?? ''} • {formatDateTime(bet.selections?.[0]?.commence_time ?? bet.placed_at)}
            </Text>
            {bet.selections?.[0]?.id && liveScoreBySelectionId?.[bet.selections[0].id] && (
              <ScoreBadge
                {...liveScoreBySelectionId[bet.selections[0].id]}
                liveLabel={t.betHistory.liveScore}
                ftLabel={t.betHistory.ftScore}
              />
            )}
          </View>
        </View>
      </View>
      <View style={styles.divider} />
      {/* Your pick | Odds */}
      <View style={styles.row}>
        <View>
          <Text style={styles.labelSmall}>{t.betSlip.yourPick}</Text>
          <Text style={styles.valueBold}>{bet.selections?.[0]?.selection ?? '-'}</Text>
        </View>
        <View style={styles.alignEnd}>
          <Text style={styles.labelSmall}>{t.betSlip.odds}</Text>
          <Text style={[styles.valueBold, styles.accentText]}>
            {bet.selections?.[0] ? formatOdds(bet.selections[0].odds) : formatOdds(bet.total_odds)}
          </Text>
        </View>
      </View>
      {/* Stake | Possible win */}
      <View style={[styles.row, styles.footerRow]}>
        <View>
          <Text style={styles.labelSmall}>{t.betSlip.stakeAmount}</Text>
          <CurrencyAmount amount={bet.stake} iconSize={16} textStyle={styles.valueBold} />
        </View>
        <View style={styles.alignEnd}>
          <Text style={styles.labelSmall}>{t.betHistory.winnings}</Text>
          <CurrencyAmount
            amount={bet.potential_win}
            iconSize={16}
            textStyle={[
              styles.valueBold,
              styles.accentText,
              styles.potentialWinSize,
              isWon && { color: MYBETS_THEME.success },
              bet.status === 'lost' && { color: COLORS.error, textDecorationLine: 'line-through' },
            ]}
          />
        </View>
      </View>
    </>
  ) : (
    <>
      {/* Multi: AKO header + progress */}
      <View style={styles.cardHeader}>
        <View style={styles.headerRow}>
          <MaterialCommunityIcons name="layers" size={22} color={MYBETS_THEME.primary} style={styles.multiIcon} />
          <Text style={styles.eventTitle}>{t.betHistory.multiBetTitle}</Text>
        </View>
        <View style={styles.progressBadge}>
          <Text style={styles.progressText}>{t.betHistory.progress}: {settledCount}/{totalSelections}</Text>
        </View>
      </View>
      {/* Legs */}
      <View style={styles.legs}>
        {bet.selections?.map((sel: any) => {
          const settled = sel.result !== 'pending';
          const won = sel.result === 'won';
          const expiredOrVoid = sel.result === 'expired' || sel.result === 'void';
          return (
            <View key={sel.id} style={styles.legRow}>
              <View style={styles.legLeft}>
                <MaterialCommunityIcons
                  name={settled ? (won ? 'check-circle' : expiredOrVoid ? 'minus-circle' : 'close-circle') : 'clock-outline'}
                  size={18}
                  color={settled ? (won ? MYBETS_THEME.success : expiredOrVoid ? COLORS.textSecondary : COLORS.error) : COLORS.textSecondary}
                  style={styles.legIcon}
                />
                <View style={styles.legTextBlock}>
                  <RNText
                    style={[styles.legLabel, settled && !won && !expiredOrVoid && styles.legStrike]}
                    numberOfLines={1}
                  >
                    {sel.home_team} vs {sel.away_team}
                  </RNText>
                  <RNText
                    style={[
                      styles.legPick,
                      won && styles.legPickWon,
                      settled && !won && !expiredOrVoid && styles.legPickLost,
                    ]}
                    numberOfLines={1}
                  >
                    {sel.selection}
                  </RNText>
                  <Text style={styles.legTime} numberOfLines={1}>
                    {formatDateTime(sel.commence_time)}
                  </Text>
                </View>
              </View>
              <View style={styles.legRight}>
                {liveScoreBySelectionId?.[sel.id] && (
                  <ScoreBadge
                    {...liveScoreBySelectionId[sel.id]}
                    liveLabel={t.betHistory.liveScore}
                    ftLabel={t.betHistory.ftScore}
                  />
                )}
                <Text style={[styles.legOdds, won && styles.accentText]}>
                  {formatOdds(sel.odds)}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
      <View style={styles.divider} />
      {/* Stake | Total odds | Potential win */}
      <View style={styles.row}>
        <View>
          <Text style={styles.labelCaps}>{t.betSlip.stakeAmount.toUpperCase()}</Text>
          <CurrencyAmount amount={bet.stake} iconSize={16} textStyle={styles.valueMid} />
        </View>
        <View style={styles.alignCenter}>
          <Text style={styles.labelCaps}>{t.betSlip.totalOdds.replace(':', '')}</Text>
          <Text style={styles.valueMid}>{formatOdds(bet.total_odds)}</Text>
        </View>
        <View style={styles.alignEnd}>
          <Text style={styles.labelCaps}>{t.betHistory.winnings}</Text>
          <CurrencyAmount
            amount={bet.potential_win}
            iconSize={18}
            textStyle={[
              styles.valueLarge,
              styles.accentText,
              isWon && { color: MYBETS_THEME.success },
              bet.status === 'lost' && { color: COLORS.error, textDecorationLine: 'line-through' },
            ]}
          />
        </View>
      </View>
    </>
  );

  if (isWon) {
    return (
      <Animated.View
        style={[
          styles.wonWrapper,
          {
            opacity: opacityAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <View style={[styles.card, styles.cardWon, styles.cardWonBorder]}>
          <View style={styles.wonBanner}>
            <Text style={styles.wonBannerLabel}>{t.betHistory.winnings}</Text>
            <CurrencyAmount amount={bet.potential_win} iconSize={20} textStyle={[styles.wonBannerValue, { color: MYBETS_THEME.success }]} />
          </View>
          {content}
        </View>
      </Animated.View>
    );
  }

  const isLost = bet.status === 'lost';
  if (isLost) {
    return <View style={[styles.card, styles.cardLost, styles.cardLostBorder]}>{content}</View>;
  }
  if (isExpired) {
    return (
      <View style={[styles.card, styles.cardExpired, styles.cardExpiredBorder]}>
        <View style={styles.expiredBanner}>
          <Text style={styles.expiredBannerLabel}>{t.betHistory.noResult}</Text>
          <CurrencyAmount amount={bet.stake} iconSize={18} textStyle={[styles.expiredBannerValue, { color: COLORS.textSecondary }]} />
        </View>
        {content}
      </View>
    );
  }
  return <View style={cardStyles}>{content}</View>;
};

const styles = StyleSheet.create({
  card: {
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
    overflow: 'hidden',
  },
  cardWon: {
    borderColor: MYBETS_THEME.success,
  },
  cardWonBorder: {
    borderWidth: 1,
    borderColor: MYBETS_THEME.success,
  },
  cardLost: {
    borderColor: COLORS.error,
  },
  cardLostBorder: {
    borderWidth: 2,
    borderColor: COLORS.error,
  },
  cardExpired: {
    borderColor: COLORS.textSecondary,
    backgroundColor: 'rgba(148, 163, 184, 0.08)',
  },
  cardExpiredBorder: {
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.4)',
  },
  expiredBanner: {
    backgroundColor: 'rgba(148, 163, 184, 0.12)',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 12,
    alignItems: 'center',
  },
  expiredBannerLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  expiredBannerValue: {
    fontWeight: '600',
    fontSize: 15,
  },
  cardLive: {
    backgroundColor: 'rgba(239, 68, 68, 0.04)',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: MYBETS_THEME.iconBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerCenter: {
    flex: 1,
    minWidth: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  multiIcon: {
    marginRight: 8,
  },
  eventTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  eventSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  scoreBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  scoreBadgeLive: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  scoreBadgeFinished: {
    backgroundColor: 'rgba(148, 163, 184, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.6)',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
    marginRight: 8,
  },
  scoreBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  scoreBadgeTextLive: {
    color: '#ef4444',
  },
  progressBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: MYBETS_THEME.progressBadge,
  },
  progressText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: MYBETS_THEME.cardDivider,
    marginVertical: 12,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  footerRow: {
    marginTop: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: MYBETS_THEME.cardDivider,
  },
  labelSmall: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  labelCaps: {
    fontSize: 10,
    color: COLORS.textSecondary,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  valueBold: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  valueLarge: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  accentText: {
    color: MYBETS_THEME.primaryLight,
  },
  potentialWinSize: {
    fontSize: 18,
  },
  alignEnd: {
    alignItems: 'flex-end',
  },
  alignCenter: {
    alignItems: 'center',
  },
  valueMid: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  legs: {
    marginBottom: 4,
  },
  legRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  legLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  legIcon: {
    marginRight: 8,
  },
  legTextBlock: {
    flex: 1,
    minWidth: 0,
  },
  legLabel: {
    fontSize: 12,
    color: COLORS.text,
  },
  legStrike: {
    textDecorationLine: 'line-through',
    color: COLORS.textSecondary,
  },
  legPick: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 2,
    fontWeight: '500',
  },
  legPickWon: {
    color: MYBETS_THEME.success,
  },
  legPickLost: {
    color: COLORS.error,
    textDecorationLine: 'line-through',
  },
  legTime: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 1,
    opacity: 0.9,
  },
  legRight: {
    alignItems: 'flex-end',
    marginLeft: 8,
    gap: 4,
  },
  legOdds: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
  },
  wonWrapper: {},
  wonBanner: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 12,
    alignItems: 'center',
  },
  wonBannerLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  wonBannerValue: {
    color: MYBETS_THEME.success,
    fontWeight: '700',
    fontSize: 16,
  },
});
