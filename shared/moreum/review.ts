import { isBlankAnswer } from "./about";
import { getQuestionGroup, PICS, QUESTION_MAP, THEMES, WRITE_QUESTIONS } from "./data";
import { buildHistoryItems } from "./store-logic";
import type { MoreumData, NoticeItem, TallyResult } from "./types";

// 쌓인 기록을 돌려주는 곳. 센 것은 센 것으로만 말하고, 우연으로도 나올 만한 것은 말하지 않는다.
export const NOTICE_MIN_DAYS = 3;
export const NOTICE_MIN_HITS = 4;
export const NOTICE_MAX_LUCK = 0.005;

/**
 * 질문마다 아무 보기나 눌렀을 때 hits개 이상 겹칠 확률 (Poisson-binomial tail probability)
 */
export function computeLuck(probabilities: number[], hits: number): number {
  let dist = [1];
  probabilities.forEach((p) => {
    const next = Array(dist.length + 1).fill(0);
    dist.forEach((val, idx) => {
      next[idx] += val * (1 - p);
      next[idx + 1] += val * p;
    });
    dist = next;
  });
  return dist.slice(hits).reduce((a, b) => a + b, 0);
}

export function computeThemeNotices(d: MoreumData): NoticeItem[] {
  const latest = new Map<
    string,
    { q: string; a: string; day: string; busy?: string }
  >();
  [...d.log].reverse().forEach((entry) => {
    if (entry.story) return;
    entry.ans.forEach((item) => {
      if (!isBlankAnswer(item.a)) {
        latest.set(item.q, {
          q: item.q,
          a: item.a,
          day: entry.d,
          busy: entry.ctx?.busy,
        });
      }
    });
  });

  const result: NoticeItem[] = [];

  THEMES.forEach(([id, name, table]) => {
    const seen = Object.keys(table)
      .filter((q) => latest.has(q))
      .map((q) => {
        const entry = latest.get(q)!;
        const opts = QUESTION_MAP.get(q)?.options ?? [];
        return { ...entry, opts };
      })
      .filter((item) => item.opts.includes(item.a));

    const hit = seen.filter((item) => table[item.q].includes(item.a));
    const miss = seen.filter((item) => !table[item.q].includes(item.a));

    if (
      hit.length < NOTICE_MIN_HITS ||
      new Set(hit.map((item) => item.day)).size < NOTICE_MIN_DAYS ||
      computeLuck(
        seen.map((item) => table[item.q].length / item.opts.length),
        hit.length,
      ) > NOTICE_MAX_LUCK
    ) {
      return;
    }

    const why = hit.every((item) => item.busy === "바쁘거나 시험 기간")
      ? " 모두 바쁘거나 시험 기간에 한 답이라, 그때만 그럴 수도 있어요."
      : " 편해서인지, 그럴 수밖에 없어서인지는 이 답만으로 몰라요.";

    const from =
      `관련된 질문 ${seen.length}개 중 ${hit.length}개. ` +
      hit
        .slice(0, 3)
        .map((x) => `${x.q} → ${x.a}`)
        .join(" / ") +
      (miss.length
        ? ` · 다르게 답한 것: ${miss
            .slice(0, 2)
            .map((x) => `${x.q} → ${x.a}`)
            .join(" / ")}`
        : "");

    result.push({
      id: `theme-${id}`,
      see: `'${name}' 쪽을 자주 골랐어요.${why}`,
      from,
    });
  });

  return result;
}

