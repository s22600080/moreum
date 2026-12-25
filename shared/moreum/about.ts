import { QUESTION_MAP } from "./data";
import type { AboutSection, MoreumData, QuestionStep } from "./types";

export type AboutChapterTuple = [
  string,
  string,
  Record<string, Record<string, string>>,
];

// 나 설명서: 고른 답을 그대로 문장으로 옮긴다. 성격을 짐작하거나 점수를 매기지 않는다.
export const ABOUT_CHAPTERS: AboutChapterTuple[] = [
  [
    "누군가와 이야기할 때",
    "친구나 선생님에게 그대로 말해도 돼요.",
    {
      "설명을 들을 때 더 편한 건?": {
        "글로 읽기": "설명은 글로 읽는 게 편해요.",
        "말로 듣기": "설명은 말로 듣는 게 편해요.",
        "그림으로 보기": "설명은 그림으로 보는 게 편해요.",
      },
      "연락할 때 더 편한 건?": {
        "문자": "연락은 문자가 편해요.",
        "전화": "연락은 전화가 편해요.",
        "직접 만남": "연락보다 직접 만나는 게 편해요.",
      },
      "부탁을 받으면?": {
        "바로 답해요": "부탁을 받으면 바로 답하는 편이에요.",
        "시간이 필요해요": "부탁을 받으면 생각할 시간이 필요해요.",
      },
      "거절하는 건?": {
        "할 수 있어요": "싫으면 거절할 수 있어요.",
        "어려워요": "거절하는 게 어려워요. 괜찮은지 한 번 더 물어봐 주면 좋아요.",
      },
      "더 편한 인원은?": {
        "혼자": "혼자 있을 때가 제일 편해요.",
        "둘": "여럿보다 둘이 있을 때 편해요.",
        "여럿": "여럿이 있을 때 편해요.",
      },
      "내 이야기를 하는 건?": {
        "편해요": "내 이야기를 하는 게 편해요.",
        "어려워요": "내 이야기를 하는 건 아직 어려워요.",
        "사람에 따라": "내 이야기는 사람에 따라 할 수 있어요.",
      },
    },
  ],
  [
    "할 일이 있을 때",
    "공부나 일을 시작하기 전에 한 번 보세요.",
    {
      "할 일이 있을 때 더 편한 건?": {
        "순서가 정해진 것": "할 일은 순서가 정해져 있을 때 편해요.",
        "그때그때 정하는 것": "할 일은 그때그때 정하는 게 편해요.",
      },
      "집중이 잘 되는 곳은?": {
        "조용한 곳": "조용한 곳에서 집중이 잘 돼요.",
        "약간 소리 있는 곳": "소리가 조금 있는 곳에서 집중이 잘 돼요.",
      },
      "더 나은 쪽은?": {
        "한 번에 하나": "한 번에 하나씩 하는 게 나아요.",
        "여러 개를 번갈아": "여러 개를 번갈아 하는 게 나아요.",
      },
      "시작할 때 더 가까운 쪽은?": {
        "바로 해요": "할 일이 생기면 바로 시작하는 편이에요.",
        "미루게 돼요": "시작하는 게 어려워요. 처음 한 걸음이 작으면 좋아요.",
      },
      "마감이 있으면?": {
        "힘이 나요": "마감이 있으면 힘이 나요.",
        "얼어붙어요": "마감이 다가오면 얼어붙어요. 미리 나누어 두는 게 좋아요.",
      },
      "머리가 맑은 때는?": {
        "아침": "아침에 머리가 맑아요.",
        "낮": "낮에 머리가 맑아요.",
        "밤": "밤에 머리가 맑아요.",
      },
      "새 것을 배울 때는?": {
        "먼저 해봐요": "새로운 건 먼저 해보면서 배워요.",
        "먼저 읽어요": "새로운 건 먼저 읽고 배워요.",
        "누가 보여주면": "새로운 건 누가 보여주면 잘 배워요.",
      },
    },
  ],
  [
    "쉬고 싶을 때",
    "지친 날에 이 칸만 봐도 돼요.",
    {
      "쉬고 싶을 때 가까운 건?": {
        "눕기": "쉬고 싶으면 누워요.",
        "걷기": "쉬고 싶으면 걸어요.",
        "뭔가 보기": "쉬고 싶으면 뭔가를 봐요.",
        "뭔가 만들기": "쉬고 싶으면 뭔가를 만들어요.",
      },
      "쉰 것 같은 느낌은 언제?": {
        "잔 뒤": "자고 나면 쉰 것 같아요.",
        "혼자 있은 뒤": "혼자 있고 나면 쉰 것 같아요.",
        "누구와 있은 뒤": "누군가와 있고 나면 쉰 것 같아요.",
      },
      "쉴 때 소리는?": {
        "있는 게 좋아요": "쉴 때는 소리가 있는 게 좋아요.",
        "없는 게 좋아요": "쉴 때는 조용한 게 좋아요.",
      },
      "쉴 때 빛은?": {
        "밝게": "쉴 때는 밝은 게 좋아요.",
        "어둡게": "쉴 때는 어두운 게 좋아요.",
      },
      "아무것도 안 할 때는?": {
        "편해요": "아무것도 안 해도 편해요.",
        "초조해요": "아무것도 안 하면 초조해져요.",
      },
    },
  ],
  [
    "속상하거나 힘들 때",
    "믿는 사람에게 보여 주면 나를 돕기 쉬워져요.",
    {
      "속상할 때 더 가까운 쪽은?": {
        "말하고 싶어요": "속상하면 누군가에게 말하고 싶어요.",
        "혼자 있고 싶어요": "속상하면 혼자 있고 싶어요.",
      },
      "누가 옆에 있어주면?": {
        "좋아요": "힘들 때 누가 옆에 있어 주면 좋아요.",
        "신경 쓰여요": "힘들 때 누가 옆에 있으면 신경 쓰여요.",
      },
      "도움이 필요하면?": {
        "말해요": "도움이 필요하면 말할 수 있어요.",
        "기다려요": "도움이 필요해도 먼저 말하지 못하고 기다려요.",
        "혼자 해요": "도움이 필요해도 혼자 하는 편이에요.",
      },
      "화가 나면?": {
        "바로 티 나요": "화가 나면 바로 티가 나요.",
        "속에 둬요": "화가 나면 속에 두는 편이에요.",
        "잘 안 나요": "화는 잘 안 나는 편이에요.",
      },
      "실수를 하면?": {
        "오래 생각나요": "실수하면 오래 생각나요.",
        "금방 지나가요": "실수해도 금방 지나가요.",
      },
      "감정이 생기면 먼저 알게 되는 곳은?": {
        "몸": "감정은 몸에서 먼저 느껴져요.",
        "생각": "감정이 생기면 생각이 먼저 많아져요.",
        "행동": "감정이 생기면 행동이 먼저 달라져요.",
      },
    },
  ],
  [
    "마음이 가는 것",
    "무엇을 할지 모르겠을 때 여기서 하나 골라 보세요.",
    {
      "더 바라는 쪽은?": {
        "안정": "변화보다 안정을 바라요.",
        "변화": "안정보다 변화를 바라요.",
      },
      "더 지키고 싶은 것은?": {
        "내 시간": "내 시간을 지키고 싶어요.",
        "내 사람": "내 사람을 지키고 싶어요.",
        "약속": "약속을 지키고 싶어요.",
      },
      "더 듣고 싶은 말은?": {
        "잘했어": "'잘했어'라는 말을 듣고 싶어요.",
        "괜찮아": "'괜찮아'라는 말을 듣고 싶어요.",
        "고마워": "'고마워'라는 말을 듣고 싶어요.",
      },
      "더 눈이 가는 것은?": {
        "사람 이야기": "사람 이야기에 눈이 가요.",
        "자연": "자연에 눈이 가요.",
        "기계": "기계에 눈이 가요.",
        "예술": "예술에 눈이 가요.",
      },
      "더 해볼 만한 것은?": {
        "몸 쓰기": "몸을 쓰는 일이 해볼 만해요.",
        "머리 쓰기": "머리를 쓰는 일이 해볼 만해요.",
        "손 쓰기": "손을 쓰는 일이 해볼 만해요.",
      },
      "어느 풍경에 더 눈이 가요?": {
        "바다": "바다 쪽에 눈이 가요.",
        "숲": "숲 쪽에 눈이 가요.",
      },
      "어느 시간이 더 편해요?": {
        "아침": "아침이 편해요.",
        "낮": "낮이 편해요.",
        "밤": "밤이 편해요.",
      },
    },
  ],
];

