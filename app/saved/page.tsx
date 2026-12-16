import { CircleAlertIcon } from "lucide-react";
import { redirect } from "next/navigation";

import { SavedArticleList } from "@/components/saved/saved-article-list";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "저장한 글 — FeedMe" };

export default async function SavedPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/auth/login?next=/saved");

  // RLS limits this to the signed-in user's rows.
  const { data, error } = await supabase
    .from("saved_articles")
    .select("id, title, site, favicon, saved_at")
    .order("saved_at", { ascending: false });

  return (
    <main className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-5 px-4 pt-6 pb-10">
      <h1 className="text-[22px] font-semibold tracking-tight">저장한 글</h1>
      {error ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>저장한 글을 불러오지 못했습니다</AlertTitle>
          <AlertDescription>잠시 뒤 새로고침해 주세요. 저장한 글은 지워지지 않았습니다.</AlertDescription>
        </Alert>
      ) : (
        <SavedArticleList
          articles={(data ?? []).map((row) => ({
            id: row.id,
            title: row.title,
            site: row.site,
            favicon: row.favicon,
            savedAt: row.saved_at,
          }))}
        />
      )}
    </main>
  );
}
