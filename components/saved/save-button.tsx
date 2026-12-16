"use client";

import { BookmarkIcon, CheckIcon, RefreshCwIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { getSaveStatus, saveArticle } from "@/app/saved/actions";
import { Button } from "@/components/ui/button";
import type { ConvertedPage } from "@/lib/convert";
import { formatSavedShortDate, homeWithUrl, loginPathFor } from "@/lib/saved-articles";

type Status =
  | { kind: "checking" }
  | { kind: "signed-out" }
  | { kind: "new" }
  | { kind: "saved-before"; savedAt: string }
  | { kind: "saving"; resave: boolean }
  | { kind: "saved" };

/** 변환 결과 화면 제목 카드의 저장 버튼. 결과(page)가 바뀌면 상태를 다시 묻는다. */
export function SaveButton({ page }: { page: ConvertedPage }) {
  const router = useRouter();
  // 상태는 그것을 정한 결과(page)와 함께 둔다. 결과가 바뀌면 새 응답이 올 때까지 확인 중이다.
  const [state, setState] = useState<{ page: ConvertedPage; status: Status } | null>(null);
  const status: Status = state?.page === page ? state.status : { kind: "checking" };
  const setStatus = (next: Status) => setState({ page, status: next });

  useEffect(() => {
    let alive = true;
    const setStatus = (next: Status) => setState({ page, status: next });
    getSaveStatus(page.url)
      .then((s) => {
        if (!alive) return;
        if (!s.signedIn) setStatus({ kind: "signed-out" });
        else if (s.savedAt) setStatus({ kind: "saved-before", savedAt: s.savedAt });
        else setStatus({ kind: "new" });
      })
      // 상태를 모르면 처음 저장하는 것처럼 두고, 실제 저장 결과로 판단한다.
      .catch(() => alive && setStatus({ kind: "new" }));
    return () => {
      alive = false;
    };
  }, [page]);

  const goLogin = () => router.push(loginPathFor(homeWithUrl(page.url)));

  async function save() {
    if (status.kind === "signed-out") return goLogin();
    if (status.kind !== "new" && status.kind !== "saved-before") return;
    const before = status;
    const resave = before.kind === "saved-before";
    setStatus({ kind: "saving", resave });
    const result = await saveArticle(page).catch(() => null);
    if (result?.ok) {
      setStatus({ kind: "saved" });
      toast.success(resave ? "최신 내용으로 다시 저장했습니다" : "저장했습니다", {
        description: "저장한 글 목록 맨 위에 있습니다.",
        action: { label: "목록 보기", onClick: () => router.push("/saved") },
      });
      return;
    }
    if (result?.reason === "auth") {
      setStatus({ kind: "signed-out" });
      return goLogin();
    }
    setStatus(before);
    toast.error("저장하지 못했습니다", {
      description: "잠시 뒤 다시 시도해 주세요. 변환 결과는 그대로 남아 있습니다.",
    });
  }

  if (status.kind === "saved") {
    return (
      <>
        <span className="inline-flex h-8 items-center gap-1 px-2.5 text-sm font-medium">
          <CheckIcon className="size-4" />
          저장됨
        </span>
        <Link
          href="/saved"
          className="text-xs text-muted-foreground underline-offset-3 hover:text-foreground hover:underline"
        >
          저장한 글 보기
        </Link>
      </>
    );
  }

  if (status.kind === "saving") {
    return (
      <Button variant="outline" size="sm" disabled>
        <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
        저장 중…
      </Button>
    );
  }

  if (status.kind === "saved-before") {
    return (
      <>
        <Button variant="outline" size="sm" onClick={save}>
          <RefreshCwIcon />
          최신으로 다시 저장
        </Button>
        <span className="text-xs text-muted-foreground">
          {formatSavedShortDate(status.savedAt)}에 저장한 글입니다
        </span>
      </>
    );
  }

  return (
    <Button variant="outline" size="sm" disabled={status.kind === "checking"} onClick={save}>
      <BookmarkIcon />
      저장하기
    </Button>
  );
}
