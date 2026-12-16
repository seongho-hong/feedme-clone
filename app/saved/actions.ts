"use server";

import { revalidatePath } from "next/cache";

import type { ConvertedPage } from "@/lib/convert";
import { createClient } from "@/lib/supabase/server";
import { parseHttpUrl } from "@/lib/url";

export type SaveStatus = { signedIn: boolean; savedAt: string | null };

export type SaveResult =
  | { ok: true; savedAt: string }
  | { ok: false; reason: "auth" | "invalid" | "error" };

export type DeleteResult = { ok: boolean };

async function currentUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims?.sub ?? null };
}

/** 변환 결과 화면이 저장 버튼 상태를 정할 때 묻는다. */
export async function getSaveStatus(url: string): Promise<SaveStatus> {
  const { supabase, userId } = await currentUser();
  if (!userId) return { signedIn: false, savedAt: null };

  // RLS limits this to the signed-in user's rows.
  const { data } = await supabase
    .from("saved_articles")
    .select("saved_at")
    .eq("url", url)
    .maybeSingle();
  return { signedIn: true, savedAt: data?.saved_at ?? null };
}

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** 변환 결과를 스냅샷으로 저장한다. 같은 원문 주소면 내용을 바꾸고 맨 위로 올린다. */
export async function saveArticle(page: ConvertedPage): Promise<SaveResult> {
  const { supabase, userId } = await currentUser();
  if (!userId) return { ok: false, reason: "auth" };

  const url = parseHttpUrl(text(page?.url));
  if (!url || typeof page.content !== "string") return { ok: false, reason: "invalid" };

  const savedAt = new Date().toISOString();
  const { error } = await supabase.from("saved_articles").upsert(
    {
      user_id: userId,
      url: url.href,
      site: text(page.site),
      title: text(page.title),
      author: text(page.author),
      published: text(page.published),
      favicon: text(page.favicon),
      word_count: Number.isFinite(page.wordCount) ? Math.max(0, Math.trunc(page.wordCount)) : 0,
      content: page.content,
      saved_at: savedAt,
    },
    { onConflict: "user_id,url" },
  );
  if (error) return { ok: false, reason: "error" };
  return { ok: true, savedAt };
}

export async function deleteArticle(id: string): Promise<DeleteResult> {
  const { supabase, userId } = await currentUser();
  if (!userId) return { ok: false };

  const { data, error } = await supabase
    .from("saved_articles")
    .delete()
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return { ok: false };

  revalidatePath("/saved");
  return { ok: true };
}
