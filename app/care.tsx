import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { CrisisLinesCard } from "@/components/moreum/CrisisLinesCard";
import { TactileButton } from "@/components/moreum/TactileButton";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { BASIS_ITEMS, SIGNS } from "@/shared/moreum";

export default function CareScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const colors = useColors();

  const initialTab =
    params.tab === "basis"
      ? "basis"
      : params.tab === "crisis"
        ? "crisis"
        : "check";

  const [tab, setTab] = useState<"check" | "crisis" | "basis">(initialTab);
  const [selected, setSelected] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);

  const toggleSign = (sign: string) => {
    setSelected((prev) =>
      prev.includes(sign) ? prev.filter((x) => x !== sign) : [...prev, sign],
    );
  };

  const hasCrisisSign = selected.includes(SIGNS[8]);

  return (
    <ScreenContainer edges={["top", "bottom", "left", "right"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <IconSymbol name="chevron.left" size={22} color={colors.muted} />
          <Text style={{ fontSize: 14, color: colors.muted }}>돌아가기</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Immediate Crisis Help */}
          {tab === "crisis" ? (
            <Animated.View entering={FadeInDown.duration(260)} style={styles.stage}>
              <Text style={[styles.title, { color: colors.foreground }]}>
                지금 도움을 받아도 돼요.
              </Text>
              <Text style={[styles.sub, { color: colors.muted }]}>
                이유를 설명하지 못해도 괜찮아요. &apos;힘든데 말을 잘 못
                하겠어요&apos;라고만 해도 돼요.
              </Text>
              <CrisisLinesCard />
              <Text style={[styles.sub, { color: colors.muted }]}>
                전화가 어려우면 가까운 사람에게 곁에 있어 달라고 해주세요. 적던
                것은 안전하게 남아 있어요.
              </Text>
              <TactileButton
                title="처음으로"
                variant="primary"
                onPress={() => router.replace("/(tabs)")}
              />
            </Animated.View>
          ) : tab === "basis" ? (
            /* Research Honesty & Basis */
            <Animated.View entering={FadeInDown.duration(260)} style={styles.stage}>
              <Text style={[styles.title, { color: colors.foreground }]}>
                왜 이렇게 만들었나요
              </Text>
              {BASIS_ITEMS.map((item) => (
                <View
                  key={item.title}
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.cardBody, { color: colors.muted }]}>
                    {item.body}
                  </Text>
                  {item.url ? (
                    <Pressable
                      onPress={() => Linking.openURL(item.url!).catch(() => {})}
                      style={{ marginTop: 4 }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          color: colors.primary,
                          textDecorationLine: "underline",
                        }}
                      >
                        자세한 글 보기 (영어일 수 있어요)
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
              <TactileButton
                title="처음으로"
                variant="primary"
                onPress={() => router.replace("/(tabs)")}
              />
            </Animated.View>
          ) : !checked ? (
            /* NIMH 2-Week Help Check */
            <Animated.View entering={FadeInDown.duration(260)} style={styles.stage}>
              <Text style={[styles.title, { color: colors.foreground }]}>
                지난 2주 동안 심했던 것이 있나요?
              </Text>
              <Text style={[styles.sub, { color: colors.muted }]}>
                해당하는 것을 모두 눌러요. 안 눌러도 돼요. 이 결과는 어디에도
                저장하지 않아요.
              </Text>
              <View style={{ gap: 10 }}>
                {SIGNS.map((sign) => (
                  <TactileButton
                    key={sign}
                    title={sign}
                    align="left"
                    selected={selected.includes(sign)}
                    onPress={() => toggleSign(sign)}
                  />
                ))}
              </View>
              <TactileButton
                title="다 골랐어요"
                variant="primary"
                onPress={() => setChecked(true)}
              />
              <Pressable
                onPress={() =>
                  Linking.openURL(
                    "https://www.nimh.nih.gov/health/publications/my-mental-health-do-i-need-help",
                  ).catch(() => {})
                }
                style={styles.sourceLink}
              >
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.primary,
                    textDecorationLine: "underline",
                  }}
                >
                  이 목록의 출처 (미국 국립정신건강연구소, 영어)
                </Text>
              </Pressable>
            </Animated.View>
          ) : hasCrisisSign ? (
            <Animated.View entering={FadeInDown.duration(260)} style={styles.stage}>
              <Text style={[styles.title, { color: colors.foreground }]}>
                지금 도움을 받아 주세요.
              </Text>
              <CrisisLinesCard />
              <Text style={[styles.sub, { color: colors.muted }]}>
                가까운 사람에게 곁에 있어 달라고 해주세요. 기간이 2주가 안 됐어도
                마찬가지예요.
              </Text>
              <TactileButton
                title="처음으로"
                variant="primary"
                onPress={() => router.replace("/(tabs)")}
              />
            </Animated.View>
          ) : (
            <Animated.View entering={FadeInDown.duration(260)} style={styles.stage}>
              <Text style={[styles.title, { color: colors.foreground }]}>
                {selected.length > 0
                  ? "2주 넘게 이어졌다면 진료를 받아보는 게 좋아요."
                  : "고른 것이 없어요."}
              </Text>
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.cardBody, { color: colors.foreground }]}>
                  {selected.length > 0
                    ? "정신건강의학과나 가까운 정신건강복지센터에 말해 주세요. 이미 다니는 곳이 있으면 다음 진료를 기다리지 말고 연락해도 돼요."
                    : "괜찮다는 뜻은 아니에요. 여기 없는 이유로도 힘들면 언제든 도움을 받아도 돼요."}
                </Text>
              </View>
              <Text style={[styles.sub, { color: colors.muted }]}>
                이 결과는 저장하지 않아요. 진단이 아니에요.
              </Text>
              <TactileButton
                title="처음으로"
                variant="primary"
                onPress={() => router.replace("/(tabs)")}
              />
              <TactileButton
                title="왜 이렇게 만들었나요 보기"
                variant="ghost"
                onPress={() => setTab("basis")}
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
    paddingTop: 8,
    paddingBottom: 48,
  },
  container: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  stage: {
    gap: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 34,
    textAlign: "center",
  },
  sub: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  cardBody: {
    fontSize: 14,
    lineHeight: 22,
  },
  sourceLink: {
    alignSelf: "center",
    paddingVertical: 8,
  },
});
