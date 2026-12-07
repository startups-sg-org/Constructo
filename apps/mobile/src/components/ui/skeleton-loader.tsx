import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { ConstructoColors } from '../../constants/theme';

export interface SkeletonProps {
  width?: number | `${number}%` | 'auto';
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonLoader({
  width = '100%',
  height = 20,
  borderRadius = 8,
  style,
}: SkeletonProps) {
  const opacity = useSharedValue(0.4);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 800 }),
        withTiming(0.4, { duration: 800 })
      ),
      -1,
      true
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: '#DFE5E3',
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

export function FeedCardSkeleton() {
  return (
    <View
      style={styles.cardSkeleton}
      accessible
      accessibilityLabel="Carregando atualizações da obra"
      accessibilityLiveRegion="polite"
      accessibilityState={{ busy: true }}
    >
      <View style={styles.headerLinha}>
        <SkeletonLoader width={34} height={34} borderRadius={17} />
        <SkeletonLoader width={156} height={14} />
      </View>

      <View style={styles.foto}>
        <SkeletonLoader borderRadius={0} style={styles.preencherFoto} />
      </View>

      <View style={styles.acoes}>
        <SkeletonLoader width={22} height={20} />
        <SkeletonLoader width={22} height={20} />
        <SkeletonLoader width={80} height={13} style={styles.detalhes} />
      </View>

      <View style={styles.legenda}>
        <SkeletonLoader width="85%" height={14} />
        <SkeletonLoader width="55%" height={14} />
        <SkeletonLoader width={96} height={12} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardSkeleton: { backgroundColor: ConstructoColors.superficie },
  headerLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 10,
  },
  foto: { width: '100%', aspectRatio: 4 / 3 },
  preencherFoto: { height: '100%' },
  acoes: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    paddingHorizontal: 18,
    gap: 22,
  },
  detalhes: { marginLeft: 'auto' },
  legenda: { paddingHorizontal: 14, gap: 7 },
});
