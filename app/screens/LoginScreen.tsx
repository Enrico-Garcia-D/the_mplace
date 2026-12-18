import React, { useMemo, useState, useEffect } from "react";
import { View, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Image, Platform, Animated, Easing, Dimensions } from "react-native";
import { Text } from "@/components/AppText";

import Ionicons from "@expo/vector-icons/Ionicons";
import {
  getGoogleSignInErrorMessage,
  signInWithGoogle,
} from "../../services/auth";
import { useThemeMode } from "@/theme";
import DefaultBackground from "@/components/DefaultBackground";
import ScreenTransition from "@/components/ScreenTransition";

const TMLogo = require("../../assets/images/TM-Logo.png");

const CARD_WIDTH = Dimensions.get("window").width - 48;
const STREAK1_W = Math.round(CARD_WIDTH * 0.52);
const STREAK2_W = Math.round(CARD_WIDTH * 0.28);

const STREAK1_SLICES = [
  0.001, 0.002, 0.004, 0.007, 0.012, 0.019, 0.029, 0.042, 0.059, 0.078, 0.097, 0.115, 0.128, 0.135, 0.135, 0.128, 0.115, 0.097, 0.078, 0.059, 0.042, 0.029, 0.019, 0.012, 0.007, 0.004, 0.002, 0.001
];
const STREAK2_SLICES = [
  0.001, 0.002, 0.004, 0.008, 0.014, 0.023, 0.036, 0.051, 0.067, 0.082, 0.093, 0.098, 0.098, 0.093, 0.082, 0.067, 0.051, 0.036, 0.023, 0.014, 0.008, 0.004, 0.002, 0.001
];

export default function LoginScreen() {
  const { theme, isDarkMode } = useThemeMode();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const [loading, setLoading] = useState(false);

  const [shimmerAnim] = useState(() => new Animated.Value(0));
  const [shimmerAnim2] = useState(() => new Animated.Value(0));
  const [holoPulse] = useState(() => new Animated.Value(0));

  const panelBackground = isDarkMode ? "rgba(13, 36, 69, 0.88)" : theme.card;
  const panelBorder = isDarkMode
    ? "rgba(91, 183, 255, 0.18)"
    : "rgba(15, 118, 110, 0.14)";
  const logoBackground = isDarkMode ? "rgba(13, 36, 69, 0.84)" : theme.surface;
  const actionBackground = theme.primary;
  const actionBorder = isDarkMode ? "rgba(140, 210, 255, 0.28)" : theme.primary;
  const actionText = theme.primaryText;

  useEffect(() => {
    const loop1 = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.delay(1800),
      ])
    );

    const loop2 = Animated.loop(
      Animated.sequence([
        Animated.delay(350),
        Animated.timing(shimmerAnim2, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.delay(1450),
      ])
    );

    const loop3 = Animated.loop(
      Animated.sequence([
        Animated.timing(holoPulse, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(holoPulse, {
          toValue: 0,
          duration: 2200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    loop1.start();
    loop2.start();
    loop3.start();

    return () => {
      loop1.stop();
      loop2.stop();
      loop3.stop();
    };
  }, [shimmerAnim, shimmerAnim2, holoPulse]);

  const shimmerTranslate1 = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-STREAK1_W, CARD_WIDTH + STREAK1_W],
  });

  const shimmerTranslate2 = shimmerAnim2.interpolate({
    inputRange: [0, 1],
    outputRange: [-STREAK2_W, CARD_WIDTH + STREAK2_W],
  });

  const holoOpacity = holoPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.03, 0.08],
  });

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      await signInWithGoogle();
    } catch (error) {
      Alert.alert("Sign in failed", getGoogleSignInErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <DefaultBackground>
      <ScreenTransition style={styles.screen}>
        <View style={styles.container}>
          <View style={styles.header}>
            <View
              style={[
                styles.logoMark,
                { backgroundColor: logoBackground, borderColor: panelBorder },
              ]}
            >
              <Image source={TMLogo} style={styles.logoImage} />
            </View>
            <Text style={styles.appName}>The MarketPlace</Text>
            <Text style={styles.tagline}>
              Buy and sell safely with verified people nearby.
            </Text>
          </View>

          <View
            style={[
              styles.securePanel,
              { backgroundColor: panelBackground, borderColor: panelBorder },
            ]}
          >
            <Animated.View
              pointerEvents="none"
              style={[styles.holoOverlay, { opacity: holoOpacity }]}
            />

            <Animated.View
              pointerEvents="none"
              style={[
                styles.shimmerStreak,
                { width: STREAK1_W },
                {
                  transform: [
                    { translateX: shimmerTranslate1 },
                    { skewX: "-16deg" },
                  ],
                },
              ]}
            >
              {STREAK1_SLICES.map((opacity, i) => (
                <View
                  key={i}
                  style={[
                    styles.shimmerSlice,
                    { backgroundColor: `rgba(180, 225, 255, ${opacity})` },
                  ]}
                />
              ))}
            </Animated.View>

            <Animated.View
              pointerEvents="none"
              style={[
                styles.shimmerStreak,
                { width: STREAK2_W },
                {
                  transform: [
                    { translateX: shimmerTranslate2 },
                    { skewX: "-16deg" },
                  ],
                },
              ]}
            >
              {STREAK2_SLICES.map((opacity, i) => (
                <View
                  key={i}
                  style={[
                    styles.shimmerSlice,
                    { backgroundColor: `rgba(200, 235, 255, ${opacity})` },
                  ]}
                />
              ))}
            </Animated.View>

            <View style={styles.cornerChip} pointerEvents="none">
              <View style={styles.chipLine} />
              <View style={styles.chipLine} />
              <View style={styles.chipLine} />
            </View>

            <View style={styles.idTopRow}>
              <Ionicons
                name="shield-checkmark-outline"
                size={22}
                color={theme.primary}
              />
              <Text style={styles.idTopText}>ID-VERIFIED</Text>
            </View>

            <View style={styles.idCenterBlock}>
              <Text style={styles.secureSubText}>
                Every account submits a valid government ID before joining the
                local marketplace.
              </Text>
            </View>

            <View style={styles.idBottomChecklist}>
              <View style={styles.checkRow}>
                <View style={styles.checkIndex}>
                  <Text style={styles.checkIndexText}>1</Text>
                </View>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={17}
                  color={theme.primary}
                />
                <Text style={styles.checkText}>
                  Helps reduce fake buyers and sellers
                </Text>
              </View>

              <View style={styles.checkRow}>
                <View style={styles.checkIndex}>
                  <Text style={styles.checkIndexText}>2</Text>
                </View>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={17}
                  color={theme.primary}
                />
                <Text style={styles.checkText}>
                  Review usually completes in 24-48 hours
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.bottom}>
            <TouchableOpacity
              style={[
                styles.googleButton,
                {
                  backgroundColor: actionBackground,
                  borderColor: actionBorder,
                },
                loading && styles.googleButtonDisabled,
              ]}
              onPress={handleGoogleSignIn}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={actionText} />
              ) : (
                <>
                  <Ionicons name="logo-google" size={20} color={actionText} />
                  <Text
                    style={[styles.googleButtonText, { color: actionText }]}
                  >
                    Continue with Google
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <Text style={styles.disclaimer}>
              By signing in, you agree to submit a valid government ID for
              verification.
            </Text>
          </View>
        </View>
      </ScreenTransition>
    </DefaultBackground>
  );
}

