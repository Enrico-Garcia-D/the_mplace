/**
 * IDScanFrame.tsx
 * Deploy path: components/verification/IDScanFrame.tsx
 *
 * Animated rounded-rect border that "draws itself" over the ID card area.
 * Extracted verbatim from IDUploadScreen — no logic changes.
 */

import React, { useEffect, useRef } from "react";
import { View, StyleSheet, Animated, Easing } from "react-native";
import Svg, { Rect } from "react-native-svg";

const AnimatedRect = Animated.createAnimatedComponent(Rect);

export const CARD_WIDTH = 300;
export const CARD_HEIGHT = CARD_WIDTH / 1.585;
export const CARD_RADIUS = 12;
const STROKE = 2.5;

const PERIMETER =
  2 * (CARD_WIDTH - 2 * CARD_RADIUS) +
  2 * (CARD_HEIGHT - 2 * CARD_RADIUS) +
  2 * Math.PI * CARD_RADIUS;

interface IDScanFrameProps {
  onReady?: () => void;
  color?: string;
  background?: string;
  trackColor?: string;
  play?: boolean;
}

export function IDScanFrame({
  onReady,
  color = "#16a34a",
  background = "transparent",
  trackColor = "#E5E7EB",
  play = false,
}: IDScanFrameProps) {
  const progress = useRef<Animated.Value>(new Animated.Value(0)).current;





  useEffect(() => {
    if (!play) {
      progress.setValue(0);
      return;
    }

    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 2000,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    });

    animation.start(({ finished }) => {
      if (finished && onReady) onReady();
    });

    return () => animation.stop();
  }, [play, progress, onReady]);

  const strokeDashoffset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [PERIMETER, 0],
  });

  return (
    <View style={styles.container}>
      <Svg
        width={CARD_WIDTH}
        height={CARD_HEIGHT}
        viewBox={`0 0 ${CARD_WIDTH} ${CARD_HEIGHT}`}
      >
        {/* Background fill */}
        <Rect
          x={STROKE / 2}
          y={STROKE / 2}
          width={CARD_WIDTH - STROKE}
          height={CARD_HEIGHT - STROKE}
          rx={CARD_RADIUS}
          ry={CARD_RADIUS}
          fill={background}
        />
        {/* Static dashed track */}
        <Rect
          x={STROKE / 2}
          y={STROKE / 2}
          width={CARD_WIDTH - STROKE}
          height={CARD_HEIGHT - STROKE}
          rx={CARD_RADIUS}
          ry={CARD_RADIUS}
          fill="none"
          stroke={trackColor}
          strokeWidth={1.5}
          strokeDasharray="6 4"
        />
        {/* Animated progress stroke */}
        <AnimatedRect
          x={STROKE / 2}
          y={STROKE / 2}
          width={CARD_WIDTH - STROKE}
          height={CARD_HEIGHT - STROKE}
          rx={CARD_RADIUS}
          ry={CARD_RADIUS}
          fill="none"
          stroke={color}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={PERIMETER}
          strokeDashoffset={strokeDashoffset}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: CARD_WIDTH,
    aspectRatio: 1.585,
    alignSelf: "center",
  },
});

export default IDScanFrame;

