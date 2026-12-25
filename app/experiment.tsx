import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { TactileButton } from "@/components/moreum/TactileButton";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useMoreum } from "@/lib/moreum-store";
import { pickRandom, TRY_EXPERIMENTS } from "@/shared/moreum";

export default function ExperimentScreen() {
  const router = useRouter();
  const colors = useColors();
  const { saveLogEntry } = useMoreum();

  const [prompt, setPrompt] = useState(() => pickRandom(TRY_EXPERIMENTS, 1)[0]);
  const [savedReaction, setSavedReaction] = useState<string | null>(null);

  const shuffle = () => {
    const candidates = TRY_EXPERIMENTS.filter((x) => x !== prompt);
    setPrompt(pickRandom(candidates, 1)[0]);
    setSavedReaction(null);
  };

  const record = (reaction: string) => {
    saveLogEntry({
      kind: "experiment",
      ans: [{ q: `해보기: ${prompt}`, a: reaction }],
    });
    setSavedReaction(reaction);
  };

  return (
    <ScreenContainer edges={["top", "bottom", "left", "right"]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.replace("/(tabs)")}
          style={styles.backBtn}
        >
          <IconSymbol name="chevron.left" size={22} color={colors.muted} />
          <Text style={{ fontSize: 14, color: colors.muted }}>홈으로</Text>
        </Pressable>
        <Pressable onPress={shuffle} style={styles.shuffleBtn}>
          <IconSymbol name="shuffle" size={16} color={colors.primary} />
          <Text style={{ fontSize: 13, color: colors.primary, fontWeight: "600" }}>
            다른 것 뽑기
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {!savedReaction ? (
            <Animated.View
              key={prompt}
              entering={FadeInDown.duration(260)}
              style={styles.stage}
            >
              <Text style={[styles.kicker, { color: colors.primary }]}>
                답하기 전에 먼저 해보기
              </Text>
              <View
                style={[
                  styles.promptCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.promptText, { color: colors.foreground }]}>
                  {prompt}
                </Text>
              </View>
              <Text style={[styles.sub, { color: colors.muted }]}>
                해본 뒤에 하나만 골라요. 안 해도 괜찮아요.
              </Text>

              <View style={{ gap: 10 }}>
                <TactileButton
                  title="또 해도 괜찮겠어요"
                  variant="primary"
                  onPress={() => record("또 해도 괜찮음")}
                />
                <TactileButton
                  title="나랑은 별로예요"
                  variant="surface"
                  onPress={() => record("별로")}
                />
                <TactileButton
                  title="모르겠어요"
                  variant="soft"
                  onPress={() => record("모름")}
                />
              </View>
            </Animated.View>
          ) : (
            <Animated.View entering={FadeInDown.duration(280)} style={styles.stage}>
              <Text style={[styles.promptText, { color: colors.foreground }]}>
                작은 실험을 남겼어요.
              </Text>
              <View
                style={[
                  styles.promptCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={{ fontSize: 14, color: colors.muted, textAlign: "center" }}>
                  {prompt}
                </Text>
                <Text
                  style={{
                    fontSize: 17,
                    fontWeight: "700",
                    color: colors.primary,
                    textAlign: "center",
                    marginTop: 8,
                  }}
                >
                  → {savedReaction}
                </Text>
              </View>
              <TactileButton
                title="하나 더 해보기"
                variant="primary"
                onPress={shuffle}
              />
              <TactileButton
                title="처음으로"
                variant="surface"
                onPress={() => router.replace("/(tabs)")}
              />
            </Animated.View>
          )}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 6,
  },
  shuffleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  container: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  stage: {
    gap: 16,
  },
  kicker: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  promptCard: {
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 22,
    paddingVertical: 32,
  },
  promptText: {
    fontSize: 22,
    fontWeight: "700",
    lineHeight: 33,
    textAlign: "center",
  },
  sub: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
  },
});
