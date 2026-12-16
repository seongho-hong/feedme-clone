"use client";

import { CheckIcon, CopyIcon, DownloadIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ConvertedPage } from "@/lib/convert";
import {
  LLM_SERVICES,
  PROMPT_PRESETS,
  buildFileName,
  buildLlmUrl,
  buildPreview,
  buildSendText,
  chooseDelivery,
  countChars,
  type LlmTarget,
  type PromptId,
} from "@/lib/markdown/export";

type Props = {
  page: ConvertedPage;
  markdown: string;
  promptId: PromptId;
  custom: string;
  onPromptChange: (id: PromptId) => void;
  onCustomChange: (value: string) => void;
};

function currentPrompt(promptId: PromptId, custom: string) {
  if (promptId === "custom") return custom.trim();
  return PROMPT_PRESETS.find((p) => p.id === promptId)?.text ?? "";
}

export function SidePanels(props: Props) {
  return (
    <aside className="flex flex-col gap-4" aria-label="내보내기와 LLM 전달">
      <ExportPanel page={props.page} markdown={props.markdown} />
      <LlmPanel {...props} />
    </aside>
  );
}

function ExportPanel({ page, markdown }: Pick<Props, "page" | "markdown">) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown);
    } catch {
      toast.error("복사하지 못했습니다", {
        description: "브라우저가 클립보드 접근을 막았습니다.",
      });
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
    toast.success("Markdown을 복사했습니다", {
      description: `${countChars(markdown).toLocaleString()}자`,
    });
  }

  function download() {
    const name = buildFileName(page);
    const url = URL.createObjectURL(
      new Blob([markdown], { type: "text/markdown;charset=utf-8" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("다운로드를 시작했습니다", { description: name });
  }

  return (
    <Card size="sm" className="px-4" data-testid="export-panel">
      <h3 className="text-[13px] font-semibold">내보내기</h3>
      <p className="-mt-1.5 text-[12.5px] text-muted-foreground" data-testid="stat">
        {page.wordCount.toLocaleString()}단어 · {countChars(markdown).toLocaleString()}자
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" className="flex-1" onClick={copy}>
          {copied ? <CheckIcon /> : <CopyIcon />}
          <span>{copied ? "복사됨" : "복사하기"}</span>
        </Button>
        <Button variant="outline" size="sm" className="flex-1" onClick={download}>
          <DownloadIcon />
          .md 다운로드
        </Button>
      </div>
    </Card>
  );
}

function LlmPanel({ markdown, promptId, custom, onPromptChange, onCustomChange }: Props) {
  const customRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (promptId === "custom") customRef.current?.focus();
  }, [promptId]);

  const prompt = currentPrompt(promptId, custom);
  const delivery = chooseDelivery(buildSendText(prompt, markdown));

  async function open(target: LlmTarget) {
    const { name } = LLM_SERVICES[target];
    if (promptId === "custom" && !prompt) {
      customRef.current?.focus();
      toast.warning("프롬프트를 입력해 주세요", {
        description: "직접 입력을 고른 상태에서는 빈 프롬프트로 보낼 수 없습니다.",
      });
      return;
    }
    const text = buildSendText(prompt, markdown);
    if (chooseDelivery(text) === "link") {
      window.open(buildLlmUrl(target, text), "_blank", "noopener,noreferrer");
      toast.success(`${name}를 새 탭에서 열었습니다`, {
        description: prompt
          ? `“${prompt}” 프롬프트와 본문이 입력되어 있습니다.`
          : "본문이 입력되어 있습니다.",
      });
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      toast.error("클립보드에 복사하지 못해 대화창을 열지 않았습니다", {
        description: "브라우저의 클립보드 권한을 확인한 뒤 다시 시도해 주세요.",
      });
      return;
    }
    window.open(buildLlmUrl(target), "_blank", "noopener,noreferrer");
    toast.info(`본문을 복사하고 ${name}를 열었습니다`, {
      description:
        "본문이 길어 링크에 담을 수 없으니 새 대화창에 붙여넣으세요 (Ctrl+V).",
    });
  }

  return (
    <Card size="sm" className="px-4" data-testid="llm-panel">
      <h3 className="text-[13px] font-semibold">LLM으로 보내기</h3>
      <p className="-mt-1.5 text-[12.5px] text-muted-foreground">
        프롬프트를 고르면 본문 앞에 붙여서 보냅니다.
      </p>
      <ToggleGroup
        aria-label="프롬프트"
        variant="outline"
        size="sm"
        spacing={1.5}
        className="flex-wrap"
        value={[promptId]}
        onValueChange={(v) => {
          if (v.length > 0) onPromptChange(v[v.length - 1] as PromptId);
        }}
      >
        {PROMPT_PRESETS.map((p) => (
          <ToggleGroupItem key={p.id} value={p.id} className="rounded-full aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
            {p.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {promptId === "custom" ? (
        <div className="flex flex-col gap-1">
          <Textarea
            ref={customRef}
            value={custom}
            onChange={(e) => onCustomChange(e.target.value)}
            placeholder="예: 핵심 주장 3가지와 반론을 정리해줘"
            aria-label="직접 입력한 프롬프트"
            className="min-h-16 text-[13px]"
          />
          <span className="text-xs text-muted-foreground">
            이번 한 번만 쓰고 저장하지 않습니다.
          </span>
        </div>
      ) : null}
      <div
        aria-label="보낼 내용 미리보기"
        data-testid="preview"
        className="line-clamp-4 rounded-md bg-muted px-2.5 py-2 font-mono text-xs/normal whitespace-pre-wrap break-all text-muted-foreground"
      >
        {buildPreview(prompt, markdown)}
      </div>
      <div className="h-px bg-border" />
      <div className="flex gap-2">
        <Button size="sm" className="flex-1" onClick={() => open("chatgpt")}>
          ChatGPT로 열기
        </Button>
        <Button size="sm" className="flex-1" onClick={() => open("claude")}>
          Claude로 열기
        </Button>
      </div>
      <span className="text-xs text-muted-foreground" data-testid="delivery-hint">
        {delivery === "link"
          ? "새 탭에서 프롬프트와 본문이 입력된 대화창이 열립니다."
          : "본문이 길어서 클립보드에 복사한 뒤 새 대화창을 엽니다. 열린 창에 붙여넣기만 하면 됩니다."}
      </span>
    </Card>
  );
}
