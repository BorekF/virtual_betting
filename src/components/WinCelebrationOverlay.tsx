import React, { useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Modal,
  TouchableWithoutFeedback,
  Animated,
  Dimensions,
  Easing,
  Vibration,
} from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Bet } from '../types';
import { COLORS } from '../utils/constants';
import { formatCurrency } from '../utils/calculations';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CENTER_X = SCREEN_WIDTH / 2;
const CENTER_Y = SCREEN_HEIGHT / 2;

const PARTICLE_COUNT = 48;
const PARTICLE_DISTANCE = 280;
const PARTICLE_DURATION = 1600;

interface WinCelebrationOverlayProps {
  current: Bet | null;
  onDismiss: () => void;
}

export function WinCelebrationOverlay({ current, onDismiss }: WinCelebrationOverlayProps) {
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const titleScale = useRef(new Animated.Value(0.3)).current;
  const amountScale = useRef(new Animated.Value(0.5)).current;
  const trophyScale = useRef(new Animated.Value(0)).current;
  const glowPulse = useRef(new Animated.Value(0)).current;
  const amountPulse = useRef(new Animated.Value(1)).current;
  const particleAnims = useRef(
    Array.from({ length: PARTICLE_COUNT }, () => ({
      x: new Animated.Value(0),
      y: new Animated.Value(0),
      opacity: new Animated.Value(1),
      scale: new Animated.Value(0.8),
    }))
  ).current;

  useEffect(() => {
    if (!current) return;

    Vibration.vibrate([0, 80, 50, 80]);

    overlayOpacity.setValue(0);
    titleScale.setValue(0.3);
    amountScale.setValue(0.5);
    trophyScale.setValue(0);
    glowPulse.setValue(0);
    particleAnims.forEach((p) => {
      p.x.setValue(0);
      p.y.setValue(0);
      p.opacity.setValue(1);
      p.scale.setValue(0.8);
    });

    Animated.parallel([
      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.spring(titleScale, {
        toValue: 1,
        friction: 6,
        tension: 80,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(200),
        Animated.spring(trophyScale, {
          toValue: 1,
          friction: 5,
          tension: 100,
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(350),
        Animated.spring(amountScale, {
          toValue: 1,
          friction: 6,
          tension: 60,
          useNativeDriver: true,
        }),
      ]),
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowPulse, {
            toValue: 1,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(glowPulse, {
            toValue: 0,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ),
      Animated.delay(800),
      Animated.loop(
        Animated.sequence([
          Animated.timing(amountPulse, {
            toValue: 1.08,
            duration: 600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(amountPulse, {
            toValue: 1,
            duration: 600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ),
    ]).start();

    const particleDelay = 100;
    particleAnims.forEach((p, i) => {
      const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + Math.random() * 0.5;
      const dist = PARTICLE_DISTANCE + Math.random() * 80;
      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist;

      Animated.parallel([
        Animated.timing(p.x, {
          toValue: tx,
          duration: PARTICLE_DURATION,
          delay: particleDelay + i * 15,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(p.y, {
          toValue: ty,
          duration: PARTICLE_DURATION,
          delay: particleDelay + i * 15,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(p.opacity, {
          toValue: 0,
          duration: PARTICLE_DURATION,
          delay: particleDelay + i * 15 + PARTICLE_DURATION * 0.4,
          useNativeDriver: true,
        }),
        Animated.timing(p.scale, {
          toValue: 0.2,
          duration: PARTICLE_DURATION,
          delay: particleDelay + i * 15,
          useNativeDriver: true,
        }),
      ]).start();
    });

    const autoClose = setTimeout(() => onDismiss(), 5500);
    return () => clearTimeout(autoClose);
  }, [current?.id]);

  if (!current) return null;

  const glowOpacity = glowPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.25, 0.55],
  });

  const particles = particleAnims.map((p, i) => {
    const hue = (i * 12) % 360;
    const colors = ['#00E676', '#FFD700', '#FF6B6B', '#4ECDC4', '#FFE66D'];
    const color = colors[i % colors.length];
    return (
      <Animated.View
        key={i}
        style={[
          styles.particle,
          {
            backgroundColor: color,
            transform: [
              { translateX: p.x },
              { translateY: p.y },
              { scale: p.scale },
            ],
            opacity: p.opacity,
          },
        ]}
      />
    );
  });

  return (
    <Modal visible={!!current} transparent animationType="none" statusBarTranslucent>
      <TouchableWithoutFeedback onPress={onDismiss}>
        <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]}>
          <Animated.View style={[styles.glowRing, { opacity: glowOpacity }]} />
          <View style={styles.particlesContainer} pointerEvents="none">
            {particles}
          </View>
          <View style={styles.content}>
            <Text variant="displaySmall" style={styles.celebrationLabel}>
              🎉
            </Text>
            <Animated.Text style={[styles.title, { transform: [{ scale: titleScale }] }]}>
              YOU WON!
            </Animated.Text>
            <Animated.View style={{ transform: [{ scale: trophyScale }] }}>
              <MaterialCommunityIcons name="trophy" size={72} color="#FFD700" />
            </Animated.View>
            <Animated.View
              style={[
                styles.amountRow,
                {
                  transform: [
                    { scale: Animated.multiply(amountScale, amountPulse) },
                  ],
                },
              ]}
            >
              <Text variant="headlineMedium" style={styles.amountLabel}>
                You won
              </Text>
              <View style={styles.amountValueRow}>
                <MaterialCommunityIcons name="currency-usd" size={36} color={COLORS.primary} />
                <Text style={styles.amountValue}>{formatCurrency(current.potential_win)}</Text>
              </View>
            </Animated.View>
            <Text variant="bodyLarge" style={styles.subtext}>
              Tap anywhere to continue
            </Text>
          </View>
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.92)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  glowRing: {
    position: 'absolute',
    width: SCREEN_WIDTH * 1.2,
    height: SCREEN_WIDTH * 1.2,
    borderRadius: SCREEN_WIDTH * 0.6,
    borderWidth: 4,
    borderColor: COLORS.success,
  },
  particlesContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  particle: {
    position: 'absolute',
    left: CENTER_X - 5,
    top: CENTER_Y - 5,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  celebrationLabel: {
    marginBottom: 8,
  },
  title: {
    fontSize: 42,
    fontWeight: '900',
    color: COLORS.success,
    letterSpacing: 2,
    marginBottom: 16,
  },
  amountRow: {
    alignItems: 'center',
    marginTop: 8,
  },
  amountLabel: {
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  amountValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  amountValue: {
    fontSize: 40,
    fontWeight: '900',
    color: '#FFD700',
  },
  subtext: {
    color: COLORS.textSecondary,
    marginTop: 32,
  },
});
