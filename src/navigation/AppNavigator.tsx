import React from 'react';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ActivityIndicator, View, Text, StyleSheet } from 'react-native';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { EventsScreen } from '../screens/EventsScreen';
import { EventDetailScreen } from '../screens/EventDetailScreen';
import { BetHistoryScreen } from '../screens/BetHistoryScreen';
import { LeaderboardScreen } from '../screens/LeaderboardScreen';
import { LeagueListScreen } from '../screens/LeagueListScreen';
import { LeagueDetailScreen } from '../screens/LeagueDetailScreen';
import { CreateLeagueScreen } from '../screens/CreateLeagueScreen';
import { JoinLeagueScreen } from '../screens/JoinLeagueScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { COLORS, MYBETS_THEME } from '../utils/constants';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { HeaderRightWithProfile } from '../components/HeaderRightWithProfile';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

/** Renders header title so it scales to fit and stays fully visible */
const HeaderTitleFit: React.FC<{ children: string }> = ({ children }) => (
  <View style={headerTitleStyles.wrap}>
    <Text style={headerTitleStyles.title} numberOfLines={1} adjustsFontSizeToFit>
      {children}
    </Text>
  </View>
);

const headerTitleStyles = StyleSheet.create({
  wrap: { flex: 1, minWidth: 0, justifyContent: 'center' },
  title: { fontWeight: '700', fontSize: 18, color: COLORS.text },
});

// Dark theme so navigation container and transitions never show a white flash
const AppTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: MYBETS_THEME.background,
    card: MYBETS_THEME.background,
    border: COLORS.border,
    text: COLORS.text,
  },
};

const AuthStack = () => (
  <Stack.Navigator
    screenOptions={{
      headerShown: false,
      cardStyle: { backgroundColor: COLORS.background },
    }}
  >
    <Stack.Screen name="Login" component={LoginScreen} />
    <Stack.Screen name="Register" component={RegisterScreen} />
  </Stack.Navigator>
);

const EventsStack = () => {
  const { t, language } = useLanguage();
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: MYBETS_THEME.background,
        },
        headerTintColor: COLORS.text,
        headerBackTitleVisible: false,
      }}
    >
      <Stack.Screen
        name="EventsList"
        component={EventsScreen}
        options={{
          title: t.events.eventsScreenTitle,
          headerRight: () => <HeaderRightWithProfile />,
        }}
      />
      <Stack.Screen
        name="EventDetail"
        component={EventDetailScreen}
        options={{
          title: language === 'pl' ? 'Szczegóły wydarzenia' : 'Event Details',
          headerRight: () => <HeaderRightWithProfile />,
        }}
      />
    </Stack.Navigator>
  );
};

const LeaderboardStack = () => {
  const { t } = useLanguage();
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: MYBETS_THEME.background,
        },
        headerTintColor: COLORS.text,
        headerBackTitleVisible: false,
        headerRight: () => <HeaderRightWithProfile />,
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 18,
        },
      }}
    >
      <Stack.Screen
        name="GlobalLeaderboard"
        component={LeaderboardScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="LeagueList"
        component={LeagueListScreen}
        options={{
          title: t.privateLeagues.myLeagues,
          headerTitle: () => <HeaderTitleFit>{t.privateLeagues.myLeagues}</HeaderTitleFit>,
        }}
      />
      <Stack.Screen
        name="LeagueDetail"
        component={LeagueDetailScreen}
        options={({ route }) => {
          const title = (route.params as { leagueName?: string })?.leagueName ?? t.privateLeagues.myLeagues;
          return {
            title,
            headerTitle: () => <HeaderTitleFit>{title}</HeaderTitleFit>,
          };
        }}
      />
      <Stack.Screen
        name="CreateLeague"
        component={CreateLeagueScreen}
        options={{
          title: t.privateLeagues.createLeague,
          headerTitle: () => <HeaderTitleFit>{t.privateLeagues.createLeague}</HeaderTitleFit>,
        }}
      />
      <Stack.Screen
        name="JoinLeague"
        component={JoinLeagueScreen}
        options={{
          title: t.privateLeagues.joinWithCode,
          headerTitle: () => <HeaderTitleFit>{t.privateLeagues.joinWithCode}</HeaderTitleFit>,
        }}
      />
    </Stack.Navigator>
  );
};

const MainTabs = () => {
  const { t, language } = useLanguage();
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.surface,
        },
        headerTintColor: COLORS.text,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
        },
        tabBarActiveTintColor: MYBETS_THEME.primary,
        tabBarInactiveTintColor: MYBETS_THEME.emptyIconTint,
      }}
    >
      <Tab.Screen
        name="History"
        component={BetHistoryScreen}
        options={{
          title: language === 'pl' ? 'Moje zakłady' : 'My Bets',
          headerStyle: { backgroundColor: MYBETS_THEME.background },
          headerTintColor: COLORS.text,
          headerRight: () => <HeaderRightWithProfile />,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="history" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Events"
        component={EventsStack}
        options={{
          headerShown: false,
          title: language === 'pl' ? 'Strona główna' : 'Home',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="home" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Leaderboard"
        component={LeaderboardStack}
        options={{
          headerShown: false,
          title: t.leaderboard.title,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="trophy" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

const LoadingScreen = () => (
  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background }}>
    <ActivityIndicator size="large" color={COLORS.primary} />
  </View>
);

const RootStack = () => {
  const { t } = useLanguage();
  return (
    <Stack.Navigator
      detachInactiveScreens={false}
      screenOptions={{
        headerStyle: { backgroundColor: MYBETS_THEME.background },
        headerTintColor: COLORS.text,
        cardStyle: { backgroundColor: MYBETS_THEME.background },
      }}
    >
      <Stack.Screen
        name="MainTabs"
        component={MainTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: t.profile.title,
          headerStyle: { backgroundColor: MYBETS_THEME.background },
          headerTintColor: COLORS.text,
        }}
      />
    </Stack.Navigator>
  );
};

export const AppNavigator = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  return (
    <NavigationContainer theme={AppTheme}>
      <View style={{ flex: 1, backgroundColor: MYBETS_THEME.background }}>
        {user ? <RootStack /> : <AuthStack />}
      </View>
    </NavigationContainer>
  );
};

