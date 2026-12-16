import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Converter } from "@/components/converter/converter";
import type { ConvertOutcome, ConvertedPage } from "@/lib/convert";

const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
}));
vi.mock("sonner", () => ({ toast }));

// 결과 화면의 저장 버튼이 쓰는 서버 액션과 라우터. 저장 동작은 components/saved에서 검증한다.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/app/saved/actions", () => ({
  getSaveStatus: vi.fn(async () => ({ signedIn: false, savedAt: null })),
  saveArticle: vi.fn(),
}));

const PAGE: ConvertedPage = {
  url: "https://blog.example.com/post",
  site: "예시 블로그",
  title: "테스트: 글/제목?",
  author: "",
  published: "",
  favicon: "",
  wordCount: 120,
  content: "## 소제목\n\n본문 **강조** 입니다.\n\n| a | b |\n|---|---|\n| 1 | 2 |",
};

let outcome: ConvertOutcome;
let fetchMock: ReturnType<typeof vi.fn>;
let writeText: ReturnType<typeof vi.fn>;
let open: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  outcome = { ok: true, page: PAGE };
  fetchMock = vi.fn(async () => ({ json: async () => outcome }));
  vi.stubGlobal("fetch", fetchMock);
  writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
  open = vi.fn();
  vi.stubGlobal("open", open);
});

// userEvent.setup()이 navigator.clipboard를 자체 스텁으로 덮어쓰므로, 그 뒤에 우리 mock을 다시 건다.
function setup() {
  const user = userEvent.setup();
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  return user;
}

async function convertWith(user: ReturnType<typeof setup>, url = "https://blog.example.com/post") {
  await user.type(screen.getByLabelText("웹 페이지 URL"), url);
  await user.click(screen.getByRole("button", { name: "변환하기" }));
  await screen.findByRole("heading", { level: 2, name: PAGE.title });
}

describe("입력 (1–4)", () => {
  it("값이 있을 때만 지우기 버튼이 보이고, 누르면 모두 처음 상태로 돌아가 입력란에 포커스가 간다 (1)", async () => {
    const user = setup();
    render(<Converter />);
    expect(screen.queryByRole("button", { name: "지우기" })).toBeNull();
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    await user.type(screen.getByLabelText("직접 입력한 프롬프트"), "메모");
    await user.click(screen.getByRole("button", { name: "지우기" }));
    const input = screen.getByLabelText("웹 페이지 URL");
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
    expect(screen.queryByTestId("result")).toBeNull();
    expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "지우기" })).toBeNull();
  });

  it("Enter로 변환을 시작한다 (2)", async () => {
    const user = setup();
    render(<Converter />);
    await user.type(screen.getByLabelText("웹 페이지 URL"), "https://blog.example.com/post{Enter}");
    await screen.findByRole("heading", { level: 2, name: PAGE.title });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("올바르지 않은 주소는 요청 없이 오류 상태와 안내를 보이고, 고치기 시작하면 사라진다 (3)", async () => {
    const user = setup();
    render(<Converter />);
    const input = screen.getByLabelText("웹 페이지 URL");
    await user.type(input, "example.com{Enter}");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText(/http:\/\/ 또는 https:\/\/로 시작하는/)).toBeInTheDocument();
    await user.type(input, "x");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText(/http:\/\/ 또는 https:\/\/로 시작하는/)).toBeNull();
  });

  it("빈 상태의 예시 URL을 누르면 바로 변환한다 (4)", async () => {
    const user = setup();
    render(<Converter />);
    expect(screen.getByText(/본문이 있는 페이지에서 잘 동작합니다/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /react\.dev/ }));
    await screen.findByRole("heading", { level: 2, name: PAGE.title });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).url).toContain("react.dev");
  });
});

