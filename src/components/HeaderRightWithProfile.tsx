import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BalanceChip } from './BalanceChip';
import { MYBETS_THEME } from '../utils/constants';

export const HeaderRightWithProfile: React.FC = () => {
  const navigation = useNavigation();

  const openProfile = () => {
    const nav = navigation as any;
    const parent = nav.getParent?.();
    const root = parent?.getParent?.();
    // Profile lives on RootStack. From a tab screen we need 2 getParent(); from header context we often get Tab nav so 1 getParent() is RootStack.
    const stackWithProfile = root ?? parent;
    stackWithProfile?.navigate?.('Profile');
  };

  return (
    <View style={styles.container}>
      <BalanceChip />
      <TouchableOpacity onPress={openProfile} style={styles.profileButton} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
        <MaterialCommunityIcons name="account-circle" size={28} color={MYBETS_THEME.primary} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    gap: 12,
  },
  profileButton: {
    padding: 4,
  },
});
