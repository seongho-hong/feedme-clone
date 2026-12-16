import { lookup as dnsLookup } from "node:dns/promises";
import { STATUS_CODES } from "node:http";

import { Defuddle } from "defuddle/node";
import { parseHTML } from "linkedom";

import { isBlockedHostname, isPrivateAddress } from "@/lib/net-guard";
import { parseHttpUrl } from "@/lib/url";

export const FETCH_TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 5;

export type ConvertedPage = {
  url: string;
  site: string;
  title: string;
  author: string;
  published: string;
  favicon: string;
  wordCount: number;
  /** 본문 Markdown (제목·메타 줄은 포함하지 않는다) */
  content: string;
};

export type ConvertFailure =
  | { kind: "invalid" }
  | { kind: "fetch"; reason: string; status?: number }
  | { kind: "empty" };

export type ConvertOutcome =
  | { ok: true; page: ConvertedPage }
  | ({ ok: false } & ConvertFailure);

export type ConvertDeps = {
  fetch: typeof fetch;
  /** 호스트 이름이 가리키는 IP 목록 */
  resolve: (hostname: string) => Promise<string[]>;
};

const defaultDeps: ConvertDeps = {
  fetch: (input, init) => fetch(input, init),
  resolve: async (hostname) =>
    (await dnsLookup(hostname, { all: true })).map((r) => r.address),
};

class FetchError extends Error {
  constructor(
    readonly reason: string,
    readonly status?: number
  ) {
    super(reason);
  }
}

async function assertPublicHost(url: URL, deps: ConvertDeps) {
  if (isBlockedHostname(url.hostname)) {
    throw new FetchError("내부망 주소는 변환할 수 없습니다.");
  }
  let addresses: string[];
  try {
    addresses = await deps.resolve(url.hostname.replace(/^\[|\]$/g, ""));
  } catch {
    throw new FetchError("주소를 찾을 수 없습니다. 도메인 이름을 확인해 주세요.");
  }
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    throw new FetchError("내부망 주소는 변환할 수 없습니다.");
  }
}

async function fetchHtml(start: URL, deps: ConvertDeps) {
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  let current = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(current, deps);
    let res: Response;
    try {
      res = await deps.fetch(current, {
        redirect: "manual",
        signal,
        headers: {
          "user-agent":
            "Mozilla/5.0 (compatible; FeedMe/1.0; +https://example.com)",
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-language": "ko,en;q=0.8",
        },
      });
    } catch (e) {
      if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) {
        throw new FetchError("응답이 15초 안에 오지 않아 시간 초과되었습니다.");
      }
      throw new FetchError("서버에 연결하지 못했습니다. 주소가 맞는지 확인해 주세요.");
    }

    if (res.status >= 300 && res.status < 400 && res.headers.has("location")) {
      const next = parseHttpUrl(new URL(res.headers.get("location")!, current).href);
      if (!next) throw new FetchError("지원하지 않는 주소로 이동시킵니다.");
      current = next;
      continue;
    }
    if (res.status < 200 || res.status >= 300) {
      const text = STATUS_CODES[res.status];
      throw new FetchError(
        `서버가 ${res.status}${text ? ` ${text}` : ""}로 응답했습니다.`,
        res.status
      );
    }
    const type = (res.headers.get("content-type") ?? "").toLowerCase();
    if (type && !type.includes("html")) return { html: null, url: current };
    try {
      return { html: await res.text(), url: current };
    } catch {
      throw new FetchError(
        signal.aborted
          ? "응답이 15초 안에 오지 않아 시간 초과되었습니다."
          : "응답을 끝까지 받지 못했습니다."
      );
    }
  }
  throw new FetchError("이동(redirect)이 너무 많아 중단했습니다.");
}

function absolute(href: string, base: URL): string {
  if (!href) return "";
  try {
    return new URL(href, base).href;
  } catch {
    return "";
  }
}

export async function convertUrl(
  input: string,
  deps: ConvertDeps = defaultDeps
): Promise<ConvertOutcome> {
  const target = parseHttpUrl(input);
  if (!target) return { ok: false, kind: "invalid" };

  let fetched: { html: string | null; url: URL };
  try {
    fetched = await fetchHtml(target, deps);
  } catch (e) {
    if (e instanceof FetchError) {
      return { ok: false, kind: "fetch", reason: e.reason, status: e.status };
    }
    throw e;
  }
  if (fetched.html === null) return { ok: false, kind: "empty" };

  const { document } = parseHTML(fetched.html);
  const result = await Defuddle(document, fetched.url.href, { markdown: true });
  const content = (result.content ?? "").trim();
  if (!result.wordCount || !content) return { ok: false, kind: "empty" };

  return {
    ok: true,
    page: {
      url: fetched.url.href,
      site: result.site || fetched.url.hostname,
      title: result.title ?? "",
      author: result.author ?? "",
      published: result.published ?? "",
      favicon: absolute(result.favicon ?? "", fetched.url),
      wordCount: result.wordCount,
      content,
    },
  };
}
