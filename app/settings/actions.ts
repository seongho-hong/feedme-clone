"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

export type UpdateProfileState = { status: "idle" | "success" | "error"; message?: string };

export async function updateDisplayName(
  _prev: UpdateProfileState,
  formData: FormData,
): Promise<UpdateProfileState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return { status: "error", message: "로그인이 필요합니다." };

  const displayName = String(formData.get("display_name") ?? "").trim();
  if (displayName.length > 50) {
    return { status: "error", message: "이름은 50자 이하로 입력해 주세요." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName || null })
    .eq("id", userId);
  if (error) return { status: "error", message: error.message };

  revalidatePath("/settings");
  return { status: "success", message: "저장했습니다." };
}
