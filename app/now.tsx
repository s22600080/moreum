import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { TactileButton } from "@/components/moreum/TactileButton";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useMoreum } from "@/lib/moreum-store";
import { NOW_ITEMS } from "@/shared/moreum";

export default function NowScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ resume?: string }>();
  const colors = useColors();
  const { data, draft, commitDraft, saveDraft, clearDraft, saveNowEntry } =
    useMoreum();

  const initializedRef = useRef(false);
  const [keys, setKeys] = useState<string[]>(() => Object.keys(NOW_ITEMS));
  const [k, setK] = useState(0);
  const [got, setGot] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    if (params.resume === "1" && draft && draft.kind === "n") {
      setKeys(draft.keys);
      setK(draft.k);
      setGot(draft.got);
      return;
    }
    commitDraft();
  }, [commitDraft, draft, params.resume]);

  const finish = (vals: string[]) => {
    clearDraft();
    if (!vals.length) {
      router.replace("/(tabs)");
      return;
    }
    saveNowEntry(vals);
    setDone(true);
  };

  const handlePick = (val?: string) => {
    const nextGot = val ? [...got, val] : got;
    setGot(nextGot);
    if (k + 1 >= keys.length) {
      finish(nextGot);
    } else {
      if (nextGot.length) {
        saveDraft({
          kind: "n",
          at: Date.now(),
          keys,
          k: k + 1,
          got: nextGot,
        });
      }
      setK(k + 1);
    }
  };

  const topOften = useMemo(() => {
    const counts = new Map<string, number>();
    data.now.forEach((r) =>
      r.v.forEach((item) => counts.set(item, (counts.get(item) || 0) + 1)),
    );
    return [...counts.entries()]
      .filter(([, c]) => c > 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [data.now]);

  const currentKey = keys[k];
  const currentDef = currentKey ? NOW_ITEMS[currentKey] : null;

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
        {!done ? (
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
          {!done && currentDef ? (
            <Animated.View
              key={`now-${k}`}
              entering={FadeInDown.duration(220)}
              style={styles.stage}
            >
              <Text style={[styles.sub, { color: colors.muted }]}>
                언제든 그만해도 지금까지 누른 것은 남아요
              </Text>
              <Text style={[styles.title, { color: colors.foreground }]}>
                {currentDef[0]}
              </Text>

              <View style={styles.grid}>
                {currentDef[1].map((opt) => (
                  <TactileButton
                    key={opt}
                    title={opt}
                    minHeight={72}
                    style={{
                      width: currentDef[1].length > 2 ? "48.3%" : "100%",
                      flexGrow: 1,
                    }}
                    onPress={() => handlePick(opt)}
                  />
                ))}
              </View>

              <View style={styles.footerRow}>
                <TactileButton
                  title="넘기기"
                  variant="ghost"
                  onPress={() => handlePick()}
                />
                <TactileButton
                  title="그만하기"
                  variant="ghost"
                  onPress={() => finish(got)}
                />
              </View>
            </Animated.View>
          ) : (
            <Animated.View entering={FadeInDown.duration(280)} style={styles.stage}>
              <Text style={[styles.title, { color: colors.foreground }]}>
                남겼어요.
              </Text>
              <Text style={[styles.sub, { color: colors.muted }]}>
                지금까지 {data.now.length}번 남겼어요.
              </Text>

              {data.now.length >= 3 && topOften.length > 0 ? (
                <View style={{ gap: 8 }}>
                  <Text style={[styles.sub, { color: colors.primary, fontWeight: "700" }]}>
                    자주 남긴 것
                  </Text>
                  {topOften.map(([label, cnt]) => (
                    <View
                      key={label}
                      style={[
                        styles.rowCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 15, color: colors.foreground }}>
                        {label} · {cnt}번
                      </Text>
                    </View>
                  ))}
                  <Text style={[styles.sub, { color: colors.muted }]}>
                    눌러서 남긴 것을 센 것뿐이에요. 좋아하는 것이나 성격을 뜻하지는
                    않아요.
                  </Text>
                </View>
              ) : (
                <Text style={[styles.sub, { color: colors.muted }]}>
                  몇 번 쌓이면 자주 남긴 것이 보여요. 매일 하지 않아도 돼요.
                </Text>
              )}

              <TactileButton
                title="처음으로"
                variant="primary"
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
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 12,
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
  sub: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
  },
  title: {
    fontSize: 25,
    fontWeight: "700",
    textAlign: "center",
    marginVertical: 6,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 20,
  },
  rowCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    alignItems: "center",
  },
});
