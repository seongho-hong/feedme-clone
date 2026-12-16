import { describe, expect, it } from "vitest";

import type { ConvertedPage } from "@/lib/convert";
import {
  LINK_ENCODED_LIMIT,
  buildExportMarkdown,
  buildFileName,
  buildLlmUrl,
  buildPreview,
  buildSendText,
  chooseDelivery,
  formatPublished,
} from "@/lib/markdown/export";

const page: ConvertedPage = {
  url: "https://blog.example.com/post",
  site: "블로그",
  title: "제목: 테스트/글?",
  author: "",
  published: "2026-11-28T00:00:00Z",
  favicon: "",
  wordCount: 3,
  content: "본문입니다.",
};

describe("buildExportMarkdown (18, 가정)", () => {
  it("제목, 메타 한 줄(없는 항목 생략), 빈 줄, 본문 순서다", () => {
    expect(buildExportMarkdown(page)).toBe(
      "# 제목: 테스트/글?\n\nhttps://blog.example.com/post · 게시일: 2026년 11월 28일\n\n본문입니다."
    );
  });
  it("저자가 있으면 메타 줄에 넣는다", () => {
    expect(buildExportMarkdown({ ...page, author: "김지현", published: "" })).toContain(
      "https://blog.example.com/post · 저자: 김지현\n\n"
    );
  });
  it("프롬프트를 포함하지 않는다", () => {
    expect(buildExportMarkdown(page)).not.toContain("요약해줘");
  });
});

describe("buildFileName (17)", () => {
  it("쓸 수 없는 문자를 뺀다", () => {
    expect(buildFileName(page)).toBe("제목 테스트글.md");
  });
  it("제목이 없으면 도메인 이름을 쓴다", () => {
    expect(buildFileName({ ...page, title: "" })).toBe("blog.example.com.md");
  });
  it("제목이 금지 문자뿐이어도 도메인으로 대체한다", () => {
    expect(buildFileName({ ...page, title: '*?:"' })).toBe("blog.example.com.md");
  });
});

describe("보낼 텍스트 (21, 23)", () => {
  it("프롬프트 + 빈 줄 + Markdown 순서다", () => {
    expect(buildSendText("요약해줘", "# a")).toBe("요약해줘\n\n# a");
  });
  it("프롬프트가 없거나 공백이면 Markdown만 보낸다", () => {
    expect(buildSendText("", "# a")).toBe("# a");
    expect(buildSendText("   ", "# a")).toBe("# a");
  });
  it("미리보기는 Markdown 앞부분만 보이고 프롬프트 변경이 즉시 반영된다", () => {
    const long = "가".repeat(500);
    const a = buildPreview("", long);
    const b = buildPreview("요약해줘", long);
    expect(a.length).toBeLessThan(200);
    expect(b.startsWith("요약해줘\n\n")).toBe(true);
  });
});

describe("전달 방식 (24, 25)", () => {
  it("짧으면 링크, 길면 클립보드다", () => {
    expect(chooseDelivery("짧은 글")).toBe("link");
    expect(chooseDelivery("a".repeat(LINK_ENCODED_LIMIT + 1))).toBe("clipboard");
  });
  it("한글은 인코딩 후 길이로 판단한다", () => {
    expect(chooseDelivery("가".repeat(3000))).toBe("link"); // 27,000자
    expect(chooseDelivery("가".repeat(4000))).toBe("clipboard"); // 36,000자
  });
  it("링크는 서비스별 새 대화 주소에 q를 붙이고, 클립보드 경로는 q가 없다", () => {
    expect(buildLlmUrl("chatgpt", "a b")).toBe("https://chatgpt.com/?q=a%20b");
    expect(buildLlmUrl("claude", "a b")).toBe("https://claude.ai/new?q=a%20b");
    expect(buildLlmUrl("claude")).toBe("https://claude.ai/new");
  });
});

describe("formatPublished (11)", () => {
  it("빈 값은 빈 문자열, 해석 못 하면 원문을 돌려준다", () => {
    expect(formatPublished("")).toBe("");
    expect(formatPublished("어제")).toBe("어제");
  });
});
