"use client";

import { BookmarkIcon, ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { ResultView } from "@/components/converter/result-view";
import { SidePanels } from "@/components/converter/side-panels";
import { DeleteArticleButton } from "@/components/saved/delete-article-button";
import { SavedDate } from "@/components/saved/saved-date";
import { buildExportMarkdown, type PromptId } from "@/lib/markdown/export";
import { toConvertedPage, type SavedArticleRow } from "@/lib/saved-articles";

/** 저장한 글 상세: 변환 결과 화면과 같은 배치에 저장일과 삭제를 더한다. */
export function SavedArticleView({ article }: { article: SavedArticleRow }) {
  const router = useRouter();
  const page = useMemo(() => toConvertedPage(article), [article]);
  const markdown = useMemo(() => buildExportMarkdown(page), [page]);
  const [promptId, setPromptId] = useState<PromptId>("none");
  const [custom, setCustom] = useState("");

  return (
    <>
      <Link
        href="/saved"
        className="inline-flex items-center gap-1 self-start text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ChevronLeftIcon className="size-3.5" />
        저장한 글
      </Link>
      <ResultView
        page={page}
        meta={
          <span className="inline-flex items-center gap-1.5">
            <BookmarkIcon className="size-3.5" />
            <SavedDate iso={article.saved_at} suffix=" 저장" />
          </span>
        }
        actions={
          <DeleteArticleButton
            id={article.id}
            title={page.title || page.site}
            variant="button"
            onDeleted={() => router.push("/saved")}
          />
        }
        panels={
          <SidePanels
            page={page}
            markdown={markdown}
            promptId={promptId}
            custom={custom}
            onPromptChange={setPromptId}
            onCustomChange={setCustom}
          />
        }
      />
    </>
  );
}