describe("변환 (6–10)", () => {
  it("변환 중에는 버튼이 비활성화되어 '변환 중…'을 보이고 스켈레톤이 나오며 중복 요청이 없다 (6)", async () => {
    const user = setup();
    let resolve!: (v: unknown) => void;
    fetchMock.mockImplementation(() => new Promise((r) => (resolve = r)));
    render(<Converter />);
    await user.type(screen.getByLabelText("웹 페이지 URL"), "https://a.example.com{Enter}");
    const btn = screen.getByRole("button", { name: /변환 중…/ });
    expect(btn).toBeDisabled();
    expect(screen.getByTestId("loading")).toHaveAttribute("aria-busy", "true");
    await user.type(screen.getByLabelText("웹 페이지 URL"), "{Enter}");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolve({ json: async () => outcome });
    await screen.findByRole("heading", { level: 2, name: PAGE.title });
  });

  it("변환 중 지우기를 누르면 늦게 도착한 응답이 결과를 되살리지 않는다 (1)", async () => {
    const user = setup();
    let resolve!: (v: unknown) => void;
    fetchMock.mockImplementation(() => new Promise((r) => (resolve = r)));
    render(<Converter />);
    await user.type(screen.getByLabelText("웹 페이지 URL"), "https://a.example.com{Enter}");
    await user.click(screen.getByRole("button", { name: "지우기" }));
    resolve({ json: async () => outcome });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId("result")).toBeNull();
    expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "변환하기" })).toBeEnabled();
  });

  it("2xx가 아닌 응답은 오류로 보이고 상태를 알려 주며 URL은 남는다 (7, 10)", async () => {
    const user = setup();
    outcome = { ok: false, kind: "fetch", reason: "서버가 404 Not Found로 응답했습니다.", status: 404 };
    render(<Converter />);
    await user.type(screen.getByLabelText("웹 페이지 URL"), "https://a.example.com/x{Enter}");
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("페이지를 불러오지 못했습니다")).toBeInTheDocument();
    expect(alert).toHaveTextContent("404 Not Found");
    expect(screen.queryByTestId("result")).toBeNull();
    expect(screen.getByLabelText("웹 페이지 URL")).toHaveValue("https://a.example.com/x");
    expect(screen.getByRole("button", { name: "변환하기" })).toBeEnabled();
  });

  it("서버 연결 실패도 같은 오류로 보인다 (8)", async () => {
    const user = setup();
    fetchMock.mockRejectedValue(new TypeError("fail"));
    render(<Converter />);
    await user.type(screen.getByLabelText("웹 페이지 URL"), "https://a.example.com{Enter}");
    expect(await screen.findByText("페이지를 불러오지 못했습니다")).toBeInTheDocument();
  });

  it("본문이 없으면 '본문을 찾지 못했습니다'와 안내를 보인다 (9)", async () => {
    const user = setup();
    outcome = { ok: false, kind: "empty" };
    render(<Converter />);
    await user.type(screen.getByLabelText("웹 페이지 URL"), "https://a.example.com{Enter}");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("본문을 찾지 못했습니다");
    expect(alert).toHaveTextContent("로그인");
    expect(alert).toHaveTextContent("스크립트");
  });
});

describe("결과 (11–14)", () => {
  it("저자·게시일이 없으면 해당 항목만 빠지고, 원문 링크는 새 탭이다 (11, 12)", async () => {
    const user = setup();
    render(<Converter />);
    await convertWith(user);
    expect(screen.getByTestId("result-site")).toHaveTextContent("예시 블로그");
    expect(screen.queryByText(/알 수 없음/)).toBeNull();
    const link = screen.getByRole("link", { name: "원문 보기" });
    expect(link).toHaveAttribute("href", PAGE.url);
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("저자와 게시일이 있으면 보인다 (11)", async () => {
    const user = setup();
    outcome = { ok: true, page: { ...PAGE, author: "김지현", published: "2026-11-28T00:00:00Z" } };
    render(<Converter />);
    await convertWith(user);
    expect(screen.getByText("김지현")).toBeInTheDocument();
    expect(screen.getByText("2026년 11월 28일")).toBeInTheDocument();
  });

  it("본문을 Markdown으로 렌더링하고 표는 가로 스크롤 영역 안에 둔다 (13)", async () => {
    const user = setup();
    render(<Converter />);
    await convertWith(user);
    const body = screen.getByTestId("markdown-body");
    expect(within(body).getByRole("heading", { level: 2, name: "소제목" })).toBeInTheDocument();
    expect(body.querySelector("strong")).toHaveTextContent("강조");
    expect(body.querySelector(".md-table > table")).not.toBeNull();
  });

  it("단어 수와 글자 수를 보인다 (14)", async () => {
    const user = setup();
    render(<Converter />);
    await convertWith(user);
    expect(screen.getByTestId("stat")).toHaveTextContent(/^120단어 · [\d,]+자$/);
  });
});

describe("내보내기 (16–18)", () => {
  it("복사하기는 프롬프트 없이 Markdown을 복사하고 '복사됨'과 토스트를 보인다 (16, 18)", async () => {
    const user = setup();
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: "요약해줘" }));
    await user.click(screen.getByRole("button", { name: "복사하기" }));
    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = writeText.mock.calls[0][0] as string;
    expect(copied.startsWith("# 테스트: 글/제목?\n\nhttps://blog.example.com/post\n\n## 소제목")).toBe(true);
    expect(copied).not.toContain("요약해줘");
    expect(await screen.findByRole("button", { name: "복사됨" })).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalled();
  });

  it(".md 다운로드는 제목으로 이름을 짓고 복사와 같은 내용을 담는다 (17, 18)", async () => {
    const user = setup();
    let blob: Blob | undefined;
    URL.createObjectURL = vi.fn((b: Blob) => ((blob = b), "blob:x"));
    URL.revokeObjectURL = vi.fn();
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: ".md 다운로드" }));
    expect(names).toEqual(["테스트 글제목.md"]);
    await user.click(screen.getByRole("button", { name: "복사하기" }));
    expect(await blob!.text()).toBe(writeText.mock.calls[0][0]);
  });
});

