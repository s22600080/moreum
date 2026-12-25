import React from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { CRISIS_LINES } from "@/shared/moreum";

export function CrisisLinesCard({ compact = false }: { compact?: boolean }) {
  const colors = useColors();
  const scheme = useColorScheme();
  const softBg = scheme === "dark" ? "#2A253A" : "#ECE7F6";

  const callNumber = (num: string) => {
    Linking.openURL(`tel:${num}`).catch(() => {});
  };

  return (
    <View style={[styles.container, compact && styles.compact]}>
      {CRISIS_LINES.map((line) => (
        <Pressable
          key={line.number}
          onPress={() => callNumber(line.number)}
          accessibilityRole="link"
          accessibilityLabel={line.label}
          style={({ pressed }) => [
            styles.row,
            {
              backgroundColor: pressed ? softBg : colors.surface,
              borderColor: colors.primary,
            },
          ]}
        >
          <View style={[styles.iconBadge, { backgroundColor: softBg }]}>
            <IconSymbol name="phone.fill" size={16} color={colors.primary} />
          </View>
          <View style={styles.textWrap}>
            <Text style={[styles.label, { color: colors.primary }]}>
              {line.label}
            </Text>
            {!compact ? (
              <Text style={[styles.desc, { color: colors.muted }]}>
                {line.desc}
              </Text>
            ) : null}
          </View>
          <IconSymbol name="chevron.right" size={18} color={colors.muted} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    width: "100%",
  },
  compact: {
    gap: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.2,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: {
    flex: 1,
  },
  label: {
    fontSize: 15,
    fontWeight: "700",
  },
  desc: {
    fontSize: 12,
    marginTop: 2,
  },
});
