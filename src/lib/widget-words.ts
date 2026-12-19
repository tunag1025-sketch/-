import { cardKey, uniqueVocab } from "./cards";
import { buildQueue } from "./review";
import { dayKey } from "./stats";
import type { CardState, Song } from "./types";

/** 폰 위젯이 알아보는 첫 줄의 머리말 */
export const WIDGET_HEADER = "UTANGO-WIDGET 1";

const clean = (s: string) => s.replace(/[|\r\n]+/g, " ").trim();
const b36 = (ms: number) => Math.floor(ms / 1000).toString(36);

/** 카드 상태 한 칸: `기한,간격,쉬움,연속,다시,완벽연속,맞힘,장기기억,마지막 학습` (시각은 초를 36진수로) */
function packCard(c: CardState): string {
  return [
    b36(c.due),
    c.interval,
    Math.round(c.ease * 100) / 100,
    c.reps,
    c.lapses,
    c.perfect ?? 0,
    c.correct ?? c.reps,
    c.learned ? 1 : 0,
    b36(c.lastReviewed ?? c.updatedAt ?? 0),
  ].join(",");
}

/**
 * 폰 위젯에 넣을 단어장 글. 첫 줄은 `머리말|날짜|하루 새 단어 수`, 다음 줄부터 단어마다 `단어|읽는 법|뜻|카드`.
 * 아직 안 배운 단어는 앱이 배우는 차례(buildQueue)대로 앞에 두고, 카드 칸은 비운다.
 */
export function widgetWordList(
  songs: Record<string, Song>,
  order: string[],
  cards: Record<string, CardState>,
  now: number,
  dailyNew: number,
): { text: string; count: number } {
  const vocab = uniqueVocab(songs, order);
  const byKey = new Map(vocab.map((v) => [cardKey(v), v]));
  const freshKeys = buildQueue(songs, order, cards, now, { newLimit: Infinity })
    .queue.filter((e) => e.kind === "word" && !cards[e.key])
    .map((e) => e.key);
  const fresh = new Set(freshKeys);
  const items = [
    ...freshKeys.flatMap((k) => byKey.get(k) ?? []),
    ...vocab.filter((v) => !fresh.has(cardKey(v))),
  ];
  const lines = items.map((v) => {
    const card = cards[cardKey(v)];
    return [clean(v.word), clean(v.reading), clean(v.meaning), card ? packCard(card) : ""].join("|");
  });
  return { text: [`${WIDGET_HEADER}|${dayKey(now)}|${dailyNew}`, ...lines].join("\n"), count: lines.length };
}
