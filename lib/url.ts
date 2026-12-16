/** 입력 문자열이 http(s) 주소인지 검사하고, 맞으면 정규화된 URL 객체를 돌려준다. */
export function parseHttpUrl(input: string): URL | null {
  const value = input.trim();
  if (!/^https?:\/\//i.test(value)) return null;
  try {
    const url = new URL(value);
    if (!url.hostname) return null;
    return url;
  } catch {
    return null;
  }
}
