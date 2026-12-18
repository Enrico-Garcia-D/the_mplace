import React, { forwardRef } from "react";
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from "react-native";
import { fonts } from "@/theme";

// Custom fonts on Android ignore fontWeight, so pick the family from the weight.
function withFont(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const flat = StyleSheet.flatten(style) ?? {};
  if (flat.fontFamily) return style;
  const raw = flat.fontWeight;
  const weight = raw === "bold" ? 700 : raw === undefined || raw === "normal" ? 400 : Number(raw);
  return [
    style,
    {
      fontFamily: weight >= 600 ? fonts.semibold : fonts.regular,
      fontWeight: "normal",
    },
  ];
}

export const Text = forwardRef<RNText, TextProps>(function Text({ style, ...props }, ref) {
  return <RNText ref={ref} style={withFont(style)} {...props} />;
});

export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput(
  { style, ...props },
  ref,
) {
  return <RNTextInput ref={ref} style={withFont(style)} {...props} />;
});
