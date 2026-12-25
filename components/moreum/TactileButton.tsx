import * as Haptics from "expo-haptics";
import React from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { useColors } from "@/hooks/use-colors";
import { useColorScheme } from "@/hooks/use-color-scheme";

export type TactileVariant =
  | "primary"
  | "surface"
  | "soft"
  | "ghost"
  | "danger";

interface TactileButtonProps {
  title?: string;
  subtitle?: string;
  onPress?: () => void;
  variant?: TactileVariant;
  selected?: boolean;
  disabled?: boolean;
  minHeight?: number;
  align?: "center" | "left";
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  accessibilityLabel?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function TactileButton({
  title,
  subtitle,
  onPress,
  variant = "surface",
  selected = false,
  disabled = false,
  minHeight = 56,
  align = "center",
  style,
  children,
  accessibilityLabel,
}: TactileButtonProps) {
  const colors = useColors();
  const scheme = useColorScheme();
  const scale = useSharedValue(1);

  const softBg = scheme === "dark" ? "#2A253A" : "#ECE7F6";
  const onPrimary = scheme === "dark" ? "#17131F" : "#FFFFFF";

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.975, { damping: 18, stiffness: 320 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 18, stiffness: 280 });
  };

  const handlePress = () => {
    if (disabled || !onPress) return;
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress();
  };

  const bgColor =
    variant === "primary"
      ? colors.primary
      : variant === "danger"
        ? colors.error
        : variant === "ghost"
          ? "transparent"
          : selected || variant === "soft"
            ? softBg
            : colors.surface;

  const borderColor =
    variant === "primary"
      ? colors.primary
      : variant === "danger"
        ? colors.error
        : variant === "ghost"
          ? "transparent"
          : selected
            ? colors.primary
            : colors.border;

  const titleColor =
    variant === "primary" || variant === "danger"
      ? onPrimary
      : variant === "ghost"
        ? colors.muted
        : colors.foreground;

  const subColor =
    variant === "primary" || variant === "danger"
      ? scheme === "dark"
        ? "rgba(23,19,31,0.78)"
        : "rgba(255,255,255,0.84)"
      : colors.muted;

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      accessibilityLabel={accessibilityLabel || title}
      style={[
        styles.base,
        {
          minHeight,
          backgroundColor: bgColor,
          borderColor,
          borderWidth: variant === "ghost" ? 0 : selected ? 1.8 : 1,
          borderBottomWidth:
            variant === "ghost" || variant === "primary" || variant === "danger"
              ? variant === "ghost"
                ? 0
                : 1
              : selected
                ? 2
                : 2.5,
          opacity: disabled ? 0.52 : 1,
          alignItems: align === "left" ? "flex-start" : "center",
        },
        animStyle,
        style,
      ]}
    >
      {children ? (
        children
      ) : (
        <View
          style={{
            alignItems: align === "left" ? "flex-start" : "center",
            width: "100%",
          }}
        >
          {title ? (
            <Text
              style={[
                styles.title,
                {
                  color: titleColor,
                  textAlign: align,
                  fontWeight:
                    variant === "primary" || subtitle ? "700" : "500",
                  fontSize: variant === "ghost" ? 14 : 16,
                },
              ]}
            >
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text
              style={[
                styles.subtitle,
                { color: subColor, textAlign: align },
              ]}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
    justifyContent: "center",
  },
  title: {
    lineHeight: 23,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 19,
  },
});
