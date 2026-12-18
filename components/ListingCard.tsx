import React, { memo, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/AppText";
import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ThemeColors } from "@/theme";
import type { Listing } from "@/types";
import { formatPrice, isNewListing, timeAgo } from "@/utils/format";

type Props = {
  item: Listing;
  theme: ThemeColors;
  isDark: boolean;
  onPress: (id: string) => void;
};

function ListingCardComponent({ item, theme, isDark, onPress }: Props) {
  const styles = useMemo(() => getStyles(theme, isDark), [theme, isDark]);
  const price = formatPrice(item.price);
  const ago = timeAgo(item.createdAt);
  const fresh = isNewListing(item.createdAt);

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => onPress(item.id)}
      accessibilityRole="button"
      accessibilityLabel={`${item.title ?? "Listing"}, ${price}${item.location ? `, ${item.location}` : ""}`}
    >
      <View style={styles.imageWrap}>
        {item.imageURL ? (
          <Image
            source={{ uri: item.imageURL }}
            style={styles.image}
            contentFit="cover"
            transition={150}
            cachePolicy="memory-disk"
            recyclingKey={item.id}
          />
        ) : (
          <Ionicons name="image-outline" size={36} color={theme.muted} />
        )}
        {fresh ? (
          <View style={styles.newPill}>
            <Text style={styles.newPillText}>NEW</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text style={styles.price}>{price}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <View style={styles.meta}>
          <Ionicons name="location-outline" size={12} color={theme.secondary} />
          <Text style={styles.metaText} numberOfLines={1}>
            {item.location || "Unknown"}
          </Text>
          {ago ? <Text style={styles.metaText}>· {ago}</Text> : null}
        </View>
      </View>
    </Pressable>
  );
}

export const ListingCard = memo(ListingCardComponent);

const getStyles = (theme: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    card: { width: "48.5%" },
    cardPressed: { opacity: 0.8 },
    imageWrap: {
      aspectRatio: 1.15,
      overflow: "hidden",
      backgroundColor: isDark ? theme.card : "#f0f0f0",
      alignItems: "center",
      justifyContent: "center",
    },
    image: { width: "100%", height: "100%" },
    newPill: {
      position: "absolute",
      top: 8,
      left: 8,
      backgroundColor: theme.background,
      paddingHorizontal: 7,
      paddingVertical: 3,
    },
    newPillText: {
      color: theme.text,
      fontSize: 10,
      fontWeight: "600",
      letterSpacing: 0.4,
    },
    body: { paddingTop: 8, paddingHorizontal: 2, gap: 2 },
    price: { fontSize: 15, fontWeight: "600", color: theme.text },
    title: {
      fontSize: 13,
      fontWeight: "400",
      color: theme.subtext,
      lineHeight: 18,
    },
    meta: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 2 },
    metaText: { fontSize: 11, color: theme.muted, flexShrink: 1 },
  });
