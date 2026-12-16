import { BookmarkIcon } from "lucide-react";
import Link from "next/link";

import { DeleteArticleButton } from "@/components/saved/delete-article-button";
import { SavedDate } from "@/components/saved/saved-date";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export type SavedArticleItem = {
  id: string;
  title: string;
  site: string;
  favicon: string;
  savedAt: string;
};

/** 저장한 글 목록. 순서는 받은 그대로(최근 저장순) 보인다. */
export function SavedArticleList({ articles }: { articles: SavedArticleItem[] }) {
  if (articles.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BookmarkIcon />
          </EmptyMedia>
          <EmptyTitle className="text-base">아직 저장한 글이 없습니다</EmptyTitle>
          <EmptyDescription>변환 결과 화면에서 저장하기를 누르면 여기에 모입니다.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link href="/" className={buttonVariants({ size: "sm" })}>
            글 변환하러 가기
          </Link>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <>
      <p className="-mt-3 text-sm text-muted-foreground">
        {articles.length.toLocaleString()}개 · 최근에 저장한 글이 위에 옵니다.
      </p>
      <Card className="gap-0 py-0">
        <ul className="divide-y">
          {articles.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-4 py-3.5 hover:bg-muted/60">
              <Link href={`/saved/${a.id}`} className="group flex min-w-0 flex-1 flex-col gap-1">
                <span className="line-clamp-2 text-[15px] leading-snug font-semibold wrap-anywhere underline-offset-3 group-hover:underline">
                  {a.title || a.site}
                </span>
                <span className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted-foreground">
                  {a.favicon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.favicon} alt="" width={16} height={16} className="size-4 rounded-sm" />
                  ) : null}
                  <span>{a.site}</span>
                  <span aria-hidden>·</span>
                  <SavedDate iso={a.savedAt} suffix=" 저장" />
                </span>
              </Link>
              <DeleteArticleButton id={a.id} title={a.title || a.site} variant="icon" />
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
