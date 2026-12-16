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

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const actions = vi.hoisted(() => ({
  getSaveStatus: vi.fn(),
  saveArticle: vi.fn(),
  deleteArticle: vi.fn(),
}));
vi.mock("@/app/saved/actions", () => actions);

const PAGE: ConvertedPage = {
  url: "https://blog.example.com/post",
  site: "예시 블로그",
  title: "저장할 글",
  author: "홍길동",
  published: "2026-11-30T00:00:00Z",
  favicon: "",
  wordCount: 120,
  content: "본문 **강조** 입니다.",
};
const OTHER: ConvertedPage = { ...PAGE, url: "https://other.example.com/a", title: "다른 글" };

let outcome: ConvertOutcome;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  outcome = { ok: true, page: PAGE };
  fetchMock = vi.fn(async () => ({ json: async () => outcome }));
  vi.stubGlobal("fetch", fetchMock);
  actions.getSaveStatus.mockResolvedValue({ signedIn: true, savedAt: null });
  actions.saveArticle.mockResolvedValue({ ok: true, savedAt: "2026-12-16T03:00:00Z" });
});

async function convert(user: ReturnType<typeof userEvent.setup>, url = PAGE.url) {
  await user.clear(screen.getByLabelText("웹 페이지 URL"));
  await user.type(screen.getByLabelText("웹 페이지 URL"), url);
  await user.click(screen.getByRole("button", { name: "변환하기" }));
}

async function expectEnabled(name: string) {
  const button = await resultCard().findByRole("button", { name });
  await waitFor(() => expect(button).toBeEnabled());
  return button;
}

function resultCard() {
  return within(screen.getByTestId("result"));
}

describe("결과 화면의 저장 (1–7)", () => {
  it("로그인한 사용자가 처음 보는 URL의 결과를 보면 제목 카드에 '저장하기'가 보인다 (1)", async () => {
    const user = userEvent.setup();
    render(<Converter />);
    await convert(user);
    await expectEnabled("저장하기");
    expect(actions.getSaveStatus).toHaveBeenCalledWith(PAGE.url);
  });

  it("저장하기를 누르면 '저장 중…'으로 잠기고, 끝나면 '저장됨'·목록 링크·토스트를 보이며 화면의 결과 그대로 저장한다 (2, 3)", async () => {
    let finish!: (v: unknown) => void;
    actions.saveArticle.mockReturnValue(new Promise((r) => (finish = r)));
    const user = userEvent.setup();
    render(<Converter />);
    await convert(user);
    await user.click(await expectEnabled("저장하기"));

    const saving = resultCard().getByRole("button", { name: "저장 중…" });
    expect(saving).toBeDisabled();
    await user.click(saving);
    expect(actions.saveArticle).toHaveBeenCalledTimes(1);
    expect(actions.saveArticle).toHaveBeenCalledWith(PAGE);

    finish({ ok: true, savedAt: "2026-12-16T03:00:00Z" });
    expect(await resultCard().findByText("저장됨")).toBeInTheDocument();
    expect(resultCard().getByRole("link", { name: "저장한 글 보기" })).toHaveAttribute("href", "/saved");
    expect(toast.success).toHaveBeenCalledWith(
      "저장했습니다",
      expect.objectContaining({ action: expect.objectContaining({ label: "목록 보기" }) }),
    );
    toast.success.mock.calls[0][1].action.onClick();
    expect(router.push).toHaveBeenCalledWith("/saved");
  });

  it("이미 저장한 URL이면 '최신으로 다시 저장'과 이전 저장 날짜가 보인다 (4)", async () => {
    actions.getSaveStatus.mockResolvedValue({ signedIn: true, savedAt: "2026-12-03T05:00:00Z" });
    const user = userEvent.setup();
    render(<Converter />);
    await convert(user);
    await expectEnabled("최신으로 다시 저장");
    expect(resultCard().getByText("12월 3일에 저장한 글입니다")).toBeInTheDocument();
  });

  it("최신으로 다시 저장하면 지금 결과로 저장하고 다시 저장했다고 알린다 (5)", async () => {
    actions.getSaveStatus.mockResolvedValue({ signedIn: true, savedAt: "2026-12-03T05:00:00Z" });
    const user = userEvent.setup();
    render(<Converter />);
    await convert(user);
    await user.click(await expectEnabled("최신으로 다시 저장"));
    expect(await resultCard().findByText("저장됨")).toBeInTheDocument();
    expect(actions.saveArticle).toHaveBeenCalledWith(PAGE);
    expect(toast.success).toHaveBeenCalledWith("최신 내용으로 다시 저장했습니다", expect.anything());
  });

  it("저장이 실패하면 오류 토스트를 보이고 버튼은 누르기 전으로 돌아가며 결과는 남는다 (6)", async () => {
    actions.saveArticle.mockResolvedValue({ ok: false, reason: "error" });
    const user = userEvent.setup();
    render(<Converter />);
    await convert(user);
    await user.click(await expectEnabled("저장하기"));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("저장하지 못했습니다", expect.anything()),
    );
    expect(resultCard().getByRole("button", { name: "저장하기" })).toBeEnabled();
    expect(screen.getByRole("heading", { level: 2, name: PAGE.title })).toBeInTheDocument();
  });

  it("저장 요청 자체가 실패해도 같은 오류로 처리한다 (6)", async () => {
    actions.saveArticle.mockRejectedValue(new Error("network"));
    const user = userEvent.setup();
    render(<Converter />);
    await convert(user);
    await user.click(await expectEnabled("저장하기"));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("저장하지 못했습니다", expect.anything()),
    );
    expect(resultCard().getByRole("button", { name: "저장하기" })).toBeEnabled();
  });

  it("저장한 뒤 다른 URL을 변환하면 버튼 상태를 새 결과 기준으로 다시 정한다 (7)", async () => {
    const user = userEvent.setup();
    render(<Converter />);
    await convert(user);
    await user.click(await expectEnabled("저장하기"));
    expect(await resultCard().findByText("저장됨")).toBeInTheDocument();

    outcome = { ok: true, page: OTHER };
    actions.getSaveStatus.mockResolvedValue({ signedIn: true, savedAt: null });
    await convert(user, OTHER.url);
    await screen.findByRole("heading", { level: 2, name: OTHER.title });
    await expectEnabled("저장하기");
    expect(resultCard().queryByText("저장됨")).not.toBeInTheDocument();
    expect(actions.getSaveStatus).toHaveBeenLastCalledWith(OTHER.url);
  });
});

