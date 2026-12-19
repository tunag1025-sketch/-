import { cardKey, cardTime } from "./cards";
import { newCard, schedule } from "./srs";
import { dayKey } from "./stats";
import type { CardState, Grade } from "./types";

/** 폰 위젯에서 고른 답 하나: 어떤 단어에 언제 다시·이해·완벽 중 무엇을 골랐는지 */
export type WidgetMark = { word: string; grade: Grade; at: number };

/** 반영한 결과: applied가 false면 이미 반영했거나 앱에서 더 나중에 학습한 답이다. */
export type MarkResult = { mark: WidgetMark; applied: boolean };

const GRADE_OF: Record<string, Grade> = { a: "again", g: "good", p: "perfect" };
const CODE_OF: Record<Grade, string> = { again: "a", good: "g", perfect: "p" };
const MAX_MARKS = 200;
const OLDEST = Date.UTC(2026, 0, 1);
const DAY = 24 * 60 * 60_000;

/** 위젯이 여는 주소의 m 값: `단어.답.시각` 을 쉼표로 잇는다. 답은 a·g·p, 시각은 초를 36진수로. */
export function encodeWidgetMarks(marks: WidgetMark[]): string {
  return marks.map((m) => `${m.word}.${CODE_OF[m.grade]}.${Math.floor(m.at / 1000).toString(36)}`).join(",");
}

/** 위젯이 연 주소의 m 값을 읽는다. 읽을 수 없는 조각은 버리고, 고른 시각 순으로 돌려준다. */
export function parseWidgetMarks(param: string | null, now: number): WidgetMark[] {
  if (!param) return [];
  const out: WidgetMark[] = [];
  for (const part of param.split(",").slice(0, MAX_MARKS)) {
    const m = /^(.+)\.([agp])\.([0-9a-z]{1,10})$/.exec(part.trim());
    if (!m) continue;
    const word = m[1].normalize("NFKC").trim();
    const at = parseInt(m[3], 36) * 1000;
    // 폰 시계가 조금 빠를 수 있어 하루까지는 받는다.
    if (!word || word.length > 30 || !(at >= OLDEST && at <= now + DAY)) continue;
    out.push({ word, grade: GRADE_OF[m[2]], at });
  }
  return out.sort((a, b) => a.at - b.at);
}

type Logs = {
  cards: Record<string, CardState>;
  reviewLog: Record<string, number>;
  newLog: Record<string, number>;
};

/**
 * 위젯의 답을 앱의 단어 카드에 넣는다. 앱에서 답을 고른 것과 같은 규칙(schedule)으로, 위젯에서 고른 시각 기준.
 * 카드가 그 시각이나 그 뒤에 이미 바뀌었으면 건너뛴다: 같은 주소를 다시 열었거나, 앱에서 더 나중에 학습한 경우.
 * 단어장에 있는 단어(inVocab)를 처음 배운 답은 그날 배운 새 단어로 센다 (앱에서 학습한 것과 똑같이).
 */
export function applyWidgetMarks(
  data: Logs,
  marks: WidgetMark[],
  inVocab: (key: string) => boolean,
): Logs & { results: MarkResult[] } {
  const cards = { ...data.cards };
  const reviewLog = { ...data.reviewLog };
  const newLog = { ...data.newLog };
  const results = marks.map((mark): MarkResult => {
    const key = cardKey(mark);
    const card = cards[key];
    if (card && cardTime(card) >= mark.at) return { mark, applied: false };
    // 고친 시각도 고른 시각으로 둔다: 다른 기기에서 더 나중에 학습한 카드가 있으면 동기화 때 그쪽이 남는다.
    cards[key] = { ...schedule(card ?? newCard(mark.at), mark.grade, mark.at), updatedAt: mark.at };
    const day = dayKey(mark.at);
    reviewLog[day] = (reviewLog[day] ?? 0) + 1;
    if (!card && inVocab(key)) newLog[day] = (newLog[day] ?? 0) + 1;
    return { mark, applied: true };
  });
  return { cards, reviewLog, newLog, results };
}
