"use client";

import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { deleteArticle } from "@/app/saved/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/** 저장한 글 하나를 확인 대화상자를 거쳐 삭제한다. */
export function DeleteArticleButton({
  id,
  title,
  variant,
  onDeleted,
}: {
  id: string;
  title: string;
  /** 목록 줄의 아이콘 버튼인지, 상세 화면의 글자 버튼인지 */
  variant: "icon" | "button";
  onDeleted?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function confirm() {
    setPending(true);
    const result = await deleteArticle(id).catch(() => null);
    setPending(false);
    if (!result?.ok) {
      toast.error("삭제하지 못했습니다", { description: "잠시 뒤 다시 시도해 주세요." });
      return;
    }
    setOpen(false);
    toast.success("삭제했습니다", { description: title });
    onDeleted?.();
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <AlertDialogTrigger
        render={
          variant === "icon" ? (
            <Button variant="ghost" size="icon-sm" aria-label="삭제" title="삭제" />
          ) : (
            <Button variant="outline" size="sm" />
          )
        }
      >
        <Trash2Icon />
        {variant === "button" ? "삭제" : null}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>이 글을 삭제할까요?</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            “{title}” 글이 저장한 글 목록에서 사라집니다. 되돌릴 수 없습니다.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>취소</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={pending} onClick={confirm}>
            {pending ? "삭제 중…" : "삭제"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