describe("LLM으로 보내기 (19–27)", () => {
  it("선택지는 5개이고 처음에는 없음이 선택되어 있으며 하나만 선택된다 (19)", async () => {
    const user = setup();
    render(<Converter />);
    await convertWith(user);
    const group = screen.getByRole("group", { name: "프롬프트" });
    const buttons = within(group).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["없음", "요약해줘", "한국어로 번역해줘", "쉽게 설명해줘", "직접 입력"]);
    expect(within(group).getByRole("button", { name: "없음" })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(group).getByRole("button", { name: "쉽게 설명해줘" }));
    expect(buttons.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent)).toEqual(["쉽게 설명해줘"]);
  });

  it("직접 입력은 입력란에 포커스를 주고 안내를 보이며, 다른 선택지를 고르면 사라지고, 새 변환 시 비워진다 (20)", async () => {
    const user = setup();
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    const ta = screen.getByLabelText("직접 입력한 프롬프트");
    expect(ta).toHaveFocus();
    expect(screen.getByText("이번 한 번만 쓰고 저장하지 않습니다.")).toBeInTheDocument();
    await user.type(ta, "내 질문");
    await user.click(screen.getByRole("button", { name: "요약해줘" }));
    expect(screen.queryByLabelText("직접 입력한 프롬프트")).toBeNull();
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    await user.click(screen.getByRole("button", { name: "변환하기" }));
    await screen.findByRole("heading", { level: 2, name: PAGE.title });
    expect(screen.getByRole("button", { name: "없음" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    expect(screen.getByLabelText("직접 입력한 프롬프트")).toHaveValue("");
  });

  it("미리보기는 프롬프트 + 빈 줄 + Markdown 앞부분이며 즉시 반영된다 (21, 23)", async () => {
    const user = setup();
    render(<Converter />);
    await convertWith(user);
    const preview = screen.getByTestId("preview");
    expect(preview.textContent!.startsWith("# 테스트: 글/제목?")).toBe(true);
    await user.click(screen.getByRole("button", { name: "요약해줘" }));
    expect(preview.textContent!.startsWith("요약해줘\n\n# 테스트: 글/제목?")).toBe(true);
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    await user.type(screen.getByLabelText("직접 입력한 프롬프트"), "분석해줘");
    expect(preview.textContent!.startsWith("분석해줘\n\n# 테스트")).toBe(true);
  });

  it("직접 입력이 비어 있으면 열지 않고 입력란에 포커스를 준다 (22)", async () => {
    const user = setup();
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: "직접 입력" }));
    screen.getByRole("button", { name: "ChatGPT로 열기" }).focus();
    await user.click(screen.getByRole("button", { name: "ChatGPT로 열기" }));
    expect(open).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByLabelText("직접 입력한 프롬프트")).toHaveFocus();
    expect(toast.warning).toHaveBeenCalled();
  });

  it("짧으면 q에 프롬프트+본문을 담은 링크를 새 탭으로 연다 (24, 26)", async () => {
    const user = setup();
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: "요약해줘" }));
    expect(screen.getByTestId("delivery-hint")).toHaveTextContent("프롬프트와 본문이 입력된 대화창이 열립니다");
    await user.click(screen.getByRole("button", { name: "Claude로 열기" }));
    const [href, target] = open.mock.calls[0];
    expect(target).toBe("_blank");
    const u = new URL(href);
    expect(u.origin + u.pathname).toBe("https://claude.ai/new");
    expect(u.searchParams.get("q")).toMatch(/^요약해줘\n\n# 테스트: 글\/제목\?/);
    expect(writeText).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "ChatGPT로 열기" }));
    expect(open.mock.calls[1][0]).toMatch(/^https:\/\/chatgpt\.com\/\?q=/);
  });

  it("길면 전체를 클립보드에 복사하고 q 없는 빈 대화창을 열며 안내한다 (25, 26)", async () => {
    const user = setup();
    const long = "가".repeat(5000);
    outcome = { ok: true, page: { ...PAGE, content: long } };
    render(<Converter />);
    await convertWith(user);
    expect(screen.getByTestId("delivery-hint")).toHaveTextContent("클립보드에 복사한 뒤 새 대화창을 엽니다");
    await user.click(screen.getByRole("button", { name: "요약해줘" }));
    await user.click(screen.getByRole("button", { name: "ChatGPT로 열기" }));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    const sent = writeText.mock.calls[0][0] as string;
    expect(sent.startsWith("요약해줘\n\n# 테스트")).toBe(true);
    expect(sent.endsWith(long)).toBe(true);
    expect(open.mock.calls[0][0]).toBe("https://chatgpt.com/");
    expect(toast.info.mock.calls[0][1].description).toContain("Ctrl+V");
  });

  it("클립보드 복사가 실패하면 대화창을 열지 않고 실패를 알린다 (27)", async () => {
    const user = setup();
    writeText.mockRejectedValue(new Error("denied"));
    outcome = { ok: true, page: { ...PAGE, content: "가".repeat(5000) } };
    render(<Converter />);
    await convertWith(user);
    await user.click(screen.getByRole("button", { name: "Claude로 열기" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(open).not.toHaveBeenCalled();
  });
});
