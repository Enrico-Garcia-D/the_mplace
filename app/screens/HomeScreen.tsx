import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { Text } from "@/components/AppText";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from 'expo-router';
import { getCurrentUserStatus, signOut } from '../../services/auth';
import { useAuthUid } from '@/hooks/useAuthUid';
import { useTheme } from '@/theme';
import { SignOutConfirmation } from '@/components/SignOutConfirmation';
import ScreenTransition from '@/components/ScreenTransition';
import type { UserStatus } from '../../types';

export default function HomeScreen() {
  const theme = useTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<UserStatus | null>(null);
  const uid = useAuthUid();
  const router = useRouter();

  useEffect(() => {
    let active = true;

    const loadStatus = async () => {
      if (!uid) {
        setStatus(null);
        return;
      }

      try {
        const currentStatus = await getCurrentUserStatus(uid);
        if (active) {
          setStatus(currentStatus);
        }
      } catch (error) {
        console.error('Failed to load user status:', error);
        if (active) {
          setStatus(null);
        }
      }
    };

    loadStatus();

    return () => {
      active = false;
    };
  }, [uid]);

  const isVerified = status === 'verified';
  const isUnverified = status === 'unverified' || status === 'needs_id' || status === 'pending';
  const badgeLabel = isVerified ? 'Verified account' : isUnverified ? 'Unverified account' : 'Loading status...';
  const badgeIcon = isVerified ? 'checkmark-circle-outline' : isUnverified ? 'hourglass-outline' : 'refresh-outline';
  const subtitle = isVerified
    ? 'Your account is verified. You can now buy and sell with trusted people nearby.'
    : 'Your account is set up, but it is not verified yet. You can keep using the app while admin review is handled later.';

  const handleSignOut = () => {
    setShowConfirm(true);
  };

  const handleConfirmSignOut = async () => {
    try {
      setLoading(true);
      console.log('Home screen sign-out pressed');
      await signOut();
      console.log('Home screen sign-out: signOut() returned');
    } catch (error) {
      console.error('Sign out failed:', error);
      setShowConfirm(false);
      setLoading(false);
    }
  };

  return (
    <ScreenTransition style={styles.container}>
      <View style={styles.iconWrap}>
        <Ionicons
          name={isVerified ? 'checkmark-circle-outline' : 'shield-outline'}
          size={46}
          color={theme.primary}
        />
      </View>
      <Text style={styles.title}>Welcome to The MarketPlace</Text>
      <View style={styles.statusPill}>
        <Ionicons name={badgeIcon as any} size={14} color={theme.primary} />
        <Text style={styles.statusPillText}>{badgeLabel}</Text>
      </View>
      <Text style={styles.subtitle}>{subtitle}</Text>
      {!uid && <ActivityIndicator size="small" color={theme.primary} />}
      <TouchableOpacity
        style={styles.continueButton}
        onPress={() => router.replace('/(tabs)')}
        activeOpacity={0.82}
      >
        <Text style={styles.continueText}>Continue to The MarketPlace</Text>
        <Ionicons name="arrow-forward-outline" size={18} color="#fff" />
      </TouchableOpacity>
      <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut} activeOpacity={0.82}>
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>
      <SignOutConfirmation
        visible={showConfirm}
        theme={theme}
        onConfirm={handleConfirmSignOut}
        onCancel={() => setShowConfirm(false)}
        loading={loading}
      />
    </ScreenTransition>
  );
}

const getStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 28,
      gap: 14,
    },
    iconWrap: {
      width: 82,
      height: 82,
      borderRadius: 8,
      backgroundColor: theme.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 6,
    },
    title: {
      fontSize: 28,
      fontWeight: '800',
      color: theme.text,
      textAlign: 'center',
    },
    subtitle: {
      fontSize: 15,
      color: theme.subtext,
      textAlign: 'center',
      lineHeight: 23,
    },
    statusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: theme.primarySoft,
    },
    statusPillText: {
      fontSize: 12,
      fontWeight: '800',
      color: theme.primary,
    },
    continueButton: {
      marginTop: 10,
      height: 54,
      width: '100%',
      borderRadius: 8,
      backgroundColor: theme.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },
    continueText: {
      color: '#fff',
      fontSize: 15,
      fontWeight: '800',
    },
    signOutButton: {
      marginTop: 2,
      paddingVertical: 13,
      paddingHorizontal: 34,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    signOutText: {
      color: theme.text,
      fontSize: 15,
      fontWeight: '800',
    },
  });
