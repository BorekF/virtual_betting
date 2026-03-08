import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Text, Surface } from 'react-native-paper';
import { Event } from '../types';
import { OddsButton } from './OddsButton';
import { useBetSlip } from '../contexts/BetSlipContext';
import { useLanguage } from '../contexts/LanguageContext';
import { COLORS, MYBETS_THEME, formatLivePeriodLabel } from '../utils/constants';
import { formatDateTime, getTimeUntilEvent, hasEventStarted } from '../utils/calculations';
import { getBestOdds } from '../services/oddsApi';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface EventCardProps {
  event: Event;
  theme?: 'default' | 'indigo';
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

export const EventCard: React.FC<EventCardProps> = ({ event, theme = 'default' }) => {
  const isIndigo = theme === 'indigo';
  const cardBg = isIndigo ? MYBETS_THEME.card : COLORS.surface;
  const cardBorder = isIndigo ? MYBETS_THEME.cardBorder : COLORS.border;
  const accentColor = isIndigo ? MYBETS_THEME.primary : COLORS.primary;
  const { addSelection, isEventSelected, selections } = useBetSlip();
  const { t, language } = useLanguage();
  const navigation = useNavigation<any>();
  const bestOdds = getBestOdds(event, 'h2h');

  const isLive = event.status === 'live';
  const isStarted = !isLive && hasEventStarted(event.commence_time);
  const bettingDisabled = isStarted && !isLive;

  const homeOdds = bestOdds[event.home_team] || bestOdds['Home'];
  const awayOdds = bestOdds[event.away_team] || bestOdds['Away'];
  const drawOdds = bestOdds['Draw'];

  const selectedSelection = selections.find((s) => s.eventId === event.id);

  const handleOddsPress = (selection: string, odds: number, bookmaker: string) => {
    if (bettingDisabled) return;

    addSelection({
      eventId: event.id,
      sportKey: event.sport_key,
      sportTitle: event.sport_title,
      commenceTime: event.commence_time,
      homeTeam: event.home_team,
      awayTeam: event.away_team,
      marketType: 'h2h',
      selection,
      odds,
      bookmaker,
    });
  };

  const handleCardPress = () => {
    navigation.navigate('EventDetail', {
      eventId: event.id,
      sportKey: event.sport_key,
      homeTeam: event.home_team,
      awayTeam: event.away_team,
      sportTitle: event.sport_title,
      commenceTime: event.commence_time,
      betOddsMid: event.betodds_mid,
      isLive,
    });
  };

  return (
    <TouchableOpacity onPress={handleCardPress} activeOpacity={0.85}>
      <Surface style={[
        styles.container,
        { backgroundColor: cardBg, borderColor: cardBorder },
        isLive && styles.liveContainer,
        isEventSelected(event.id) && [styles.selectedCard, { borderColor: accentColor }],
      ]}>
        <View>
          <View style={styles.header}>
            {isLive ? (
              <View style={styles.liveHeader}>
                <LiveDot />
                <Text style={styles.liveText}>LIVE</Text>
                {/* Only show minute when > 1; API often returns 1 when actual minute is unknown */}
                {event.minutes != null && event.minutes > 1 && (
                  <Text style={styles.liveMinute}>{event.minutes}'</Text>
                )}
                {event.periodTXT && event.periodTXT !== 'Starting' && (
                  <Text style={styles.livePeriod}>{formatLivePeriodLabel(event.periodTXT)}</Text>
                )}
              </View>
            ) : (
              <View style={styles.timeContainer}>
                <Text variant="bodySmall" style={styles.time}>
                  {formatDateTime(event.commence_time)}
                </Text>
                <Text variant="bodySmall" style={[styles.timeUntil, { color: accentColor }]}>
                  {getTimeUntilEvent(event.commence_time)}
                </Text>
              </View>
            )}
            <View style={styles.headerRight}>
              <Text variant="bodySmall" style={styles.sport} numberOfLines={1}>
                {event.sport_title}
              </Text>
            </View>
          </View>

          <View style={styles.teams}>
            <View style={styles.teamRow}>
              <Text variant="titleMedium" style={styles.team} numberOfLines={1}>
                {event.home_team}
              </Text>
              {isLive && event.home_score != null && (
                <Text style={styles.scoreText}>{event.home_score}</Text>
              )}
            </View>
            <Text variant="bodySmall" style={styles.vs}>{t.events.vs}</Text>
            <View style={styles.teamRow}>
              <Text variant="titleMedium" style={styles.team} numberOfLines={1}>
                {event.away_team}
              </Text>
              {isLive && event.away_score != null && (
                <Text style={styles.scoreText}>{event.away_score}</Text>
              )}
            </View>
          </View>
        </View>

        <View style={styles.oddsContainer}>
          {homeOdds && (
            <OddsButton
              label={language === 'pl' ? 'Gospodarze' : 'Home'}
              odds={homeOdds.odds}
              selected={selectedSelection?.selection === event.home_team || selectedSelection?.selection === 'Home'}
              onPress={() => handleOddsPress(event.home_team, homeOdds.odds, homeOdds.bookmaker)}
              disabled={bettingDisabled}
              accentColor={isIndigo ? MYBETS_THEME.primary : undefined}
              unselectedBg={isIndigo ? MYBETS_THEME.iconBg : undefined}
              unselectedBorder={isIndigo ? 'rgba(99, 102, 241, 0.35)' : undefined}
            />
          )}
          {drawOdds && (
            <OddsButton
              label={language === 'pl' ? 'Remis' : 'Draw'}
              odds={drawOdds.odds}
              selected={selectedSelection?.selection === 'Draw'}
              onPress={() => handleOddsPress('Draw', drawOdds.odds, drawOdds.bookmaker)}
              disabled={bettingDisabled}
              accentColor={isIndigo ? MYBETS_THEME.primary : undefined}
              unselectedBg={isIndigo ? MYBETS_THEME.iconBg : undefined}
              unselectedBorder={isIndigo ? 'rgba(99, 102, 241, 0.35)' : undefined}
            />
          )}
          {awayOdds && (
            <OddsButton
              label={language === 'pl' ? 'Goście' : 'Away'}
              odds={awayOdds.odds}
              selected={selectedSelection?.selection === event.away_team || selectedSelection?.selection === 'Away'}
              onPress={() => handleOddsPress(event.away_team, awayOdds.odds, awayOdds.bookmaker)}
              disabled={bettingDisabled}
              accentColor={isIndigo ? MYBETS_THEME.primary : undefined}
              unselectedBg={isIndigo ? MYBETS_THEME.iconBg : undefined}
              unselectedBorder={isIndigo ? 'rgba(99, 102, 241, 0.35)' : undefined}
            />
          )}
        </View>

        {!homeOdds && !awayOdds && (
          <Text variant="bodySmall" style={styles.noOdds}>
            {t.events.noMatchResultOdds}
          </Text>
        )}
      </Surface>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  liveContainer: {
    borderColor: '#ef4444',
    borderWidth: 1,
  },
  selectedCard: {
    borderWidth: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
    maxWidth: '45%',
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  time: {
    color: COLORS.textSecondary,
  },
  timeUntil: {
    fontWeight: 'bold',
  },
  sport: {
    color: COLORS.textSecondary,
  },
  liveHeader: {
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
    fontSize: 13,
    marginLeft: 4,
  },
  livePeriod: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginLeft: 2,
  },
  teams: {
    marginBottom: 16,
  },
  teamRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 2,
  },
  team: {
    color: COLORS.text,
    fontWeight: '600',
    flex: 1,
  },
  scoreText: {
    color: COLORS.text,
    fontWeight: '800',
    fontSize: 18,
    marginLeft: 12,
    minWidth: 24,
    textAlign: 'center',
  },
  vs: {
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginVertical: 4,
  },
  oddsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  noOdds: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
});
