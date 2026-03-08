import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Alert,
  Animated,
  Easing,
  Pressable,
} from 'react-native';
import { Text, Surface, Button, TextInput } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useBetSlip } from '../contexts/BetSlipContext';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useWallet } from '../contexts/WalletContext';
import { supabase } from '../services/supabase';
import { ensureAliasesForSelections } from '../services/betSettlement';
import { COLORS, MARKET_LABELS, MYBETS_THEME } from '../utils/constants';
import {
  calculateTotalOdds,
  calculatePotentialWin,
  formatOdds,
  validateStake,
} from '../utils/calculations';
import { CurrencyAmount } from './CurrencyAmount';

const KEYPAD_ROW_HEIGHT = 52;
const KEYPAD_HEIGHT = KEYPAD_ROW_HEIGHT * 4;
const KEYPAD_RESERVE = KEYPAD_HEIGHT + 20;
const KEYPAD_ANIM_DURATION = 320;
const QUICK_STAKE_AMOUNTS = [10, 100, 1000] as const;

/** Custom numeric keypad – Betclic-style: one grid, no gaps. Close by tapping bet list. */
const NumericKeypad: React.FC<{
  value: string;
  onValueChange: (value: string) => void;
  slideAnim: Animated.Value;
}> = ({ value, onValueChange, slideAnim }) => {
  const onPress = useCallback(
    (char: string) => {
      if (char === '⌫') {
        onValueChange(value.slice(0, -1));
        return;
      }
      if (char === '.') {
        if (value.includes('.')) return;
        onValueChange(value ? value + '.' : '0.');
        return;
      }
      onValueChange(value === '0' && char !== '.' ? char : value + char);
    },
    [value, onValueChange]
  );

  const rows: string[][] = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['.', '0', '⌫'],
  ];

  return (
    <Animated.View
      style={[
        keypadStyles.keypadContainer,
        {
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={keypadStyles.keypadGrid}>
        {rows.map((row, rowIndex) => (
          <View key={rowIndex} style={keypadStyles.keypadRow}>
            {row.map((key, keyIndex) => (
              <Pressable
                key={key}
                style={({ pressed }) => [
                  keypadStyles.keypadKey,
                  keyIndex < row.length - 1 && keypadStyles.keypadKeyBorderRight,
                  rowIndex < rows.length - 1 && keypadStyles.keypadKeyBorderBottom,
                  key === '⌫' && keypadStyles.keypadKeyBackspace,
                  pressed && keypadStyles.keypadKeyPressed,
                ]}
                onPress={() => onPress(key)}
              >
                {key === '⌫' ? (
                  <MaterialCommunityIcons name="backspace-outline" size={22} color={COLORS.text} />
                ) : (
                  <Text style={keypadStyles.keypadKeyText}>{key}</Text>
                )}
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </Animated.View>
  );
};

const keypadStyles = StyleSheet.create({
  keypadContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: KEYPAD_HEIGHT,
    backgroundColor: MYBETS_THEME.card,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    overflow: 'hidden',
  },
  keypadGrid: {
    flex: 1,
  },
  keypadRow: {
    flexDirection: 'row',
    height: KEYPAD_ROW_HEIGHT,
  },
  keypadKey: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: MYBETS_THEME.tabBg,
  },
  keypadKeyBorderRight: {
    borderRightWidth: 1,
    borderRightColor: MYBETS_THEME.cardBorder,
  },
  keypadKeyBorderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: MYBETS_THEME.cardBorder,
  },
  keypadKeyBackspace: {},
  keypadKeyPressed: {
    opacity: 0.7,
  },
  keypadKeyText: {
    fontSize: 22,
    fontWeight: '600',
    color: COLORS.text,
  },
});

export const BetSlip: React.FC = () => {
  const { selections, removeSelection, clearSelections } = useBetSlip();
  const { user } = useAuth();
  const { t } = useLanguage();
  const { balance: walletBalance, refreshBalance } = useWallet();
  const [visible, setVisible] = useState(false);
  const [stake, setStake] = useState('');
  const balance = walletBalance ?? 0;
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [successPotentialWin, setSuccessPotentialWin] = useState(0);
  const successScale = useRef(new Animated.Value(0)).current;
  const successOpacity = useRef(new Animated.Value(0)).current;
  const successCheckOpacity = useRef(new Animated.Value(0)).current;
  const keypadSlide = useRef(new Animated.Value(KEYPAD_HEIGHT)).current;
  const contentBottom = useRef(new Animated.Value(0)).current;
  const [keypadOpen, setKeypadOpen] = useState(false);
  const stakeInputRef = useRef<{ blur: () => void } | null>(null);

  const openKeypad = useCallback(() => {
    setKeypadOpen(true);
    Animated.parallel([
      Animated.timing(keypadSlide, {
        toValue: 0,
        duration: KEYPAD_ANIM_DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(contentBottom, {
        toValue: KEYPAD_RESERVE,
        duration: KEYPAD_ANIM_DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start();
  }, [keypadSlide, contentBottom]);

  const closeKeypad = useCallback(() => {
    setKeypadOpen(false);
    stakeInputRef.current?.blur();
    Animated.parallel([
      Animated.timing(keypadSlide, {
        toValue: KEYPAD_HEIGHT,
        duration: KEYPAD_ANIM_DURATION,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(contentBottom, {
        toValue: 0,
        duration: KEYPAD_ANIM_DURATION,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start();
  }, [keypadSlide, contentBottom]);

  const closeModal = useCallback(() => {
    setVisible(false);
    setKeypadOpen(false);
    keypadSlide.setValue(KEYPAD_HEIGHT);
    contentBottom.setValue(0);
  }, [keypadSlide, contentBottom]);

  const totalOdds = selections.length > 0
    ? calculateTotalOdds(selections.map((s) => s.odds))
    : 0;

  const stakeAmount = parseFloat(stake) || 0;
  const potentialWin = stakeAmount > 0 ? calculatePotentialWin(stakeAmount, totalOdds) : 0;

  const handlePlaceBet = async () => {
    if (selections.length === 0) {
      Alert.alert(t.common.error, t.betSlip.addSelectionError);
      return;
    }

    const validation = validateStake(stakeAmount, balance);
    if (!validation.valid) {
      Alert.alert(t.common.error, validation.error);
      return;
    }

    setLoading(true);

    try {
      // Prepare selections data
      const selectionsData = selections.map((s) => ({
        event_id: s.eventId,
        sport_key: s.sportKey,
        commence_time: s.commenceTime,
        home_team: s.homeTeam,
        away_team: s.awayTeam,
        market_type: s.marketType,
        selection: s.selection,
        odds: s.odds,
      }));

      // Call the place_bet function
      const { data, error } = await supabase.rpc('place_bet', {
        p_user_id: user!.id,
        p_stake: stakeAmount,
        p_total_odds: totalOdds,
        p_potential_win: potentialWin,
        p_bet_type: selections.length === 1 ? 'single' : 'accumulator',
        p_selections: selectionsData,
      });

      if (error) throw error;

      // Fuzzy-match selection team names to live_scores canonicals; add alias if ≥82%
      ensureAliasesForSelections(
        selections.map((s) => ({
          homeTeam: s.homeTeam,
          awayTeam: s.awayTeam,
          commenceTime: s.commenceTime,
        }))
      ).catch(() => {});

      await refreshBalance();
      setLoading(false);
      setSuccessPotentialWin(potentialWin);
      setShowSuccess(true);
      successScale.setValue(0);
      successOpacity.setValue(0);
      successCheckOpacity.setValue(0);

      Animated.sequence([
        Animated.parallel([
          Animated.timing(successOpacity, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.spring(successScale, {
            toValue: 1,
            friction: 6,
            tension: 80,
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(successCheckOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();

      setTimeout(() => {
        clearSelections();
        setStake('');
        setVisible(false);
        setShowSuccess(false);
        setKeypadOpen(false);
        keypadSlide.setValue(KEYPAD_HEIGHT);
        contentBottom.setValue(0);
      }, 2200);
    } catch (error: any) {
      console.error('Error placing bet:', error);
      Alert.alert(t.common.error, error.message || 'Failed to place bet');
    } finally {
      setLoading(false);
    }
  };

  if (selections.length === 0) {
    return null;
  }

  return (
    <>
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => setVisible(true)}
        activeOpacity={0.9}
      >
        <View style={styles.buttonContent}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{selections.length}</Text>
          </View>
          <Text style={styles.buttonText}>{t.betSlip.title}</Text>
          <View style={styles.oddsChipRow}>
            <Text style={styles.oddsLabel}>{t.betSlip.oddsLabel}</Text>
            <View style={styles.oddsValueBox}>
              <Text style={styles.buttonOdds}>{formatOdds(totalOdds)}</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>

      <Modal
        visible={visible}
        animationType="slide"
        transparent={false}
        onRequestClose={closeModal}
      >
        <View style={styles.modalContainer}>
          {showSuccess && (
            <Animated.View style={[styles.successOverlay, { opacity: successOpacity }]} pointerEvents="none">
              <Animated.View style={[styles.successContent, { transform: [{ scale: successScale }] }]}>
                <Animated.View style={{ opacity: successCheckOpacity }}>
                  <MaterialCommunityIcons name="check-circle" size={80} color={MYBETS_THEME.success} />
                </Animated.View>
                <Text variant="headlineSmall" style={styles.successTitle}>
                  {t.betSlip.betPlaced}
                </Text>
                <Text variant="bodyLarge" style={styles.successSubtext}>
                  {t.betSlip.betPlacedSuccess}
                </Text>
                <View style={styles.successPotentialWinRow}>
                  <Text variant="titleMedium" style={styles.successPotentialWinLabel}>
                    {t.betSlip.potentialWin}
                  </Text>
                  <CurrencyAmount amount={successPotentialWin} iconSize={24} textStyle={styles.successPotentialWinValue} />
                </View>
              </Animated.View>
            </Animated.View>
          )}
          <Surface style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.headerBalanceRow}>
                <View style={styles.balanceChip}>
                  <CurrencyAmount amount={balance} iconSize={18} textStyle={styles.headerBalanceText} />
                </View>
              </View>
              <TouchableOpacity
                style={styles.headerClose}
                onPress={closeModal}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <MaterialCommunityIcons name="chevron-down" size={28} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Animated.View
                style={[
                  styles.modalBodyInner,
                  { paddingBottom: contentBottom },
                ]}
              >
              <TouchableWithoutFeedback onPress={() => keypadOpen && closeKeypad()} accessible={false}>
                <View style={styles.scrollViewWrapper}>
                <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {selections.map((selection) => (
                  <View key={selection.eventId} style={styles.selectionCard}>
                    <View style={styles.selectionRow}>
                      <View style={styles.selectionMain}>
                        <Text variant="bodySmall" style={styles.matchup} numberOfLines={1}>
                          {selection.homeTeam} – {selection.awayTeam}
                        </Text>
                        <Text variant="labelMedium" style={styles.selectionOutcome} numberOfLines={1}>
                          {selection.selection}
                        </Text>
                        <Text variant="labelSmall" style={styles.marketType} numberOfLines={1}>
                          {MARKET_LABELS[selection.marketType] ?? selection.marketType}
                        </Text>
                      </View>
                      <View style={styles.selectionRight}>
                        <TouchableOpacity
                          onPress={() => removeSelection(selection.eventId)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <MaterialCommunityIcons name="close" size={18} color={COLORS.textSecondary} />
                        </TouchableOpacity>
                        <Text variant="labelLarge" style={styles.selectionOdds}>
                          {formatOdds(selection.odds)}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </ScrollView>
                </View>
              </TouchableWithoutFeedback>

              <View style={styles.stakeSection}>
                <View style={styles.stakeRow}>
                  <Text variant="bodyMedium" style={styles.stakeLabel}>{t.betSlip.stakeAmount}</Text>
                  <TextInput
                    ref={stakeInputRef as any}
                    value={stake}
                    onChangeText={setStake}
                    mode="outlined"
                    dense
                    style={styles.stakeInput}
                    outlineColor={MYBETS_THEME.cardBorder}
                    activeOutlineColor={MYBETS_THEME.primary}
                    showSoftInputOnFocus={false}
                    onFocus={openKeypad}
                    caretHidden
                  />
                  <MaterialCommunityIcons name="currency-usd" size={20} color={MYBETS_THEME.primary} />
                </View>
                <View style={styles.totalOddsRow}>
                  <Text variant="bodySmall" style={styles.totalOddsLabel}>{t.betSlip.totalOdds}</Text>
                  <View style={styles.totalOddsBadge}>
                    <Text variant="titleMedium" style={styles.totalOddsValue}>{formatOdds(totalOdds)}</Text>
                  </View>
                </View>
                <View style={styles.potentialRow}>
                  <Text variant="bodySmall" style={styles.potentialLabel}>{t.betSlip.potentialWin}</Text>
                  <CurrencyAmount amount={potentialWin} iconSize={20} textStyle={styles.potentialValue} />
                </View>
                <TouchableOpacity
                  onPress={() => { clearSelections(); setStake(''); }}
                  style={styles.clearLink}
                  disabled={loading}
                >
                  <Text variant="bodySmall" style={styles.clearLinkText}>{t.betSlip.clearAll}</Text>
                </TouchableOpacity>
                <View style={styles.quickStakeRow}>
                  {QUICK_STAKE_AMOUNTS.map((amount) => (
                    <Pressable
                      key={amount}
                      style={({ pressed }) => [styles.quickStakeBtn, pressed && styles.quickStakeBtnPressed]}
                      onPress={() => setStake(String(amount))}
                    >
                      <Text style={styles.quickStakeBtnText}>{amount}</Text>
                      <MaterialCommunityIcons name="currency-usd" size={16} color={MYBETS_THEME.primary} />
                    </Pressable>
                  ))}
                  <Pressable
                    style={({ pressed }) => [styles.quickStakeBtn, pressed && styles.quickStakeBtnPressed]}
                    onPress={() => setStake(String(balance))}
                  >
                    <Text style={styles.quickStakeBtnText}>Max</Text>
                    <MaterialCommunityIcons name="currency-usd" size={16} color={MYBETS_THEME.primary} />
                  </Pressable>
                </View>
              </View>

              <View style={styles.footer}>
              <Button
                mode="contained"
                onPress={handlePlaceBet}
                style={styles.placeBetButton}
                loading={loading}
                disabled={loading || stakeAmount <= 0}
                contentStyle={styles.placeBetContent}
                textColor={stakeAmount > 0 ? '#fff' : COLORS.textSecondary}
              >
                {t.betSlip.placeBet}
              </Button>
            </View>
              </Animated.View>
            </View>

            <NumericKeypad
              value={stake}
              onValueChange={setStake}
              slideAnim={keypadSlide}
            />
          </Surface>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  floatingButton: {
    position: 'absolute',
    bottom: 16,
    left: '2.5%',
    right: '2.5%',
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 2,
    borderColor: MYBETS_THEME.primary,
    borderRadius: 11,
    elevation: 8,
    shadowColor: MYBETS_THEME.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  badge: {
    backgroundColor: MYBETS_THEME.primary,
    borderRadius: 12,
    width: 29,
    height: 29,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    color: COLORS.text,
    fontWeight: '800',
    fontSize: 14,
  },
  buttonText: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: 'bold',
    flex: 1,
    marginLeft: 10,
  },
  oddsChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  oddsLabel: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  oddsValueBox: {
    backgroundColor: MYBETS_THEME.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
  },
  buttonOdds: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: MYBETS_THEME.background,
  },
  modalContent: {
    flex: 1,
    backgroundColor: MYBETS_THEME.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  modalBody: {
    flex: 1,
    minHeight: 0,
    overflow: 'visible',
  },
  modalBodyInner: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: MYBETS_THEME.cardBorder,
  },
  headerBalanceRow: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerClose: {
    padding: 4,
  },
  balanceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  headerBalanceText: {
    color: COLORS.text,
    fontWeight: '600',
  },
  scrollViewWrapper: {
    flex: 1,
  },
  scrollView: {
    flexGrow: 1,
  },
  scrollContent: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
    flexGrow: 1,
  },
  selectionCard: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginBottom: 5,
    borderRadius: 8,
    backgroundColor: MYBETS_THEME.card,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
  },
  selectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectionMain: {
    flex: 1,
    marginRight: 8,
    minWidth: 0,
  },
  matchup: {
    color: COLORS.text,
    fontSize: 13,
    marginBottom: 2,
  },
  selectionOutcome: {
    color: COLORS.text,
    fontWeight: '600',
    fontSize: 12,
    marginBottom: 1,
  },
  marketType: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  selectionRight: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  selectionOdds: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 14,
  },
  stakeSection: {
    marginTop: 4,
    marginBottom: 4,
    paddingHorizontal: 12,
  },
  stakeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  stakeLabel: {
    color: COLORS.text,
    minWidth: 72,
    fontSize: 14,
  },
  stakeInput: {
    flex: 1,
    backgroundColor: MYBETS_THEME.tabBg,
    maxWidth: 100,
    fontSize: 15,
  },
  totalOddsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  totalOddsLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  totalOddsBadge: {
    backgroundColor: MYBETS_THEME.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  totalOddsValue: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 14,
  },
  potentialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  potentialLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  potentialValue: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 14,
  },
  clearLink: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  clearLinkText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  quickStakeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    marginBottom: 4,
  },
  quickStakeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: MYBETS_THEME.tabBg,
    borderWidth: 1,
    borderColor: MYBETS_THEME.cardBorder,
  },
  quickStakeBtnPressed: {
    opacity: 0.8,
  },
  quickStakeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.text,
  },
  footer: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: MYBETS_THEME.cardBorder,
  },
  placeBetButton: {
    borderRadius: 12,
    backgroundColor: MYBETS_THEME.buttonBg,
  },
  placeBetContent: {
    paddingVertical: 6,
  },
  successOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  successContent: {
    alignItems: 'center',
    padding: 32,
  },
  successTitle: {
    color: MYBETS_THEME.success,
    fontWeight: 'bold',
    marginTop: 20,
  },
  successSubtext: {
    color: COLORS.text,
    marginTop: 8,
    textAlign: 'center',
  },
  successPotentialWinRow: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: MYBETS_THEME.cardBorder,
    alignItems: 'center',
  },
  successPotentialWinLabel: {
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  successPotentialWinValue: {
    color: MYBETS_THEME.success,
    fontWeight: 'bold',
  },
});



