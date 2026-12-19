"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { HydrationGate } from "@/components/HydrationGate";
import { LoginButtons } from "@/components/LoginButtons";
import { TopBar } from "@/components/PageHeader";
import { useAccount } from "@/lib/account";
import { cardKey, uniqueVocab } from "@/lib/cards";
import { memoryOf, type Memory } from "@/lib/srs";
import { useStore } from "@/lib/store";
import type { Grade } from "@/lib/types";
import { parseWidgetMarks, type MarkResult } from "@/lib/widget-marks";

/** 연 주소마다 한 번만 반영한다 (화면을 다시 그리거나 개발 모드에서 effect가 두 번 돌아도). */
const useImport = create<{ raw: string | null; results: MarkResult[] | null }>(() => ({ raw: null, results: null }));

const GRADES: Record<Grade, { label: string; tone: string }> = {
  again: { label: "다시", tone: "bg-danger-soft text-danger" },
  good: { label: "이해", tone: "bg-blue-soft text-blue" },
  perfect: { label: "완벽", tone: "bg-violet-soft text-violet" },
};

const MEMORY: Record<Memory, string> = { long: "장기기억", short: "단기기억", none: "아직" };

export function WidgetClient() {
  return (
    <HydrationGate>
      <WidgetImport />
    </HydrationGate>
  );
}

function WidgetImport() {
  const raw = useSearchParams().get("m");
  const { raw: doneRaw, results } = useImport();

  useEffect(() => {
    const done = useImport.getState();
    if (done.results && done.raw === raw) return;
    const s = useStore.getState();
    const keys = new Set(uniqueVocab(s.songs, s.order).map(cardKey));
    const results = s.applyWidgetMarks(parseWidgetMarks(raw, Date.now()), (k) => keys.has(k));
    useImport.setState({ raw, results });
  }, [raw]);

  if (!results || doneRaw !== raw) return null;
  return <Summary raw={raw} results={results} />;
}

function Summary({ raw, results }: { raw: string | null; results: MarkResult[] }) {
  const songs = useStore((s) => s.songs);
  const order = useStore((s) => s.order);
  const cards = useStore((s) => s.cards);
  const account = useAccount();
  const vocab = useMemo(() => new Map(uniqueVocab(songs, order).map((v) => [cardKey(v), v])), [songs, order]);

  const applied = results.filter((r) => r.applied);
  const count = (g: Grade) => applied.filter((r) => r.mark.grade === g).length;
  // 단어마다 마지막으로 고른 답 하나, 최근 것이 위로
  const words = [...new Map(results.map((r) => [cardKey(r.mark), r])).entries()].reverse();
  const outside = words.filter(([key]) => !vocab.has(key)).length;

  return (
    <div className="space-y-5 pb-4">
      <TopBar backHref="/" title="위젯 기록 반영" />

      <section className="card p-5">
        <p className="text-[13px] font-semibold text-ink-2">위젯에서 고른 답</p>
        <p className="mt-1.5 flex items-baseline gap-0.5">
          <span className="text-[30px] leading-none font-semibold tracking-[-0.03em] [font-family:var(--font-display)]">
            {applied.length}
          </span>
          <span className="text-[15px] font-bold text-ink-2">개 반영</span>
        </p>
        {applied.length > 0 ? (
          <div className="mt-3 flex gap-1.5">
            {(["again", "good", "perfect"] as const).map((g) => (
              <span key={g} className={`inline-flex h-7 items-center gap-1 rounded-full px-3 text-[13px] font-semibold ${GRADES[g].tone}`}>
                {GRADES[g].label} <span className="num">{count(g)}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-[14px] leading-relaxed break-keep text-ink-3">
            {results.length
              ? "새로 반영할 답이 없어요. 이미 반영했거나, 앱에서 더 나중에 학습한 단어예요."
              : "반영할 답이 없어요. 위젯에서 다시·이해·완벽을 고른 뒤 '앱에 반영'을 눌러 주세요."}
          </p>
        )}
        <p className="mt-3 text-[13px] leading-relaxed break-keep text-ink-3">
          앱에서 고른 것과 똑같이 다음 복습 날짜와 기억 단계(단기기억·장기기억)가 바뀌어요.
        </p>
      </section>

      {account.enabled && !account.loading && !account.user && (
        <section className="card space-y-3 p-5">
          <p className="text-[14px] leading-relaxed break-keep text-ink-2">
            지금은 이 브라우저에만 저장했어요. 로그인하면 다른 기기와 홈 화면에 추가한 Utango에도 같이 반영돼요.
          </p>
          <LoginButtons next={raw ? `/widget?m=${encodeURIComponent(raw)}` : "/widget"} />
        </section>
      )}
      {account.user && applied.length > 0 && (
        <p className="px-1 text-[13px] text-ink-3">계정에 저장했어요. 다른 기기에도 곧 반영돼요.</p>
      )}

      {words.length > 0 && (
        <section className="card divide-y divide-line px-5">
          {words.map(([key, r]) => {
            const item = vocab.get(key);
            return (
              <div key={key} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-jp text-[17px] font-semibold">{r.mark.word}</p>
                  <p className="truncate text-[13px] text-ink-3">
                    {item ? `${item.reading} · ${item.meaning}` : "단어장에 없는 단어"}
                  </p>
                </div>
                <span className="shrink-0 text-[12px] font-semibold text-ink-2">{MEMORY[memoryOf(cards[key])]}</span>
                <span className={`inline-flex h-7 shrink-0 items-center rounded-full px-3 text-[13px] font-semibold ${GRADES[r.mark.grade].tone}`}>
                  {GRADES[r.mark.grade].label}
                </span>
              </div>
            );
          })}
        </section>
      )}
      {outside > 0 && (
        <p className="px-1 text-[13px] leading-relaxed break-keep text-ink-3">
          단어장에 없는 단어 {outside}개는 기록만 남겨 뒀어요. 이 단어가 나오는 노래를 추가하면 이어서 학습해요.
        </p>
      )}

      <div className="grid gap-2.5">
        <Link href="/review" className="btn-primary press flex h-[52px] items-center justify-center text-[15px] font-bold">
          학습하러 가기
        </Link>
        <Link href="/vocab" className="btn-ghost press flex h-[52px] items-center justify-center text-[15px] font-semibold">
          단어장 보기
        </Link>
      </div>
    </div>
  );
}