export function computeNotices(d: MoreumData): NoticeItem[] {
  const all = d.log.filter((x) => !x.story).flatMap((x) => x.ans);
  const out = computeThemeNotices(d);

  const choiceAns = all.filter((x) => Boolean(getQuestionGroup(x.q)));
  const writeAns = all.filter((x) => WRITE_QUESTIONS.includes(x.q));
  const doneCount = (list: typeof all) =>
    list.filter((x) => !isBlankAnswer(x.a)).length;

  if (
    writeAns.length >= 4 &&
    choiceAns.length >= 10 &&
    doneCount(choiceAns) / choiceAns.length - doneCount(writeAns) / writeAns.length >=
      0.4
  ) {
    out.push({
      id: "write",
      see: "고르는 것보다 직접 적는 게 더 어려울 수도 있어요.",
      from: `고르는 질문 ${choiceAns.length}개 중 ${doneCount(choiceAns)}개, 적는 질문 ${writeAns.length}개 중 ${doneCount(writeAns)}개에 답했어요.`,
    });
  }

  const byGroup = new Map<string, typeof all>();
  choiceAns.forEach((x) => {
    const g = getQuestionGroup(x.q);
    if (!g) return;
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g)!.push(x);
  });

  byGroup.forEach((list, groupName) => {
    const blankCount = list.length - doneCount(list);
    if (list.length >= 5 && blankCount / list.length >= 0.6) {
      out.push({
        id: `blank-${groupName}`,
        see: `'${groupName}' 질문에는 답하기 어려웠던 때가 많아요. 피곤했거나 질문이 이상해서일 수도 있어요.`,
        from: `${list.length}번 중 ${blankCount}번이 모름이나 넘김이었어요.`,
      });
    }
  });

  return out.filter((o) => d.noted[o.id] !== "아닌 것 같아");
}

export function computeTally(d: MoreumData): TallyResult {
  const by = new Map<string, Array<string | null>>();
  const add = (q: string, a: string | null) => {
    if (!by.has(q)) by.set(q, []);
    by.get(q)!.push(a);
  };

  d.log
    .filter((s) => !s.story)
    .forEach((s) =>
      s.ans.forEach((x) => add(x.q, isBlankAnswer(x.a) ? null : x.a)),
    );

  d.pics.forEach((x) => {
    const pair = PICS[x.id];
    if (!pair) return;
    const label = `그림 ${pair[0].label}/${pair[1].label}`;
    const ans =
      x.a === "unk"
        ? null
        : x.a === "both"
          ? "둘 다"
          : x.a === "none"
            ? "둘 다 아니"
            : pair[x.a].label;
    add(label, ans);
  });

  const same: Array<[number, string]> = [];
  const changed: string[] = [];
  const unknown: string[] = [];

  by.forEach((vals, q) => {
    const answered = vals.filter((x): x is string => x !== null);
    const unique = [...new Set(answered)];
    if (!answered.length) {
      unknown.push(q);
    } else if (unique.length > 1) {
      changed.push(`${q} → ${unique.join(", ")}`);
    } else if (answered.length > 1) {
      same.push([answered.length, `${q} → ${unique[0]} (${answered.length}번)`]);
    }
  });

  const seenNow = new Map<string, number>();
  d.now.forEach((r) =>
    r.v.forEach((x) => seenNow.set(x, (seenNow.get(x) || 0) + 1)),
  );
  const often = [...seenNow]
    .filter(([, cnt]) => cnt > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([x, cnt]) => `${x} (${cnt}번)`);

  return {
    same: same.sort((a, b) => b[0] - a[0]).map((x) => x[1]),
    changed,
    unknown,
    often,
  };
}

export function formatCountLine(d: MoreumData): string {
  const history = buildHistoryItems(d);
  const days = new Set(
    history.map((item) => new Date(item.at).toLocaleDateString("ko-KR")),
  ).size;
  const answers = d.log.flatMap((s) => s.ans);
  const blankCount =
    answers.filter((x) => isBlankAnswer(x.a)).length +
    d.pics.filter((x) => x.a === "unk").length;
  return `${days}일 동안 질문 ${answers.length}번, 그림 ${d.pics.length}번, 지금 보이는 것 ${d.now.length}번 남겼어요. 모름과 넘김은 ${blankCount}번이에요.`;
}
