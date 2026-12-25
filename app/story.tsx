import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { CrisisLinesCard } from "@/components/moreum/CrisisLinesCard";
import { TactileButton } from "@/components/moreum/TactileButton";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useMoreum } from "@/lib/moreum-store";
import { isRiskyText, STORY_PROMPTS } from "@/shared/moreum";

export default function StoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ resume?: string }>();
  const colors = useColors();
  const { draft, commitDraft, saveDraft, clearDraft, saveLogEntry } =
    useMoreum();

  const initializedRef = useRef(false);
  const [vals, setVals] = useState<string[]>(() => STORY_PROMPTS.map(() => ""));
  const [notice, setNotice] = useState<string | null>(null);
  const [showCare, setShowCare] = useState(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    if (params.resume === "1" && draft && draft.kind === "s") {
      setVals(draft.vals);
      return;
    }
    commitDraft();
  }, [commitDraft, draft, params.resume]);

  const updateField = (idx: number, text: string) => {
    const next = vals.map((v, i) => (i === idx ? text : v));
    setVals(next);
    setNotice(null);
    if (next.some((v) => v.trim())) {
      saveDraft({ kind: "s", at: Date.now(), vals: next });
    } else {
      clearDraft();
    }
  };

  const commitStory = () => {
    saveLogEntry({
      story: true,
      kind: "story",
      ans: STORY_PROMPTS.map(([q], i) => ({
        q,
        a: vals[i]?.trim() || "모름",
      })),
    });
    clearDraft();
  };

  const handleSave = () => {
    const trimmed = vals.map((v) => v.trim());
    if (!trimmed.some(Boolean)) {
      setNotice("아직 적은 것이 없어서 남기지 않았어요. 한 칸만 적어도 돼요.");
      return;
    }
    if (trimmed.some(isRiskyText)) {
      setShowCare(true);
      return;
    }
    commitStory();
    router.replace("/(tabs)/archive");
  };

  return (
    <ScreenContainer edges={["top", "bottom", "left", "right"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <IconSymbol name="chevron.left" size={22} color={colors.muted} />
            <Text style={{ fontSize: 14, color: colors.muted }}>돌아가기</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            {showCare ? (
              <Animated.View entering={FadeInDown.duration(240)} style={styles.stage}>
                <Text style={[styles.title, { color: colors.foreground }]}>
                  잠깐 멈춰도 될까요.
                </Text>
                <Text style={[styles.sub, { color: colors.muted }]}>
                  지금 죽고 싶거나 스스로를 해치고 싶은 마음이 있다면 전화해 주세요.
                  가까운 사람에게 곁에 있어 달라고 해주세요.
                </Text>
                <CrisisLinesCard />
                <TactileButton
                  title="적은 것을 남기고 멈출게요"
                  variant="primary"
                  onPress={() => {
                    commitStory();
                    router.replace("/(tabs)");
                  }}
                />
                <TactileButton
                  title="지금은 안전해요. 남기고 이어갈게요"
                  variant="surface"
                  onPress={() => {
                    commitStory();
                    router.replace("/(tabs)/archive");
                  }}
                />
              </Animated.View>
            ) : (
              <Animated.View entering={FadeInDown.duration(260)} style={styles.stage}>
                <Text style={[styles.title, { color: colors.foreground }]}>
                  이어지는 나
                </Text>
                <Text style={[styles.sub, { color: colors.muted }]}>
                  지난 일, 지금, 곧 할 일을 한 줄씩 남겨요. 힘든 기억을 꺼낼 필요는
                  없어요. 같은 생각이 맴돌며 더 힘들어지면 멈추세요.
                </Text>

                {STORY_PROMPTS.map(([q, hint], i) => (
                  <View key={q} style={styles.fieldGroup}>
                    <Text style={[styles.qLabel, { color: colors.foreground }]}>
                      {q}
                    </Text>
                    <Text style={[styles.qHint, { color: colors.muted }]}>
                      {hint}
                    </Text>
                    <TextInput
                      value={vals[i]}
                      onChangeText={(t) => updateField(i, t)}
                      multiline
                      placeholder="비워 두어도 괜찮아요"
                      placeholderTextColor={colors.muted}
                      style={[
                        styles.input,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                          color: colors.foreground,
                        },
                      ]}
                    />
                  </View>
                ))}

                {notice ? (
                  <Text style={[styles.notice, { color: colors.primary }]}>
                    {notice}
                  </Text>
                ) : null}

                <TactileButton
                  title="남기기"
                  variant="primary"
                  onPress={handleSave}
                />
                <Pressable
                  onPress={() =>
                    router.push({ pathname: "/care", params: { tab: "crisis" } })
                  }
                  style={styles.quietBtn}
                >
                  <Text style={{ fontSize: 13, color: colors.muted }}>
                    지금 많이 힘들어요
                  </Text>
                </Pressable>
              </Animated.View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 6,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 44,
  },
  container: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  stage: {
    gap: 16,
  },
  title: {
    fontSize: 25,
    fontWeight: "700",
    textAlign: "center",
  },
  sub: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  fieldGroup: {
    gap: 6,
  },
  qLabel: {
    fontSize: 15,
    fontWeight: "700",
  },
  qHint: {
    fontSize: 13,
    lineHeight: 19,
  },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 92,
    padding: 14,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: "top",
  },
  notice: {
    fontSize: 13,
    textAlign: "center",
    fontWeight: "600",
  },
  quietBtn: {
    alignSelf: "center",
    paddingVertical: 8,
  },
});
