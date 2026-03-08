import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { useWallet } from '../contexts/WalletContext';
import { CurrencyAmount } from './CurrencyAmount';
import { COLORS } from '../utils/constants';

interface BalanceChipProps {
  style?: ViewStyle;
}

export const BalanceChip: React.FC<BalanceChipProps> = ({ style }) => {
  const { user } = useAuth();
  const { balance } = useWallet();

  if (!user) return null;

  return (
    <View style={[styles.chip, style]}>
      <CurrencyAmount amount={balance ?? 0} iconSize={18} textStyle={styles.text} />
    </View>
  );
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.card,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  text: {
    color: COLORS.text,
    fontWeight: '600',
  },
});
