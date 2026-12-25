import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { TactileButton } from "@/components/moreum/TactileButton";
import { UndoToast } from "@/components/moreum/UndoToast";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { copyToClipboard } from "@/lib/clipboard";
import { useMoreum } from "@/lib/moreum-store";
import {
  ABOUT_N,
  buildAboutMe,
  countAboutLines,
  formatAboutPlainText,
  TOTAL_ABOUT_QUESTIONS,
  type AboutLine,
} from "@/shared/moreum";

export default function ManualScreen() {
  const router = useRouter();
  const colors = useColors();
  const scheme = useColorScheme();
  const { data, setNoted } = useMoreum();

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [undoLine, setUndoLine] = useState<AboutLine | null>(null);

  const softBg = scheme === "dark" ? "#2A253A" : "#ECE7F6";

  const sections = useMemo(() => buildAboutMe(data), [data]);
  const totalLines = useMemo(() => countAboutLines(data), [data]);
  const filledSections = useMemo(
    () => sections.filter((s) => s.lines.length > 0),
    [sections],
  );
  const blankSectionNames = useMemo(
    () => sections.filter((s) => s.lines.length === 0).map((s) => s.name),
    [sections],
  );

  const handleDismissLine = (line: AboutLine) => {
    setNoted(line.id, "아닌 것 같아");
    setUndoLine(line);
    setToastMsg("설명서에서 잠시 뺐어요.");
  };

  const handleUndoDismiss = () => {
    if (!undoLine) return;
    setNoted(undoLine.id, "맞아");
    setUndoLine(null);
  };

  const handleCopyText = async () => {
    const ok = await copyToClipboard(formatAboutPlainText(data));
    setUndoLine(null);
    setToastMsg(
      ok
        ? "복사했어요. 보여 주고 싶은 사람에게 붙여 넣으면 돼요."
        : "복사하지 못했어요. 공유 카드 화면에서 나눠 보세요.",
    );
  };

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.foreground }]}>
              나 설명서
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              내가 고른 답을 그대로 문장으로 옮긴 거예요.{"\n"}
              성격 검사가 아니고, 언제든 바뀔 수 있어요.
            </Text>
          </View>

          {totalLines === 0 ? (
            <Animated.View
              entering={FadeInDown.duration(320)}
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.emptyIcon, { backgroundColor: softBg }]}>
                <IconSymbol
                  name="book.closed.fill"
                  size={28}
                  color={colors.primary}
                />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                아직 비어 있어요.
              </Text>
              <Text style={[styles.emptyDesc, { color: colors.muted }]}>
                고르기만 하는 질문 {ABOUT_N}개에 답하면 여기에 내 문장이 하나씩
                생겨요. 모르겠으면 넘겨도 괜찮아요.
              </Text>
              <TactileButton
                title="나 알아보기 시작하기"
                variant="primary"
                style={{ width: "100%", marginTop: 6 }}
                onPress={() =>
                  router.push({ pathname: "/session", params: { mode: "about" } })
                }
              />
            </Animated.View>
          ) : (
            <>
              {/* Calm Progress Summary Card */}
              <Animated.View
                entering={FadeInDown.duration(280)}
                style={[
                  styles.summaryBar,
                  { backgroundColor: softBg, borderColor: colors.border },
                ]}
              >
                <View style={styles.summaryTop}>
                  <Text style={[styles.summaryText, { color: colors.foreground }]}>
                    {filledSections.length}개 칸 · 문장 {totalLines}개
                  </Text>
                  <Text style={[styles.summaryRatio, { color: colors.primary }]}>
                    {totalLines} / {TOTAL_ABOUT_QUESTIONS}
                  </Text>
                </View>
                <View
                  style={[styles.progressTrack, { backgroundColor: colors.border }]}
                >
                  <View
                    style={[
                      styles.progressFill,
                      {
                        backgroundColor: colors.primary,
                        width: `${Math.min(100, Math.round((totalLines / TOTAL_ABOUT_QUESTIONS) * 100))}%`,
                      },
                    ]}
                  />
                </View>
                <View style={styles.quickRow}>
                  <TactileButton
                    title="공유 카드 만들기"
                    variant="primary"
                    minHeight={44}
                    style={{ flex: 1 }}
                    onPress={() => router.push("/share-card")}
                  />
                  <TactileButton
                    title="글로 복사"
                    variant="surface"
                    minHeight={44}
                    style={{ flex: 1 }}
                    onPress={handleCopyText}
                  />
                </View>
              </Animated.View>

              {/* Chapter Stationery Cards */}
              {filledSections.map((section, sIdx) => (
                <Animated.View
                  key={section.name}
                  entering={FadeInDown.delay(60 + sIdx * 45).duration(300)}
                  style={[
                    styles.chapterCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.chapterHeader}>
                    <Text
                      style={[styles.chapterName, { color: colors.primary }]}
                    >
                      {section.name}
                    </Text>
                    <Text style={[styles.chapterCount, { color: colors.muted }]}>
                      {section.lines.length}/{section.totalQuestions}
                    </Text>
                  </View>

                  <View style={styles.lineList}>
                    {section.lines.map((line, lIdx) => (
                      <View
                        key={line.id}
                        style={[
                          styles.lineBlock,
                          lIdx > 0 && {
                            borderTopWidth: StyleSheet.hairlineWidth,
                            borderTopColor: colors.border,
                            paddingTop: 14,
                          },
                        ]}
                      >
                        <View style={styles.lineTextRow}>
                          <Text
                            style={[
                              styles.lineSentence,
                              { color: colors.foreground },
                            ]}
                          >
                            {line.text}
                          </Text>
                        </View>
                        {line.old.length > 0 ? (
                          <Text
                            style={[styles.oldChoice, { color: colors.muted }]}
                          >
                            전에는 &apos;{line.old.join("&apos;, &apos;")}&apos;도
                            골랐어요.
                          </Text>
                        ) : null}
                        <Pressable
                          onPress={() => handleDismissLine(line)}
                          style={styles.dismissBtn}
                          accessibilityLabel={`${line.text} 지금은 아니에요`}
                        >
                          <Text
                            style={[
                              styles.dismissText,
                              { color: colors.muted },
                            ]}
                          >
                            지금은 아니에요
                          </Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>

                  <View
                    style={[
                      styles.useNoteBox,
                      { backgroundColor: colors.background },
                    ]}
                  >
                    <Text style={[styles.useNote, { color: colors.muted }]}>
                      {section.use}
                    </Text>
                  </View>
                </Animated.View>
              ))}

              {blankSectionNames.length > 0 ? (
                <View
                  style={[
                    styles.blankBox,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.blankLabel, { color: colors.muted }]}>
                    아직 빈칸: {blankSectionNames.join(", ")}
                  </Text>
                </View>
              ) : null}

              <TactileButton
                title={`질문 ${ABOUT_N}개 더 하기`}
                subtitle="빈칸부터 채우고, 오래전 답도 다시 돌아봐요"
                variant="primary"
                onPress={() =>
                  router.push({ pathname: "/session", params: { mode: "about" } })
                }
              />
            </>
          )}
        </View>
      </ScrollView>

      <UndoToast
        message={toastMsg}
        actionLabel={undoLine ? "되돌리기" : undefined}
        onAction={undoLine ? handleUndoDismiss : undefined}
        onDismiss={() => setToastMsg(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 42,
  },
  container: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    gap: 14,
  },
  header: {
    gap: 6,
    marginBottom: 4,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
  },
  emptyCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 28,
    alignItems: "center",
    gap: 12,
    marginTop: 12,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  emptyDesc: {
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
  },
  summaryBar: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  summaryTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryText: {
    fontSize: 15,
    fontWeight: "700",
  },
  summaryRatio: {
    fontSize: 13,
    fontWeight: "700",
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  quickRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  chapterCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  chapterHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chapterName: {
    fontSize: 17,
    fontWeight: "700",
  },
  chapterCount: {
    fontSize: 12,
    fontWeight: "600",
  },
  lineList: {
    gap: 14,
  },
  lineBlock: {
    gap: 4,
  },
  lineTextRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  lineSentence: {
    fontSize: 16,
    lineHeight: 25,
    fontWeight: "500",
  },
  oldChoice: {
    fontSize: 13,
    lineHeight: 19,
  },
  dismissBtn: {
    alignSelf: "flex-start",
    paddingVertical: 6,
  },
  dismissText: {
    fontSize: 12,
    textDecorationLine: "underline",
  },
  useNoteBox: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  useNote: {
    fontSize: 13,
    lineHeight: 19,
  },
  blankBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  blankLabel: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
  },
});
