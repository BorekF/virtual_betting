import React, { useState } from 'react';
import { View, StyleSheet, Alert, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from 'react-native-paper';
import { useLanguage } from '../contexts/LanguageContext';
import { joinLeague } from '../services/leagues';
import { COLORS, MYBETS_THEME } from '../utils/constants';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type JoinLeagueScreenProps = {
  navigation: {
    navigate: (screen: string, params?: object) => void;
    goBack: () => void;
  };
};

export const JoinLeagueScreen: React.FC<JoinLeagueScreenProps> = ({ navigation }) => {
  const { t } = useLanguage();
  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);

  const handleJoin = async () => {
    const code = inviteCode.trim().toUpperCase();
    if (!code) {
      Alert.alert(t.common.error, t.privateLeagues.enterInviteCode);
      return;
    }
    setJoining(true);
    const result = await joinLeague(code);
    setJoining(false);
    if (result.error) {
      Alert.alert(t.common.error, result.message || result.error);
      return;
    }
    if (result.success && result.league) {
      Alert.alert(t.common.success, result.message, [
        {
          text: t.common.confirm,
          onPress: () =>
            navigation.navigate('LeagueDetail', {
              leagueId: result.league!.id,
              leagueName: result.league!.name,
            }),
        },
      ]);
    } else {
      Alert.alert(t.common.error, result.message);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <MaterialCommunityIcons name="ticket-confirmation-outline" size={28} color={MYBETS_THEME.primary} />
          </View>
          <Text variant="bodyLarge" style={styles.instruction}>
            {t.privateLeagues.enterInviteCode}
          </Text>
          <TextInput
            mode="outlined"
            value={inviteCode}
            onChangeText={(text) => setInviteCode(text.toUpperCase())}
            placeholder={t.privateLeagues.inviteCode}
            placeholderTextColor={COLORS.textSecondary}
            style={styles.input}
            outlineColor={MYBETS_THEME.cardBorder}
            activeOutlineColor={MYBETS_THEME.primary}
            textColor={COLORS.text}
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <View style={styles.buttonRow}>
            <Pressable
              style={({ pressed }) => [styles.buttonPrimary, pressed && styles.buttonPressed]}
              onPress={handleJoin}
              disabled={joining}
            >
              {joining ? (
                <ActivityIndicator size="small" color={MYBETS_THEME.background} />
              ) : (
                <Text style={styles.buttonPrimaryText}>{t.privateLeagues.joinLeague}</Text>
              )}
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.buttonSecondary, pressed && styles.buttonPressed]}
              onPress={() => navigation.goBack()}
              disabled={joining}
            >
              <Text style={styles.buttonSecondaryText}>{t.common.cancel}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MYBETS_THEME.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  card: {
    padding: 20,
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
    alignItems: 'center',
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: MYBETS_THEME.iconBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  instruction: {
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  input: {
    width: '100%',
    marginBottom: 20,
    backgroundColor: MYBETS_THEME.background,
  },
  buttonRow: {
    width: '100%',
    gap: 12,
  },
  buttonPrimary: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    backgroundColor: MYBETS_THEME.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  buttonSecondary: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: MYBETS_THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  buttonPrimaryText: {
    fontSize: 16,
    fontWeight: '700',
    color: MYBETS_THEME.background,
  },
  buttonSecondaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: MYBETS_THEME.primary,
  },
  buttonPressed: {
    opacity: 0.9,
  },
});
