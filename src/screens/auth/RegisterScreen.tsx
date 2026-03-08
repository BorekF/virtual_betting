import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { TextInput, Button, Text, Surface, Switch, HelperText, Divider } from 'react-native-paper';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { checkNicknameAvailability } from '../../services/leaderboard';
import { COLORS } from '../../utils/constants';

interface RegisterScreenProps {
  navigation: any;
}

export const RegisterScreen: React.FC<RegisterScreenProps> = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(false);
  const [nicknameChecked, setNicknameChecked] = useState(false);
  const [nicknameAvailable, setNicknameAvailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const { signUp } = useAuth();
  const { t } = useLanguage();

  // Check nickname availability when user types
  const handleNicknameChange = async (text: string) => {
    setNickname(text);
    setNicknameChecked(false);
    
    // Only check if nickname is not empty
    if (text.trim().length >= 3) {
      const { available } = await checkNicknameAvailability(text.trim());
      setNicknameAvailable(available);
      setNicknameChecked(true);
    }
  };

  const handleRegister = async () => {
    if (!email || !password || !confirmPassword) {
      Alert.alert(t.common.error, t.validation.fillAllFields);
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert(t.common.error, t.validation.passwordsDoNotMatch);
      return;
    }

    if (password.length < 6) {
      Alert.alert(t.common.error, t.validation.passwordMinLength);
      return;
    }

    // Validate leaderboard preferences
    if (showOnLeaderboard) {
      if (!nickname || nickname.trim().length < 3) {
        Alert.alert(t.common.error, t.leaderboard.nicknameRequired);
        return;
      }

      if (nicknameChecked && !nicknameAvailable) {
        Alert.alert(t.common.error, t.leaderboard.nicknameTaken);
        return;
      }
    }

    setLoading(true);
    const metadata = showOnLeaderboard ? { nickname: nickname.trim(), showOnLeaderboard } : {};
    const { error } = await signUp(email, password, metadata);
    setLoading(false);

    if (error) {
      Alert.alert(t.auth.registrationFailed, error);
    } else {
      Alert.alert(
        t.auth.registrationSuccess,
        t.auth.registrationSuccessMessage,
        [
          {
            text: 'OK',
            onPress: () => navigation.navigate('Login'),
          },
        ]
      );
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Surface style={styles.surface}>
          <Text variant="headlineLarge" style={styles.title}>
            {t.auth.createAccount}
          </Text>
          <Text variant="bodyLarge" style={styles.subtitle}>
            {t.auth.signUpSubtitle}
          </Text>

          <TextInput
            label={t.auth.email}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
            mode="outlined"
            disabled={loading}
          />

          <TextInput
            label={t.auth.password}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            style={styles.input}
            mode="outlined"
            disabled={loading}
          />

          <TextInput
            label={t.auth.confirmPassword}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            style={styles.input}
            mode="outlined"
            disabled={loading}
          />

          <Divider style={styles.divider} />

          <Text variant="titleMedium" style={styles.sectionTitle}>
            🏆 {t.leaderboard.title}
          </Text>
          <Text variant="bodyMedium" style={styles.sectionSubtitle}>
            {t.leaderboard.optInDescription}
          </Text>

          <View style={styles.switchContainer}>
            <Text variant="bodyLarge" style={styles.switchLabel}>
              {t.profile.showOnLeaderboard}
            </Text>
            <Switch
              value={showOnLeaderboard}
              onValueChange={setShowOnLeaderboard}
              disabled={loading}
              color={COLORS.primary}
            />
          </View>

          {showOnLeaderboard && (
            <View>
              <TextInput
                label={t.profile.nickname}
                value={nickname}
                onChangeText={handleNicknameChange}
                autoCapitalize="none"
                style={styles.input}
                mode="outlined"
                disabled={loading}
                maxLength={50}
                placeholder={t.leaderboard.enterNickname}
              />
              {nicknameChecked && nickname.trim().length >= 3 && (
                <HelperText 
                  type={nicknameAvailable ? 'info' : 'error'}
                  visible={true}
                  style={styles.helperText}
                >
                  {nicknameAvailable ? `✓ ${t.leaderboard.nicknameAvailable}` : `✗ ${t.leaderboard.nicknameTaken}`}
                </HelperText>
              )}
            </View>
          )}

          <Button
            mode="contained"
            onPress={handleRegister}
            style={styles.button}
            loading={loading}
            disabled={loading}
          >
            {t.auth.createAccount}
          </Button>

          <Button
            mode="text"
            onPress={() => navigation.navigate('Login')}
            style={styles.loginButton}
            disabled={loading}
          >
            {t.auth.alreadyHaveAccount}
          </Button>
        </Surface>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  surface: {
    padding: 24,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
  },
  title: {
    textAlign: 'center',
    marginBottom: 8,
    color: COLORS.primary,
    fontWeight: 'bold',
  },
  subtitle: {
    textAlign: 'center',
    marginBottom: 32,
    color: COLORS.textSecondary,
  },
  input: {
    marginBottom: 16,
  },
  divider: {
    marginVertical: 20,
    backgroundColor: COLORS.border,
  },
  sectionTitle: {
    color: COLORS.text,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  sectionSubtitle: {
    color: COLORS.textSecondary,
    marginBottom: 16,
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  switchLabel: {
    color: COLORS.text,
    flex: 1,
  },
  helperText: {
    marginTop: -12,
    marginBottom: 8,
  },
  button: {
    marginTop: 8,
    paddingVertical: 6,
  },
  loginButton: {
    marginTop: 16,
  },
});



