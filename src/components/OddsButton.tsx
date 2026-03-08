import React from 'react';
import { TouchableOpacity, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { COLORS, MYBETS_THEME } from '../utils/constants';
import { formatOdds } from '../utils/calculations';

interface OddsButtonProps {
  label: string;
  odds: number;
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** Override accent color when selected (e.g. MYBETS_THEME.primary) */
  accentColor?: string;
  /** Override unselected background/border to match theme (e.g. MYBETS_THEME.card) */
  unselectedBg?: string;
  unselectedBorder?: string;
}

export const OddsButton: React.FC<OddsButtonProps> = ({
  label,
  odds,
  selected = false,
  onPress,
  disabled = false,
  accentColor,
  unselectedBg,
  unselectedBorder,
}) => {
  const selectedStyle = accentColor && selected
    ? { backgroundColor: accentColor, borderColor: accentColor }
    : undefined;
  const unselectedStyle =
    (unselectedBg || unselectedBorder) && !selected
      ? {
          ...(unselectedBg && { backgroundColor: unselectedBg }),
          ...(unselectedBorder && { borderColor: unselectedBorder }),
        }
      : undefined;
  return (
    <TouchableOpacity
      style={[
        styles.container,
        unselectedStyle,
        selected && !accentColor && styles.selected,
        selected && selectedStyle,
        disabled && styles.disabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
    >
      <View style={styles.content}>
        <Text
          variant="bodySmall"
          style={[
            styles.label,
            selected && styles.labelSelected,
            selected && accentColor && { color: '#fff' },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {label}
        </Text>
        <Text
          variant="titleMedium"
          style={[
            styles.odds,
            selected && styles.oddsSelected,
            selected && accentColor && { color: '#fff' },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {formatOdds(odds)}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 12,
    marginHorizontal: 4,
    alignItems: 'center',
    minWidth: 70,
  },
  selected: {
    backgroundColor: MYBETS_THEME.primary,
    borderColor: MYBETS_THEME.primary,
  },
  disabled: {
    opacity: 0.5,
  },
  content: {
    flex: 1,
    alignSelf: 'stretch',
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 0,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginBottom: 4,
    width: '100%',
    textAlign: 'center',
  },
  labelSelected: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  odds: {
    color: COLORS.text,
    fontWeight: 'bold',
    width: '100%',
    textAlign: 'center',
  },
  oddsSelected: {
    color: '#ffffff',
  },
});




