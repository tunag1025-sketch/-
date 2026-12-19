import { describe, expect, it } from "vitest";
import { newCard, schedule } from "../srs";
import type { CardState, Song, VocabItem } from "../types";
import { WIDGET_HEADER, widgetWordList } from "../widget-words";

const now = Date.UTC(2026, 11, 19, 3);

function song(id: string, words: [string, string, string][]): Song {
  const vocab = words.map(
    ([word, reading, meaning]) =>
      ({ id: `${id}:${word}`, songId: id, word, reading, meaning, lines: [], examples: [] }) as unknown as VocabItem,
  );
  return { id, title: id, artist: "", level: "N4", createdAt: 0, lines: [], status: "ready", vocab, grammar: [] };
}

const songs = {
  a: song("a", [["君", "きみ", "너"], ["夢", "ゆめ", "꿈"], ["空", "そら", "하늘"]]),
  b: song("b", [["星", "ほし", "별"], ["夢", "ゆめ", "꿈"]]),
};
const order = ["a", "b"];

describe("위젯용 단어장 글", () => {
  it("첫 줄은 머리말·날짜·하루 새 단어 수, 단어마다 한 줄 (겹치는 단어는 한 번)", () => {
    const { text, count } = widgetWordList(songs, order, {}, now, 20);
    const lines = text.split("\n");
    expect(lines[0]).toMatch(new RegExp(`^${WIDGET_HEADER}\\|2026-12-19\\|20$`));
    expect(count).toBe(4);
    expect(lines.slice(1)).toEqual(["君|きみ|너|", "星|ほし|별|", "夢|ゆめ|꿈|", "空|そら|하늘|"]);
  });

  it("안 배운 단어를 앱이 배우는 차례로 앞에 두고, 배운 단어에는 카드 상태를 붙인다", () => {
    const learned: CardState = { ...schedule(newCard(now - 1000), "perfect", now - 1000), learned: true };
    const { text } = widgetWordList(songs, order, { 君: learned }, now, 10);
    const lines = text.split("\n").slice(1);
    // 노래마다 돌아가며 하나씩: a의 夢, b의 星, a의 空, 그 뒤에 배운 君
    expect(lines.map((l) => l.split("|")[0])).toEqual(["夢", "星", "空", "君"]);
    const state = lines[3].split("|")[3].split(",");
    expect(parseInt(state[0], 36) * 1000).toBe(Math.floor(learned.due / 1000) * 1000);
    expect(state.slice(1, 8)).toEqual(["4", "2.65", "1", "0", "1", "1", "1"]);
    expect(parseInt(state[8], 36) * 1000).toBe(Math.floor((now - 1000) / 1000) * 1000);
  });

  it("칸을 가르는 | 와 줄바꿈은 뜻에서 지운다", () => {
    const odd = { c: song("c", [["恋", "こい", "사랑|연애\n그리움"]]) };
    expect(widgetWordList(odd, ["c"], {}, now, 20).text.split("\n")[1]).toBe("恋|こい|사랑 연애 그리움|");
  });
});
