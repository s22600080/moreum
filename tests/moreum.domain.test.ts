import { describe, expect, it } from "vitest";

import {
  ABOUT_CHAPTERS,
  buildAboutMe,
  buildAboutSteps,
  buildHistoryItems,
  cleanVaultKey,
  computeLuck,
  computeNotices,
  computeTally,
  countAboutLines,
  deriveVaultToken,
  emptyMoreumData,
  formatAboutPlainText,
  formatBackupJson,
  formatCountLine,
  generateVaultKey,
  isRiskyText,
  mergeMoreumData,
  normalizeMoreumData,
  NOTICE_MAX_LUCK,
  NOTICE_MIN_DAYS,
  NOTICE_MIN_HITS,
  openVaultData,
  parseBackupJson,
  PICS,
  prettyVaultKey,
  QUESTION_MAP,
  removeHistoryItem,
  restoreHistoryItem,
  sealVaultData,
  THEMES,
  type MoreumData,
} from "../shared/moreum";

describe("Moreum data & about-me sentence engine", () => {
  it("maps every ABOUT_CHAPTERS and THEMES question/option to an exact question in QUESTION_MAP", () => {
    for (const [, , qs] of ABOUT_CHAPTERS) {
      for (const [q, mapping] of Object.entries(qs)) {
        const def = QUESTION_MAP.get(q);
        expect(def, `Missing ABOUT question in QUESTION_MAP: ${q}`).toBeDefined();
        for (const answerKey of Object.keys(mapping)) {
          expect(
            def!.options,
            `Option "${answerKey}" missing for ABOUT question "${q}"`,
          ).toContain(answerKey);
        }
      }
    }

    for (const [, , table] of THEMES) {
      for (const [q, answers] of Object.entries(table)) {
        const def = QUESTION_MAP.get(q);
        expect(def, `Missing THEME question in QUESTION_MAP: ${q}`).toBeDefined();
        for (const answerKey of answers) {
          expect(
            def!.options,
            `Option "${answerKey}" missing for THEME question "${q}"`,
          ).toContain(answerKey);
        }
      }
    }
  });

  it("builds Korean self-manual sentences, preserves change history, supports lately tag and dismiss", () => {
    // Note: log is stored newest-first in MoreumData
    const d: MoreumData = {
      ...emptyMoreumData(),
      log: [
        {
          id: "log-2",
          at: 2000,
          d: "2026. 12. 10.",
          ans: [{ q: "연락할 때 더 편한 건?", a: "문자", lately: true }],
          obs: [],
        },
        {
          id: "log-1",
          at: 1000,
          d: "2026. 12. 1.",
          ans: [
            { q: "연락할 때 더 편한 건?", a: "전화" },
            { q: "집중이 잘 되는 곳은?", a: "조용한 곳" },
          ],
          obs: [],
        },
      ],
    };

    const chapters = buildAboutMe(d);
    expect(chapters).toHaveLength(5);
    expect(countAboutLines(d)).toBe(2);

    const talk = chapters.find((c) => c.name === "누군가와 이야기할 때");
    expect(talk?.lines).toHaveLength(1);
    expect(talk?.lines[0].text).toBe("연락은 문자가 편해요. (요즘만)");
    expect(talk?.lines[0].lately).toBe(true);
    expect(talk?.lines[0].old).toEqual(["전화"]);

    // Dismissing a sentence hides it via noted["아닌 것 같아"]
    const dismissed: MoreumData = {
      ...d,
      noted: { [talk!.lines[0].id]: "아닌 것 같아" },
    };
    expect(countAboutLines(dismissed)).toBe(1);

    // Plain text export formats cleanly
    const plain = formatAboutPlainText(d);
    expect(plain).toContain("나 설명서");
    expect(plain).toContain("연락은 문자가 편해요. (요즘만)");
  });

  it("prioritizes unanswered ABOUT questions and excludes odd-marked questions in buildAboutSteps", () => {
    const firstChapterQs = Object.keys(ABOUT_CHAPTERS[0][2]);
    const firstQ = firstChapterQs[0];
    const secondQ = firstChapterQs[1];
    const firstAns = Object.keys(ABOUT_CHAPTERS[0][2][firstQ])[0];

    const steps = buildAboutSteps({
      log: [
        {
          id: "a1",
          at: 1000,
          d: "2026. 12. 1.",
          ans: [{ q: firstQ, a: firstAns }],
          obs: [],
        },
      ],
      odd: [secondQ],
    });
    expect(steps).toHaveLength(8);
    expect(steps.some((s) => s.q === secondQ)).toBe(false);
    expect(steps.some((s) => s.q === firstQ)).toBe(false);
  });

  it("provides 24 complete SVG picture pairs", () => {
    const keys = Object.keys(PICS);
    expect(keys).toHaveLength(24);
    for (const k of keys) {
      expect(PICS[k]).toHaveLength(2);
      expect(PICS[k][0].label.length).toBeGreaterThan(0);
      expect(PICS[k][1].label.length).toBeGreaterThan(0);
      expect(PICS[k][0].shapes.length).toBeGreaterThan(0);
    }
  });
});

