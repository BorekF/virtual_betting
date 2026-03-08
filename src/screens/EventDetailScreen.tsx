import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Animated } from 'react-native';
import { Text, Surface } from 'react-native-paper';
import { RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { Event, Outcome } from '../types';
import { fetchEventDetails, fetchLiveOdds } from '../services/oddsApi';
import { COLORS, MYBETS_THEME, MARKET_LABELS, formatLivePeriodLabel } from '../utils/constants';
import { formatDateTime, getTimeUntilEvent, hasEventStarted, calculateDoubleChanceOdds, calculateOppositeOdds } from '../utils/calculations';
import { useBetSlip } from '../contexts/BetSlipContext';
import { BetSlip } from '../components/BetSlip';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type RootStackParamList = {
  EventDetail: {
    eventId: string;
    sportKey: string;
    homeTeam: string;
    awayTeam: string;
    sportTitle: string;
    commenceTime: string;
    betOddsMid?: string;
    isLive?: boolean;
  };
};

type EventDetailScreenRouteProp = RouteProp<RootStackParamList, 'EventDetail'>;
type EventDetailScreenNavigationProp = StackNavigationProp<RootStackParamList, 'EventDetail'>;

interface Props {
  route: EventDetailScreenRouteProp;
  navigation: EventDetailScreenNavigationProp;
}

interface MarketSectionProps {
  marketKey: string;
  marketLabel: string;
  outcomes: Array<{ outcome: Outcome; bookmaker: string }>;
  event: Event;
  onSelectBet: (selection: string, odds: number, bookmaker: string, point?: number) => void;
  selectedSelection: string | null;
  bettingDisabled: boolean;
}

interface TotalsPair {
  point: number;
  over?: { odds: number; bookmaker: string };
  under?: { odds: number; bookmaker: string };
}

const LiveDot: React.FC = () => {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.3, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);
  return <Animated.View style={[styles.liveDot, { opacity }]} />;
};

