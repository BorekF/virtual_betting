import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  Share,
  Platform,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from 'react-native-paper';
import { useLanguage } from '../contexts/LanguageContext';
import { createLeague } from '../services/leagues';
import { COLORS, MYBETS_THEME } from '../utils/constants';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type CreateLeagueScreenProps = {
  navigation: {
    navigate: (screen: string, params?: object) => void;
    goBack: () => void;
  };
};

export const CreateLeagueScreen: React.FC<CreateLeagueScreenProps> = ({ navigation }) => {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdLeague, setCreatedLeague] = useState<{ name: string; invite_code: string } | null>(null);

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert(t.common.error, t.privateLeagues.leagueName + ' is required');
      return;
    }
    setCreating(true);
    const { data, error } = await createLeague(trimmed);
    setCreating(false);
    if (error) {
      Alert.alert(t.common.error, error);
      return;
    }
    if (data) {
      setCreatedLeague({ name: data.name, invite_code: data.invite_code });
    }
  };

  const handleCopyCode = async () => {
    if (!createdLeague) return;
    if (Platform.OS === 'web') {
      try {
        await navigator.clipboard.writeText(createdLeague.invite_code);
        Alert.alert(t.common.success, t.privateLeagues.copyCode + ' copied');
      } catch {
        Alert.alert(t.common.error, 'Could not copy');
      }
    } else {
      try {
        await Share.share({
          message: createdLeague.invite_code,
          title: createdLeague.name,
        });
      } catch {
        // user cancelled or share not available
      }
    }
  };

  const handleDone = () => {
    setCreatedLeague(null);
    setName('');
    navigation.navigate('LeagueList');
  };

  if (createdLeague) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.successCard}>
            <View style={styles.successIconWrap}>
              <MaterialCommunityIcons name="check-circle" size={56} color={MYBETS_THEME.success} />
            </View>
            <Text variant="headlineSmall" style={styles.successTitle}>
              {t.privateLeagues.leagueCreated}
            </Text>
            <Text variant="bodyLarge" style={styles.leagueNameText}>
              {createdLeague.name}
            </Text>
            <Text variant="bodyMedium" style={styles.shareText}>
              {t.privateLeagues.shareCodeWithFriends}
            </Text>
            <View style={styles.codeBox}>
              <Text variant="headlineMedium" style={styles.inviteCodeText}>
                {createdLeague.invite_code}
              </Text>
            </View>
            <View style={styles.buttonRow}>
              <Pressable
                style={({ pressed }) => [styles.buttonPrimary, pressed && styles.buttonPressed]}
                onPress={handleCopyCode}
              >
                <Text style={styles.buttonPrimaryText}>{t.privateLeagues.copyCode}</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.buttonSecondary, pressed && styles.buttonPressed]}
                onPress={handleDone}
              >
                <Text style={styles.buttonSecondaryText}>{t.common.back}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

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
            <MaterialCommunityIcons name="trophy" size={28} color={MYBETS_THEME.primary} />
          </View>
          <Text variant="bodyMedium" style={styles.label}>
            {t.privateLeagues.leagueName}
          </Text>
          <TextInput
            mode="outlined"
            value={name}
            onChangeText={setName}
            placeholder={t.privateLeagues.leagueName}
            placeholderTextColor={COLORS.textSecondary}
            style={styles.input}
            outlineColor={MYBETS_THEME.cardBorder}
            activeOutlineColor={MYBETS_THEME.primary}
            textColor={COLORS.text}
          />
          <View style={styles.buttonRow}>
            <Pressable
              style={({ pressed }) => [styles.buttonPrimary, pressed && styles.buttonPressed]}
              onPress={handleCreate}
              disabled={creating}
            >
              {creating ? (
                <ActivityIndicator size="small" color={MYBETS_THEME.background} />
              ) : (
                <Text style={styles.buttonPrimaryText}>{t.privateLeagues.createLeague}</Text>
              )}
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.buttonSecondary, pressed && styles.buttonPressed]}
              onPress={() => navigation.goBack()}
              disabled={creating}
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
  label: {
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  input: {
    marginBottom: 20,
    backgroundColor: MYBETS_THEME.background,
  },
  buttonRow: {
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
  successCard: {
    padding: 24,
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
    alignItems: 'center',
  },
  successIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: MYBETS_THEME.emptyCircleBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  successTitle: {
    color: COLORS.text,
    fontWeight: '700',
  },
  leagueNameText: {
    color: MYBETS_THEME.primary,
    marginTop: 8,
  },
  shareText: {
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 16,
  },
  codeBox: {
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: MYBETS_THEME.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
  },
  inviteCodeText: {
    color: COLORS.text,
    fontWeight: '700',
    letterSpacing: 4,
  },
});
