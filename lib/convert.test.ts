// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { convertUrl, type ConvertDeps } from "@/lib/convert";

const ARTICLE = `<!doctype html><html><head><title>테스트 글 | 블로그</title>
<meta property="og:site_name" content="테스트 블로그">
<meta name="author" content="김지현">
<meta property="article:published_time" content="2026-11-28T00:00:00Z">
<link rel="icon" href="/fav.png"></head><body>
<nav><a href="/">홈</a><a href="/about">소개</a></nav>
<article><h1>테스트 글</h1>
<p>${"본문 문장입니다. 이 글은 변환 테스트를 위한 충분히 긴 본문을 담고 있습니다. ".repeat(12)}</p>
<h2>소제목</h2><ul><li>첫째</li><li>둘째</li></ul>
<pre><code>const a = 1;</code></pre></article></body></html>`;

function deps(res: Response | (() => Response | Promise<Response>), addrs = ["93.184.216.34"]): ConvertDeps {
  return {
    fetch: vi.fn(async () => (typeof res === "function" ? res() : res)) as unknown as typeof fetch,
    resolve: vi.fn(async () => addrs),
  };
}
const html = (body: string, init: ResponseInit = {}) =>
  new Response(body, { status: 200, headers: { "content-type": "text/html; charset=utf-8" }, ...init });

describe("convertUrl", () => {
  it("defuddle로 본문을 Markdown으로 추출하고 메타데이터를 채운다 (5, 11)", async () => {
    const out = await convertUrl("https://blog.example.com/post", deps(html(ARTICLE)));
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.page.title).toContain("테스트 글");
    expect(out.page.author).toBe("김지현");
    expect(out.page.site).toBe("테스트 블로그");
    expect(out.page.favicon).toBe("https://blog.example.com/fav.png");
    expect(out.page.wordCount).toBeGreaterThan(0);
    expect(out.page.content).toContain("## 소제목");
    expect(out.page.content).toContain("- 첫째");
    expect(out.page.content).not.toContain("<nav");
  });

  it("2xx가 아니면 본문을 변환하지 않고 상태를 알려 준다 (7)", async () => {
    const out = await convertUrl("https://example.com/x", deps(html(ARTICLE, { status: 404 })));
    expect(out).toMatchObject({ ok: false, kind: "fetch", status: 404 });
    if (!out.ok && out.kind === "fetch") expect(out.reason).toContain("404 Not Found");
  });

  it("연결 실패는 fetch 오류로 돌려준다 (8)", async () => {
    const out = await convertUrl("https://example.com", deps(() => { throw new TypeError("fetch failed"); }));
    expect(out).toMatchObject({ ok: false, kind: "fetch" });
  });

  it("시간 초과는 시간 초과라고 알려 준다 (8)", async () => {
    const out = await convertUrl("https://example.com", deps(() => { throw new DOMException("t", "TimeoutError"); }));
    expect(out.ok === false && out.kind === "fetch" && out.reason).toContain("시간 초과");
  });

  it("DNS를 못 찾으면 fetch 오류다 (8)", async () => {
    const d = deps(html(ARTICLE));
    d.resolve = async () => { throw new Error("ENOTFOUND"); };
    const out = await convertUrl("https://no-such.example", d);
    expect(out).toMatchObject({ ok: false, kind: "fetch" });
  });

  it("HTML이 아닌 응답은 본문 없음이다 (9)", async () => {
    const out = await convertUrl("https://example.com/a.pdf", deps(new Response("%PDF", { status: 200, headers: { "content-type": "application/pdf" } })));
    expect(out).toMatchObject({ ok: false, kind: "empty" });
  });

  it("본문이 비어 있으면(단어 수 0) 본문 없음이다 (9)", async () => {
    const out = await convertUrl("https://example.com", deps(html("<html><body><div id='root'></div><script>x()</script></body></html>")));
    expect(out).toMatchObject({ ok: false, kind: "empty" });
  });

  it("http(s)가 아니면 invalid다", async () => {
    expect(await convertUrl("ftp://example.com", deps(html(ARTICLE)))).toEqual({ ok: false, kind: "invalid" });
  });

  it.each(["http://localhost:3000", "http://127.0.0.1", "http://192.168.0.1/admin", "http://169.254.169.254/latest"])(
    "%s 는 요청을 보내지 않고 거절한다",
    async (u) => {
      const d = deps(html(ARTICLE));
      const out = await convertUrl(u, d);
      expect(out).toMatchObject({ ok: false, kind: "fetch" });
      expect(d.fetch).not.toHaveBeenCalled();
    }
  );

  it("공개 도메인이 사설 IP로 풀리면 거절한다", async () => {
    const d = deps(html(ARTICLE), ["10.0.0.7"]);
    expect(await convertUrl("https://evil.example.com", d)).toMatchObject({ ok: false, kind: "fetch" });
    expect(d.fetch).not.toHaveBeenCalled();
  });

  it("redirect 대상도 내부망이면 거절한다", async () => {
    let n = 0;
    const d = deps(() =>
      n++ === 0
        ? new Response(null, { status: 302, headers: { location: "http://127.0.0.1:8080/" } })
        : html(ARTICLE)
    );
    const out = await convertUrl("https://example.com/r", d);
    expect(out).toMatchObject({ ok: false, kind: "fetch" });
    expect(d.fetch).toHaveBeenCalledTimes(1);
  });

  it("공개 주소 사이의 redirect는 따라간다", async () => {
    let n = 0;
    const d = deps(() =>
      n++ === 0 ? new Response(null, { status: 301, headers: { location: "/post" } }) : html(ARTICLE)
    );
    const out = await convertUrl("https://example.com/old", d);
    expect(out.ok && out.page.url).toBe("https://example.com/post");
  });
});
