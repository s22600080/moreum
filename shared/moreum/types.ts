export interface AnswerItem {
  q: string;
  a: string;
  why?: string;
  lately?: boolean;
}

export interface ObservationItem {
  see: string;
  from: string;
  ask: string;
  alt: string;
  mark: string;
  note?: string;
}

export interface SessionContext {
  who?: string;
  busy?: string;
}

export interface LogEntry {
  id: string;
  at: number;
  u?: number;
  d: string;
  ans: AnswerItem[];
  obs: ObservationItem[];
  story?: boolean;
  ctx?: SessionContext;
  kind?: "about" | "questions" | "foggy" | "story" | "experiment";
}

export interface NowEntry {
  t: string;
  v: string[];
}

export type PicChoice = 0 | 1 | "both" | "none" | "unk";

export interface PicEntry {
  t: string;
  r: number;
  id: string;
  a: PicChoice;
}

export interface SelfCheckEntry {
  t: number;
  d: string;
  v: string;
}

export interface MoreumData {
  v: number;
  log: LogEntry[];
  now: NowEntry[];
  pics: PicEntry[];
  self: SelfCheckEntry[];
  noted: Record<string, string>;
  seen: string[];
  odd: string[];
  gone: string[];
  sync?: boolean;
}

export type QuestionStep =
  | { t: "c"; q: string; o: string[] }
  | { t: "n"; q: string; o: string[] }
  | { t: "w"; q: string };

export type DraftState =
  | {
      kind: "q";
      at: number;
      mode?: "about" | "questions" | "foggy";
      steps: QuestionStep[];
      n: number;
      ans: AnswerItem[];
      marks: number[];
      text?: string;
    }
  | {
      kind: "p";
      at: number;
      keys: string[];
      k: number;
      got: PicEntry[];
      round: number;
    }
  | {
      kind: "n";
      at: number;
      keys: string[];
      k: number;
      got: string[];
    }
  | {
      kind: "s";
      at: number;
      vals: string[];
    };

export interface AboutLine {
  id: string;
  question: string;
  answer: string;
  text: string;
  lately: boolean;
  old: string[];
}

export interface AboutSection {
  name: string;
  use: string;
  totalQuestions: number;
  lines: AboutLine[];
}

export interface NoticeItem {
  id: string;
  see: string;
  from: string;
}

export interface TallyResult {
  same: string[];
  changed: string[];
  unknown: string[];
  often: string[];
}

export type HistoryItem =
  | {
      kind: "log";
      key: string;
      at: number;
      day: string;
      isStory: boolean;
      ctx?: SessionContext;
      list: LogEntry[];
      lines: string[];
    }
  | {
      kind: "now";
      key: string;
      at: number;
      day: string;
      list: NowEntry[];
      lines: string[];
    }
  | {
      kind: "pics";
      key: string;
      at: number;
      day: string;
      list: PicEntry[];
      lines: string[];
    };

export type ShareCardThemeId = "hanji" | "plum" | "forest" | "sunset";

export interface ShareCardSection {
  name: string;
  lines: string[];
}

export interface ShareCardPayload {
  title: string;
  subtitle: string;
  theme: ShareCardThemeId;
  sections: ShareCardSection[];
  createdAt: string;
}
