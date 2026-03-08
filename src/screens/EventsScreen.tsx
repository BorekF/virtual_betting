import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  RefreshControl,
  Alert,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import { fetchOdds, fetchAllFootballMatches, getLastSyncTime, fetchLiveMatches } from '../services/oddsApi';
import { toWarsawDate } from '../utils/calculations';
import { Event } from '../types';
import { EventCard } from '../components/EventCard';
import { BetSlip } from '../components/BetSlip';
import { COLORS, FOOTBALL_LEAGUES, ALL_FOOTBALL_KEYS, League, MYBETS_THEME } from '../utils/constants';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLanguage } from '../contexts/LanguageContext';

type SportTab = 'popular' | 'soccer' | 'basketball' | 'tennis' | 'esports';

const FEATURED_LEAGUE_IDS = ['premier_league', 'champions_league', 'la_liga', 'bundesliga'];

export const EventsScreen: React.FC = () => {
  const { t, language } = useLanguage();
  const [selectedLeague, setSelectedLeague] = useState<League | null>(null);
  const [sportTab, setSportTab] = useState<SportTab>('popular');
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [searchMatches, setSearchMatches] = useState<Event[]>([]);
  const [searchMatchesLoading, setSearchMatchesLoading] = useState(false);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Live matches state
  const [liveMatches, setLiveMatches] = useState<Event[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const liveIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Live games page state
  const [liveGamesOpen, setLiveGamesOpen] = useState(false);

  const loadLiveMatches = async () => {
    try {
      const { data, error } = await fetchLiveMatches();
      if (data) {
        setLiveMatches(data);
      }
      if (error) {
        console.log('Live matches fetch error:', error);
      }
    } catch (err) {
      console.log('Live matches error:', err);
    }
  };

  // Load live matches on mount and refresh every 60s
  useEffect(() => {
    setLiveLoading(true);
    loadLiveMatches().finally(() => setLiveLoading(false));

    liveIntervalRef.current = setInterval(loadLiveMatches, 60_000);
    return () => {
      if (liveIntervalRef.current) clearInterval(liveIntervalRef.current);
    };
  }, []);

  const loadEvents = async (league: League, isRefresh = false) => {
    if (!isRefresh) setLoading(true);

    let result;
    if (league.id === 'all') {
      result = await fetchAllFootballMatches(ALL_FOOTBALL_KEYS);
    } else {
      result = await fetchOdds(league.sportKey);
    }

    const { data, error } = result;

    const syncTime = await getLastSyncTime();
    setLastSyncTime(syncTime);

    if (!isRefresh) setLoading(false);
    setRefreshing(false);

    if (error) {
      Alert.alert(t.common.error, error);
      return;
    }

    if (data) {
      setEvents(data);
    }
  };

  useEffect(() => {
    getLastSyncTime().then(setLastSyncTime);
  }, []);

  useEffect(() => {
    if (selectedLeague) {
      loadEvents(selectedLeague);
    }
  }, [selectedLeague]);

  useEffect(() => {
    const query = searchQuery.trim().toLowerCase();
    const hasFootball = sportTab === 'popular' || sportTab === 'soccer';
    if (!query || !hasFootball) {
      setSearchMatches([]);
      return;
    }
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    searchDebounceRef.current = setTimeout(async () => {
      setSearchMatchesLoading(true);
      const result = await fetchAllFootballMatches(ALL_FOOTBALL_KEYS);
      setSearchMatchesLoading(false);
      if (result.data) {
        const filtered = result.data.filter(
          (e) =>
            e.home_team.toLowerCase().includes(query) ||
            e.away_team.toLowerCase().includes(query)
        );
        setSearchMatches(filtered);
      } else {
        setSearchMatches([]);
      }
    }, 400);
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, [searchQuery, sportTab]);

  const onRefresh = useCallback(() => {
    if (selectedLeague) {
      setRefreshing(true);
      loadEvents(selectedLeague, true);
    }
    loadLiveMatches();
  }, [selectedLeague]);

  // Close live games page when switching sport tabs
  useEffect(() => {
    setLiveGamesOpen(false);
  }, [sportTab]);

  const filteredEvents = events.filter(
    (event) =>
      event.home_team.toLowerCase().includes(searchQuery.toLowerCase()) ||
      event.away_team.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleLeagueSelect = (league: League) => {
    setSelectedLeague(league);
    setSearchQuery('');
  };

  const handleBackToLeagues = () => {
    setSelectedLeague(null);
    setEvents([]);
    setSearchQuery('');
  };

  const formatLastSync = (date: Date): string => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);

    if (diffMins < 1) return t.time.justNow;
    if (diffMins < 60) return `${diffMins}${t.time.minutesAgo}`;
    if (diffHours < 24) return `${diffHours}${t.time.hoursAgo}`;

    const locale = language === 'pl' ? 'pl-PL' : 'en-US';
    const w = toWarsawDate(date);
    return w.toLocaleString(locale, {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    });
  };

  const getLeagueName = (leagueId: string): string => {
    const leagueMap: Record<string, string> = {
      all: t.leagues.allFootball,
      europa_league: t.leagues.europaLeague,
      conference_league: t.leagues.conferenceLeague,
      la_liga: t.leagues.laLiga,
      premier_league: t.leagues.premierLeague,
      ekstraklasa: t.leagues.ekstraklasa,
      bundesliga: t.leagues.bundesliga,
      serie_a: t.leagues.serieA,
      champions_league: t.leagues.championsLeague,
    };
    return leagueMap[leagueId] || leagueId;
  };

  const hasFootballData = sportTab === 'popular' || sportTab === 'soccer';
  const featuredLeagues = FOOTBALL_LEAGUES.filter((l) => FEATURED_LEAGUE_IDS.includes(l.id));
  const allLeaguesList = FOOTBALL_LEAGUES.filter((l) => l.id !== 'all').sort((a, b) =>
    getLeagueName(a.id).localeCompare(getLeagueName(b.id))
  );

  const sportTabs: { key: SportTab; label: string; icon: string }[] = [
    { key: 'popular', label: t.events.popular, icon: 'star' },
    { key: 'soccer', label: t.events.soccer, icon: 'soccer' },
    { key: 'basketball', label: t.events.basketball, icon: 'basketball' },
    { key: 'tennis', label: t.events.tennis, icon: 'tennis' },
    { key: 'esports', label: t.events.esports, icon: 'gamepad-variant' },
  ];

  const renderLiveButton = () => {
    const liveCount = liveMatches.length;
    return (
      <TouchableOpacity
        style={styles.liveEntryButton}
        onPress={() => setLiveGamesOpen(true)}
        activeOpacity={0.8}
      >
        <View style={styles.liveEntryLeft}>
          <View style={styles.liveDotSmall} />
          <Text style={styles.liveEntryText}>
            {language === 'pl' ? 'Na żywo' : 'Live Games'}
          </Text>
          {liveCount > 0 && (
            <Text style={styles.liveEntryBadge}>{liveCount}</Text>
          )}
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color="#ef4444" />
      </TouchableOpacity>
    );
  };

  const renderLiveGamesPage = () => (
    <View style={styles.container}>
      <View style={styles.livePageHeader}>
        <TouchableOpacity style={styles.backBtn} onPress={() => setLiveGamesOpen(false)}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.livePageTitleWrap}>
          <View style={styles.liveDotSmall} />
          <Text style={styles.livePageTitle}>
            {language === 'pl' ? 'Na żywo' : 'Live Games'}
          </Text>
          {liveMatches.length > 0 && (
            <Text style={styles.livePageBadge}>{liveMatches.length}</Text>
          )}
        </View>
      </View>

      {liveLoading && liveMatches.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#ef4444" />
          <Text style={styles.loadingText}>
            {language === 'pl' ? 'Ładowanie meczów na żywo...' : 'Loading live games...'}
          </Text>
        </View>
      ) : liveMatches.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="television-play" size={52} color="#ef4444" style={{ opacity: 0.4 }} />
          <Text style={styles.emptyText}>
            {language === 'pl' ? 'Brak meczów na żywo' : 'No live games right now'}
          </Text>
          <Text style={styles.emptySubtext}>
            {language === 'pl' ? 'Sprawdź ponownie za chwilę' : 'Check back soon'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={liveMatches}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <EventCard event={item} theme="indigo" />}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={liveLoading}
              onRefresh={loadLiveMatches}
              tintColor="#ef4444"
            />
          }
        />
      )}

      <BetSlip />
    </View>
  );

  // Live games page
  if (liveGamesOpen) {
    return renderLiveGamesPage();
  }

  // League selection view
  if (!selectedLeague) {
    return (
      <View style={styles.container}>
        <View style={[styles.searchWrap, styles.searchWrapFirst]}>
          <MaterialCommunityIcons name="magnify" size={22} color={MYBETS_THEME.primary} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder={t.events.searchLeaguePlaceholder}
            placeholderTextColor={COLORS.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsScroll}
          style={styles.tabsScrollView}
        >
          {sportTabs.map((tab) => {
            const active = sportTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setSportTab(tab.key)}
                style={[styles.tab, active && styles.tabActive]}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
                {active && <View style={styles.tabUnderline} />}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {!hasFootballData ? (
          <View style={styles.emptySportContainer}>
            <MaterialCommunityIcons name="information-outline" size={48} color={MYBETS_THEME.emptyIconTint} />
            <Text style={styles.emptySportText}>{t.events.noBetsAvailable}</Text>
          </View>
        ) : searchQuery.trim() ? (
          <View style={styles.leagueContent}>
            <Text style={[styles.sectionTitle, styles.searchResultsTitle]}>
              {t.events.matchesFor} "{searchQuery.trim()}"
            </Text>
            {searchMatchesLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={MYBETS_THEME.primary} />
                <Text style={styles.loadingText}>{t.events.loadingMatches}</Text>
              </View>
            ) : searchMatches.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>{t.events.noMatches}</Text>
              </View>
            ) : (
              <FlatList
                data={searchMatches}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => <EventCard event={item} theme="indigo" />}
                contentContainerStyle={styles.listContent}
              />
            )}
          </View>
        ) : (
          <ScrollView style={styles.leagueContent} contentContainerStyle={styles.leagueContentInner} showsVerticalScrollIndicator={false}>
            {renderLiveButton()}

            {sportTab === 'soccer' && (() => {
              const allLeague = FOOTBALL_LEAGUES.find((l) => l.id === 'all');
              return allLeague ? (
                <TouchableOpacity
                  style={styles.allMatchesCard}
                  onPress={() => handleLeagueSelect(allLeague)}
                  activeOpacity={0.8}
                >
                  <View style={styles.allMatchesIconWrap}>
                    <Text style={styles.featuredIcon}>{allLeague.icon}</Text>
                  </View>
                  <Text style={styles.allMatchesLabel}>{t.events.allMatches}</Text>
                  <MaterialCommunityIcons name="chevron-right" size={24} color={COLORS.textSecondary} />
                </TouchableOpacity>
              ) : null;
            })()}
            <Text style={styles.sectionTitle}>{t.events.popularLeagues}</Text>
            <View style={styles.featuredGrid}>
              <View style={styles.featuredRow}>
                {featuredLeagues.slice(0, 2).map((league) => (
                  <TouchableOpacity
                    key={league.id}
                    style={styles.featuredCard}
                    onPress={() => handleLeagueSelect(league)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.featuredIconWrap}>
                      <Text style={styles.featuredIcon}>{league.icon}</Text>
                    </View>
                    <Text style={styles.featuredName} numberOfLines={1}>{getLeagueName(league.id)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.featuredRow}>
                {featuredLeagues.slice(2, 4).map((league) => (
                  <TouchableOpacity
                    key={league.id}
                    style={styles.featuredCard}
                    onPress={() => handleLeagueSelect(league)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.featuredIconWrap}>
                      <Text style={styles.featuredIcon}>{league.icon}</Text>
                    </View>
                    <Text style={styles.featuredName} numberOfLines={1}>{getLeagueName(league.id)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <Text style={[styles.sectionTitle, styles.allLeaguesTitle]}>{t.events.allLeagues}</Text>
            {allLeaguesList.map((league) => (
              <TouchableOpacity
                key={league.id}
                style={styles.leagueRow}
                onPress={() => handleLeagueSelect(league)}
                activeOpacity={0.7}
              >
                <View style={styles.leagueRowIcon}>
                  <Text style={styles.leagueRowIconText}>{league.icon}</Text>
                </View>
                <View style={styles.leagueRowText}>
                  <Text style={styles.leagueRowName}>{getLeagueName(league.id)}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <BetSlip />
      </View>
    );
  }

  // Events view (league selected)
  return (
    <View style={styles.container}>
      <View style={styles.eventsHeaderWithSearch}>
        <TouchableOpacity style={styles.backBtn} onPress={handleBackToLeagues}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.selectedLeagueHeader}>
          <Text style={styles.leagueIcon}>{selectedLeague.icon}</Text>
          <Text style={styles.selectedLeagueName} numberOfLines={1}>{getLeagueName(selectedLeague.id)}</Text>
        </View>
        <View style={styles.headerSearchWrap}>
          <MaterialCommunityIcons name="magnify" size={18} color={COLORS.textSecondary} />
          <TextInput
            style={styles.headerSearchInput}
            placeholder={t.events.searchTeams}
            placeholderTextColor={COLORS.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      {!hasFootballData ? (
        <View style={styles.emptySportContainer}>
          <MaterialCommunityIcons name="information-outline" size={48} color={MYBETS_THEME.emptyIconTint} />
          <Text style={styles.emptySportText}>{t.events.noBetsAvailable}</Text>
        </View>
      ) : (
        <>
          {lastSyncTime && (
            <View style={styles.syncInfo}>
              <MaterialCommunityIcons name="update" size={14} color={COLORS.textSecondary} />
              <Text style={styles.syncText}>
                {t.events.lastUpdated}: {formatLastSync(lastSyncTime)}
              </Text>
            </View>
          )}

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={MYBETS_THEME.primary} />
              <Text style={styles.loadingText}>{t.events.loadingMatches}</Text>
            </View>
          ) : filteredEvents.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>{t.events.noMatches}</Text>
              <Text style={styles.emptySubtext}>{t.events.pullToRefresh}</Text>
            </View>
          ) : (
            <FlatList
              data={filteredEvents}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => <EventCard event={item} theme="indigo" />}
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
        </>
      )}

      <BetSlip />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MYBETS_THEME.background,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.tabBg,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
  },
  searchWrapFirst: {
    marginTop: 16,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    paddingVertical: 0,
  },
  tabsScrollView: {
    maxHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: MYBETS_THEME.cardDivider,
  },
  tabsScroll: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 24,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tab: {
    paddingBottom: 8,
    marginRight: 20,
  },
  tabActive: {},
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: MYBETS_THEME.primaryLight,
    fontWeight: '600',
  },
  tabUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: MYBETS_THEME.primary,
    borderRadius: 2,
  },
  emptySportContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptySportText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 16,
  },
  leagueContent: {
    flex: 1,
  },
  leagueContentInner: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 20,
    marginBottom: 12,
  },
  featuredGrid: {
    marginBottom: 8,
  },
  featuredRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  featuredCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: MYBETS_THEME.iconBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  featuredIcon: {
    fontSize: 26,
  },
  featuredName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
  },
  allLeaguesTitle: {
    marginTop: 8,
    marginBottom: 12,
  },
  searchResultsTitle: {
    marginTop: 12,
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  allMatchesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
    marginBottom: 16,
  },
  allMatchesIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: MYBETS_THEME.iconBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  allMatchesLabel: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  leagueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.tabBg,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
    marginBottom: 8,
  },
  leagueRowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: MYBETS_THEME.iconBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  leagueRowIconText: {
    fontSize: 20,
  },
  leagueRowText: {
    flex: 1,
  },
  leagueRowName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  eventsHeaderWithSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: MYBETS_THEME.background,
    borderBottomWidth: 1,
    borderBottomColor: MYBETS_THEME.cardBorder,
  },
  backBtn: {
    padding: 4,
    marginRight: 8,
  },
  selectedLeagueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 0,
    gap: 8,
  },
  leagueIcon: {
    fontSize: 20,
  },
  selectedLeagueName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  headerSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 80,
    marginLeft: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: MYBETS_THEME.tabBg,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
  },
  headerSearchInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    paddingVertical: 0,
    paddingHorizontal: 8,
  },
  syncInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    paddingHorizontal: 20,
  },
  syncText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    color: COLORS.textSecondary,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 18,
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  listContent: {
    padding: 16,
    paddingBottom: 24,
  },
  // Live entry button (on sport tabs)
  liveEntryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#ef4444',
    backgroundColor: 'rgba(239, 68, 68, 0.06)',
    marginBottom: 16,
    marginTop: 8,
  },
  liveEntryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  liveDotSmall: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
  },
  liveEntryText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ef4444',
  },
  liveEntryBadge: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
    backgroundColor: '#ef4444',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: 'hidden',
  },
  // Live games page header
  livePageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: MYBETS_THEME.background,
    borderBottomWidth: 1,
    borderBottomColor: MYBETS_THEME.cardBorder,
    gap: 12,
  },
  livePageTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  livePageTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  livePageBadge: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ef4444',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: 'hidden',
  },
});