describe("로그아웃 상태 (8–12)", () => {
  it("로그아웃 상태에서도 '저장하기'가 보이고, 누르면 이 글로 돌아오는 로그인 화면으로 간다 (8, 9)", async () => {
    actions.getSaveStatus.mockResolvedValue({ signedIn: false, savedAt: null });
    const user = userEvent.setup();
    render(<Converter />);
    await convert(user);
    await user.click(await expectEnabled("저장하기"));
    expect(router.push).toHaveBeenCalledWith(
      "/auth/login?next=%2F%3Furl%3Dhttps%253A%252F%252Fblog.example.com%252Fpost",
    );
    expect(actions.saveArticle).not.toHaveBeenCalled();
  });

  it("저장 중 세션이 끊겼으면 로그인 화면으로 보낸다 (9)", async () => {
    actions.saveArticle.mockResolvedValue({ ok: false, reason: "auth" });
    const user = userEvent.setup();
    render(<Converter />);
    await convert(user);
    await user.click(await expectEnabled("저장하기"));
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith(
        "/auth/login?next=%2F%3Furl%3Dhttps%253A%252F%252Fblog.example.com%252Fpost",
      ),
    );
  });

  it("로그인 뒤 돌아오면 같은 URL이 입력되어 다시 변환한 결과가 보이고, 저장은 자동으로 하지 않는다 (10)", async () => {
    render(<Converter initialUrl={PAGE.url} />);
    expect(await screen.findByRole("heading", { level: 2, name: PAGE.title })).toBeInTheDocument();
    expect(screen.getByLabelText("웹 페이지 URL")).toHaveValue(PAGE.url);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ url: PAGE.url });
    await expectEnabled("저장하기");
    expect(actions.saveArticle).not.toHaveBeenCalled();
  });

  it("돌아온 뒤 다시 변환이 실패하면 기존 변환 오류처럼 보인다 (12)", async () => {
    outcome = { ok: false, kind: "fetch", reason: "대상 서버가 404 Not Found로 응답했습니다.", status: 404 };
    render(<Converter initialUrl={PAGE.url} />);
    expect(await screen.findByText("페이지를 불러오지 못했습니다")).toBeInTheDocument();
    expect(screen.getByLabelText("웹 페이지 URL")).toHaveValue(PAGE.url);
  });
});