const getStyles = (theme: any) =>
  StyleSheet.create({
    screen: { flex: 1 },
    container: {
      flex: 1,
      paddingHorizontal: 24,
      justifyContent: "space-between",
      paddingTop: 82,
      paddingBottom: 38,
    },
    header: { alignItems: "center", gap: 9 },
    logoMark: {
      width: 112,
      height: 112,
      borderRadius: 999,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 8,
      borderWidth: 0.5,
      ...(Platform.OS === "ios"
        ? {
            shadowColor: "#000",
            shadowOpacity: 0.06,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
          }
        : {}),
    },
    logoImage: { width: 84, height: 84, resizeMode: "contain" },
    appName: {
      fontSize: 38,
      fontWeight: "900",
      color: theme.text,
      letterSpacing: -0.5,
    },
    tagline: {
      fontSize: 15,
      color: theme.subtext,
      textAlign: "center",
      lineHeight: 22,
      maxWidth: 290,
    },
    securePanel: {
      borderRadius: 16,
      padding: 18,
      borderWidth: 0.5,
      gap: 14,
      overflow: "hidden",
      ...(Platform.OS === "ios"
        ? {
            shadowColor: "#000",
            shadowOpacity: 0.07,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 10 },
          }
        : {}),
    },
    holoOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(91, 183, 255, 1)",
      zIndex: 0,
    },
    shimmerStreak: {
      position: "absolute",
      top: -40,
      left: 0,
      height: "180%",
      flexDirection: "row",
      zIndex: 1,
    },
    shimmerSlice: {
      flex: 1,
      height: "100%",
    },
    cornerChip: {
      position: "absolute",
      top: 10,
      right: 12,
      width: 28,
      height: 20,
      borderRadius: 3,
      borderWidth: 1,
      borderColor: "rgba(140, 210, 255, 0.3)",
      backgroundColor: "rgba(91, 183, 255, 0.12)",
      justifyContent: "center",
      alignItems: "center",
      gap: 3,
      zIndex: 2,
    },
    chipLine: {
      width: 18,
      height: 1,
      backgroundColor: "rgba(140, 210, 255, 0.4)",
      borderRadius: 1,
    },
    idTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      zIndex: 3,
    },
    idTopText: {
      fontSize: 14,
      fontWeight: "900",
      color: theme.primary,
      letterSpacing: 0.6,
    },
    idCenterBlock: { paddingHorizontal: 6, zIndex: 3 },
    secureSubText: {
      fontSize: 13,
      color: theme.subtext,
      textAlign: "center",
      lineHeight: 20,
    },
    idBottomChecklist: { gap: 10, zIndex: 3 },
    checkRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingTop: 2,
    },
    checkIndex: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: theme.primarySoft,
      borderWidth: 1,
      borderColor: theme.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    checkIndexText: {
      fontSize: 11,
      fontWeight: "900",
      color: theme.primary,
    },
    checkText: {
      flex: 1,
      fontSize: 12,
      color: theme.text,
      lineHeight: 18,
      fontWeight: "700",
    },
    bottom: { gap: 15 },
    googleButton: {
      minHeight: 56,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 9,
      borderWidth: 0.5,
    },
    googleButtonDisabled: { opacity: 0.88 },
    googleButtonText: { fontSize: 16, fontWeight: "800" },
    disclaimer: {
      fontSize: 12,
      color: theme.subtext,
      textAlign: "center",
      lineHeight: 18,
    },
  });