export const ABOUT_N = 8;

export const TOTAL_ABOUT_QUESTIONS = ABOUT_CHAPTERS.reduce(
  (sum, [, , qs]) => sum + Object.keys(qs).length,
  0,
);

export const isBlankAnswer = (a: string): boolean => a === "모름" || a === "넘김";

export const lineId = (q: string, a: string): string => `me|${q}|${a}`.slice(0, 60);

/**
 * 칸마다 가장 최근 답을 문장으로 변환한다.
 * 전에 다르게 답했으면 old 배열에 남기고, "지금은 아니에요"로 뺀 문장은 숨긴다.
 */
export function buildAboutMe(d: Pick<MoreumData, "log" | "noted">): AboutSection[] {
  const got = new Map<string, { a: string; lately?: boolean; old: string[] }>();
  d.log.forEach((entry) => {
    if (entry.story) return;
    entry.ans.forEach((item) => {
      if (isBlankAnswer(item.a)) return;
      const existing = got.get(item.q);
      if (!existing) {
        got.set(item.q, { a: item.a, lately: item.lately, old: [] });
      } else if (item.a !== existing.a && !existing.old.includes(item.a)) {
        existing.old.push(item.a);
      }
    });
  });

  return ABOUT_CHAPTERS.map(([name, use, qs]) => {
    const entries = Object.entries(qs);
    const lines = entries
      .filter(([q, mapping]) => {
        const hit = got.get(q);
        return Boolean(hit && mapping[hit.a]);
      })
      .map(([q, mapping]) => {
        const hit = got.get(q)!;
        const id = lineId(q, hit.a);
        return {
          id,
          question: q,
          answer: hit.a,
          text: mapping[hit.a] + (hit.lately ? " (요즘만)" : ""),
          lately: Boolean(hit.lately),
          old: hit.old.filter((oldAns) => Boolean(mapping[oldAns])),
        };
      })
      .filter((line) => d.noted[line.id] !== "아닌 것 같아");

    return {
      name,
      use,
      totalQuestions: entries.length,
      lines,
    };
  });
}