describe("Moreum crisis text detector (risk.ts)", () => {
  it("flags genuine crisis expressions", () => {
    expect(isRiskyText("요즘 너무 힘들어서 죽고 싶어요")).toBe(true);
    expect(isRiskyText("자살 생각이 나요")).toBe(true);
    expect(isRiskyText("그냥 사라지고 싶어")).toBe(true);
    expect(isRiskyText("자해하고 싶다")).toBe(true);
  });

  it("avoids false positives on harmless Korean idioms", () => {
    expect(isRiskyText("배고파 죽겠어요")).toBe(false);
    expect(isRiskyText("오늘 너무 졸려 죽겠네")).toBe(false);
    expect(isRiskyText("전복죽 한 그릇 먹었어요")).toBe(false);
    expect(isRiskyText("친구 얘기가 웃겨 죽겠어")).toBe(false);
    expect(isRiskyText("")).toBe(false);
  });
});

describe("Moreum statistical review engine (review.ts)", () => {
  it("computes exact Poisson-binomial upper-tail probabilities", () => {
    expect(NOTICE_MIN_DAYS).toBe(3);
    expect(NOTICE_MIN_HITS).toBe(4);
    expect(NOTICE_MAX_LUCK).toBe(0.005);

    // 10/10 with p=0.5 -> (0.5)^10 = 1/1024 <= 0.005
    expect(computeLuck(Array(10).fill(0.5), 10)).toBeCloseTo(1 / 1024, 6);
    // 4/4 with p=0.25 -> (0.25)^4 = 1/256 <= 0.005
    expect(computeLuck(Array(4).fill(0.25), 4)).toBeCloseTo(1 / 256, 6);
    // 2/4 with p=0.5 -> 11/16 = 0.6875
    expect(computeLuck(Array(4).fill(0.5), 2)).toBeCloseTo(11 / 16, 6);
  });

  it("surfaces a theme notice only when >=3 distinct days, >=4 hits, and luck <= 0.005", () => {
    // Use the first theme ("혼자·조용함" or equivalent) and pick all of its target answers across 4 days
    const [themeId, , table] = THEMES[0];
    const pairs = Object.entries(table).map(([q, ansList]) => ({
      q,
      a: ansList[0],
    }));
    expect(pairs.length).toBeGreaterThanOrEqual(4);

    // Spread answers across 4 distinct days -> low luck and >=3 days -> surfaces!
    const data: MoreumData = {
      ...emptyMoreumData(),
      log: pairs.map((pair, idx) => ({
        id: `d-${idx}`,
        at: 1700000000000 + idx * 86400000,
        d: `2026. 12. ${idx + 1}.`,
        ans: [pair],
        obs: [],
      })),
    };

    const notices = computeNotices(data);
    expect(notices.some((n) => n.id === `theme-${themeId}`)).toBe(true);

    // Dismissing hides the notice
    const hidden = computeNotices({
      ...data,
      noted: { [`theme-${themeId}`]: "아닌 것 같아" },
    });
    expect(hidden.some((n) => n.id === `theme-${themeId}`)).toBe(false);

    // Same answers collapsed into only 2 days -> MUST NOT surface
    const twoDayData: MoreumData = {
      ...emptyMoreumData(),
      log: pairs.map((pair, idx) => ({
        id: `two-${idx}`,
        at: 1700000000000 + (idx % 2) * 86400000,
        d: idx % 2 === 0 ? "2026. 12. 1." : "2026. 12. 2.",
        ans: [pair],
        obs: [],
      })),
    };
    expect(
      computeNotices(twoDayData).some((n) => n.id === `theme-${themeId}`),
    ).toBe(false);
  });

  it("tallies repeated, changed, unknown answers and formats count summary", () => {
    const data: MoreumData = {
      ...emptyMoreumData(),
      log: [
        {
          id: "t1",
          at: 1700000100000,
          d: "2026. 12. 2.",
          ans: [
            { q: "집중이 잘 되는 곳은?", a: "조용한 곳" },
            { q: "연락할 때 더 편한 건?", a: "문자" },
            { q: "거절하는 건?", a: "모름" },
          ],
          obs: [],
        },
        {
          id: "t2",
          at: 1700000000000,
          d: "2026. 12. 1.",
          ans: [
            { q: "집중이 잘 되는 곳은?", a: "조용한 곳" },
            { q: "연락할 때 더 편한 건?", a: "전화" },
          ],
          obs: [],
        },
      ],
      now: [
        { t: "2026-12-01T10:00:00.000Z", v: ["따뜻함"] },
        { t: "2026-12-02T10:00:00.000Z", v: ["따뜻함"] },
      ],
    };

    const tally = computeTally(data);
    expect(tally.same[0]).toContain("조용한 곳 (2번)");
    expect(tally.changed[0]).toContain("문자");
    expect(tally.changed[0]).toContain("전화");
    expect(tally.unknown).toContain("거절하는 건?");
    expect(tally.often).toContain("따뜻함 (2번)");

    const line = formatCountLine(data);
    expect(line).toContain("질문 5번");
    expect(line).toContain("모름과 넘김은 1번");
  });
});

