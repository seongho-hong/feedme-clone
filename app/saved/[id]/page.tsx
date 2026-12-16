import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { SavedArticleView } from "@/components/saved/saved-article-view";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type { SavedArticleRow } from "@/lib/saved-articles";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function SavedArticlePage({ params }: PageProps<"/saved/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect(`/auth/login?next=${encodeURIComponent(`/saved/${id}`)}`);

  // RLS hides other users' rows, so someone else's id reads as "not found".
  const { data, error } = UUID.test(id)
    ? await supabase
        .from("saved_articles")
        .select("id, url, site, title, author, published, favicon, word_count, content, saved_at")
        .eq("id", id)
        .maybeSingle<SavedArticleRow>()
    : { data: null, error: null };
  if (error) throw new Error("저장한 글을 불러오지 못했습니다.");

  return (
    <main className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col gap-4 px-4 pt-6 pb-10 @container">
      {data ? (
        <SavedArticleView article={data} />
      ) : (
        <Empty className="mx-auto w-full max-w-[680px] border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchIcon />
            </EmptyMedia>
            <EmptyTitle className="text-base">저장한 글을 찾을 수 없습니다</EmptyTitle>
            <EmptyDescription>삭제되었거나 다른 계정에서 저장한 글입니다.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/saved" className={buttonVariants({ variant: "outline", size: "sm" })}>
              저장한 글 목록으로
            </Link>
          </EmptyContent>
        </Empty>
      )}
    </main>
  );
}
