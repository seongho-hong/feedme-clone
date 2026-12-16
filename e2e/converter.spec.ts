import { expect, test, type Page } from "@playwright/test";

const WIDE_TABLE =
  "| " + Array.from({ length: 14 }, (_, i) => `열 ${i + 1} 제목이 꽤 깁니다`).join(" | ") + " |\n| " +
  Array.from({ length: 14 }, () => "---").join(" | ") + " |\n| " +
  Array.from({ length: 14 }, (_, i) => `값 ${i + 1} 입니다 입니다`).join(" | ") + " |";
const LONG_CODE = "```js\n" + "const veryLongLine = " + "'x'".repeat(120) + ";\n```";
const CONTENT = [
  "첫 문단입니다. ".repeat(60),
  "## 소제목",
  "- 목록 하나\n- 목록 둘",
  "> 인용문입니다.",
  "`inline` 코드와 [링크](https://example.org).",
  LONG_CODE,
  WIDE_TABLE,
  "마지막 문단입니다. ".repeat(600),
].join("\n\n");

async function mockConvert(page: Page, outcome: object) {
  await page.route("**/api/convert", async (route) => {
    await new Promise((r) => setTimeout(r, 300));
    await route.fulfill({ json: outcome });
  });
}
const OK = {
  ok: true,
  page: {
    url: "https://blog.example.com/post",
    site: "예시 블로그",
    title: "E2E 테스트 글",
    author: "",
    published: "",
    favicon: "",
    wordCount: 300,
    content: CONTENT,
  },
};

async function convert(page: Page) {
  await page.goto("/");
  await page.getByLabel("웹 페이지 URL").fill("https://blog.example.com/post");
  await page.getByRole("button", { name: "변환하기" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "E2E 테스트 글" })).toBeVisible();
}

test("빈 상태 화면과 기본 제목", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/FeedMe/);
  await expect(page.getByText("아직 변환한 페이지가 없습니다")).toBeVisible();
});

test("넓은 화면: 패널이 오른쪽에 붙어 스크롤해도 따라오고, 긴 코드와 넓은 표는 안에서 스크롤된다 (13, 15)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockConvert(page, OK);
  await convert(page);

  const body = page.getByTestId("markdown-body");
  const panel = page.getByTestId("export-panel");
  const bodyBox = (await body.boundingBox())!;
  const panelBox = (await panel.boundingBox())!;
  expect(panelBox.x).toBeGreaterThan(bodyBox.x + bodyBox.width);

  const before = (await panel.boundingBox())!.y;
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(200);
  const after = (await panel.boundingBox())!.y;
  expect(after).toBeGreaterThanOrEqual(0);
  expect(after).toBeLessThan(before);
  await expect(panel).toBeInViewport();

  const pre = body.locator("pre");
  const table = body.locator(".md-table");
  for (const el of [pre, table]) {
    const { sw, cw } = await el.evaluate((n) => ({ sw: n.scrollWidth, cw: n.clientWidth }));
    expect(sw).toBeGreaterThan(cw);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("좁은 화면: 제목 헤더 → 내보내기 → LLM → 본문 순서이고 가로 스크롤이 없다 (15)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockConvert(page, OK);
  await convert(page);

  const y = async (loc: ReturnType<Page["locator"]>) => (await loc.boundingBox())!.y;
  const title = await y(page.getByRole("heading", { level: 2, name: "E2E 테스트 글" }));
  const exp = await y(page.getByTestId("export-panel"));
  const llm = await y(page.getByTestId("llm-panel"));
  const body = await y(page.getByTestId("markdown-body"));
  expect(title).toBeLessThan(exp);
  expect(exp).toBeLessThan(llm);
  expect(llm).toBeLessThan(body);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

// 시스템 클립보드는 워커 사이에서 공유되므로 클립보드를 읽는 테스트는 한 워커에서 차례로 돌린다.
test.describe.configure({ mode: "serial" });

test("복사하기는 클립보드에 Markdown을 넣고 '복사됨'을 보인다 (16)", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockConvert(page, OK);
  await convert(page);
  await page.getByRole("button", { name: "복사하기" }).click();
  await expect(page.getByRole("button", { name: "복사됨" })).toBeVisible();
  // Windows 시스템 클립보드는 줄바꿈을 CRLF로 돌려준다.
  const text = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
  expect(text.startsWith("# E2E 테스트 글\n\nhttps://blog.example.com/post\n\n")).toBe(true);
});

test(".md 다운로드는 제목으로 이름 지은 파일을 내려받는다 (17)", async ({ page }) => {
  await mockConvert(page, OK);
  await convert(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: ".md 다운로드" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("E2E 테스트 글.md");
});

test("긴 글은 클립보드에 복사한 뒤 빈 새 대화창을 연다 (25)", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockConvert(page, OK);
  await convert(page);
  await page.getByRole("button", { name: "요약해줘" }).click();
  const [popup] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("button", { name: "Claude로 열기" }).click(),
  ]);
  expect(popup.url()).toMatch(/^https:\/\/claude\.ai\/new$/);
  // Windows 시스템 클립보드는 줄바꿈을 CRLF로 돌려준다.
  const text = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
  expect(text.startsWith("요약해줘\n\n# E2E 테스트 글")).toBe(true);
  expect(text.trimEnd().endsWith("마지막 문단입니다. ".repeat(600).trim())).toBe(true);
  await popup.close();
});

test("다크 모드 토글: 아이콘·접근성 이름이 바뀌고 dark token이 적용되며 새로고침해도 유지된다 (28)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await mockConvert(page, OK);
  await convert(page);
  const html = page.locator("html");
  await expect(html).not.toHaveClass(/dark/);
  await page.getByRole("button", { name: "다크 모드로 전환" }).click();
  await expect(html).toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "라이트 모드로 전환" })).toBeVisible();
  // 본문 배경이 dark token(--background: oklch(0.145 0 0), 명도 약 3%)으로 바뀌었는지 확인한다.
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toMatch(/^lab\((?:[0-9]|10)(\.\d+)? /);
  await page.reload();
  await expect(html).toHaveClass(/dark/);
});
