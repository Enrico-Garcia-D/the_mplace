import React from "react";
import { View } from "react-native";
import { Text } from "@/components/AppText";
import Ionicons from "@expo/vector-icons/Ionicons";

const ID_TIPS = [
  "All four corners of the ID must be visible",
  "No blur, glare, or reflections on the surface",
  "Good lighting — avoid direct sunlight",
];

const SELFIE_TIPS = [
  "Face the camera directly with even lighting",
  "Remove glasses, hats, or anything covering your face",
  "Keep your expression neutral — no wide smiles",
];

interface TipsCardProps {
  styles: any;
  theme: any;
  variant?: "id" | "selfie";
}

function TipsCardComponent({ styles, theme, variant = "id" }: TipsCardProps) {
  const tips = variant === "selfie" ? SELFIE_TIPS : ID_TIPS;

  return (
    <View style={styles.tipsCard}>
      <Text style={styles.tipsTitle}>Tips for a clear photo</Text>
      {tips.map((tip) => (
        <View key={tip} style={styles.tipRow}>
          <Ionicons name="checkmark-outline" size={14} color={theme.primary} />
          <Text style={styles.tipText}>{tip}</Text>
        </View>
      ))}
    </View>
  );
}

export const TipsCard = React.memo(TipsCardComponent);

export default TipsCard;

