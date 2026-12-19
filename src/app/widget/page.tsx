import { Suspense } from "react";
import { HydrationGate } from "@/components/HydrationGate";
import { WidgetClient } from "./widget-client";

/** 폰 위젯의 '앱에 반영'이 여는 화면: 위젯에서 고른 다시·이해·완벽을 단어 카드에 넣는다. */
export default function Page() {
  return (
    <Suspense fallback={<HydrationGate>{null}</HydrationGate>}>
      <WidgetClient />
    </Suspense>
  );
}
