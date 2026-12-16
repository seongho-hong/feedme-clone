import type { ConvertedPage } from "@/lib/convert";

/** 링크(?q=)에 담을 수 있다고 보는 URL 인코딩 후 글자 수 상한. ChatGPT는 32,000자까지 200, 64,000자에서 431이었다. */
export const LINK_ENCODED_LIMIT = 30_000;

export const PROMPT_PRESETS = [
  { id: "none", label: "없음", text: "" },
  { id: "summarize", label: "요약해줘", text: "요약해줘" },
  { id: "translate", label: "한국어로 번역해줘", text: "한국어로 번역해줘" },
  { id: "explain", label: "쉽게 설명해줘", text: "쉽게 설명해줘" },
  { id: "custom", label: "직접 입력", text: "" },
] as const;
export type PromptId = (typeof PROMPT_PRESETS)[number]["id"];

export type LlmTarget = "chatgpt" | "claude";
export const LLM_SERVICES: Record<LlmTarget, { name: string; base: string }> = {
  chatgpt: { name: "ChatGPT", base: "https://chatgpt.com/" },
  claude: { name: "Claude", base: "https://claude.ai/new" },
};

export function formatPublished(value: string): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}

/** 복사·다운로드·LLM 전달에 공통으로 쓰는 Markdown. 프롬프트는 포함하지 않는다. */
export function buildExportMarkdown(page: ConvertedPage): string {
  const meta = [
    page.url,
    page.author && `저자: ${page.author}`,
    page.published && `게시일: ${formatPublished(page.published)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const head = page.title ? `# ${page.title}\n\n` : "";
  return `${head}${meta}\n\n${page.content}`;
}

export function countChars(markdown: string): number {
  return [...markdown].length;
}

/** 파일 이름에 쓸 수 없는 문자를 뺀 `.md` 이름. 제목이 없으면 도메인 이름을 쓴다. */
export function buildFileName(page: ConvertedPage): string {
  const clean = (s: string) =>
    s
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80)
      .trim()
      .replace(/[. ]+$/, "");
  let host = "";
  try {
    host = new URL(page.url).hostname;
  } catch {}
  return `${clean(page.title) || clean(host) || "document"}.md`;
}

export function buildSendText(prompt: string, markdown: string): string {
  const p = prompt.trim();
  return p ? `${p}\n\n${markdown}` : markdown;
}

export function buildLlmUrl(
  target: LlmTarget,
  text?: string
): string {
  const base = LLM_SERVICES[target].base;
  return text === undefined ? base : `${base}?q=${encodeURIComponent(text)}`;
}

/** 링크에 담을 수 있으면 "link", 아니면 "clipboard". */
export function chooseDelivery(text: string): "link" | "clipboard" {
  return encodeURIComponent(text).length <= LINK_ENCODED_LIMIT
    ? "link"
    : "clipboard";
}

export function buildPreview(prompt: string, markdown: string, max = 160): string {
  const body = markdown.length > max ? `${markdown.slice(0, max)}…` : markdown;
  return buildSendText(prompt, body);
}