export function countAboutLines(d: Pick<MoreumData, "log" | "noted">): number {
  return buildAboutMe(d).reduce((sum, section) => sum + section.lines.length, 0);
}

/**
 * 아직 문장이 없는 칸부터 고르게 8개 질문을 뽑는다.
 * 다 답했으면 오래전에 답한 질문부터 다시 묻는다.
 */
export function buildAboutSteps(d: Pick<MoreumData, "log" | "odd">): QuestionStep[] {
  const oddSet = new Set(d.odd);
  const lastIndex = new Map<string, number>();
  d.log.forEach((entry, idx) => {
    entry.ans.forEach((item) => {
      if (!lastIndex.has(item.q)) lastIndex.set(item.q, idx);
    });
  });

  const rank = (q: string) => (lastIndex.has(q) ? 1e6 - lastIndex.get(q)! : 0);

  const lists = ABOUT_CHAPTERS.map(([, , qs]) => {
    const candidates = Object.keys(qs).filter((q) => !oddSet.has(q));
    return lastIndex.size ? candidates.sort((a, b) => rank(a) - rank(b)) : candidates;
  });

  const picked: string[] = [];
  for (let i = 0; picked.length < ABOUT_N && lists.some((l) => Boolean(l[i])); i++) {
    lists.forEach((l) => {
      if (l[i] && picked.length < ABOUT_N) picked.push(l[i]);
    });
  }

  const chapterSpot = (q: string) => ABOUT_CHAPTERS.findIndex((s) => q in s[2]);

  return picked
    .sort((a, b) => chapterSpot(a) - chapterSpot(b))
    .map((q) => {
      const def = QUESTION_MAP.get(q);
      return {
        t: "c" as const,
        q,
        o: def ? def.options : [],
      };
    })
    .filter((step) => step.o.length > 0);
}

export function formatAboutPlainText(
  d: Pick<MoreumData, "log" | "noted">,
  selectedSectionNames?: string[],
): string {
  const sections = buildAboutMe(d).filter(
    (s) =>
      s.lines.length > 0 &&
      (!selectedSectionNames || selectedSectionNames.includes(s.name)),
  );
  return [
    "나 설명서",
    "고른 답을 옮긴 거예요. 바뀔 수 있어요.",
    ...sections.flatMap((s) => [
      "",
      `[${s.name}]`,
      ...s.lines.map((l) => `- ${l.text}`),
    ]),
  ].join("\n");
}
