import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { TactileButton } from "@/components/moreum/TactileButton";
import { UndoToast } from "@/components/moreum/UndoToast";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { copyToClipboard, shareText } from "@/lib/clipboard";
import { useMoreum } from "@/lib/moreum-store";
import { trpc } from "@/lib/trpc";
import {
  buildAboutMe,
  formatAboutPlainText,
  type ShareCardThemeId,
} from "@/shared/moreum";

const CARD_THEMES: Record<
  ShareCardThemeId,
  {
    name: string;
    bg: string;
    border: string;
    accent: string;
    ink: string;
    sub: string;
    chipBg: string;
  }
> = {
  hanji: {
    name: "따뜻한 한지",
    bg: "#FFFDFA",
    border: "#E2DBD0",
    accent: "#5B4B8A",
    ink: "#27242F",
    sub: "#746F80",
    chipBg: "#F2EDE4",
  },
  plum: {
    name: "새벽 보라",
    bg: "#261F3B",
    border: "#3D3459",
    accent: "#D3C5FF",
    ink: "#F6F3FC",
    sub: "#B8AFCF",
    chipBg: "#342B4F",
  },
  forest: {
    name: "안개 숲",
    bg: "#EDF3EA",
    border: "#CFDDC9",
    accent: "#466E40",
    ink: "#223020",
    sub: "#5B6E57",
    chipBg: "#DFEBDA",
  },
  sunset: {
    name: "저녁 노을",
    bg: "#FDF2EA",
    border: "#EED7C7",
    accent: "#A8564B",
    ink: "#382522",
    sub: "#7D5E59",
    chipBg: "#F5E2D6",
  },
};

