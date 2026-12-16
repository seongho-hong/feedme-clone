"use client";

import { formatSavedDate } from "@/lib/saved-articles";

/** 저장일을 브라우저 시간대로 보인다. 서버 렌더링과 시간대가 다를 수 있어 hydration 경고를 끈다. */
export function SavedDate({ iso, suffix = "" }: { iso: string; suffix?: string }) {
  return (
    <span suppressHydrationWarning>
      {formatSavedDate(iso)}
      {suffix}
    </span>
  );
}
