import React, { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import type { ThemeColors } from "@/theme";

type Props = { theme: ThemeColors; isDark: boolean; count?: number };

export function ListingSkeletonGrid({ theme, isDark, count = 6 }: Props) {
  const [pulse] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const block = isDark ? theme.card : "#e2e8f0";

  return (
    <View
      style={styles.grid}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading listings"
    >
      {Array.from({ length: count }, (_, i) => (
        <Animated.View
          key={i}
          style={[
            styles.card,
            { opacity: pulse },
          ]}
        >
          <View style={[styles.image, { backgroundColor: block }]} />
          <View style={styles.body}>
            <View style={[styles.line, { width: "45%", backgroundColor: block }]} />
            <View style={[styles.line, { width: "90%", backgroundColor: block }]} />
            <View style={[styles.line, { width: "60%", backgroundColor: block }]} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    rowGap: 10,
  },
  card: {
    width: "48.5%",
  },
  image: { aspectRatio: 1.15 },
  body: { paddingTop: 10, paddingHorizontal: 2, gap: 8 },
  line: { height: 10, borderRadius: 5 },
});
