import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { PicIllustration } from "@/components/moreum/PicIllustration";
import { TactileButton } from "@/components/moreum/TactileButton";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useMoreum } from "@/lib/moreum-store";
import { pickRandom, PICS, type PicChoice, type PicEntry } from "@/shared/moreum";

export default function PicturesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ resume?: string }>();
  const colors = useColors();
  const { data, draft, commitDraft, saveDraft, clearDraft, savePicRound } =
    useMoreum();

  const initializedRef = useRef(false);
  const [keys, setKeys] = useState<string[]>([]);
  const [k, setK] = useState(0);
  const [got, setGot] = useState<PicEntry[]>([]);
  const [round, setRound] = useState(() => Date.now());
  const [done, setDone] = useState(false);

  const startFresh = () => {
    commitDraft();
    const seenIds = data.pics.map((x) => x.id);
    const chosen = pickRandom(Object.keys(PICS), 24)
      .sort(
        (a, b) =>
          seenIds.filter((x) => x === a).length -
          seenIds.filter((x) => x === b).length,
      )
      .slice(0, 12);
    setKeys(chosen);
    setK(0);
    setGot([]);
    setRound(Date.now());
    setDone(false);
  };

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    if (params.resume === "1" && draft && draft.kind === "p") {
      setKeys(draft.keys);
      setK(draft.k);
      setGot(draft.got);
      setRound(draft.round);
      return;
    }
    startFresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentId = keys[k];
  const pairOrder = useMemo<[0 | 1, 0 | 1]>(() => {
    return Math.random() < 0.5 ? [0, 1] : [1, 0];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, currentId]);

  const finishRound = (finalList: PicEntry[]) => {
    clearDraft();
    if (finalList.length > 0) {
      savePicRound(finalList);
    }
    setDone(true);
  };

  const handlePick = (choice: PicChoice) => {
    if (!currentId) return;
    const nextGot: PicEntry[] = [
      ...got,
      { t: new Date().toISOString(), r: round, id: currentId, a: choice },
    ];
    setGot(nextGot);
    if (k + 1 >= keys.length) {
      finishRound(nextGot);
    } else {
      saveDraft({
        kind: "p",
        at: Date.now(),
        keys,
        k: k + 1,
        got: nextGot,
        round,
      });
      setK(k + 1);
    }
  };

  const pickedImages = got.filter(
    (x): x is PicEntry & { a: 0 | 1 } => typeof x.a === "number",
  );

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
        {!done && keys.length > 0 ? (
          <Text style={{ fontSize: 13, color: colors.muted, fontWeight: "600" }}>
            {k + 1} / {keys.length}
          </Text>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {!done && currentId && PICS[currentId] ? (
            <Animated.View
              key={`pic-${k}`}
              entering={FadeInDown.duration(240)}
              style={styles.stage}
            >
              <Text style={[styles.sub, { color: colors.muted }]}>
                언제든 그만해도 지금까지 누른 것은 남아요
              </Text>
              <Text style={[styles.title, { color: colors.foreground }]}>
                눈이 가는 쪽
              </Text>

              <View style={styles.picGrid}>
                {pairOrder.map((side) => (
                  <TactileButton
                    key={`${currentId}-${side}`}
                    variant="surface"
                    style={styles.picBtn}
                    onPress={() => handlePick(side)}
                  >
                    <View style={styles.picInner}>
                      <PicIllustration id={currentId} index={side} />
                      <Text
                        style={[styles.picLabel, { color: colors.foreground }]}
                      >
                        {PICS[currentId][side].label}
                      </Text>
                    </View>
                  </TactileButton>
                ))}
              </View>

              <View style={styles.neutralRow}>
                <TactileButton
                  title="둘 다"
                  minHeight={52}
                  style={{ flex: 1 }}
                  onPress={() => handlePick("both")}
                />
                <TactileButton
                  title="둘 다 아니"
                  minHeight={52}
                  style={{ flex: 1 }}
                  onPress={() => handlePick("none")}
                />
              </View>
              <TactileButton
                title="모르겠어"
                variant="soft"
                minHeight={52}
                onPress={() => handlePick("unk")}
              />
              <TactileButton
                title="그만하기"
                variant="ghost"
                onPress={() =>
                  got.length > 0 ? finishRound(got) : router.replace("/(tabs)")
                }
              />
            </Animated.View>
          ) : (
            <Animated.View entering={FadeInDown.duration(300)} style={styles.stage}>
              <Text style={[styles.title, { color: colors.foreground }]}>
                오늘 눌러 본 것
              </Text>
              {pickedImages.length > 0 ? (
                <View style={styles.galleryGrid}>
                  {pickedImages.map((item, idx) => (
                    <View
                      key={`${item.id}-${idx}`}
                      style={[
                        styles.galleryItem,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <PicIllustration id={item.id} index={item.a} />
                      <Text
                        style={[styles.picLabel, { color: colors.foreground }]}
                      >
                        {PICS[item.id][item.a].label}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={[styles.sub, { color: colors.muted }]}>
                  이번에는 고른 그림이 없어요. 그것도 괜찮아요.
                </Text>
              )}

              <View style={{ gap: 10, marginTop: 8 }}>
                <TactileButton
                  title="한 번 더"
                  variant="primary"
                  onPress={startFresh}
                />
                <TactileButton
                  title="처음으로"
                  variant="surface"
                  onPress={() => router.replace("/(tabs)")}
                />
              </View>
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
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 40,
  },
  container: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  stage: {
    gap: 14,
  },
  sub: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
  },
  title: {
    fontSize: 25,
    fontWeight: "700",
    textAlign: "center",
    marginVertical: 6,
  },
  picGrid: {
    flexDirection: "row",
    gap: 12,
  },
  picBtn: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  picInner: {
    width: "100%",
    alignItems: "center",
    gap: 8,
  },
  picLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  neutralRow: {
    flexDirection: "row",
    gap: 10,
  },
  galleryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  galleryItem: {
    width: "48%",
    flexGrow: 1,
    borderRadius: 18,
    borderWidth: 1,
    padding: 10,
    alignItems: "center",
    gap: 8,
  },
});
