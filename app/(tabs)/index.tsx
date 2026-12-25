import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { PicIllustration } from "@/components/moreum/PicIllustration";
import { TactileButton } from "@/components/moreum/TactileButton";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useMoreum } from "@/lib/moreum-store";
import {
  ABOUT_N,
  buildAboutMe,
  countAboutLines,
  TOTAL_ABOUT_QUESTIONS,
} from "@/shared/moreum";

function getDraftDescription(kind: string): string {
  if (kind === "q") return "답하던 질문이 남아 있어요.";
  if (kind === "p") return "고르던 그림이 남아 있어요.";
  if (kind === "n") return "누르던 '지금 보이는 것'이 남아 있어요.";
  return "적던 '이어지는 나'가 남아 있어요.";
}

export default function HomeScreen() {
  const router = useRouter();
  const colors = useColors();
  const scheme = useColorScheme();
  const { data, draft, commitDraft, clearDraft, syncStatus } = useMoreum();

  const softBg = scheme === "dark" ? "#2A253A" : "#ECE7F6";
  const onPrimary = scheme === "dark" ? "#17131F" : "#FFFFFF";

  const sentenceCount = useMemo(() => countAboutLines(data), [data]);
  const filledChapters = useMemo(
    () => buildAboutMe(data).filter((s) => s.lines.length > 0).length,
    [data],
  );

  const resumeDraft = () => {
    if (!draft) return;
    if (draft.kind === "q") {
      router.push({ pathname: "/session", params: { resume: "1" } });
    } else if (draft.kind === "p") {
      router.push({ pathname: "/pictures", params: { resume: "1" } });
    } else if (draft.kind === "n") {
      router.push({ pathname: "/now", params: { resume: "1" } });
    } else if (draft.kind === "s") {
      router.push({ pathname: "/story", params: { resume: "1" } });
    }
  };

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Top quiet wordmark & sync indicator */}
          <Animated.View
            entering={FadeInDown.duration(300)}
            style={styles.topRow}
          >
            <View style={styles.brandRow}>
              <View style={[styles.brandMark, { backgroundColor: colors.primary }]}>
                <View style={styles.brandDotRow}>
                  <View style={[styles.brandDot, { backgroundColor: onPrimary }]} />
                  <View style={[styles.brandDot, { backgroundColor: onPrimary }]} />
                  <View style={[styles.brandDot, { backgroundColor: onPrimary }]} />
                </View>
              </View>
              <Text style={[styles.wordmark, { color: colors.muted }]}>
                모름도 괜찮아
              </Text>
            </View>
            <Pressable
              onPress={() => router.push("/(tabs)/settings")}
              style={[
                styles.syncChip,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              accessibilityLabel="동기화 상태 보기"
            >
              <IconSymbol
                name={syncStatus === "offline" ? "icloud.slash" : "cloud.fill"}
                size={13}
                color={syncStatus === "offline" ? colors.muted : colors.primary}
              />
              <Text style={[styles.syncText, { color: colors.muted }]}>
                {syncStatus === "syncing"
                  ? "저장 중"
                  : syncStatus === "offline"
                    ? "기기 저장"
                    : "동기화됨"}
              </Text>
            </Pressable>
          </Animated.View>

          {/* Calm editorial headline */}
          <Animated.View
            entering={FadeInDown.delay(40).duration(340)}
            style={styles.heroHeader}
          >
            <Text style={[styles.headline, { color: colors.foreground }]}>
              몰라도 괜찮아요.
            </Text>
            <Text style={[styles.subline, { color: colors.muted }]}>
              고르다 보면 나에 대한 문장이 하나씩 생겨요.{"\n"}
              심리검사도 진단도 아니에요.
            </Text>
          </Animated.View>

          {/* Unfinished Draft Resume Card */}
          {draft ? (
            <Animated.View
              entering={FadeInDown.delay(70).duration(300)}
              style={[
                styles.draftCard,
                { backgroundColor: softBg, borderColor: colors.primary },
              ]}
            >
              <Text style={[styles.draftTitle, { color: colors.foreground }]}>
                하다 만 기록이 있어요
              </Text>
              <Text style={[styles.draftDesc, { color: colors.muted }]}>
                {getDraftDescription(draft.kind)}
              </Text>
              <View style={styles.draftActions}>
                <TactileButton
                  title="이어서 하기"
                  variant="primary"
                  minHeight={44}
                  style={{ flex: 1 }}
                  onPress={resumeDraft}
                />
                <TactileButton
                  title="여기까지 남기기"
                  variant="surface"
                  minHeight={44}
                  style={{ flex: 1 }}
                  onPress={() => commitDraft()}
                />
              </View>
              <Pressable onPress={clearDraft} style={styles.draftDiscard}>
                <Text style={[styles.draftDiscardText, { color: colors.muted }]}>
                  남기지 않고 지우기
                </Text>
              </Pressable>
            </Animated.View>
          ) : null}

          {/* Self-manual shortcut banner when sentences already exist */}
          {sentenceCount > 0 ? (
            <Animated.View entering={FadeInDown.delay(90).duration(320)}>
              <TactileButton
                variant="surface"
                align="left"
                onPress={() => router.push("/(tabs)/manual")}
                style={styles.manualBanner}
              >
                <View style={styles.manualBannerInner}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.manualTag, { color: colors.primary }]}>
                      나 설명서 · {filledChapters}/5칸
                    </Text>
                    <Text style={[styles.manualTitle, { color: colors.foreground }]}>
                      지금까지 생긴 문장 {sentenceCount}개 보기
                    </Text>
                  </View>
                  <View style={[styles.countPill, { backgroundColor: softBg }]}>
                    <Text style={[styles.countPillText, { color: colors.primary }]}>
                      {sentenceCount}/{TOTAL_ABOUT_QUESTIONS}
                    </Text>
                  </View>
                </View>
              </TactileButton>
            </Animated.View>
          ) : null}

          {/* Primary Hero CTA: 나 알아보기 */}
          <Animated.View entering={FadeInDown.delay(120).duration(350)}>
            <TactileButton
              variant="primary"
              align="left"
              minHeight={106}
              onPress={() =>
                router.push({ pathname: "/session", params: { mode: "about" } })
              }
              style={styles.heroBtn}
            >
              <View style={styles.heroBtnContent}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.heroBtnKicker, { color: onPrimary, opacity: 0.8 }]}>
                    {sentenceCount > 0 ? "빈칸부터 채워요" : "가장 가벼운 시작"}
                  </Text>
                  <Text style={[styles.heroBtnTitle, { color: onPrimary }]}>
                    {sentenceCount > 0
                      ? `질문 ${ABOUT_N}개 더 하기`
                      : "나 알아보기"}
                  </Text>
                  <Text style={[styles.heroBtnSub, { color: onPrimary, opacity: 0.86 }]}>
                    고르기만 하는 질문 {ABOUT_N}개 · 2분쯤 걸려요
                  </Text>
                </View>
                <View
                  style={[
                    styles.heroArrow,
                    {
                      backgroundColor:
                        scheme === "dark"
                          ? "rgba(23,19,31,0.18)"
                          : "rgba(255,255,255,0.2)",
                    },
                  ]}
                >
                  <IconSymbol name="chevron.right" size={22} color={onPrimary} />
                </View>
              </View>
            </TactileButton>
          </Animated.View>

          {/* Secondary Visual CTA: 그림 보고 누르기 */}
          <Animated.View entering={FadeInDown.delay(160).duration(350)}>
            <TactileButton
              variant="soft"
              align="left"
              onPress={() => router.push("/pictures")}
              style={styles.picBanner}
            >
              <View style={styles.picBannerRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.picBannerTitle, { color: colors.foreground }]}>
                    그림 보고 누르기
                  </Text>
                  <Text style={[styles.picBannerSub, { color: colors.muted }]}>
                    질문도 싫은 날에 · 눈이 가는 쪽만 가볍게
                  </Text>
                </View>
                <View style={styles.miniPics}>
                  <PicIllustration id="sky" index={0} width={48} height={36} borderRadius={8} />
                  <PicIllustration id="sky" index={1} width={48} height={36} borderRadius={8} />
                </View>
              </View>
            </TactileButton>
          </Animated.View>

          {/* Other gentle modes */}
          <Animated.View
            entering={FadeInDown.delay(200).duration(360)}
            style={styles.section}
          >
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>
              오늘의 마음에 맞는 다른 방법
            </Text>

            <View style={styles.tileGrid}>
              <TactileButton
                variant="surface"
                align="left"
                minHeight={96}
                style={styles.tile}
                onPress={() =>
                  router.push({ pathname: "/session", params: { mode: "foggy" } })
                }
                title="멍할 때"
                subtitle="지금 몸과 주변만 5개"
              />
              <TactileButton
                variant="surface"
                align="left"
                minHeight={96}
                style={styles.tile}
                onPress={() => router.push("/now")}
                title="지금 보이는 것"
                subtitle="몸과 주변 빠르게 누르기"
              />
              <TactileButton
                variant="surface"
                align="left"
                minHeight={96}
                style={styles.tile}
                onPress={() =>
                  router.push({
                    pathname: "/session",
                    params: { mode: "questions" },
                  })
                }
                title="질문에 답하기"
                subtitle="여러 주제 17개 + 필요 고르기"
              />
              <TactileButton
                variant="surface"
                align="left"
                minHeight={96}
                style={styles.tile}
                onPress={() => router.push("/experiment")}
                title="해보기"
                subtitle="답 대신 10초 작은 실험 하나"
              />
            </View>

            <TactileButton
              variant="surface"
              align="left"
              minHeight={74}
              style={styles.fullTile}
              onPress={() => router.push("/story")}
            >
              <View style={styles.storyTileRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.storyTileTitle, { color: colors.foreground }]}>
                    몇 줄 적기 · 이어지는 나
                  </Text>
                  <Text style={[styles.storyTileSub, { color: colors.muted }]}>
                    지난 기억, 지금의 나, 곧 해볼 작은 것 하나
                  </Text>
                </View>
                <IconSymbol name="pencil" size={18} color={colors.primary} />
              </View>
            </TactileButton>
          </Animated.View>

          {/* Quiet Care & Research Footer */}
          <Animated.View
            entering={FadeInDown.delay(240).duration(360)}
            style={styles.footer}
          >
            <View style={styles.footerLinks}>
              <Pressable
                onPress={() =>
                  router.push({ pathname: "/care", params: { tab: "check" } })
                }
                style={styles.footerLinkBtn}
              >
                <Text style={[styles.footerLinkText, { color: colors.primary }]}>
                  병원에 가 볼 때인가요?
                </Text>
              </Pressable>
              <Text style={{ color: colors.border }}>·</Text>
              <Pressable
                onPress={() =>
                  router.push({ pathname: "/care", params: { tab: "basis" } })
                }
                style={styles.footerLinkBtn}
              >
                <Text style={[styles.footerLinkText, { color: colors.muted }]}>
                  만든 이유
                </Text>
              </Pressable>
            </View>
            <Text style={[styles.footerNote, { color: colors.muted }]}>
              지금 스스로를 해칠 것 같다면 멈추고 연락해 주세요.{"\n"}
              109 자살예방상담전화 · 1577-0199 정신건강위기상담 · 119
            </Text>
          </Animated.View>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 36,
  },
  container: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    gap: 14,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandMark: {
    width: 28,
    height: 24,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  brandDotRow: {
    flexDirection: "row",
    gap: 3,
  },
  brandDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
  },
  wordmark: {
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  syncChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  syncText: {
    fontSize: 11,
    fontWeight: "600",
  },
  heroHeader: {
    paddingTop: 10,
    paddingBottom: 6,
  },
  headline: {
    fontSize: 28,
    fontWeight: "700",
    lineHeight: 38,
    letterSpacing: -0.4,
  },
  subline: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 22,
  },
  draftCard: {
    borderRadius: 20,
    borderWidth: 1.2,
    padding: 16,
    gap: 8,
  },
  draftTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  draftDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  draftActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  draftDiscard: {
    alignSelf: "center",
    paddingTop: 4,
    paddingBottom: 2,
  },
  draftDiscardText: {
    fontSize: 12,
    textDecorationLine: "underline",
  },
  manualBanner: {
    paddingVertical: 15,
  },
  manualBannerInner: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    gap: 12,
  },
  manualTag: {
    fontSize: 12,
    fontWeight: "700",
  },
  manualTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 2,
  },
  countPill: {
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  countPillText: {
    fontSize: 13,
    fontWeight: "700",
  },
  heroBtn: {
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  heroBtnContent: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    gap: 12,
  },
  heroBtnKicker: {
    fontSize: 12,
    fontWeight: "600",
  },
  heroBtnTitle: {
    fontSize: 21,
    fontWeight: "700",
    marginTop: 3,
  },
  heroBtnSub: {
    fontSize: 13,
    marginTop: 5,
    lineHeight: 19,
  },
  heroArrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  picBanner: {
    borderRadius: 20,
    paddingVertical: 16,
  },
  picBannerRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    gap: 12,
  },
  picBannerTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  picBannerSub: {
    fontSize: 13,
    marginTop: 3,
    lineHeight: 19,
  },
  miniPics: {
    flexDirection: "row",
    gap: 6,
  },
  section: {
    marginTop: 6,
    gap: 10,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    marginLeft: 4,
  },
  tileGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  tile: {
    width: "48.3%",
    flexGrow: 1,
  },
  fullTile: {
    width: "100%",
  },
  storyTileRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    gap: 12,
  },
  storyTileTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  storyTileSub: {
    fontSize: 13,
    marginTop: 3,
  },
  footer: {
    marginTop: 14,
    paddingTop: 14,
    alignItems: "center",
    gap: 10,
  },
  footerLinks: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  footerLinkBtn: {
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  footerLinkText: {
    fontSize: 13,
    fontWeight: "600",
  },
  footerNote: {
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
  },
});
