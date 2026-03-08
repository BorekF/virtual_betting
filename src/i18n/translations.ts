// Translation strings for English and Polish

export type Language = 'en' | 'pl';

export interface Translations {
  // Common
  common: {
    error: string;
    success: string;
    loading: string;
    confirm: string;
    cancel: string;
    save: string;
    delete: string;
    close: string;
    back: string;
    or: string;
  };

  // Auth
  auth: {
    signIn: string;
    signUp: string;
    signOut: string;
    email: string;
    password: string;
    confirmPassword: string;
    dontHaveAccount: string;
    alreadyHaveAccount: string;
    createAccount: string;
    signInSubtitle: string;
    signUpSubtitle: string;
    loginFailed: string;
    registrationFailed: string;
    registrationSuccess: string;
    registrationSuccessMessage: string;
    googleSignIn: string;
    googleSignInOrRegister: string;
    googleSignInFailed: string;
    signOutConfirm: string;
    signOutConfirmMessage: string;
  };

  // Validation
  validation: {
    fillAllFields: string;
    passwordsDoNotMatch: string;
    passwordMinLength: string;
  };

  // Events Screen
  events: {
    eventsScreenTitle: string;
    selectLeague: string;
    popular: string;
    searchTeams: string;
    searchLeaguePlaceholder: string;
    lastUpdated: string;
    loadingMatches: string;
    noMatches: string;
    noBetsAvailable: string;
    noMatchResultOdds: string;
    pullToRefresh: string;
    vs: string;
    upcomingMatches: string;
    featuredLeagues: string;
    popularLeagues: string;
    allLeagues: string;
    allMatches: string;
    matchesFor: string;
    filter: string;
    soccer: string;
    basketball: string;
    tennis: string;
    esports: string;
  };

  // Leagues
  leagues: {
    allFootball: string;
    europaLeague: string;
    conferenceLeague: string;
    laLiga: string;
    premierLeague: string;
    ekstraklasa: string;
    bundesliga: string;
    serieA: string;
    championsLeague: string;
  };

  // Bet Slip
  betSlip: {
    title: string;
    oddsLabel: string;
    availableBalance: string;
    stakeAmount: string;
    totalOdds: string;
    potentialWin: string;
    yourPick: string;
    odds: string;
    clearAll: string;
    placeBet: string;
    betPlaced: string;
    betPlacedSuccess: string;
    addSelectionError: string;
  };

  // Bet History
  betHistory: {
    activeBets: string;
    settled: string;
    winnings: string;
    noActiveBets: string;
    noHistory: string;
    noActiveBetsSubtext: string;
    noHistorySubtext: string;
    browseMatches: string;
    multiBetTitle: string;
    progress: string;
    totalBets: string;
    won: string;
    lost: string;
    pending: string;
    liveScore: string;
    ftScore: string;
    noResult: string;
  };

  // Profile
  profile: {
    title: string;
    virtualWallet: string;
    availableBalance: string;
    bettingStatistics: string;
    account: string;
    appVersion: string;
    appDescription: string;
    language: string;
    changeLanguage: string;
    leaderboardSettings: string;
    nickname: string;
    showOnLeaderboard: string;
    leaderboardVisibilityDescription: string;
    visibleOnLeaderboard: string;
    hiddenFromLeaderboard: string;
    currentRank: string;
    notOnLeaderboard: string;
    leaderboardProfile: string;
    publicVisibility: string;
    publicVisibilityDescription: string;
    security: string;
    logoutAccount: string;
  };

  // Leaderboard
  leaderboard: {
    title: string;
    allTime: string;
    monthly: string;
    daily: string;
    rank: string;
    player: string;
    profit: string;
    winRate: string;
    bets: string;
    noPlayers: string;
    noPlayersSubtext: string;
    joinLeaderboard: string;
    yourRank: string;
    top3: string;
    enterNickname: string;
    nicknameRequired: string;
    nicknameTaken: string;
    nicknameAvailable: string;
    optInDescription: string;
    preferencesUpdated: string;
  };

  // Markets
  markets: {
    h2h: string;
    doubleChance: string;
    spreads: string;
    totals: string;
    btts: string;
    alternateTotals: string;
    teamTotals: string;
  };

  // Selections
  selections: {
    homeWin: string;
    awayWin: string;
    draw: string;
  };

  // Bet Status
  betStatus: {
    pending: string;
    won: string;
    lost: string;
    void: string;
    expired: string;
  };

