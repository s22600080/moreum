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

import { PicIllustration } from "@/components/moreum/PicIllustration";
import { TactileButton } from "@/components/moreum/TactileButton";
import { UndoToast } from "@/components/moreum/UndoToast";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useMoreum } from "@/lib/moreum-store";
import {
  buildHistoryItems,
  computeNotices,
  computeTally,
  formatCountLine,
  hasAnyRecords,
  KNOW_OPTIONS,
  type HistoryItem,
} from "@/shared/moreum";

type ArchiveTab = "summary" | "timeline" | "story";
type HistoryFilter = "all" | "log" | "pics" | "now";

function AccordionCard({
  title,
  note,
  items,
}: {
  title: string;
  note?: string;
  items: string[];
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  if (!items.length) return null;

  return (
    <View
      style={[
        styles.accordion,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Pressable
        onPress={() => setOpen((v) => !v)}
        style={styles.accordionHeader}
      >
        <Text style={[styles.accordionTitle, { color: colors.foreground }]}>
          {title} ({items.length})
        </Text>
        <IconSymbol
          name={open ? "chevron.up" : "chevron.down"}
          size={20}
          color={colors.muted}
        />
      </Pressable>
      {open ? (
        <View style={styles.accordionBody}>
          {note ? (
            <Text style={[styles.accordionNote, { color: colors.muted }]}>
              {note}
            </Text>
          ) : null}
          {items.slice(0, 60).map((line, i) => (
            <View
              key={`${i}-${line.slice(0, 20)}`}
              style={[
                styles.accordionItem,
                { backgroundColor: colors.background },
              ]}
            >
              <Text style={[styles.accordionItemText, { color: colors.foreground }]}>
                {line}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export default function ArchiveScreen() {
  const router = useRouter();
  const colors = useColors();
  const scheme = useColorScheme();
  const {
    data,
    setNoted,
    saveSelfCheck,
    deleteHistoryItem,
    undoDeleteHistoryItem,
  } = useMoreum();

  const [tab, setTab] = useState<ArchiveTab>("summary");
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [visibleCount, setVisibleCount] = useState(20);
  const [armedDeleteKey, setArmedDeleteKey] = useState<string | null>(null);
  const [deletedItem, setDeletedItem] = useState<HistoryItem | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const softBg = scheme === "dark" ? "#2A253A" : "#ECE7F6";

  const hasRecords = useMemo(() => hasAnyRecords(data), [data]);
  const countText = useMemo(() => formatCountLine(data), [data]);
  const noticeList = useMemo(() => computeNotices(data).slice(0, 6), [data]);
  const tally = useMemo(() => computeTally(data), [data]);
  const historyAll = useMemo(() => buildHistoryItems(data), [data]);
  const storyEntries = useMemo(
    () => data.log.filter((e) => e.story),
    [data.log],
  );

  const filteredHistory = useMemo(() => {
    if (filter === "all") return historyAll;
    return historyAll.filter((it) => it.kind === filter);
  }, [historyAll, filter]);

  const handleConfirmDelete = (item: HistoryItem) => {
    deleteHistoryItem(item);
    setArmedDeleteKey(null);
    setDeletedItem(item);
    setToastMsg("기록 하나를 지웠어요.");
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
              기록함
            </Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {hasRecords
                ? countText
                : "아직 남긴 기록이 없어요. 한 번 눌러 보면 여기에 차곡차곡 쌓여요."}
            </Text>
          </View>

          {/* Segmented Tabs */}
          <View
            style={[
              styles.segmentBar,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {(
              [
                ["summary", "모아 보기"],
                ["timeline", `타임라인 (${historyAll.length})`],
                ["story", `몇 줄 (${storyEntries.length})`],
              ] as const
            ).map(([key, label]) => {
              const active = tab === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setTab(key)}
                  style={[
                    styles.segmentBtn,
                    active && { backgroundColor: softBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color: active ? colors.primary : colors.muted,
                        fontWeight: active ? "700" : "500",
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {!hasRecords ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                천천히 시작해도 괜찮아요.
              </Text>
              <Text style={[styles.emptyDesc, { color: colors.muted }]}>
                질문이나 그림을 누를 때마다 이곳에 날짜별로 정리되고, 여러 날에
                걸쳐 겹치는 흐름이 생기면 조심스럽게 알려 드려요.
              </Text>
              <TactileButton
                title="오늘 질문 보러 가기"
                variant="primary"
                style={{ width: "100%" }}
                onPress={() => router.push("/(tabs)")}
              />
            </View>
          ) : tab === "summary" ? (
            <View style={styles.sectionGap}>
              {/* Statistically Humble Notices */}
              {noticeList.length > 0 ? (
                <View style={styles.sectionGap}>
                  <Text style={[styles.sectionKicker, { color: colors.muted }]}>
                    눈에 띄는 점 · 틀릴 수 있어요. 본인이 제일 잘 알아요.
                  </Text>
                  {noticeList.map((notice, idx) => (
                    <Animated.View
                      key={notice.id}
                      entering={FadeInDown.delay(idx * 40).duration(280)}
                      style={[
                        styles.noticeCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[styles.noticeSee, { color: colors.foreground }]}
                      >
                        {notice.see}
                      </Text>
                      <Text
                        style={[styles.noticeFrom, { color: colors.muted }]}
                      >
                        {notice.from}
                      </Text>
                      <View style={styles.markRow}>
                        {["맞아", "아닌 것 같아", "모르겠어"].map((mark) => {
                          const selected = data.noted[notice.id] === mark;
                          return (
                            <Pressable
                              key={mark}
                              onPress={() => setNoted(notice.id, mark)}
                              style={[
                                styles.markChip,
                                {
                                  backgroundColor: selected
                                    ? softBg
                                    : colors.background,
                                  borderColor: selected
                                    ? colors.primary
                                    : colors.border,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.markChipText,
                                  {
                                    color: selected
                                      ? colors.primary
                                      : colors.foreground,
                                    fontWeight: selected ? "700" : "500",
                                  },
                                ]}
                              >
                                {mark}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </Animated.View>
                  ))}
                </View>
              ) : (
                <View
                  style={[
                    styles.quietInfo,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.quietInfoTitle, { color: colors.foreground }]}>
                    아직 눈에 띄는 점은 말하지 않아요
                  </Text>
                  <Text style={[styles.quietInfoDesc, { color: colors.muted }]}>
                    서로 다른 3일 이상에 걸쳐 관련된 답이 4개 이상 겹치고, 우연히
                    나올 확률이 0.5% 이하일 때만 조심스럽게 보여 드려요.
                  </Text>
                </View>
              )}

              {/* Folded Tally Sections */}
              <AccordionCard
                title="같은 답을 다시 고른 것"
                note="누른 횟수예요. 아무렇게나 눌러도 겹칠 수 있어요."
                items={tally.same}
              />
              <AccordionCard
                title="때에 따라 달랐던 것"
                note="달라도 괜찮아요."
                items={tally.changed}
              />
              <AccordionCard
                title="지금 보이는 것에서 자주 누른 것"
                items={tally.often}
              />
              <AccordionCard
                title="아직 답하지 못한 것"
                note="못 한 게 아니라 아직인 거예요."
                items={tally.unknown}
              />

              {/* Self-perception periodic check-in */}
              <View
                style={[
                  styles.selfCheckCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.selfCheckTitle, { color: colors.foreground }]}>
                  전과 비교하면, 나를 어떻게 느껴요?
                </Text>
                <Text style={[styles.selfCheckSub, { color: colors.muted }]}>
                  2주에 한 번쯤 눌러 봐도 돼요.
                </Text>
                <View style={styles.selfCheckGrid}>
                  {KNOW_OPTIONS.map((opt) => (
                    <TactileButton
                      key={opt}
                      title={opt}
                      minHeight={46}
                      style={{ width: "48%", flexGrow: 1 }}
                      onPress={() => {
                        saveSelfCheck(opt);
                        setDeletedItem(null);
                        setToastMsg(`'${opt}'로 남겼어요.`);
                      }}
                    />
                  ))}
                </View>
                {data.self.length > 0 ? (
                  <View style={styles.selfHistory}>
                    {data.self.slice(0, 6).map((s) => (
                      <Text
                        key={s.t}
                        style={[styles.selfHistoryRow, { color: colors.muted }]}
                      >
                        {s.d} · {s.v}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </View>
            </View>
          ) : tab === "timeline" ? (
            <View style={styles.sectionGap}>
              {/* Filter pills */}
              <View style={styles.filterRow}>
                {(
                  [
                    ["all", "전체"],
                    ["log", "질문·글"],
                    ["pics", "그림"],
                    ["now", "지금 여기"],
                  ] as const
                ).map(([key, label]) => {
                  const active = filter === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => {
                        setFilter(key);
                        setVisibleCount(20);
                      }}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: active ? colors.primary : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: "600",
                          color: active
                            ? scheme === "dark"
                              ? "#17131F"
                              : "#FFFFFF"
                            : colors.muted,
                        }}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {filteredHistory.length === 0 ? (
                <Text style={[styles.emptySmall, { color: colors.muted }]}>
                  이 종류의 기록은 아직 없어요.
                </Text>
              ) : (
                filteredHistory.slice(0, visibleCount).map((item) => {
                  const armed = armedDeleteKey === item.key;
                  return (
                    <View
                      key={item.key}
                      style={[
                        styles.historyCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <View style={styles.historyMeta}>
                        <Text style={[styles.historyDate, { color: colors.primary }]}>
                          {item.day}
                        </Text>
                        <Text style={[styles.historyKind, { color: colors.muted }]}>
                          {item.kind === "pics"
                            ? "그림"
                            : item.kind === "now"
                              ? "지금 여기"
                              : item.isStory
                                ? "몇 줄 적기"
                                : "질문"}
                        </Text>
                      </View>

                      {item.kind === "log" && item.ctx ? (
                        <View style={styles.ctxRow}>
                          {Object.values(item.ctx).map((val) => (
                            <View
                              key={val}
                              style={[styles.ctxPill, { backgroundColor: softBg }]}
                            >
                              <Text
                                style={[styles.ctxText, { color: colors.primary }]}
                              >
                                {val}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}

                      {item.kind === "pics" ? (
                        <View style={styles.picThumbGrid}>
                          {item.list
                            .filter((p): p is typeof p & { a: 0 | 1 } => typeof p.a === "number")
                            .slice(0, 6)
                            .map((p, idx) => (
                              <PicIllustration
                                key={`${p.id}-${idx}`}
                                id={p.id}
                                index={p.a}
                                width={64}
                                height={48}
                                borderRadius={8}
                              />
                            ))}
                        </View>
                      ) : null}

                      <View style={{ gap: 5 }}>
                        {item.lines.slice(0, 12).map((line, i) => (
                          <Text
                            key={i}
                            style={[styles.historyLine, { color: colors.foreground }]}
                          >
                            {line}
                          </Text>
                        ))}
                        {item.lines.length > 12 ? (
                          <Text style={{ fontSize: 12, color: colors.muted }}>
                            외 {item.lines.length - 12}개
                          </Text>
                        ) : null}
                      </View>

                      <View style={styles.deleteRow}>
                        {armed ? (
                          <>
                            <Pressable
                              onPress={() => handleConfirmDelete(item)}
                              style={[
                                styles.deleteChip,
                                { backgroundColor: colors.error },
                              ]}
                            >
                              <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>
                                정말 지우기
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => setArmedDeleteKey(null)}
                              style={[
                                styles.deleteChip,
                                {
                                  backgroundColor: colors.background,
                                  borderColor: colors.border,
                                  borderWidth: 1,
                                },
                              ]}
                            >
                              <Text style={{ color: colors.muted, fontSize: 12 }}>
                                그대로 두기
                              </Text>
                            </Pressable>
                          </>
                        ) : (
                          <Pressable
                            onPress={() => setArmedDeleteKey(item.key)}
                            style={styles.deleteLink}
                          >
                            <IconSymbol
                              name="trash"
                              size={14}
                              color={colors.muted}
                            />
                            <Text style={{ fontSize: 12, color: colors.muted }}>
                              이것 지우기
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  );
                })
              )}

              {filteredHistory.length > visibleCount ? (
                <TactileButton
                  title="더 보기"
                  variant="surface"
                  onPress={() => setVisibleCount((c) => c + 20)}
                />
              ) : null}
            </View>
          ) : (
            /* Story Timeline ("날짜를 따라 본 나") */
            <View style={styles.sectionGap}>
              {storyEntries.length === 0 ? (
                <View
                  style={[
                    styles.emptyCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                    아직 몇 줄 적은 것이 없어요.
                  </Text>
                  <Text style={[styles.emptyDesc, { color: colors.muted }]}>
                    지난 기억, 지금의 나, 곧 해볼 작은 것을 한 줄씩 남겨 보세요.
                  </Text>
                  <TactileButton
                    title="몇 줄 적으러 가기"
                    variant="primary"
                    style={{ width: "100%" }}
                    onPress={() => router.push("/story")}
                  />
                </View>
              ) : (
                <>
                  {storyEntries.map((entry) => (
                    <View
                      key={entry.id}
                      style={[
                        styles.storyCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.historyDate, { color: colors.primary }]}>
                        {entry.d}
                      </Text>
                      {entry.ans.map((row, idx) => (
                        <View key={idx} style={{ gap: 2 }}>
                          <Text style={[styles.storyQ, { color: colors.muted }]}>
                            {row.q}
                          </Text>
                          <Text
                            style={[styles.storyA, { color: colors.foreground }]}
                          >
                            {row.a}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ))}
                  <TactileButton
                    title="오늘의 몇 줄 더 적기"
                    variant="soft"
                    onPress={() => router.push("/story")}
                  />
                </>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <UndoToast
        message={toastMsg}
        actionLabel={deletedItem ? "되돌리기" : undefined}
        onAction={
          deletedItem
            ? () => {
                undoDeleteHistoryItem(deletedItem);
                setDeletedItem(null);
              }
            : undefined
        }
        onDismiss={() => setToastMsg(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 44,
  },
  container: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    gap: 14,
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
  },
  segmentBar: {
    flexDirection: "row",
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
  },
  segmentText: {
    fontSize: 13,
  },
  sectionGap: {
    gap: 12,
  },
  sectionKicker: {
    fontSize: 13,
    lineHeight: 19,
    marginLeft: 2,
  },
  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyDesc: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  emptySmall: {
    textAlign: "center",
    fontSize: 14,
    paddingVertical: 24,
  },
  noticeCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  noticeSee: {
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 23,
  },
  noticeFrom: {
    fontSize: 13,
    lineHeight: 20,
  },
  markRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 6,
    flexWrap: "wrap",
  },
  markChip: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  markChipText: {
    fontSize: 13,
  },
  quietInfo: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 6,
  },
  quietInfoTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  quietInfoDesc: {
    fontSize: 13,
    lineHeight: 20,
  },
  accordion: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
  },
  accordionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  accordionTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  accordionBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 8,
  },
  accordionNote: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 2,
  },
  accordionItem: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  accordionItemText: {
    fontSize: 14,
    lineHeight: 20,
  },
  selfCheckCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  selfCheckTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  selfCheckSub: {
    fontSize: 13,
  },
  selfCheckGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  selfHistory: {
    marginTop: 8,
    gap: 4,
  },
  selfHistoryRow: {
    fontSize: 13,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  filterPill: {
    borderRadius: 99,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  historyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  historyMeta: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  historyDate: {
    fontSize: 13,
    fontWeight: "700",
  },
  historyKind: {
    fontSize: 12,
  },
  ctxRow: {
    flexDirection: "row",
    gap: 6,
    flexWrap: "wrap",
  },
  ctxPill: {
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ctxText: {
    fontSize: 12,
    fontWeight: "600",
  },
  picThumbGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  historyLine: {
    fontSize: 14,
    lineHeight: 21,
  },
  deleteRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  deleteLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
  },
  deleteChip: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  storyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  storyQ: {
    fontSize: 12,
    fontWeight: "600",
  },
  storyA: {
    fontSize: 15,
    lineHeight: 22,
  },
});
