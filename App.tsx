import React from 'react';
import { StatusBar } from 'react-native';
import { Provider as PaperProvider, MD3DarkTheme } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/contexts/AuthContext';
import { BetSlipProvider } from './src/contexts/BetSlipContext';
import { LanguageProvider } from './src/contexts/LanguageContext';
import { WalletProvider } from './src/contexts/WalletContext';
import { WinCelebrationProvider } from './src/contexts/WinCelebrationContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { COLORS } from './src/utils/constants';

const theme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: COLORS.primary,
    secondary: COLORS.secondary,
    background: COLORS.background,
    surface: COLORS.surface,
    error: COLORS.error,
    onPrimary: COLORS.background,
    onSecondary: COLORS.text,
    onBackground: COLORS.text,
    onSurface: COLORS.text,
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <PaperProvider theme={theme}>
        <AuthProvider>
          <LanguageProvider>
            <WalletProvider>
              <BetSlipProvider>
                <WinCelebrationProvider>
                  <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
                  <AppNavigator />
                </WinCelebrationProvider>
              </BetSlipProvider>
            </WalletProvider>
          </LanguageProvider>
        </AuthProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