  // Bet Type
  betType: {
    single: string;
    accumulator: string;
  };

  // Time
  time: {
    justNow: string;
    minutesAgo: string;
    hoursAgo: string;
  };

  // Private Leagues
  privateLeagues: {
    myLeagues: string;
    createLeague: string;
    joinLeague: string;
    inviteCode: string;
    leagueName: string;
    joinWithCode: string;
    copyCode: string;
    leaveLeague: string;
    noLeagues: string;
    createFirstLeague: string;
    invalidCode: string;
    alreadyMember: string;
    leagueCreated: string;
    shareCodeWithFriends: string;
    enterInviteCode: string;
    leaveLeagueConfirm: string;
  };
}

export const translations: Record<Language, Translations> = {
  en: {
    common: {
      error: 'Error',
      success: 'Success',
      loading: 'Loading...',
      confirm: 'Confirm',
      cancel: 'Cancel',
      save: 'Save',
      delete: 'Delete',
      close: 'Close',
      back: 'Back',
      or: 'OR',
    },
    auth: {
      signIn: 'Sign In',
      signUp: 'Sign Up',
      signOut: 'Sign Out',
      email: 'Email',
      password: 'Password',
      confirmPassword: 'Confirm Password',
      dontHaveAccount: "Don't have an account? Sign Up",
      alreadyHaveAccount: 'Already have an account? Sign In',
      createAccount: 'Create Account',
      signInSubtitle: 'Sign in to start betting with virtual currency',
      signUpSubtitle: 'Get 10,000 virtual coins to start betting!',
      loginFailed: 'Login Failed',
      registrationFailed: 'Registration Failed',
      registrationSuccess: 'Success!',
      registrationSuccessMessage: 'Account created successfully! You can now sign in.',
      googleSignIn: 'Continue with Google',
      googleSignInOrRegister: 'Sign in or create an account',
      googleSignInFailed: 'Google Sign In Failed',
      signOutConfirm: 'Sign Out',
      signOutConfirmMessage: 'Are you sure you want to sign out?',
    },
    validation: {
      fillAllFields: 'Please fill in all fields',
      passwordsDoNotMatch: 'Passwords do not match',
      passwordMinLength: 'Password must be at least 6 characters',
    },
    events: {
      eventsScreenTitle: 'Find your match',
      selectLeague: 'Search team, league or...',
      popular: 'Popular',
      searchTeams: 'Search teams...',
      searchLeaguePlaceholder: 'Search matches by team name',
      lastUpdated: 'Last updated',
      loadingMatches: 'Loading matches...',
      noMatches: 'No matches available',
      noBetsAvailable: 'No bets available for this sport yet.',
      noMatchResultOdds: 'No match result odds — tap for other markets',
      pullToRefresh: 'Pull down to refresh',
      vs: 'vs',
      upcomingMatches: 'Upcoming Matches',
      featuredLeagues: 'Featured Leagues',
      popularLeagues: 'Popular leagues',
      allLeagues: 'All Leagues',
      allMatches: 'All matches',
      matchesFor: 'Matches for',
      filter: 'Filter',
      soccer: 'Soccer',
      basketball: 'Basketball',
      tennis: 'Tennis',
      esports: 'Esports',
    },
    leagues: {
      allFootball: 'Football – All Matches',
      europaLeague: 'Europa League',
      conferenceLeague: 'Conference League',
      laLiga: 'La Liga',
      premierLeague: 'Premier League',
      ekstraklasa: 'Ekstraklasa',
      bundesliga: 'Bundesliga',
      serieA: 'Serie A',
      championsLeague: 'Champions League',
    },
    betSlip: {
      title: 'Bet Slip',
      oddsLabel: 'Odds:',
      availableBalance: 'Available Balance:',
      stakeAmount: 'Stake Amount',
      totalOdds: 'Total Odds:',
      potentialWin: 'Potential Win:',
      yourPick: 'Your pick',
      odds: 'Odds',
      clearAll: 'Clear All',
      placeBet: 'Place Bet',
      betPlaced: 'Success!',
      betPlacedSuccess: 'Bet placed successfully',
      addSelectionError: 'Please add at least one selection',
    },
    betHistory: {
      activeBets: 'Active Bets',
      settled: 'Settled',
      winnings: 'Winnings',
      noActiveBets: 'No active bets',
      noHistory: 'No bet history yet',
      noActiveBetsSubtext: 'Place your first bet on the Events tab!',
      noHistorySubtext: 'Your settled bets will appear here',
      browseMatches: 'Browse matches',
      multiBetTitle: 'AKO Multi-bet',
      progress: 'Progress',
      totalBets: 'Total Bets',
      won: 'Won',
      lost: 'Lost',
      pending: 'Pending',
      liveScore: 'Live',
      ftScore: 'FT',
      noResult: 'No result',
    },
    profile: {
      title: 'Profile',
      virtualWallet: '💰 Virtual Wallet',
      availableBalance: 'Available Balance',
      bettingStatistics: '📊 Betting Statistics',
      account: '⚙️ Account',
      appVersion: 'Virtual Betting v1.0.0',
      appDescription: 'Practice betting with no real money involved',
      language: 'Language',
      changeLanguage: 'Change Language',
      leaderboardSettings: '🏆 Leaderboard Settings',
      nickname: 'Nickname',
      showOnLeaderboard: 'Visible on leaderboards',
      leaderboardVisibilityDescription: 'Turn off to hide from global and league leaderboards',
      visibleOnLeaderboard: 'Visible',
      hiddenFromLeaderboard: 'Hidden',
      currentRank: 'Current Rank',
      notOnLeaderboard: 'Not on leaderboard',
      leaderboardProfile: 'Leaderboard Profile',
    publicVisibility: 'Public Visibility',
    publicVisibilityDescription: 'Show your rank to other users',
    security: 'Security',
    logoutAccount: 'Logout Account',
  },
  leaderboard: {
      title: 'Leaderboard',
      allTime: 'All Time',
      monthly: 'Monthly',
      daily: 'Daily',
      rank: 'Rank',
      player: 'Player',
      profit: 'Profit',
      winRate: 'Win Rate',
      bets: 'Bets',
      noPlayers: 'No players on leaderboard yet',
      noPlayersSubtext: 'Be the first to join and compete!',
      joinLeaderboard: 'Join Leaderboard',
      yourRank: 'Your Rank',
      top3: 'Top 3',
      enterNickname: 'Enter your nickname',
      nicknameRequired: 'Nickname is required to join leaderboard',
      nicknameTaken: 'This nickname is already taken',
      nicknameAvailable: 'Nickname is available',
      optInDescription: 'Show my nickname and stats on the public leaderboard',
      preferencesUpdated: 'Leaderboard preferences updated',
    },
    markets: {
      h2h: 'Match Winner',
      doubleChance: 'Double Chance',
      spreads: 'Handicap',
      totals: 'Over/Under Goals',
      btts: 'Both Teams To Score',
      alternateTotals: 'Alternate Totals',
      teamTotals: 'Team Totals',
    },
    selections: {
      homeWin: 'Home Win',
      awayWin: 'Away Win',
      draw: 'Draw',
    },
    betStatus: {
      pending: 'Pending',
      won: 'Won',
      lost: 'Lost',
      void: 'Void',
      expired: 'Expired',
    },
    betType: {
      single: 'Single',
      accumulator: 'Accumulator',
    },
    time: {
      justNow: 'just now',
      minutesAgo: 'm ago',
      hoursAgo: 'h ago',
    },
    privateLeagues: {
      myLeagues: 'My Leagues',
      createLeague: 'Create League',
      joinLeague: 'Join League',
      inviteCode: 'Invite Code',
      leagueName: 'League Name',
      joinWithCode: 'Join with Code',
      copyCode: 'Copy Code',
      leaveLeague: 'Leave League',
      noLeagues: 'No leagues yet',
      createFirstLeague: 'Create a league or join one with a code',
      invalidCode: 'Invalid invite code',
      alreadyMember: 'You are already a member',
      leagueCreated: 'League created',
      shareCodeWithFriends: 'Share this code with friends to invite them',
      enterInviteCode: 'Enter invite code',
      leaveLeagueConfirm: 'Are you sure you want to leave this league?',
    },
  },
  pl: {
    common: {
      error: 'Błąd',
      success: 'Sukces',
      loading: 'Ładowanie...',
      confirm: 'Potwierdź',
      cancel: 'Anuluj',
      save: 'Zapisz',
      delete: 'Usuń',
      close: 'Zamknij',
      back: 'Wróć',
      or: 'LUB',
    },
    auth: {
      signIn: 'Zaloguj się',
      signUp: 'Zarejestruj się',
      signOut: 'Wyloguj',
      email: 'Email',
      password: 'Hasło',
      confirmPassword: 'Potwierdź hasło',
      dontHaveAccount: 'Nie masz konta? Zarejestruj się',
      alreadyHaveAccount: 'Masz już konto? Zaloguj się',
      createAccount: 'Utwórz konto',
      signInSubtitle: 'Zaloguj się, aby zacząć obstawiać wirtualną walutą',
      signUpSubtitle: 'Otrzymaj 10 000 wirtualnych monet na start!',
      loginFailed: 'Logowanie nie powiodło się',
      registrationFailed: 'Rejestracja nie powiodła się',
      registrationSuccess: 'Sukces!',
      registrationSuccessMessage: 'Konto utworzone pomyślnie! Możesz się teraz zalogować.',
      googleSignIn: 'Kontynuuj z Google',
      googleSignInOrRegister: 'Zaloguj się lub utwórz konto',
      googleSignInFailed: 'Logowanie przez Google nie powiodło się',
      signOutConfirm: 'Wyloguj',
      signOutConfirmMessage: 'Czy na pewno chcesz się wylogować?',
    },
    validation: {
      fillAllFields: 'Wypełnij wszystkie pola',
      passwordsDoNotMatch: 'Hasła nie są zgodne',
      passwordMinLength: 'Hasło musi mieć co najmniej 6 znaków',
    },
    events: {
      eventsScreenTitle: 'Znajdź swój mecz',
      selectLeague: 'Szukaj drużyny, ligi lub...',
      popular: 'Popularne',
      searchTeams: 'Szukaj drużyn...',
      searchLeaguePlaceholder: 'Szukaj meczów po nazwie drużyny',
      lastUpdated: 'Ostatnia aktualizacja',
      loadingMatches: 'Ładowanie meczy...',
      noMatches: 'Brak dostępnych meczy',
      noBetsAvailable: 'Brak kursów dla tej dyscypliny.',
      noMatchResultOdds: 'Brak kursów 1X2 — dotknij, aby zobaczyć inne zakłady',
      pullToRefresh: 'Przesuń w dół aby odświeżyć',
      vs: 'vs',
      upcomingMatches: 'Nadchodzące mecze',
      featuredLeagues: 'Polecane ligi',
      popularLeagues: 'Popularne ligi',
      allLeagues: 'Wszystkie ligi',
      allMatches: 'Wszystkie mecze',
      matchesFor: 'Mecze dla',
      filter: 'Filtruj',
      soccer: 'Piłka nożna',
      basketball: 'Koszykówka',
      tennis: 'Tenis',
      esports: 'eSport',
    },
    leagues: {
      allFootball: 'Piłka nożna – cała oferta',
      europaLeague: 'Liga Europy',
      conferenceLeague: 'Liga Konferencji',
      laLiga: 'La Liga',
      premierLeague: 'Premier League',
      ekstraklasa: 'Ekstraklasa',
      bundesliga: 'Bundesliga',
      serieA: 'Serie A',
      championsLeague: 'Liga Mistrzów',
    },
    betSlip: {
      title: 'Kupon',
      oddsLabel: 'Kurs:',
      availableBalance: 'Dostępne saldo:',
      stakeAmount: 'Kwota zakładu',
      totalOdds: 'Łączny kurs:',
      potentialWin: 'Potencjalna wygrana:',
      yourPick: 'Twój typ',
      odds: 'Kurs',
      clearAll: 'Wyczyść wszystko',
      placeBet: 'Obstaw',
      betPlaced: 'Sukces!',
      betPlacedSuccess: 'Zakład został pomyślnie przyjęty',
      addSelectionError: 'Dodaj przynajmniej jeden wybór',
    },
    betHistory: {
      activeBets: 'Aktywne zakłady',
      settled: 'Rozliczone',
      winnings: 'Wygrana',
      noActiveBets: 'Brak aktywnych zakładów',
      noHistory: 'Brak historii zakładów',
      noActiveBetsSubtext: 'Postaw swój pierwszy zakład w zakładce Mecze!',
      noHistorySubtext: 'Twoje rozliczone zakłady pojawią się tutaj',
      browseMatches: 'Przeglądaj mecze',
      multiBetTitle: 'AKO Multi-bet',
      progress: 'Progres',
      totalBets: 'Wszystkie zakłady',
      won: 'Wygrane',
      lost: 'Przegrane',
      pending: 'Oczekujące',
      liveScore: 'Na żywo',
      ftScore: 'Koniec',
      noResult: 'Brak wyniku',
    },
    profile: {
      title: 'Profil',
      virtualWallet: '💰 Wirtualny portfel',
      availableBalance: 'Dostępne saldo',
      bettingStatistics: '📊 Statystyki zakładów',
      account: '⚙️ Konto',
      appVersion: 'Wirtualne zakłady v1.0.0',
      appDescription: 'Ćwicz obstawianie bez wydawania prawdziwych pieniędzy',
      language: 'Język',
      changeLanguage: 'Zmień język',
      leaderboardSettings: '🏆 Ustawienia rankingu',
      nickname: 'Pseudonim',
      showOnLeaderboard: 'Widoczny w rankingach',
      leaderboardVisibilityDescription: 'Wyłącz, aby ukryć się w rankingu globalnym i ligowym',
      visibleOnLeaderboard: 'Widoczny',
      hiddenFromLeaderboard: 'Ukryty',
      currentRank: 'Obecna pozycja',
      notOnLeaderboard: 'Nie ma w rankingu',
      leaderboardProfile: 'Profil rankingu',
    publicVisibility: 'Widoczność publiczna',
    publicVisibilityDescription: 'Pokaż swoją pozycję innym użytkownikom',
    security: 'Bezpieczeństwo',
    logoutAccount: 'Wyloguj konto',
  },
  leaderboard: {
    title: 'Ranking',
      allTime: 'Wszechczasów',
      monthly: 'Miesięczny',
      daily: 'Dzienny',
      rank: 'Miejsce',
      player: 'Gracz',
      profit: 'Zysk',
      winRate: 'Skuteczność',
      bets: 'Zakłady',
      noPlayers: 'Jeszcze nikt nie jest w rankingu',
      noPlayersSubtext: 'Bądź pierwszy i dołącz do rywalizacji!',
      joinLeaderboard: 'Dołącz do rankingu',
      yourRank: 'Twoja pozycja',
      top3: 'Top 3',
      enterNickname: 'Wprowadź swój pseudonim',
      nicknameRequired: 'Pseudonim jest wymagany aby dołączyć do rankingu',
      nicknameTaken: 'Ten pseudonim jest już zajęty',
      nicknameAvailable: 'Pseudonim jest dostępny',
      optInDescription: 'Pokaż mój pseudonim i statystyki w publicznym rankingu',
      preferencesUpdated: 'Ustawienia rankingu zaktualizowane',
    },
    markets: {
      h2h: 'Zwycięzca meczu',
      doubleChance: 'Podwójna szansa',
      spreads: 'Handicap',
      totals: 'Powyżej/Poniżej bramek',
      btts: 'Obie drużyny strzelą',
      alternateTotals: 'Alternatywne zakłady',
      teamTotals: 'Suma drużyny',
    },
    selections: {
      homeWin: 'Wygrana gospodarzy',
      awayWin: 'Wygrana gości',
      draw: 'Remis',
    },
    betStatus: {
      pending: 'Oczekujące',
      won: 'Wygrane',
      lost: 'Przegrane',
      void: 'Anulowane',
      expired: 'Brak wyniku',
    },
    betType: {
      single: 'Pojedynczy',
      accumulator: 'Akumulator',
    },
    time: {
      justNow: 'przed chwilą',
      minutesAgo: 'min temu',
      hoursAgo: 'godz. temu',
    },
    privateLeagues: {
      myLeagues: 'Moje ligi',
      createLeague: 'Utwórz ligę',
      joinLeague: 'Dołącz do ligi',
      inviteCode: 'Kod zaproszenia',
      leagueName: 'Nazwa ligi',
      joinWithCode: 'Dołącz kodem',
      copyCode: 'Kopiuj kod',
      leaveLeague: 'Opuść ligę',
      noLeagues: 'Brak lig',
      createFirstLeague: 'Utwórz ligę lub dołącz używając kodu',
      invalidCode: 'Nieprawidłowy kod zaproszenia',
      alreadyMember: 'Jesteś już członkiem',
      leagueCreated: 'Liga utworzona',
      shareCodeWithFriends: 'Udostępnij ten kod znajomym, aby ich zaprosić',
      enterInviteCode: 'Wpisz kod zaproszenia',
      leaveLeagueConfirm: 'Czy na pewno chcesz opuścić tę ligę?',
    },
  },
};

// Helper function to get translations
export const getTranslations = (language: Language): Translations => {
  return translations[language] || translations.en;
};

