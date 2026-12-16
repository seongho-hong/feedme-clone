import type { ConvertedPage } from "@/lib/convert";

/** saved_articles 테이블의 한 행 */
export type SavedArticleRow = {
  id: string;
  url: string;
  site: string;
  title: string;
  author: string;
  published: string;
  favicon: string;
  word_count: number;
  content: string;
  saved_at: string;
};

export function toConvertedPage(row: SavedArticleRow): ConvertedPage {
  return {
    url: row.url,
    site: row.site,
    title: row.title,
    author: row.author,
    published: row.published,
    favicon: row.favicon,
    wordCount: row.word_count,
    content: row.content,
  };
}

/** "2026년 12월 16일" (브라우저 시간대) */
export function formatSavedDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/** "12월 3일" (브라우저 시간대) */
export function formatSavedShortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/** 로그인 뒤 같은 URL을 다시 변환하는 홈 주소 */
export function homeWithUrl(url: string): string {
  return `/?url=${encodeURIComponent(url)}`;
}

export function isHomeWithUrl(path: string | undefined): boolean {
  return typeof path === "string" && path.startsWith("/?url=");
}

export function loginPathFor(next: string): string {
  return `/auth/login?next=${encodeURIComponent(next)}`;
}
