"use client";

import { CircleAlertIcon, FileTextIcon, LinkIcon, XIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ResultSkeleton, ResultView } from "@/components/converter/result-view";
import { SidePanels } from "@/components/converter/side-panels";
import { ThemeToggle } from "@/components/converter/theme-toggle";
import { SaveButton } from "@/components/saved/save-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import type { ConvertOutcome, ConvertedPage } from "@/lib/convert";
import { buildExportMarkdown, type PromptId } from "@/lib/markdown/export";
import { parseHttpUrl } from "@/lib/url";

const EXAMPLES = [
  "https://overreacted.io/a-complete-guide-to-useeffect/",
  "https://react.dev/learn/thinking-in-react",
];

type View =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; title: string; description: string }
  | { kind: "result"; page: ConvertedPage };

function toError(outcome: Extract<ConvertOutcome, { ok: false }>): View {
  if (outcome.kind === "fetch") {
    return {
      kind: "error",
      title: "페이지를 불러오지 못했습니다",
      description: `${outcome.reason} 주소가 맞는지 확인하거나 원문 페이지를 직접 열어 보세요.`,
    };
  }
  return {
    kind: "error",
    title: "본문을 찾지 못했습니다",
    description:
      "로그인이 필요하거나 브라우저에서 스크립트로 그려지는 페이지, PDF 같은 문서는 본문을 읽을 수 없습니다. 기사나 문서 페이지의 주소로 다시 시도해 주세요.",
  };
}

export function Converter({ initialUrl }: { initialUrl?: string } = {}) {
  const [url, setUrl] = useState(initialUrl ?? "");
  const [invalid, setInvalid] = useState(false);
  const [view, setView] = useState<View>({ kind: "idle" });
  const [promptId, setPromptId] = useState<PromptId>("none");
  const [custom, setCustom] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  // 지우기로 초기화된 뒤 늦게 도착한 응답을 버리기 위한 요청 번호
  const requestId = useRef(0);
  const loading = view.kind === "loading";

  const markdown = useMemo(
    () => (view.kind === "result" ? buildExportMarkdown(view.page) : ""),
    [view]
  );

  async function convert(raw: string) {
    if (busy.current) return;
    const target = parseHttpUrl(raw);
    if (!target) {
      setInvalid(true);
      setView((v) => (v.kind === "error" ? { kind: "idle" } : v));
      return;
    }
    busy.current = true;
    const id = ++requestId.current;
    setInvalid(false);
    setView({ kind: "loading" });
    try {
      const res = await fetch("/api/convert", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: raw.trim() }),
      });
      const outcome = (await res.json()) as ConvertOutcome;
      if (id !== requestId.current) return;
      if (outcome.ok) {
        setPromptId("none");
        setCustom("");
        setView({ kind: "result", page: outcome.page });
      } else if (outcome.kind === "invalid") {
        setView({ kind: "idle" });
        setInvalid(true);
      } else {
        setView(toError(outcome));
      }
    } catch {
      if (id !== requestId.current) return;
      setView({
        kind: "error",
        title: "페이지를 불러오지 못했습니다",
        description: "변환 서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
      });
    } finally {
      if (id === requestId.current) busy.current = false;
    }
  }

  // 로그인 뒤 돌아오면(/?url=…) 같은 URL을 한 번 다시 변환하고, 주소창에서는 쿼리를 지운다.
  const restored = useRef(false);
  useEffect(() => {
    if (!initialUrl || restored.current) return;
    restored.current = true;
    window.history.replaceState(null, "", "/");
    void convert(initialUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 마운트 때 한 번만 실행한다.
  }, []);

  function clear() {
    requestId.current++;
    busy.current = false;
    setUrl("");
    setInvalid(false);
    setView({ kind: "idle" });
    setPromptId("none");
    setCustom("");
    inputRef.current?.focus();
  }

  return (
    <div className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col gap-7 px-4 py-3 @container">
      <header className="flex items-center justify-between py-1">
        <div className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <span className="grid size-6.5 place-items-center rounded-md bg-primary font-mono text-xs font-semibold text-primary-foreground">
            md
          </span>
          FeedMe
        </div>
        <ThemeToggle />
      </header>

      <div className="flex flex-col gap-1.5 pt-3 text-center">
        <h1 className="font-heading text-[22px] leading-tight font-semibold tracking-tight text-balance break-keep @[520px]:text-[28px]">
          웹 페이지를 Markdown으로, 바로 LLM에게
        </h1>
        <p className="text-sm text-balance break-keep text-muted-foreground @[520px]:text-[15px]">
          URL을 붙여넣으면 본문만 추려 Markdown으로 바꿔 드립니다.
        </p>
      </div>

      <form
        noValidate
        className="mx-auto flex w-full max-w-[680px] flex-col gap-2 @[520px]:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void convert(url);
        }}
      >
        <div className="relative min-w-0 flex-1">
          <LinkIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://example.com/article"
            aria-label="웹 페이지 URL"
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? "url-error" : undefined}
            readOnly={loading}
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setInvalid(false);
            }}
            className="h-10 pr-10 pl-9"
          />
          {url ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="지우기"
              title="지우기"
              className="absolute top-1/2 right-1 -translate-y-1/2"
              onClick={clear}
            >
              <XIcon />
            </Button>
          ) : null}
        </div>
        <Button
          type="submit"
          size="lg"
          disabled={loading}
          className="h-10 px-4.5 @max-[520px]:w-full"
        >
          {loading ? (
            <>
              <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
              변환 중…
            </>
          ) : (
            "변환하기"
          )}
        </Button>
      </form>
      {invalid ? (
        <p id="url-error" className="mx-auto -mt-2 w-full max-w-[680px] text-[13px] text-destructive">
          http:// 또는 https://로 시작하는 웹 페이지 주소를 입력해 주세요.
        </p>
      ) : null}

      {view.kind === "idle" ? (
        <Empty className="mx-auto max-w-[680px] border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileTextIcon />
            </EmptyMedia>
            <EmptyTitle className="text-base">아직 변환한 페이지가 없습니다</EmptyTitle>
            <EmptyDescription>
              블로그 글, 문서, 뉴스 기사처럼 본문이 있는 페이지에서 잘 동작합니다.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row flex-wrap justify-center gap-1.5">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                className="rounded-full bg-muted px-2.5 py-1 font-mono text-xs hover:bg-accent hover:underline"
                onClick={() => {
                  setUrl(ex);
                  void convert(ex);
                }}
              >
                {ex.replace(/^https?:\/\//, "").replace(/\/$/, "")}
              </button>
            ))}
          </EmptyContent>
        </Empty>
      ) : null}

      {view.kind === "loading" ? <ResultSkeleton /> : null}

      {view.kind === "error" ? (
        <Alert variant="destructive" className="mx-auto max-w-[680px]">
          <CircleAlertIcon />
          <AlertTitle>{view.title}</AlertTitle>
          <AlertDescription>{view.description}</AlertDescription>
        </Alert>
      ) : null}

      {view.kind === "result" ? (
        <ResultView
          page={view.page}
          actions={<SaveButton page={view.page} />}
          panels={
            <SidePanels
              page={view.page}
              markdown={markdown}
              promptId={promptId}
              custom={custom}
              onPromptChange={setPromptId}
              onCustomChange={setCustom}
            />
          }
        />
      ) : null}
    </div>
  );
}
