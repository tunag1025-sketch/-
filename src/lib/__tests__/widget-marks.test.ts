import { describe, expect, it } from "vitest";
import { newCard, schedule } from "../srs";
import { dayKey } from "../stats";
import type { CardState } from "../types";
import { applyWidgetMarks, encodeWidgetMarks, parseWidgetMarks, type WidgetMark } from "../widget-marks";

const NOW = Date.UTC(2026, 11, 19, 3, 0);
const MIN = 60_000;
const at = (min: number) => NOW - min * MIN;
const empty = () => ({ cards: {} as Record<string, CardState>, reviewLog: {}, newLog: {} });

describe("위젯 답 주소", () => {
  it("쓴 것을 그대로 읽는다 (초 단위)", () => {
    const marks: WidgetMark[] = [
      { word: "君", grade: "good", at: at(30) },
      { word: "抱きしめる", grade: "again", at: at(20) },
      { word: "夢", grade: "perfect", at: at(10) },
    ];
    expect(parseWidgetMarks(encodeWidgetMarks(marks), NOW)).toEqual(marks);
  });

  it("고른 시각 순으로 돌려주고, 읽을 수 없는 조각은 버린다", () => {
    const t = (min: number) => Math.floor(at(min) / 1000).toString(36);
    const raw = [`夢.g.${t(5)}`, `空.x.${t(9)}`, `.g.${t(8)}`, `星.a.${t(7)}`, "엉터리", `花.p.${t(-60 * 48)}`].join(",");
    expect(parseWidgetMarks(raw, NOW).map((m) => m.word)).toEqual(["星", "夢"]);
  });

  it("값이 없으면 빈 목록", () => {
    expect(parseWidgetMarks(null, NOW)).toEqual([]);
    expect(parseWidgetMarks("", NOW)).toEqual([]);
  });
});

describe("위젯 답 반영", () => {
  it("앱에서 고른 것과 같은 규칙으로 카드를 만든다", () => {
    const marks: WidgetMark[] = [{ word: "君", grade: "good", at: at(10) }];
    const out = applyWidgetMarks(empty(), marks, () => true);
    expect(out.cards["君"]).toEqual({ ...schedule(newCard(at(10)), "good", at(10)), updatedAt: at(10) });
    expect(out.results).toEqual([{ mark: marks[0], applied: true }]);
    expect(out.reviewLog[dayKey(at(10))]).toBe(1);
    expect(out.newLog[dayKey(at(10))]).toBe(1);
  });

  it("같은 단어의 답을 차례로 쌓는다: 완벽 세 번이면 장기기억", () => {
    const marks: WidgetMark[] = [1, 2, 3].map((n) => ({ word: "夢", grade: "perfect" as const, at: at(40 - n) }));
    const out = applyWidgetMarks(empty(), marks, () => true);
    expect(out.cards["夢"].learned).toBe(true);
    expect(out.cards["夢"].perfect).toBe(3);
    expect(out.reviewLog[dayKey(at(10))]).toBe(3);
    expect(out.newLog[dayKey(at(10))]).toBe(1);
  });

  it("같은 주소를 다시 열면 아무것도 바꾸지 않는다", () => {
    const marks: WidgetMark[] = [
      { word: "君", grade: "good", at: at(10) },
      { word: "空", grade: "again", at: at(5) },
    ];
    const first = applyWidgetMarks(empty(), marks, () => true);
    const again = applyWidgetMarks(first, marks, () => true);
    expect(again.results.every((r) => !r.applied)).toBe(true);
    expect(again.cards).toEqual(first.cards);
    expect(again.reviewLog).toEqual(first.reviewLog);
  });

  it("앱에서 더 나중에 학습한 단어는 건너뛴다", () => {
    const later = { ...schedule(newCard(at(3)), "perfect", at(3)), updatedAt: at(3) };
    const out = applyWidgetMarks({ ...empty(), cards: { 君: later } }, [{ word: "君", grade: "again", at: at(10) }], () => true);
    expect(out.results[0].applied).toBe(false);
    expect(out.cards["君"]).toBe(later);
  });

  it("앱에서 먼저 배운 카드에 이어서 반영한다", () => {
    const before = { ...schedule(newCard(at(60 * 24 * 3)), "good", at(60 * 24 * 3)), updatedAt: at(60 * 24 * 3) };
    const out = applyWidgetMarks({ ...empty(), cards: { 君: before } }, [{ word: "君", grade: "good", at: at(10) }], () => true);
    expect(out.cards["君"].reps).toBe(2);
    expect(out.cards["君"].interval).toBe(3);
    expect(out.newLog).toEqual({});
  });

  it("단어장에 없는 단어는 카드만 남기고 새 단어로 세지 않는다", () => {
    const out = applyWidgetMarks(empty(), [{ word: "虹", grade: "good", at: at(10) }], () => false);
    expect(out.cards["虹"]).toBeDefined();
    expect(out.newLog).toEqual({});
    expect(out.reviewLog[dayKey(at(10))]).toBe(1);
  });
});
