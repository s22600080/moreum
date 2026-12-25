import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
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
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

import { CrisisLinesCard } from "@/components/moreum/CrisisLinesCard";
import { TactileButton } from "@/components/moreum/TactileButton";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useMoreum } from "@/lib/moreum-store";
import {
  ALL_QUESTIONS,
  buildAboutMe,
  buildAboutSteps,
  CONTEXT_OPTIONS,
  EASY_TRY,
  getQuestionGroup,
  isBlankAnswer,
  isRiskyText,
  NEED_OPTIONS,
  pickRandom,
  QUESTION_GROUPS,
  TRY_EXPERIMENTS,
  WRITE_QUESTIONS,
  type AnswerItem,
  type LogEntry,
  type QuestionStep,
} from "@/shared/moreum";

type Mode = "about" | "questions" | "foggy";
type Phase =
  | "ask"
  | "stuck"
  | "tryIt"
  | "words"
  | "rest"
  | "care"
  | "finish"
  | "stopped"
  | "result";

function buildSessionSteps(
  mode: Mode,
  seen: string[],
  odd: string[],
  log: LogEntry[],
): QuestionStep[] {
  if (mode === "about") {
    return buildAboutSteps({ log, odd });
  }
  const seenSet = new Set(seen);
  const oddSet = new Set(odd);
  const pickUnseenFirst = (
    list: typeof ALL_QUESTIONS,
    count: number,
  ): typeof ALL_QUESTIONS => {
    const clean = list.filter((q) => !oddSet.has(q.q));
    return [
      ...pickRandom(
        clean.filter((q) => !seenSet.has(q.q)),
        count,
      ),
      ...pickRandom(
        clean.filter((q) => seenSet.has(q.q)),
        count,
      ),
    ].slice(0, count);
  };

  if (mode === "foggy") {
    return pickUnseenFirst(
      ALL_QUESTIONS.filter((q) => q.group === "지금 여기" || q.group === "몸"),
      5,
    ).map((q) => ({ t: "c", q: q.q, o: q.options }));
  }

  const groupNames = pickRandom(
    Object.keys(QUESTION_GROUPS).filter((g) => g !== "지금 여기"),
    14,
  );
  const steps: QuestionStep[] = groupNames
    .map((g) => {
      const picked = pickUnseenFirst(
        ALL_QUESTIONS.filter((q) => q.group === g),
        1,
      )[0];
      return picked ? ({ t: "c", q: picked.q, o: picked.options } as QuestionStep) : null;
    })
    .filter((s): s is QuestionStep => Boolean(s));

  const writes = pickRandom(WRITE_QUESTIONS, 2);
  steps.splice(3, 0, { t: "w", q: writes[0] });
  steps.push(
    {
      t: "n",
      q: "지금 나에게 필요해 보이는 것을 두 개까지 골라요",
      o: NEED_OPTIONS,
    },
    { t: "w", q: writes[1] },
  );
  return steps;
}