export default function ShareCardScreen() {
  const router = useRouter();
  const colors = useColors();
  const { data, deviceId } = useMoreum();

  const availableSections = useMemo(
    () => buildAboutMe(data).filter((s) => s.lines.length > 0),
    [data],
  );

  const [themeId, setThemeId] = useState<ShareCardThemeId>("hanji");
  const [cardTitle, setCardTitle] = useState("요즘의 나 설명서");
  const [selectedNames, setSelectedNames] = useState<string[]>(() =>
    availableSections.map((s) => s.name),
  );
  const [savedCode, setSavedCode] = useState<string | null>(null);
  const [lookupCode, setLookupCode] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const createCardMut = trpc.moreum.shareCard.create.useMutation();
  const utils = trpc.useUtils();
  const savedCardsQuery = trpc.moreum.shareCard.list.useQuery(
    { deviceId },
    { enabled: Boolean(deviceId) },
  );

  const [viewedCard, setViewedCard] = useState<{
    shareCode: string;
    title: string;
    theme: ShareCardThemeId;
    sections: Array<{ name: string; lines: string[] }>;
  } | null>(null);

  const activeSections = useMemo(
    () =>
      availableSections.filter((s) =>
        selectedNames.length ? selectedNames.includes(s.name) : true,
      ),
    [availableSections, selectedNames],
  );

  const palette = CARD_THEMES[viewedCard ? viewedCard.theme : themeId];

  const toggleSection = (name: string) => {
    setSelectedNames((prev) => {
      if (prev.includes(name)) {
        if (prev.length <= 1) return prev;
        return prev.filter((x) => x !== name);
      }
      return [...prev, name];
    });
  };

  const handleSaveToServer = async () => {
    if (!deviceId || activeSections.length === 0) return;
    try {
      const res = await createCardMut.mutateAsync({
        deviceId,
        title: cardTitle.trim() || "요즘의 나 설명서",
        theme: themeId,
        sections: activeSections.map((s) => ({
          name: s.name,
          lines: s.lines.map((l) => l.text),
        })),
      });
      setSavedCode(res.shareCode);
      setToastMsg(`공유 카드 코드 ${res.shareCode}를 저장했어요.`);
      void savedCardsQuery.refetch();
    } catch {
      setToastMsg("서버에 저장하지 못했어요. 글로 바로 공유할 수 있어요.");
    }
  };

  const handleLookupCode = async () => {
    const clean = lookupCode.trim().toUpperCase();
    if (clean.length < 4) return;
    try {
      const res = await utils.moreum.shareCard.getByCode.fetch({
        shareCode: clean,
      });
      if (!res.found) {
        setToastMsg("해당 코드의 공유 카드를 찾지 못했어요.");
        return;
      }
      setViewedCard(res.card);
      setToastMsg("공유 카드를 불러왔어요.");
    } catch {
      setToastMsg("카드를 불러오지 못했어요.");
    }
  };

  const previewTitle = viewedCard ? viewedCard.title : cardTitle.trim() || "요즘의 나 설명서";
  const previewSections = viewedCard
    ? viewedCard.sections
    : activeSections.map((s) => ({
        name: s.name,
        lines: s.lines.map((l) => l.text),
      }));

  return (
    <ScreenContainer edges={["top", "bottom", "left", "right"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <IconSymbol name="chevron.left" size={22} color={colors.muted} />
          <Text style={{ fontSize: 14, color: colors.muted }}>돌아가기</Text>
        </Pressable>
        <Text style={[styles.topTitle, { color: colors.foreground }]}>
          나 설명서 공유 카드
        </Text>
        <View style={{ width: 64 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {viewedCard ? (
            <TactileButton
              title="내 카드 편집으로 돌아가기"
              variant="soft"
              minHeight={42}
              onPress={() => setViewedCard(null)}
            />
          ) : null}

          {/* Editorial Postcard Preview */}
          <Animated.View
            entering={FadeInDown.duration(280)}
            style={[
              styles.postcard,
              {
                backgroundColor: palette.bg,
                borderColor: palette.border,
              },
            ]}
          >
            <View style={styles.postcardTop}>
              <View style={[styles.brandPill, { backgroundColor: palette.chipBg }]}>
                <Text style={{ fontSize: 11, fontWeight: "700", color: palette.accent }}>
                  모름도 괜찮아 · ...
                </Text>
              </View>
              <Text style={{ fontSize: 11, color: palette.sub }}>
                {new Date().toLocaleDateString("ko-KR")}
              </Text>
            </View>

            <Text style={[styles.postcardTitle, { color: palette.ink }]}>
              {previewTitle}
            </Text>
            <Text style={[styles.postcardSub, { color: palette.sub }]}>
              고른 답을 그대로 옮긴 거예요. 언제든 바뀔 수 있어요.
            </Text>

            {previewSections.length === 0 ? (
              <Text
                style={{
                  fontSize: 14,
                  color: palette.sub,
                  textAlign: "center",
                  paddingVertical: 20,
                }}
              >
                먼저 &apos;나 알아보기&apos; 질문에 답하면 카드에 문장이 담겨요.
              </Text>
            ) : (
              <View style={styles.postcardSections}>
                {previewSections.map((sec) => (
                  <View key={sec.name} style={styles.postcardSection}>
                    <Text
                      style={[
                        styles.postcardSecTitle,
                        { color: palette.accent },
                      ]}
                    >
                      {sec.name}
                    </Text>
                    {sec.lines.map((line, i) => (
                      <Text
                        key={i}
                        style={[styles.postcardLine, { color: palette.ink }]}
                      >
                        · {line}
                      </Text>
                    ))}
                  </View>
                ))}
              </View>
            )}

            {savedCode && !viewedCard ? (
              <View style={[styles.codeBadge, { backgroundColor: palette.chipBg }]}>
                <Text style={{ fontSize: 12, fontWeight: "700", color: palette.accent }}>
                  카드 코드: {savedCode}
                </Text>
              </View>
            ) : null}
          </Animated.View>

          {!viewedCard && availableSections.length > 0 ? (
            <>
              {/* Paper Theme Picker */}
              <View
                style={[
                  styles.controlCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.label, { color: colors.foreground }]}>
                  종이 분위기
                </Text>
                <View style={styles.themeGrid}>
                  {(Object.keys(CARD_THEMES) as ShareCardThemeId[]).map((id) => {
                    const t = CARD_THEMES[id];
                    const active = themeId === id;
                    return (
                      <Pressable
                        key={id}
                        onPress={() => setThemeId(id)}
                        style={[
                          styles.themeOption,
                          {
                            backgroundColor: t.bg,
                            borderColor: active ? colors.primary : t.border,
                            borderWidth: active ? 2 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: "700",
                            color: t.ink,
                          }}
                        >
                          {t.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.label, { color: colors.foreground, marginTop: 6 }]}>
                  카드 제목
                </Text>
                <TextInput
                  value={cardTitle}
                  onChangeText={setCardTitle}
                  maxLength={40}
                  placeholder="요즘의 나 설명서"
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.foreground,
                    },
                  ]}
                />

                <Text style={[styles.label, { color: colors.foreground, marginTop: 6 }]}>
                  담을 칸 고르기
                </Text>
                <View style={styles.chipWrap}>
                  {availableSections.map((sec) => {
                    const on = selectedNames.includes(sec.name);
                    return (
                      <Pressable
                        key={sec.name}
                        onPress={() => toggleSection(sec.name)}
                        style={[
                          styles.secChip,
                          {
                            backgroundColor: on
                              ? colors.primary
                              : colors.background,
                            borderColor: on ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: "600",
                            color: on ? "#FFFFFF" : colors.foreground,
                          }}
                        >
                          {sec.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Share & Save Actions */}
              <View style={{ gap: 10 }}>
                <TactileButton
                  title="문장 공유하기"
                  variant="primary"
                  onPress={async () => {
                    const text = formatAboutPlainText(data, selectedNames);
                    const ok = await shareText(text, cardTitle);
                    setToastMsg(
                      ok
                        ? "나눌 준비가 되었어요."
                        : "공유하지 못했어요. 글 복사를 이용해 보세요.",
                    );
                  }}
                />
                <View style={styles.rowBtns}>
                  <TactileButton
                    title="글 복사"
                    variant="surface"
                    minHeight={48}
                    style={{ flex: 1 }}
                    onPress={async () => {
                      const ok = await copyToClipboard(
                        formatAboutPlainText(data, selectedNames),
                      );
                      setToastMsg(ok ? "설명서 글을 복사했어요." : "복사하지 못했어요.");
                    }}
                  />
                  <TactileButton
                    title={
                      createCardMut.isPending ? "저장 중…" : "서버에 코드 저장"
                    }
                    variant="soft"
                    minHeight={48}
                    style={{ flex: 1 }}
                    disabled={createCardMut.isPending}
                    onPress={handleSaveToServer}
                  />
                </View>
              </View>
            </>
          ) : null}

          {/* Lookup a Share Card by Code */}
          <View
            style={[
              styles.controlCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.label, { color: colors.foreground }]}>
              코드로 공유 카드 보기
            </Text>
            <View style={styles.rowBtns}>
              <TextInput
                value={lookupCode}
                onChangeText={setLookupCode}
                autoCapitalize="characters"
                placeholder="8자리 카드 코드"
                placeholderTextColor={colors.muted}
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.foreground,
                  },
                ]}
              />
              <TactileButton
                title="열기"
                variant="soft"
                minHeight={46}
                onPress={handleLookupCode}
              />
            </View>

            {savedCardsQuery.data && savedCardsQuery.data.length > 0 ? (
              <View style={{ gap: 6, marginTop: 6 }}>
                <Text style={{ fontSize: 12, color: colors.muted }}>
                  내가 저장한 공유 카드
                </Text>
                {savedCardsQuery.data.slice(0, 5).map((c) => (
                  <Pressable
                    key={c.shareCode}
                    onPress={() => setViewedCard(c)}
                    style={[
                      styles.savedRow,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "600",
                        color: colors.foreground,
                      }}
                    >
                      {c.title}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "700",
                        color: colors.primary,
                      }}
                    >
                      {c.shareCode}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>

      <UndoToast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 6,
  },
  topTitle: {
    fontSize: 15,
    fontWeight: "700",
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
    gap: 16,
  },
  postcard: {
    borderRadius: 24,
    borderWidth: 1.5,
    padding: 22,
    gap: 12,
    shadowColor: "#2A1F4D",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  postcardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brandPill: {
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  postcardTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginTop: 4,
  },
  postcardSub: {
    fontSize: 12,
    lineHeight: 18,
  },
  postcardSections: {
    gap: 14,
    marginTop: 6,
  },
  postcardSection: {
    gap: 5,
  },
  postcardSecTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  postcardLine: {
    fontSize: 14,
    lineHeight: 22,
  },
  codeBadge: {
    alignSelf: "flex-start",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 6,
  },
  controlCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
  },
  themeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  themeOption: {
    width: "48.3%",
    flexGrow: 1,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  secChip: {
    borderRadius: 99,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  rowBtns: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  savedRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
