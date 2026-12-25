import { PICS } from "./data";
import type {
  HistoryItem,
  LogEntry,
  MoreumData,
  NowEntry,
  PicChoice,
  PicEntry,
} from "./types";

export const STORE_VERSION = 2;
export const MAX_LIMITS = { log: 300, now: 500, pics: 1200, self: 200 };

const clampStr = (x: unknown, max = 4000): string =>
  typeof x === "string" ? x.slice(0, max) : "";
const asArr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const asObj = (x: unknown): Record<string, unknown> =>
  x && typeof x === "object" && !Array.isArray(x)
    ? (x as Record<string, unknown>)
    : {};
const isValidIso = (t: unknown): t is string =>
  typeof t === "string" && !Number.isNaN(new Date(t).getTime());

export const entryId = (e: Pick<LogEntry, "id" | "d" | "ans">): string =>
  e.id || `${e.d}|${JSON.stringify(e.ans)}`;

export const makeStamp = (): { id: string; at: number } => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  at: Date.now(),
});

export function emptyMoreumData(): MoreumData {
  return {
    v: STORE_VERSION,
    log: [],
    now: [],
    pics: [],
    self: [],
    noted: {},
    seen: [],
    odd: [],
    gone: [],
  };
}

export function normalizeMoreumData(raw: unknown): MoreumData {
  const d = asObj(raw);
  const out: MoreumData = emptyMoreumData();

  out.log = asArr(d.log)
    .map(asObj)
    .map((e): LogEntry => {
      const ans = asArr(e.ans)
        .map(asObj)
        .filter((a) => typeof a.q === "string" && typeof a.a === "string")
        .map((a) => {
          const item: LogEntry["ans"][number] = {
            q: clampStr(a.q),
            a: clampStr(a.a),
          };
          if (typeof a.why === "string" && a.why) item.why = clampStr(a.why, 200);
          if (a.lately === true) item.lately = true;
          return item;
        });

      const obs = asArr(e.obs)
        .map(asObj)
        .filter((o) => typeof o.see === "string")
        .map((o) => ({
          see: clampStr(o.see),
          from: clampStr(o.from),
          ask: clampStr(o.ask),
          alt: clampStr(o.alt),
          mark: clampStr(o.mark, 20),
          ...(typeof o.note === "string" && o.note
            ? { note: clampStr(o.note) }
            : {}),
        }));

      const x: LogEntry = {
        id:
          typeof e.id === "string" && e.id
            ? clampStr(e.id, 60)
            : `${Number.isFinite(e.at) ? e.at : Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        at: Number.isFinite(e.at) ? Number(e.at) : Date.now(),
        d: clampStr(e.d, 40) || new Date().toLocaleDateString("ko-KR"),
        ans,
        obs,
      };
      if (Number.isFinite(e.u)) x.u = Number(e.u);
      if (e.story === true) x.story = true;
      if (
        e.kind === "about" ||
        e.kind === "questions" ||
        e.kind === "foggy" ||
        e.kind === "story" ||
        e.kind === "experiment"
      ) {
        x.kind = e.kind;
      }
      const c = asObj(e.ctx);
      const ctx: NonNullable<LogEntry["ctx"]> = {};
      if (typeof c.who === "string") ctx.who = clampStr(c.who, 40);
      if (typeof c.busy === "string") ctx.busy = clampStr(c.busy, 40);
      if (Object.keys(ctx).length) x.ctx = ctx;
      return x;
    })
    .filter((e) => e.ans.length > 0)
    .slice(0, MAX_LIMITS.log);

  out.now = asArr(d.now)
    .map(asObj)
    .filter((r) => isValidIso(r.t))
    .map((r) => ({
      t: r.t as string,
      v: asArr(r.v)
        .filter((x): x is string => typeof x === "string")
        .map((x) => clampStr(x, 60)),
    }))
    .filter((r) => r.v.length > 0)
    .slice(0, MAX_LIMITS.now);

  out.pics = asArr(d.pics)
    .map(asObj)
    .filter(
      (x) =>
        isValidIso(x.t) &&
        typeof x.id === "string" &&
        Object.prototype.hasOwnProperty.call(PICS, x.id) &&
        (x.a === 0 ||
          x.a === 1 ||
          x.a === "both" ||
          x.a === "none" ||
          x.a === "unk"),
    )
    .map((x) => ({
      t: x.t as string,
      r: Number(x.r) || 0,
      id: x.id as string,
      a: x.a as PicChoice,
    }))
    .slice(0, MAX_LIMITS.pics);

  out.self = asArr(d.self)
    .map(asObj)
    .filter((x) => Number.isFinite(x.t) && typeof x.v === "string")
    .map((x) => ({
      t: Number(x.t),
      d: clampStr(x.d, 40),
      v: clampStr(x.v, 60),
    }))
    .slice(0, MAX_LIMITS.self);

  out.noted = Object.fromEntries(
    Object.entries(asObj(d.noted))
      .filter(([k, v]) => k !== "__proto__" && typeof v === "string")
      .map(([k, v]) => [clampStr(k, 60), clampStr(v, 20)]),
  );

  (["seen", "odd", "gone"] as const).forEach((key) => {
    out[key] = [
      ...new Set(
        asArr(d[key]).filter((x): x is string => typeof x === "string"),
      ),
    ].slice(0, 3000);
  });

  if (d.sync === true) out.sync = true;
  return out;
}

export function hasAnyRecords(d: MoreumData): boolean {
  return Boolean(
    d.log.length ||
      d.now.length ||
      d.pics.length ||
      d.self.length ||
      d.odd.length,
  );
}

export const goneKey = {
  log: (e: LogEntry) => `l|${entryId(e)}`,
  now: (r: NowEntry) => `n|${r.t}`,
  pics: (x: PicEntry) => `p|${x.t}${x.id}`,
};

/**
 * 두 기기의 기록을 합친다. 한쪽에서 지운 것(gone)은 되살리지 않는다.
 */
export function mergeMoreumData(rawA: unknown, rawB: unknown): MoreumData {
  const a = normalizeMoreumData(rawA);
  const b = normalizeMoreumData(rawB);
  const gone = [...new Set([...a.gone, ...b.gone])];
  const dead = new Set(gone);

  const mergeList = <T>(
    listA: T[],
    listB: T[],
    getId: (item: T) => string,
    getGone?: (item: T) => string,
    preferUpdated?: (item: T) => number,
  ): T[] => {
    const map = new Map<string, T>();
    [...listB, ...listA].forEach((item) => {
      const id = getId(item);
      const prev = map.get(id);
      if (
        !prev ||
        !preferUpdated ||
        preferUpdated(item) >= preferUpdated(prev)
      ) {
        map.set(id, item);
      }
    });
    return [...map.values()].filter((item) => !getGone || !dead.has(getGone(item)));
  };

  const sortLatestIso = <T extends { t: string }>(x: T, y: T) =>
    x.t < y.t ? 1 : x.t > y.t ? -1 : 0;

  return normalizeMoreumData({
    ...a,
    gone,
    log: mergeList(a.log, b.log, entryId, goneKey.log, (e) => e.u || 0).sort(
      (x, y) => (y.at || 0) - (x.at || 0),
    ),
    now: mergeList(a.now, b.now, (r) => r.t, goneKey.now).sort(sortLatestIso),
    pics: mergeList(
      a.pics,
      b.pics,
      (x) => x.t + x.id,
      goneKey.pics,
    ).sort(sortLatestIso),
    self: mergeList(a.self, b.self, (x) => x.d).sort((x, y) => y.t - x.t),
    noted: { ...b.noted, ...a.noted },
    seen: [...a.seen, ...b.seen],
    odd: [...a.odd, ...b.odd],
  });
}

export function picWord(x: PicEntry): string {
  const pair = PICS[x.id];
  if (!pair) return "";
  if (typeof x.a === "number") return pair[x.a].label;
  const suffix =
    x.a === "both" ? "둘 다" : x.a === "none" ? "둘 다 아니" : "모르겠어";
  return `${pair[0].label}/${pair[1].label} ${suffix}`;
}

export function buildHistoryItems(d: MoreumData): HistoryItem[] {
  const rounds = new Map<string | number, PicEntry[]>();
  d.pics.forEach((x) => {
    const key = x.r || x.t;
    if (!rounds.has(key)) rounds.set(key, []);
    rounds.get(key)!.push(x);
  });

  const logItems: HistoryItem[] = d.log.map((e) => ({
    kind: "log",
    key: `log:${entryId(e)}`,
    at: e.at || 0,
    day: e.d,
    isStory: Boolean(e.story),
    ctx: e.ctx,
    list: [e],
    lines: e.ans.map(
      (x) =>
        `${x.q} → ${x.a}${x.why ? ` (${x.why})` : ""}${x.lately ? " (요즘만)" : ""}`,
    ),
  }));

  const nowItems: HistoryItem[] = d.now.map((r) => ({
    kind: "now",
    key: `now:${r.t}`,
    at: +new Date(r.t),
    day: new Date(r.t).toLocaleDateString("ko-KR"),
    list: [r],
    lines: [`지금 보이는 것: ${r.v.join(", ")}`],
  }));

  const picItems: HistoryItem[] = [...rounds.values()].map((list) => ({
    kind: "pics",
    key: `pics:${list[0].r || list[0].t}`,
    at: +new Date(list[0].t),
    day: new Date(list[0].t).toLocaleDateString("ko-KR"),
    list,
    lines: [`그림: ${list.map(picWord).join(", ")}`],
  }));

  return [...logItems, ...nowItems, ...picItems].sort((x, y) => y.at - x.at);
}

export function removeHistoryItem(d: MoreumData, item: HistoryItem): MoreumData {
  const next = normalizeMoreumData(d);
  if (item.kind === "log") {
    const ks = new Set(item.list.map(goneKey.log));
    next.log = next.log.filter((e) => !ks.has(goneKey.log(e)));
    next.gone = [...new Set([...next.gone, ...ks])];
  } else if (item.kind === "now") {
    const ks = new Set(item.list.map(goneKey.now));
    next.now = next.now.filter((e) => !ks.has(goneKey.now(e)));
    next.gone = [...new Set([...next.gone, ...ks])];
  } else {
    const ks = new Set(item.list.map(goneKey.pics));
    next.pics = next.pics.filter((e) => !ks.has(goneKey.pics(e)));
    next.gone = [...new Set([...next.gone, ...ks])];
  }
  return next;
}

export function restoreHistoryItem(d: MoreumData, item: HistoryItem): MoreumData {
  const next = normalizeMoreumData(d);
  const bumpIso = (t: string) => new Date(+new Date(t) + 1).toISOString();
  if (item.kind === "log") {
    const restored = item.list.map((e) => ({
      ...e,
      id: `${e.id || "old"}r${Math.random().toString(36).slice(2, 6)}`,
    }));
    next.log = [...restored, ...next.log].sort((x, y) => (y.at || 0) - (x.at || 0));
  } else if (item.kind === "now") {
    const restored = item.list.map((e) => ({ ...e, t: bumpIso(e.t) }));
    next.now = [...restored, ...next.now].sort((x, y) =>
      x.t < y.t ? 1 : x.t > y.t ? -1 : 0,
    );
  } else {
    const restored = item.list.map((e) => ({ ...e, t: bumpIso(e.t) }));
    next.pics = [...restored, ...next.pics].sort((x, y) =>
      x.t < y.t ? 1 : x.t > y.t ? -1 : 0,
    );
  }
  return next;
}

export function formatBackupJson(d: MoreumData): string {
  const { sync: _ignored, ...rest } = normalizeMoreumData(d);
  return JSON.stringify({
    app: "moreum",
    saved: new Date().toISOString(),
    data: rest,
  });
}

export function parseBackupJson(text: string): MoreumData {
  if (text.length > 5_000_000) throw new Error("파일이 너무 커요.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("모름도 괜찮아 백업 형식이 아니에요.");
  }
  const j = asObj(parsed);
  const data = asObj(j.data);
  if (j.app !== "moreum" || !Array.isArray(data.log)) {
    throw new Error("모름도 괜찮아 백업 형식이 아니에요.");
  }
  if (typeof data.v === "number" && data.v > STORE_VERSION) {
    throw new Error("더 새로운 버전에서 만든 백업이라 읽을 수 없어요.");
  }
  return normalizeMoreumData(data);
}

export function formatFullPlainText(d: MoreumData): string {
  const lines: string[] = [];
  d.log.forEach((s) => {
    const ctxText = s.ctx ? ` ${Object.values(s.ctx).join(", ")}` : "";
    lines.push(`[${s.d}]${ctxText}`);
    s.ans.forEach((x) => {
      lines.push(
        `${x.q} → ${x.a}${x.why ? ` (${x.why})` : ""}${x.lately ? " (요즘만)" : ""}`,
      );
    });
    s.obs.forEach((o) => {
      lines.push(
        `관찰: ${o.see}${o.mark ? ` (${o.mark})` : ""}${o.note ? ` / 덧붙인 말: ${o.note}` : ""}`,
      );
    });
    lines.push("");
  });
  d.now.forEach((r) => {
    lines.push(`[${new Date(r.t).toLocaleString("ko-KR")}] ${r.v.join(", ")}`);
  });
  d.pics.forEach((x) => {
    const pair = PICS[x.id];
    if (!pair) return;
    lines.push(
      `[${new Date(x.t).toLocaleString("ko-KR")}] 그림 ${pair[0].label}/${pair[1].label} → ${picWord(x)}`,
    );
  });
  d.self.forEach((x) => {
    lines.push(`[${x.d}] 나를 느끼기: ${x.v}`);
  });
  if (d.odd.length) {
    lines.push("", "[이상하다고 표시한 질문]", ...d.odd);
  }
  return lines.join("\n").trim();
}

// 28글자 이어보기 열쇠 유틸리티 (Crockford Base32 유사 알파벳: 헷갈리는 O/I/L/U 제외)
const KEY_ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ0123456789";

export function cleanVaultKey(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1")
    .replace(/U/g, "V")
    .replace(/[^A-Z0-9]/g, "");
}

export function generateVaultKey(): string {
  const bytes = new Uint8Array(28);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 28; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => KEY_ALPHABET[b % 32]).join("");
}

export function prettyVaultKey(key: string): string {
  const clean = cleanVaultKey(key);
  const chunks = clean.match(/.{1,4}/g);
  return chunks ? chunks.join("-") : clean;
}
