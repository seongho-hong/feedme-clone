import { CalendarIcon, ExternalLinkIcon, UserIcon } from "lucide-react";

import { MarkdownView } from "@/components/converter/markdown-view";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ConvertedPage } from "@/lib/convert";
import { formatPublished } from "@/lib/markdown/export";

/** 넓은 화면: 제목 헤더·본문은 왼쪽, 패널은 오른쪽. 좁은 화면: 헤더 → 패널 → 본문. */
export const RESULT_GRID =
  "grid grid-cols-1 gap-4 @[820px]:grid-cols-[minmax(0,1fr)_300px] @[820px]:gap-x-6 @[820px]:gap-y-0 *:min-w-0";

export function ResultView({
  page,
  panels,
  actions,
  meta,
}: {
  page: ConvertedPage;
  panels: React.ReactNode;
  /** 제목 카드 오른쪽 위의 동작(저장·삭제) */
  actions?: React.ReactNode;
  /** 메타 줄 맨 앞에 붙는 항목(저장일) */
  meta?: React.ReactNode;
}) {
  const published = formatPublished(page.published);
  return (
    <div className={RESULT_GRID} data-testid="result">
      <Card className="gap-2 px-5 @[520px]:px-6 @[820px]:rounded-b-none @[820px]:ring-0 @[820px]:border @[820px]:border-b-0">
        <header className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {page.favicon ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={page.favicon} alt="" width={16} height={16} className="size-4 rounded-sm" />
                ) : null}
                <span data-testid="result-site">{page.site}</span>
              </div>
              <h2 className="text-xl leading-tight font-semibold tracking-tight text-pretty wrap-anywhere @[520px]:text-2xl">
                {page.title || page.site}
              </h2>
            </div>
            {actions ? (
              <div className="flex shrink-0 flex-col items-end gap-1 text-right">{actions}</div>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
            {meta}
            {page.author ? (
              <span className="inline-flex items-center gap-1.5">
                <UserIcon className="size-3.5" />
                {page.author}
              </span>
            ) : null}
            {published ? (
              <span className="inline-flex items-center gap-1.5">
                <CalendarIcon className="size-3.5" />
                {published}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <ExternalLinkIcon className="size-3.5" />
              <a
                href={page.url}
                target="_blank"
                rel="noreferrer noopener"
                className="underline-offset-3 wrap-anywhere hover:underline"
              >
                원문 보기
              </a>
            </span>
          </div>
        </header>
      </Card>

      <div className="@[820px]:order-none @[820px]:col-start-2 @[820px]:row-span-2 @[820px]:row-start-1 @[820px]:self-start @[820px]:sticky @[820px]:top-4">
        {panels}
      </div>

      <Card className="px-5 @[520px]:px-6 @[820px]:rounded-t-none @[820px]:ring-0 @[820px]:border @[820px]:border-t">
        <MarkdownView markdown={page.content} />
      </Card>
    </div>
  );
}

export function ResultSkeleton() {
  return (
    <div className={RESULT_GRID} aria-busy="true" data-testid="loading">
      <Card className="gap-3 px-6 @[820px]:rounded-b-none">
        <Skeleton className="h-3 w-30" />
        <Skeleton className="h-6.5 w-4/5" />
        <Skeleton className="h-3.5 w-1/2" />
      </Card>
      <div className="flex flex-col gap-4 @[820px]:col-start-2 @[820px]:row-span-2 @[820px]:row-start-1">
        <Card size="sm" className="px-4">
          <Skeleton className="h-3.5 w-2/5" />
          <Skeleton className="h-8" />
        </Card>
        <Card size="sm" className="px-4">
          <Skeleton className="h-3.5 w-1/2" />
          <Skeleton className="h-15" />
          <Skeleton className="h-9" />
        </Card>
      </div>
      <Card className="gap-2.5 px-6 @[820px]:rounded-t-none">
        <Skeleton className="h-3.5" />
        <Skeleton className="h-3.5" />
        <Skeleton className="h-3.5 w-7/10" />
        <Skeleton className="mt-3.5 h-4.5 w-2/5" />
        <Skeleton className="h-3.5" />
        <Skeleton className="h-3.5 w-85/100" />
      </Card>
    </div>
  );
}
