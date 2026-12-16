import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/profile-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/auth/login?next=/settings");

  // RLS limits this query to the signed-in user's own row.
  const { data: profile } = await supabase
    .from("profiles")
    .select("email, display_name")
    .eq("id", userId)
    .single();

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 items-center p-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-lg font-medium tracking-normal">설정</CardTitle>
          <CardDescription>프로필 정보를 확인하고 이름을 바꿀 수 있습니다.</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            email={profile?.email ?? String(data?.claims?.email ?? "")}
            displayName={profile?.display_name ?? ""}
          />
        </CardContent>
      </Card>
    </main>
  );
}