describe("Moreum store merge, tombstones, backup & vault crypto", () => {
  it("merges records across devices while respecting gone tombstones and restoreHistoryItem", () => {
    const initial: MoreumData = {
      ...emptyMoreumData(),
      log: [
        {
          id: "keep-1",
          at: 2000,
          d: "2026. 12. 2.",
          ans: [{ q: "A", a: "1" }],
          obs: [],
        },
        {
          id: "to-remove",
          at: 1000,
          d: "2026. 12. 1.",
          ans: [{ q: "X", a: "Y" }],
          obs: [],
        },
      ],
      noted: { n1: "맞아" },
    };

    const items = buildHistoryItems(initial);
    const removedItem = items.find((i) => i.key === "log:to-remove")!;
    const afterDelete = removeHistoryItem(initial, removedItem);
    expect(afterDelete.log.map((e) => e.id)).toEqual(["keep-1"]);
    expect(afterDelete.gone).toContain("l|to-remove");

    // Merging with remote that still has "to-remove" MUST NOT resurrect it
    const remote: MoreumData = {
      ...emptyMoreumData(),
      log: [
        {
          id: "to-remove",
          at: 1000,
          d: "2026. 12. 1.",
          ans: [{ q: "X", a: "Y" }],
          obs: [],
        },
        {
          id: "remote-only",
          at: 3000,
          d: "2026. 12. 3.",
          ans: [{ q: "C", a: "3" }],
          obs: [],
        },
      ],
      noted: { n2: "아닌 것 같아" },
    };

    const merged = mergeMoreumData(afterDelete, remote);
    expect(merged.log.map((e) => e.id)).toEqual(["remote-only", "keep-1"]);
    expect(merged.gone).toContain("l|to-remove");
    expect(merged.noted).toEqual({ n1: "맞아", n2: "아닌 것 같아" });

    // Undo restores the deleted item with a fresh id
    const restored = restoreHistoryItem(afterDelete, removedItem);
    expect(restored.log).toHaveLength(2);
  });

  it("round-trips JSON backup payloads safely and rejects invalid formats", () => {
    const sample = normalizeMoreumData({
      log: [
        {
          id: "id-1",
          at: 1700000000000,
          d: "2026. 12. 5.",
          ans: [{ q: "집중이 잘 되는 곳은?", a: "조용한 곳" }],
          obs: [],
        },
      ],
      now: [{ t: "2026-12-05T00:00:00.000Z", v: ["따뜻함"] }],
    });

    const json = formatBackupJson(sample);
    const parsed = parseBackupJson(json);
    expect(parsed.log[0].id).toBe("id-1");
    expect(parsed.now[0].v).toEqual(["따뜻함"]);
    expect(() => parseBackupJson("not-json")).toThrow();
    expect(() => parseBackupJson('{"app":"other","data":{"log":[]}}')).toThrow();
  });

  it("encrypts and authenticates Korean MoreumData with 28-char vault keys and rejects tampering", () => {
    const key = generateVaultKey();
    expect(key).toHaveLength(28);
    expect(cleanVaultKey(prettyVaultKey(key))).toBe(key);

    const tokenA = deriveVaultToken(key);
    const tokenB = deriveVaultToken(key);
    expect(tokenA).toBe(tokenB);
    expect(tokenA).toMatch(/^[0-9a-f]{64}$/);

    const sample = normalizeMoreumData({
      log: [
        {
          id: "vault-log",
          at: 1700000000000,
          d: "2026. 12. 12.",
          ans: [{ q: "연락할 때 더 편한 건?", a: "문자" }],
          obs: [],
        },
      ],
    });

    const blob = sealVaultData(key, sample);
    expect(blob.startsWith("v2.")).toBe(true);
    expect(blob).not.toContain("문자");

    const opened = openVaultData<MoreumData>(key, blob);
    expect(opened.log[0].ans[0].a).toBe("문자");

    // Wrong key must fail authentication
    const otherKey = generateVaultKey();
    expect(() => openVaultData(otherKey, blob)).toThrow();

    // Tampered ciphertext must fail HMAC verification
    const parts = blob.split(".");
    const tamperedCipher =
      parts[2].slice(0, -2) + (parts[2].endsWith("AA") ? "BB" : "AA");
    expect(() =>
      openVaultData(key, `${parts[0]}.${parts[1]}.${tamperedCipher}.${parts[3]}`),
    ).toThrow();
  });
});