const TotalsMarketSection: React.FC<Omit<MarketSectionProps, 'outcomes'> & {
  outcomes: Array<{ outcome: Outcome; bookmaker: string }>
}> = ({
  marketKey, marketLabel, outcomes, event, onSelectBet, selectedSelection, bettingDisabled,
}) => {
  if (outcomes.length === 0) return null;

  const pairs = new Map<number, TotalsPair>();

  outcomes.forEach((item) => {
    const point = item.outcome.point;
    if (point === undefined) return;
    if (point % 1 !== 0.5) return;

    if (!pairs.has(point)) pairs.set(point, { point });

    const pair = pairs.get(point)!;
    if (item.outcome.name === 'Over') {
      pair.over = { odds: item.outcome.price, bookmaker: item.bookmaker };
    } else if (item.outcome.name === 'Under') {
      pair.under = { odds: item.outcome.price, bookmaker: item.bookmaker };
    }
  });

  pairs.forEach((pair) => {
    if (pair.over && !pair.under) {
      pair.under = { odds: calculateOppositeOdds(pair.over.odds), bookmaker: 'Calculated' };
    } else if (pair.under && !pair.over) {
      pair.over = { odds: calculateOppositeOdds(pair.under.odds), bookmaker: 'Calculated' };
    }
  });

  const sortedPairs = Array.from(pairs.values()).sort((a, b) => a.point - b.point);
  if (sortedPairs.length === 0) return null;

  return (
    <Surface style={styles.marketSection}>
      <View style={styles.marketHeader}>
        <Text variant="titleMedium" style={styles.marketTitle}>{marketLabel}</Text>
      </View>
      <View style={styles.totalsContainer}>
        {sortedPairs.map((pair) => {
          const overSelected = selectedSelection === `${marketKey}-Over ${pair.point} (${pair.point})`;
          const underSelected = selectedSelection === `${marketKey}-Under ${pair.point} (${pair.point})`;

          return (
            <View key={pair.point} style={styles.totalsPairRow}>
              <TouchableOpacity
                style={[styles.totalsButton, overSelected && styles.outcomeButtonSelected, bettingDisabled && styles.outcomeButtonDisabled]}
                onPress={() => pair.over && onSelectBet(`Over ${pair.point}`, pair.over.odds, pair.over.bookmaker, pair.point)}
                disabled={bettingDisabled || !pair.over}
              >
                <Text variant="bodyMedium" style={[styles.totalsLabel, overSelected && styles.outcomeTextSelected, bettingDisabled && styles.outcomeTextDisabled]}>
                  Over {pair.point}
                </Text>
                <Text variant="titleLarge" style={[styles.totalsOdds, overSelected && styles.outcomeTextSelected, bettingDisabled && styles.outcomeTextDisabled]}>
                  {pair.over?.odds.toFixed(2) ?? '-'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.totalsButton, underSelected && styles.outcomeButtonSelected, bettingDisabled && styles.outcomeButtonDisabled]}
                onPress={() => pair.under && onSelectBet(`Under ${pair.point}`, pair.under.odds, pair.under.bookmaker, pair.point)}
                disabled={bettingDisabled || !pair.under}
              >
                <Text variant="bodyMedium" style={[styles.totalsLabel, underSelected && styles.outcomeTextSelected, bettingDisabled && styles.outcomeTextDisabled]}>
                  Under {pair.point}
                </Text>
                <Text variant="titleLarge" style={[styles.totalsOdds, underSelected && styles.outcomeTextSelected, bettingDisabled && styles.outcomeTextDisabled]}>
                  {pair.under?.odds.toFixed(2) ?? '-'}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </Surface>
  );
};

const MarketSection: React.FC<MarketSectionProps> = ({
  marketKey, marketLabel, outcomes, event, onSelectBet, selectedSelection, bettingDisabled,
}) => {
  if (outcomes.length === 0) return null;

  const formatOutcomeName = (name: string, point?: number) => {
    if (point !== undefined) {
      if (name === 'Over') return `Over ${point}`;
      if (name === 'Under') return `Under ${point}`;
      return `${name} ${point}`;
    }
    return name;
  };

  const isSimpleMarket = outcomes.length <= 3;

  return (
    <Surface style={styles.marketSection}>
      <View style={styles.marketHeader}>
        <Text variant="titleMedium" style={styles.marketTitle}>{marketLabel}</Text>
        {outcomes.length > 0 && (
          <Text variant="bodySmall" style={styles.marketCount}>
            {outcomes.length} {outcomes.length === 1 ? 'option' : 'options'}
          </Text>
        )}
      </View>
      <View style={[styles.outcomesContainer, isSimpleMarket && styles.outcomesRow]}>
        {outcomes.map((item, index) => {
          const outcomeLabel = formatOutcomeName(item.outcome.name, item.outcome.point);
          const storedKey = item.outcome.point !== undefined
            ? `${outcomeLabel} (${item.outcome.point})`
            : outcomeLabel;
          const isSelected = selectedSelection === `${marketKey}-${storedKey}`;

          return (
            <TouchableOpacity
              key={`${item.outcome.name}-${item.outcome.point}-${index}`}
              style={[
                styles.outcomeButton,
                isSimpleMarket && styles.outcomeButtonRow,
                isSelected && styles.outcomeButtonSelected,
                bettingDisabled && styles.outcomeButtonDisabled,
              ]}
              onPress={() => onSelectBet(outcomeLabel, item.outcome.price, item.bookmaker, item.outcome.point)}
              disabled={bettingDisabled}
            >
              <View style={styles.outcomeContent}>
                <Text variant="bodyMedium" style={[styles.outcomeLabel, isSelected && styles.outcomeTextSelected, bettingDisabled && styles.outcomeTextDisabled]} numberOfLines={1}>
                  {outcomeLabel}
                </Text>
                <Text variant="titleLarge" style={[styles.outcomeOdds, isSelected && styles.outcomeTextSelected, bettingDisabled && styles.outcomeTextDisabled]}>
                  {item.outcome.price.toFixed(2)}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </Surface>
  );
};

// Market display order
const MARKET_ORDER = [
  'h2h', 'double_chance', 'draw_no_bet', 'btts',
  'alternate_totals', 'home_totals', 'away_totals',
  '1st_half_totals', '2nd_half_totals', '1st_half_btts',
  'home_1st_half_totals', 'away_1st_half_totals',
  'exact_goals', 'home_exact_goals', 'away_exact_goals',
  '1st_half_result', '2nd_half_result',
];

const TOTALS_MARKETS = new Set([
  'alternate_totals', 'home_totals', 'away_totals',
  '1st_half_totals', '2nd_half_totals',
  'home_1st_half_totals', 'away_1st_half_totals',
]);

export const EventDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const { eventId, sportKey, homeTeam, awayTeam, sportTitle, commenceTime, betOddsMid, isLive: routeIsLive } = route.params;
  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { addSelection, selections, isEventSelected } = useBetSlip();
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isLive = routeIsLive ?? (event?.status === 'live');
  const isStarted = !isLive && hasEventStarted(commenceTime);
  const bettingDisabled = isStarted && !isLive;

  const mid = betOddsMid || event?.betodds_mid;

  useEffect(() => {
    loadEventDetails();
  }, [eventId, sportKey]);

  useEffect(() => {
    if (isLive && mid) {
      refreshIntervalRef.current = setInterval(() => {
        refreshLiveOdds();
      }, 60_000);
    }
    return () => {
      if (refreshIntervalRef.current) clearInterval(refreshIntervalRef.current);
    };
  }, [isLive, mid]);

  const loadEventDetails = async () => {
    setLoading(true);
    setError(null);

    if (mid) {
      const response = await fetchLiveOdds(mid);
      if (response.data) {
        setEvent(response.data);
      } else {
        setError(response.error || 'Failed to load event details');
      }
    } else {
      const response = await fetchEventDetails(sportKey, eventId, betOddsMid);
      if (response.data) {
        setEvent(response.data);
      } else {
        setError(response.error || 'Failed to load event details');
      }
    }

    setLoading(false);
  };

  const refreshLiveOdds = async () => {
    if (!mid) return;
    setRefreshing(true);
    const response = await fetchLiveOdds(mid);
    if (response.data) {
      setEvent(response.data);
    }
    setRefreshing(false);
  };

  const handleSelectBet = (
    marketType: string,
    selection: string,
    odds: number,
    bookmaker: string,
    point?: number
  ) => {
    if (!event) return;

    const selectionKey = point !== undefined ? `${selection} (${point})` : selection;

    addSelection({
      eventId: event.id,
      sportKey: event.sport_key || sportKey,
      sportTitle: event.sport_title || sportTitle,
      commenceTime: event.commence_time || commenceTime,
      homeTeam: event.home_team || homeTeam,
      awayTeam: event.away_team || awayTeam,
      marketType,
      selection: selectionKey,
      odds,
      bookmaker,
    });
  };

  const getMarketOutcomes = (marketKey: string) => {
    if (!event) return [];

    const allOutcomes: Array<{ outcome: Outcome; bookmaker: string }> = [];

    event.bookmakers.forEach((bookmaker) => {
      const market = bookmaker.markets.find((m) => m.key === marketKey);
      if (market) {
        market.outcomes.forEach((outcome) => {
          allOutcomes.push({ outcome, bookmaker: bookmaker.title });
        });
      }
    });

    const bestOutcomes = new Map<string, { outcome: Outcome; bookmaker: string }>();

    allOutcomes.forEach((item) => {
      const key = `${item.outcome.name}-${item.outcome.point ?? 'none'}`;
      const existing = bestOutcomes.get(key);

      if (!existing || item.outcome.price > existing.outcome.price) {
        bestOutcomes.set(key, item);
      }
    });

    const outcomes = Array.from(bestOutcomes.values());

    outcomes.sort((a, b) => {
      if (a.outcome.point !== undefined && b.outcome.point !== undefined) {
        if (a.outcome.point !== b.outcome.point) return a.outcome.point - b.outcome.point;
        if (a.outcome.name === 'Over' && b.outcome.name === 'Under') return -1;
        if (a.outcome.name === 'Under' && b.outcome.name === 'Over') return 1;
      }
      return a.outcome.name.localeCompare(b.outcome.name);
    });

    return outcomes;
  };

  const getAvailableMarkets = () => {
    if (!event) return [];
    const allMarketKeys = new Set<string>();
    event.bookmakers.forEach((bm) => {
      bm.markets.forEach((m) => allMarketKeys.add(m.key));
    });
    return MARKET_ORDER.filter((mk) => allMarketKeys.has(mk));
  };

  const getSelectedSelection = () => {
    const selection = selections.find((s) => s.eventId === eventId);
    if (!selection) return null;
    return `${selection.marketType}-${selection.selection}`;
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (error || !event) {
    return (
      <View style={styles.centerContainer}>
        <MaterialCommunityIcons name="alert-circle" size={48} color={COLORS.error} />
        <Text variant="titleMedium" style={styles.errorText}>
          {error || 'Event not found'}
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadEventDetails}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const selectedSelection = getSelectedSelection();
  const availableMarkets = getAvailableMarkets();

  return (
    <View style={styles.wrapper}>
      <ScrollView style={styles.container}>
        <Surface style={styles.header}>
        <View style={styles.timeContainer}>
          {isLive ? (
            <View style={styles.liveHeaderRow}>
              <LiveDot />
              <Text style={styles.liveText}>LIVE</Text>
              {/* Only show minute when > 1; API often returns 1 when actual minute is unknown */}
              {event.minutes != null && event.minutes > 1 && (
                <Text style={styles.liveMinute}>{event.minutes}'</Text>
              )}
              {event.periodTXT && event.periodTXT !== 'Starting' && (
                <Text style={styles.livePeriod}>{formatLivePeriodLabel(event.periodTXT)}</Text>
              )}
              {refreshing && <ActivityIndicator size="small" color="#ef4444" style={{ marginLeft: 8 }} />}
            </View>
          ) : (
            <>
              <Text variant="bodySmall" style={styles.time}>
                {formatDateTime(event.commence_time || commenceTime)}
              </Text>
              <Text variant="bodySmall" style={styles.timeUntil}>
                {getTimeUntilEvent(event.commence_time || commenceTime)}
              </Text>
            </>
          )}
        </View>
        <Text variant="bodySmall" style={styles.sport}>
          {event.sport_title || sportTitle}
        </Text>

        <View style={styles.matchupContainer}>
          {isLive && event.home_score != null && event.away_score != null ? (
            <View style={styles.liveScoreboardRow}>
              <View style={styles.liveScoreboardTeam}>
                <Text variant="titleMedium" style={styles.liveScoreboardTeamName} numberOfLines={2}>
                  {event.home_team || homeTeam}
                </Text>
              </View>
              <View style={styles.liveScorePill}>
                <Text style={styles.liveScoreHome}>{event.home_score}</Text>
                <Text style={styles.liveScoreSeparator}>–</Text>
                <Text style={styles.liveScoreAway}>{event.away_score}</Text>
              </View>
              <View style={styles.liveScoreboardTeam}>
                <Text variant="titleMedium" style={styles.liveScoreboardTeamName} numberOfLines={2}>
                  {event.away_team || awayTeam}
                </Text>
              </View>
            </View>
          ) : (
            <>
              <View style={styles.teamScoreRow}>
                <Text variant="headlineSmall" style={styles.teamName}>
                  {event.home_team || homeTeam}
                </Text>
              </View>
              <Text variant="bodyLarge" style={styles.vs}>vs</Text>
              <View style={styles.teamScoreRow}>
                <Text variant="headlineSmall" style={styles.teamName}>
                  {event.away_team || awayTeam}
                </Text>
              </View>
            </>
          )}
        </View>

        {bettingDisabled && (
          <View style={styles.startedBadge}>
            <Text style={styles.startedText}>Match Started</Text>
          </View>
        )}
      </Surface>

      {/* Already-selected notice */}
      {isEventSelected(eventId) && (
        <View style={styles.alreadySelectedBanner}>
          <MaterialCommunityIcons name="information-outline" size={16} color={MYBETS_THEME.primaryLight} />
          <Text style={styles.alreadySelectedText}>
            You already have a bet on this match. Selecting another will replace it.
          </Text>
        </View>
      )}

      {/* Render all available markets dynamically */}
      {availableMarkets.map((marketKey) => {
        const outcomes = getMarketOutcomes(marketKey);
        if (outcomes.length === 0) return null;

        const label = MARKET_LABELS[marketKey] || marketKey;

        if (TOTALS_MARKETS.has(marketKey)) {
          return (
            <TotalsMarketSection
              key={marketKey}
              marketKey={marketKey}
              marketLabel={label}
              outcomes={outcomes}
              event={event}
              onSelectBet={(sel, odds, bm, point) => handleSelectBet(marketKey, sel, odds, bm, point)}
              selectedSelection={selectedSelection}
              bettingDisabled={bettingDisabled}
            />
          );
        }

        return (
          <MarketSection
            key={marketKey}
            marketKey={marketKey}
            marketLabel={label}
            outcomes={outcomes}
            event={event}
            onSelectBet={(sel, odds, bm) => handleSelectBet(marketKey, sel, odds, bm)}
            selectedSelection={selectedSelection}
            bettingDisabled={bettingDisabled}
          />
        );
      })}

        <View style={styles.bottomPadding} />
      </ScrollView>
      <BetSlip />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    padding: 20,
  },
  header: {
    padding: 20,
    margin: 16,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  time: {
    color: COLORS.textSecondary,
  },
  timeUntil: {
    color: MYBETS_THEME.primaryLight,
    fontWeight: 'bold',
  },
  sport: {
    color: COLORS.textSecondary,
    marginBottom: 16,
  },
  matchupContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  liveScoreboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 12,
  },
  liveScoreboardTeam: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  liveScoreboardTeamName: {
    color: COLORS.text,
    fontWeight: '600',
    textAlign: 'center',
  },
  liveScorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.card,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    minWidth: 100,
  },
  liveScoreHome: {
    color: COLORS.text,
    fontWeight: '800',
    fontSize: 28,
    minWidth: 32,
    textAlign: 'center',
  },
  liveScoreSeparator: {
    color: COLORS.textSecondary,
    fontWeight: '600',
    fontSize: 22,
    marginHorizontal: 4,
  },
  liveScoreAway: {
    color: COLORS.text,
    fontWeight: '800',
    fontSize: 28,
    minWidth: 32,
    textAlign: 'center',
  },
  teamScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginVertical: 4,
  },
  teamName: {
    color: COLORS.text,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  vs: {
    color: COLORS.textSecondary,
    marginVertical: 8,
  },
  liveHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
  },
  liveText: {
    color: '#ef4444',
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 1,
  },
  liveMinute: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 4,
  },
  livePeriod: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginLeft: 2,
  },
  startedBadge: {
    backgroundColor: COLORS.error,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    alignSelf: 'center',
    marginTop: 12,
  },
  startedText: {
    color: COLORS.text,
    fontWeight: 'bold',
  },
  alreadySelectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 4,
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: MYBETS_THEME.iconBg,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
  },
  alreadySelectedText: {
    flex: 1,
    color: MYBETS_THEME.primaryLight,
    fontSize: 13,
    fontWeight: '500',
  },
  marketSection: {
    margin: 16,
    marginTop: 8,
    padding: 16,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  marketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  marketTitle: {
    color: COLORS.text,
    fontWeight: 'bold',
  },
  marketCount: {
    color: COLORS.textSecondary,
  },
  outcomesContainer: {
    gap: 10,
  },
  outcomesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  outcomeButton: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    minHeight: 70,
  },
  outcomeButtonRow: {
    flex: 1,
    minWidth: '30%',
    maxWidth: '32%',
  },
  outcomeButtonSelected: {
    backgroundColor: MYBETS_THEME.primary,
    borderColor: MYBETS_THEME.primary,
  },
  outcomeButtonDisabled: {
    opacity: 0.5,
  },
  outcomeContent: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  outcomeLabel: {
    color: COLORS.text,
    textAlign: 'center',
    fontWeight: '500',
  },
  outcomeOdds: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 22,
  },
  outcomeTextSelected: {
    color: '#ffffff',
  },
  outcomeTextDisabled: {
    color: COLORS.textSecondary,
  },
  totalsContainer: {
    gap: 10,
  },
  totalsPairRow: {
    flexDirection: 'row',
    gap: 10,
  },
  totalsButton: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 70,
  },
  totalsLabel: {
    color: COLORS.text,
    textAlign: 'center',
    fontWeight: '500',
    marginBottom: 6,
  },
  totalsOdds: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 20,
  },
  errorText: {
    color: COLORS.error,
    marginTop: 16,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: MYBETS_THEME.primary,
    borderRadius: 8,
  },
  retryButtonText: {
    color: COLORS.background,
    fontWeight: 'bold',
  },
  bottomPadding: {
    height: 100,
  },
});