export default function SessionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; resume?: string }>();
  const colors = useColors();
  const scheme = useColorScheme();
  const {
    data,
    draft,
    commitDraft,
    saveDraft,
    clearDraft,
    saveLogEntry,
    updateLatestLogContext,
    markSeenQuestion,
    markOddQuestion,
  } = useMoreum();

  const initialMode: Mode =
    params.mode === "questions" || params.mode === "foggy"
      ? params.mode
      : "about";

  const initializedRef = useRef(false);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [steps, setSteps] = useState<QuestionStep[]>([]);
  const [idx, setIdx] = useState(0);
  const [ans, setAns] = useState<AnswerItem[]>([]);
  const [marks, setMarks] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>("ask");
  const [lately, setLately] = useState(false);
  const [needSelected, setNeedSelected] = useState<string[]>([]);
  const [writeText, setWriteText] = useState("");
  const [tryPrompt, setTryPrompt] = useState("");
  const [savedEntry, setSavedEntry] = useState<LogEntry | null>(null);
  const [showRawAnswers, setShowRawAnswers] = useState(false);

  const softBg = scheme === "dark" ? "#2A253A" : "#ECE7F6";

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    if (params.resume === "1" && draft && draft.kind === "q") {
      setMode(draft.mode || "about");
      setSteps(draft.steps);
      setIdx(draft.n);
      setAns(draft.ans);
      setMarks(draft.marks);
      setWriteText(draft.text || "");
      return;
    }

    commitDraft();
    const built = buildSessionSteps(initialMode, data.seen, data.odd, data.log);
    setMode(initialMode);
    setSteps(built);
    setIdx(0);
    setAns([]);
    setMarks([]);
  }, [commitDraft, data.log, data.odd, data.seen, draft, initialMode, params.resume]);

  const currentStep = steps[idx];

  // Record seen question and auto-save draft
  useEffect(() => {
    if (phase !== "ask" || !currentStep) return;
    if (currentStep.t === "c") {
      markSeenQuestion(currentStep.q);
    }
    if (ans.length > 0 || writeText.trim().length > 0) {
      saveDraft({
        kind: "q",
        at: Date.now(),
        mode,
        steps,
        n: idx,
        ans,
        marks,
        ...(writeText.trim() ? { text: writeText } : {}),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, phase, ans.length]);

  const advance = (
    question: string,
    answer: string,
    why?: string,
    extra?: AnswerItem,
    isLately?: boolean,
  ) => {
    const nextMarks = [...marks, ans.length];
    const nextAns = [...ans];
    if (extra) nextAns.push(extra);
    const entry: AnswerItem = why ? { q: question, a: answer, why } : { q: question, a: answer };
    if (isLately) entry.lately = true;
    nextAns.push(entry);

    setMarks(nextMarks);
    setAns(nextAns);
    setLately(false);
    setNeedSelected([]);
    setWriteText("");

    if (idx + 1 >= steps.length) {
      setIdx(idx + 1);
      setPhase("finish");
    } else {
      setIdx(idx + 1);
      setPhase("ask");
    }
  };

  const handleBack = () => {
    if (idx === 0 || marks.length === 0) return;
    const prevMark = marks[marks.length - 1];
    setMarks(marks.slice(0, -1));
    setAns(ans.slice(0, prevMark));
    setIdx(idx - 1);
    setLately(false);
    setNeedSelected([]);
    setWriteText("");
    setPhase("ask");
  };

  const openTryIt = () => {
    if (!currentStep) return;
    const group = getQuestionGroup(currentStep.q);
    const suggested =
      (group && EASY_TRY[group]) || pickRandom(TRY_EXPERIMENTS, 1)[0];
    setTryPrompt(suggested);
    setPhase("tryIt");
  };

  const persistAndShowResult = () => {
    const saved = saveLogEntry({ ans, kind: mode });
    setSavedEntry(saved);
    setPhase("result");
  };

  const persistAndStop = () => {
    if (ans.length > 0) {
      saveLogEntry({ ans, kind: mode });
    } else {
      clearDraft();
    }
    setPhase("stopped");
  };

  const latestFromStore = useMemo(() => {
    if (!savedEntry) return null;
    return data.log.find((e) => e.id === savedEntry.id) || savedEntry;
  }, [data.log, savedEntry]);

  const resultSentences = useMemo(() => {
    if (!latestFromStore) return [];
    return buildAboutMe({ log: [latestFromStore], noted: data.noted }).filter(
      (s) => s.lines.length > 0,
    );
  }, [data.noted, latestFromStore]);

  const answeredItems = useMemo(
    () => (latestFromStore ? latestFromStore.ans.filter((x) => !isBlankAnswer(x.a)) : []),
    [latestFromStore],
  );

  const progressPct =
    steps.length > 0 ? Math.min(100, ((idx + 1) / steps.length) * 100) : 0;

  return (
    <ScreenContainer edges={["top", "bottom", "left", "right"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Top Minimal Navigation Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => {
              if (phase === "result" || phase === "stopped") {
                router.replace("/(tabs)");
              } else {
                router.back();
              }
            }}
            style={styles.backBtn}
            accessibilityLabel="닫기"
          >
            <IconSymbol name="chevron.left" size={22} color={colors.muted} />
            <Text style={{ fontSize: 14, color: colors.muted }}>홈으로</Text>
          </Pressable>
          {phase === "ask" && steps.length > 0 ? (
            <Text style={[styles.stepCounter, { color: colors.muted }]}>
              {Math.min(idx + 1, steps.length)} / {steps.length}
            </Text>
          ) : (
            <View style={{ width: 40 }} />
          )}
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            {/* PHASE: ASK QUESTION */}
            {phase === "ask" && currentStep ? (
              <Animated.View
                key={`step-${idx}`}
                entering={FadeInDown.duration(260)}
                style={styles.stage}
              >
                <View style={[styles.bar, { backgroundColor: colors.border }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${progressPct}%`,
                        backgroundColor: colors.primary,
                      },
                    ]}
                  />
                </View>

                <Text style={[styles.question, { color: colors.foreground }]}>
                  {currentStep.q}
                </Text>

                {/* Choice Question */}
                {currentStep.t === "c" ? (
                  <>
                    <View
                      style={[
                        styles.optsGrid,
                        currentStep.o.length > 2 &&
                          currentStep.o.every((opt) => opt.length <= 9) &&
                          styles.optsTwoCol,
                      ]}
                    >
                      {currentStep.o.map((opt, oIdx) => {
                        const isTwoCol =
                          currentStep.o.length > 2 &&
                          currentStep.o.every((o) => o.length <= 9);
                        const isOddLast =
                          isTwoCol &&
                          currentStep.o.length % 2 === 1 &&
                          oIdx === currentStep.o.length - 1;
                        return (
                          <TactileButton
                            key={opt}
                            title={opt}
                            minHeight={76}
                            style={[
                              isTwoCol ? styles.twoColBtn : styles.fullBtn,
                              isOddLast && styles.fullBtn,
                            ]}
                            onPress={() =>
                              advance(currentStep.q, opt, undefined, undefined, lately)
                            }
                          />
                        );
                      })}
                    </View>

                    <Pressable
                      onPress={() => setLately((v) => !v)}
                      style={[
                        styles.latelyPill,
                        {
                          backgroundColor: lately ? softBg : "transparent",
                          borderColor: lately ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: lately ? "700" : "500",
                          color: lately ? colors.primary : colors.muted,
                        }}
                      >
                        {lately
                          ? "✓ 요즘만 그래요 (선택됨)"
                          : "요즘만 그러면 먼저 여기 누르기"}
                      </Text>
                    </Pressable>
                  </>
                ) : null}

                {/* Needs Multi-Select (max 2) */}
                {currentStep.t === "n" ? (
                  <>
                    <View style={[styles.optsGrid, styles.optsTwoCol]}>
                      {currentStep.o.map((opt) => {
                        const selected = needSelected.includes(opt);
                        return (
                          <TactileButton
                            key={opt}
                            title={opt}
                            selected={selected}
                            minHeight={64}
                            style={styles.twoColBtn}
                            onPress={() => {
                              setNeedSelected((prev) => {
                                if (prev.includes(opt)) {
                                  return prev.filter((x) => x !== opt);
                                }
                                if (prev.length >= 2) return prev;
                                return [...prev, opt];
                              });
                            }}
                          />
                        );
                      })}
                    </View>
                    <TactileButton
                      title="다음"
                      variant="primary"
                      onPress={() =>
                        advance(
                          currentStep.q,
                          needSelected.join(", ") || "넘김",
                        )
                      }
                    />
                  </>
                ) : null}

                {/* Short Write Question */}
                {currentStep.t === "w" ? (
                  <View style={{ gap: 10 }}>
                    <TextInput
                      value={writeText}
                      onChangeText={(txt) => {
                        setWriteText(txt);
                        if (ans.length || txt.trim()) {
                          saveDraft({
                            kind: "q",
                            at: Date.now(),
                            mode,
                            steps,
                            n: idx,
                            ans,
                            marks,
                            text: txt,
                          });
                        }
                      }}
                      multiline
                      placeholder="한 단어도 괜찮아요"
                      placeholderTextColor={colors.muted}
                      style={[
                        styles.textarea,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                          color: colors.foreground,
                        },
                      ]}
                    />
                    <Text style={[styles.helperText, { color: colors.muted }]}>
                      이름이나 연락처는 적지 마세요. 한 단어도 괜찮아요.
                    </Text>
                    <TactileButton
                      title="다음"
                      variant="primary"
                      onPress={() => {
                        const trimmed = writeText.trim();
                        if (trimmed && isRiskyText(trimmed)) {
                          setPhase("care");
                          return;
                        }
                        advance(currentStep.q, trimmed || "넘김");
                      }}
                    />
                    <Pressable
                      onPress={() =>
                        router.push({ pathname: "/care", params: { tab: "crisis" } })
                      }
                      style={styles.quietCenterBtn}
                    >
                      <Text style={{ fontSize: 13, color: colors.muted }}>
                        지금 많이 힘들어요
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {/* Always-available "모르겠어요" & "넘기기" */}
                <View style={styles.blankRow}>
                  <TactileButton
                    title="모르겠어요"
                    variant="soft"
                    minHeight={54}
                    style={{ flex: 1 }}
                    onPress={() => setPhase("stuck")}
                  />
                  <TactileButton
                    title="넘기기"
                    variant="surface"
                    minHeight={54}
                    style={{ flex: 1 }}
                    onPress={() => advance(currentStep.q, "넘김")}
                  />
                </View>

                {/* Quiet Footer Controls */}
                <View style={styles.footerControls}>
                  {idx > 0 ? (
                    <Pressable onPress={handleBack} style={styles.textControl}>
                      <Text style={{ fontSize: 13, color: colors.muted }}>이전</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() =>
                      ans.length > 0 ? setPhase("finish") : router.back()
                    }
                    style={styles.textControl}
                  >
                    <Text style={{ fontSize: 13, color: colors.muted }}>
                      그만할래요
                    </Text>
                  </Pressable>
                  {currentStep.t === "c" ? (
                    <Pressable
                      onPress={() => {
                        markOddQuestion(currentStep.q);
                        if (idx + 1 >= steps.length) {
                          setPhase("finish");
                        } else {
                          setIdx(idx + 1);
                        }
                      }}
                      style={styles.textControl}
                    >
                      <Text style={{ fontSize: 13, color: colors.muted }}>
                        질문이 이상해요
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </Animated.View>
            ) : null}

            {/* PHASE: STUCK ("모르겠어요" 6-branch care) */}
            {phase === "stuck" && currentStep ? (
              <Animated.View entering={FadeIn.duration(220)} style={styles.stage}>
                <Text style={[styles.question, { color: colors.foreground }]}>
                  괜찮아요.
                </Text>
                <Text style={[styles.helperText, { color: colors.muted }]}>
                  가까운 게 있으면 누르고, 없으면 그냥 넘겨요.
                </Text>
                <View style={[styles.optsGrid, styles.optsTwoCol]}>
                  <TactileButton
                    title="해본 적이 없어요"
                    minHeight={64}
                    style={styles.twoColBtn}
                    onPress={openTryIt}
                  />
                  <TactileButton
                    title="다 비슷해요"
                    minHeight={64}
                    style={styles.twoColBtn}
                    onPress={() => advance(currentStep.q, "모름", "다 비슷함")}
                  />
                  <TactileButton
                    title="다 별로예요"
                    minHeight={64}
                    style={styles.twoColBtn}
                    onPress={() => advance(currentStep.q, "모름", "다 별로")}
                  />
                  <TactileButton
                    title="말하기 어려워요"
                    minHeight={64}
                    style={styles.twoColBtn}
                    onPress={() => setPhase("words")}
                  />
                  <TactileButton
                    title="생각해 본 적 없어요"
                    minHeight={64}
                    style={styles.twoColBtn}
                    onPress={openTryIt}
                  />
                  <TactileButton
                    title="지금은 하기 싫어요"
                    minHeight={64}
                    style={styles.twoColBtn}
                    onPress={() => setPhase("rest")}
                  />
                </View>
                <TactileButton
                  title="그냥 다음"
                  variant="primary"
                  onPress={() => advance(currentStep.q, "모름")}
                />
                <TactileButton
                  title="질문으로 돌아가기"
                  variant="ghost"
                  onPress={() => setPhase("ask")}
                />
              </Animated.View>
            ) : null}

            {/* PHASE: TRY IT (10-sec micro experiment) */}
            {phase === "tryIt" && currentStep ? (
              <Animated.View entering={FadeIn.duration(220)} style={styles.stage}>
                <Text style={[styles.helperText, { color: colors.primary }]}>
                  답하지 않고 먼저 해봐도 돼요
                </Text>
                <Text style={[styles.question, { color: colors.foreground }]}>
                  {tryPrompt}
                </Text>
                <View style={{ gap: 10 }}>
                  {[
                    "조금 더 해보고 싶어요",
                    "생각보다 괜찮아요",
                    "별로였어요",
                    "특별한 느낌은 없어요",
                    "아직 모르겠어요",
                  ].map((reaction) => (
                    <TactileButton
                      key={reaction}
                      title={reaction}
                      onPress={() =>
                        advance(currentStep.q, "모름", "먼저 해봄", {
                          q: `해보기: ${tryPrompt}`,
                          a: reaction,
                        })
                      }
                    />
                  ))}
                </View>
                <TactileButton
                  title="안 할래요"
                  variant="ghost"
                  onPress={() => advance(currentStep.q, "모름")}
                />
              </Animated.View>
            ) : null}

            {/* PHASE: WORDS (4 gentle sensation words) */}
            {phase === "words" && currentStep ? (
              <Animated.View entering={FadeIn.duration(220)} style={styles.stage}>
                <Text style={[styles.question, { color: colors.foreground }]}>
                  이 중에 가까운 게 있나요?
                </Text>
                <Text style={[styles.helperText, { color: colors.muted }]}>
                  {currentStep.q}
                </Text>
                <View style={{ gap: 10 }}>
                  {["편한 느낌", "불편한 느낌", "그냥 그래요", "멍해요"].map(
                    (word) => (
                      <TactileButton
                        key={word}
                        title={word}
                        onPress={() => advance(currentStep.q, "모름", word)}
                      />
                    ),
                  )}
                </View>
                <TactileButton
                  title="이것도 모르겠어요"
                  variant="ghost"
                  onPress={() => advance(currentStep.q, "모름")}
                />
              </Animated.View>
            ) : null}

            {/* PHASE: REST */}
            {phase === "rest" && currentStep ? (
              <Animated.View entering={FadeIn.duration(220)} style={styles.stage}>
                <Text style={[styles.question, { color: colors.foreground }]}>
                  그럼 여기서 쉬어도 돼요.
                </Text>
                <Text style={[styles.helperText, { color: colors.muted }]}>
                  지금까지 누른 것은 남겨 둘게요.
                </Text>
                <TactileButton
                  title="여기서 멈추기"
                  variant="primary"
                  onPress={() => {
                    if (ans.length > 0) saveLogEntry({ ans, kind: mode });
                    else clearDraft();
                    router.replace("/(tabs)");
                  }}
                />
                <TactileButton
                  title="다음 질문 보기"
                  variant="surface"
                  onPress={() =>
                    advance(currentStep.q, "모름", "지금은 하기 싫음")
                  }
                />
              </Animated.View>
            ) : null}

            {/* PHASE: CRISIS CARE */}
            {phase === "care" && currentStep ? (
              <Animated.View entering={FadeIn.duration(240)} style={styles.stage}>
                <Text style={[styles.question, { color: colors.foreground }]}>
                  잠깐 멈춰도 될까요.
                </Text>
                <Text style={[styles.helperText, { color: colors.muted }]}>
                  지금 죽고 싶거나 스스로를 해치고 싶은 마음이 있다면 전화해 주세요.
                  가까운 사람에게 곁에 있어 달라고 해주세요.
                </Text>
                <CrisisLinesCard />
                <Text style={[styles.helperText, { color: colors.muted }]}>
                  적은 것은 남겨 둘게요.
                </Text>
                <TactileButton
                  title="여기서 멈출게요"
                  variant="primary"
                  onPress={() => {
                    saveLogEntry({
                      ans: [...ans, { q: currentStep.q, a: writeText.trim() }],
                      kind: mode,
                    });
                    router.replace("/(tabs)");
                  }}
                />
                <TactileButton
                  title="지금은 안전해요. 이어갈게요"
                  variant="surface"
                  onPress={() => advance(currentStep.q, writeText.trim())}
                />
              </Animated.View>
            ) : null}

            {/* PHASE: FINISH MOOD CHECK */}
            {phase === "finish" ? (
              <Animated.View entering={FadeInDown.duration(280)} style={styles.stage}>
                <Text style={[styles.question, { color: colors.foreground }]}>
                  답하고 나니 지금은 어때요?
                </Text>
                <TactileButton
                  title="비슷하거나 조금 편해요"
                  variant="primary"
                  onPress={persistAndShowResult}
                />
                <TactileButton
                  title="더 멍하거나 불편해요"
                  variant="surface"
                  onPress={persistAndStop}
                />
                <TactileButton
                  title="모르겠어요"
                  variant="soft"
                  onPress={persistAndShowResult}
                />
                <TactileButton
                  title="이번 답은 남기지 않고 끝내기"
                  variant="ghost"
                  onPress={() => {
                    clearDraft();
                    router.replace("/(tabs)");
                  }}
                />
              </Animated.View>
            ) : null}

            {/* PHASE: STOPPED GENTLY */}
            {phase === "stopped" ? (
              <Animated.View entering={FadeIn.duration(260)} style={styles.stage}>
                <Text style={[styles.question, { color: colors.foreground }]}>
                  오늘은 여기서 멈춰요.
                </Text>
                <Text style={[styles.helperText, { color: colors.muted }]}>
                  답은 조용히 남겨 두었어요. 마음이 계속 무겁다면 곁에 있는 사람이나
                  상담 선생님에게 알려 주세요.
                </Text>
                <CrisisLinesCard compact />
                <TactileButton
                  title="처음으로"
                  variant="primary"
                  onPress={() => router.replace("/(tabs)")}
                />
              </Animated.View>
            ) : null}

            {/* PHASE: RESULT ("이번에 알게 된 나") */}
            {phase === "result" ? (
              <Animated.View entering={FadeInDown.duration(320)} style={styles.stage}>
                <Text style={[styles.question, { color: colors.foreground }]}>
                  {resultSentences.length > 0 ? "이번에 알게 된 나" : "오늘의 결과"}
                </Text>

                {resultSentences.length > 0 ? (
                  <>
                    <Text style={[styles.helperText, { color: colors.muted }]}>
                      고른 답을 문장으로 옮겼어요. 나 설명서에 모아 두었어요.
                    </Text>
                    {resultSentences.map((section) => (
                      <View
                        key={section.name}
                        style={[
                          styles.resultCard,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.resultChapter, { color: colors.primary }]}
                        >
                          {section.name}
                        </Text>
                        {section.lines.map((line) => (
                          <Text
                            key={line.id}
                            style={[
                              styles.resultSentence,
                              { color: colors.foreground },
                            ]}
                          >
                            {line.text}
                          </Text>
                        ))}
                      </View>
                    ))}
                  </>
                ) : answeredItems.length > 0 ? (
                  <View
                    style={[
                      styles.resultCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.resultChapter, { color: colors.primary }]}>
                      이번에 남긴 것
                    </Text>
                    {answeredItems.map((item, i) => (
                      <Text
                        key={i}
                        style={[styles.resultSentence, { color: colors.foreground }]}
                      >
                        {item.q} → {item.a}
                      </Text>
                    ))}
                  </View>
                ) : (
                  <View
                    style={[
                      styles.resultCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.resultSentence, { color: colors.foreground }]}>
                      이번에는 &apos;모름&apos;이나 넘긴 답만 있었어요. 지금은 묻는
                      말에 답하기 어려운 상태였다는 것까지가 결과예요. 잘못한 게
                      아니에요.
                    </Text>
                  </View>
                )}

                {/* Context chips ("지금 상황") */}
                {latestFromStore ? (
                  <View
                    style={[
                      styles.ctxCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.ctxTitle, { color: colors.muted }]}>
                      지금 상황 (안 골라도 돼요 · 나중에 다시 볼 때 도움이 돼요)
                    </Text>
                    {CONTEXT_OPTIONS.map(([key, opts]) => (
                      <View key={key} style={styles.ctxBtnRow}>
                        {opts.map((opt) => {
                          const active = latestFromStore.ctx?.[key] === opt;
                          return (
                            <TactileButton
                              key={opt}
                              title={opt}
                              selected={active}
                              minHeight={44}
                              style={{ flex: 1 }}
                              onPress={() => updateLatestLogContext(key, opt)}
                            />
                          );
                        })}
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* Collapsible raw answers */}
                {resultSentences.length > 0 && answeredItems.length > 0 ? (
                  <View
                    style={[
                      styles.resultCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Pressable
                      onPress={() => setShowRawAnswers((v) => !v)}
                      style={styles.rawHeader}
                    >
                      <Text style={{ fontSize: 14, color: colors.muted, fontWeight: "600" }}>
                        이번에 누른 답 보기 ({answeredItems.length})
                      </Text>
                      <IconSymbol
                        name={showRawAnswers ? "chevron.up" : "chevron.down"}
                        size={18}
                        color={colors.muted}
                      />
                    </Pressable>
                    {showRawAnswers ? (
                      <View style={{ gap: 6, marginTop: 8 }}>
                        {answeredItems.map((it, i) => (
                          <Text
                            key={i}
                            style={{ fontSize: 13, color: colors.foreground, lineHeight: 20 }}
                          >
                            {it.q} → {it.a}
                          </Text>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ) : null}

                <View style={{ gap: 10, marginTop: 4 }}>
                  {resultSentences.length > 0 ? (
                    <TactileButton
                      title="나 설명서 보기"
                      variant="primary"
                      onPress={() => router.replace("/(tabs)/manual")}
                    />
                  ) : null}
                  <TactileButton
                    title="공유 카드 만들어 보기"
                    variant="soft"
                    onPress={() => router.replace("/share-card")}
                  />
                  <TactileButton
                    title="처음으로"
                    variant={resultSentences.length > 0 ? "surface" : "primary"}
                    onPress={() => router.replace("/(tabs)")}
                  />
                </View>
              </Animated.View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    paddingRight: 10,
  },
  stepCounter: {
    fontSize: 13,
    fontWeight: "600",
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 42,
    flexGrow: 1,
  },
  container: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  stage: {
    gap: 14,
  },
  bar: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    marginHorizontal: 24,
    marginBottom: 8,
  },
  barFill: {
    height: "100%",
    borderRadius: 3,
  },
  question: {
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 35,
    textAlign: "center",
    marginVertical: 8,
  },
  helperText: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  optsGrid: {
    gap: 10,
  },
  optsTwoCol: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  twoColBtn: {
    width: "48.3%",
    flexGrow: 1,
  },
  fullBtn: {
    width: "100%",
  },
  latelyPill: {
    alignSelf: "center",
    borderRadius: 99,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginTop: 2,
  },
  textarea: {
    borderRadius: 18,
    borderWidth: 1,
    minHeight: 130,
    padding: 16,
    fontSize: 16,
    lineHeight: 24,
    textAlignVertical: "top",
  },
  quietCenterBtn: {
    alignSelf: "center",
    paddingVertical: 8,
  },
  blankRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },
  footerControls: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 18,
    marginTop: 8,
  },
  textControl: {
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  resultCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  resultChapter: {
    fontSize: 16,
    fontWeight: "700",
  },
  resultSentence: {
    fontSize: 16,
    lineHeight: 24,
  },
  ctxCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  ctxTitle: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
  ctxBtnRow: {
    flexDirection: "row",
    gap: 8,
  },
  rawHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
