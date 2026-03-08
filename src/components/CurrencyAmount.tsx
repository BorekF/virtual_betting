import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/constants';
import { formatCurrency } from '../utils/calculations';

interface CurrencyAmountProps {
  amount: number;
  iconSize?: number;
  style?: ViewStyle;
  textStyle?: object;
}

export const CurrencyAmount: React.FC<CurrencyAmountProps> = ({
  amount,
  iconSize = 18,
  style,
  textStyle,
}) => (
  <View style={[styles.row, style]}>
    <MaterialCommunityIcons name="currency-usd" size={iconSize} color={COLORS.primary} />
    <Text variant="bodyMedium" style={[styles.amount, textStyle]}>
      {formatCurrency(amount)}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  amount: {
    color: COLORS.text,
    fontWeight: '600',
  },
});
