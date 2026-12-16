import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SavedArticleList } from "@/components/saved/saved-article-list";
import { SavedArticleView } from "@/components/saved/saved-article-view";
import type { SavedArticleRow } from "@/lib/saved-articles";

const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
}));
vi.mock("sonner", () => ({ toast }));

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const actions = vi.hoisted(() => ({ deleteArticle: vi.fn() }));
vi.mock("@/app/saved/actions", () => actions);

const ROW: SavedArticleRow = {
  id: "8d5f2a52-1c1e-4b6e-9a51-3f0f6f2d7a10",
  url: "https://blog.example.com/post",
  site: "예시 블로그",
  title: "저장한 글 제목",
  author: "홍길동",
  published: "2026-11-30T00:00:00Z",
  favicon: "",
  word_count: 120,
  content: "본문 **강조** 입니다.",
  saved_at: "2026-12-03T05:00:00Z",
};

const ITEMS = [
  { id: "a1", title: "A Complete Guide to useEffect", site: "overreacted.io", favicon: "", savedAt: "2026-12-16T03:00:00Z" },
  { id: "a2", title: "", site: "ko.wikipedia.org", favicon: "", savedAt: "2026-12-15T03:00:00Z" },
  { id: "a3", title: "Thinking in React", site: "react.dev", favicon: "", savedAt: "2026-12-11T03:00:00Z" },
];

let writeText: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  actions.deleteArticle.mockResolvedValue({ ok: true });
  writeText = vi.fn(async () => {});
});

function setup() {
  const user = userEvent.setup();
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  return user;
}

describe("저장한 글 목록 (16–21)", () => {
  it("받은 순서대로 제목·사이트·저장일을 보이고 항목은 상세로 이어진다 (16, 17, 19)", () => {
    render(<SavedArticleList articles={ITEMS} />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByRole("link", { name: /A Complete Guide to useEffect/ })).toHaveAttribute(
      "href",
      "/saved/a1",
    );
    expect(within(items[0]).getByText("overreacted.io")).toBeInTheDocument();
    expect(within(items[0]).getByText("2026년 12월 16일 저장")).toBeInTheDocument();
    expect(within(items[2]).getByText("Thinking in React")).toBeInTheDocument();
  });

  it("제목이 비어 있으면 사이트 이름을 제목 자리에 쓴다 (17)", () => {
    render(<SavedArticleList articles={ITEMS} />);
    const second = screen.getAllByRole("listitem")[1];
    expect(within(second).getByRole("link", { name: /ko\.wikipedia\.org/ })).toHaveAttribute("href", "/saved/a2");
  });

  it("저장한 글 개수를 보인다 (18)", () => {
    render(<SavedArticleList articles={ITEMS} />);
    expect(screen.getByText(/^3개/)).toBeInTheDocument();
  });

  it("저장한 글이 없으면 빈 상태와 홈으로 가는 버튼을 보인다 (20)", () => {
    render(<SavedArticleList articles={[]} />);
    expect(screen.getByText("아직 저장한 글이 없습니다")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "글 변환하러 가기" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
  });
});

describe("삭제 (25–26)", () => {
  it("삭제 아이콘은 제목과 '되돌릴 수 없습니다'를 담은 확인 대화상자를 열고, 취소하면 아무것도 바뀌지 않는다 (25)", async () => {
    const user = setup();
    render(<SavedArticleList articles={ITEMS} />);
    await user.click(within(screen.getAllByRole("listitem")[2]).getByRole("button", { name: "삭제" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("이 글을 삭제할까요?")).toBeInTheDocument();
    expect(within(dialog).getByText(/Thinking in React/)).toBeInTheDocument();
    expect(within(dialog).getByText(/되돌릴 수 없습니다/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "취소" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(actions.deleteArticle).not.toHaveBeenCalled();
  });

  it("Esc로 닫아도 삭제하지 않는다 (25)", async () => {
    const user = setup();
    render(<SavedArticleList articles={ITEMS} />);
    await user.click(within(screen.getAllByRole("listitem")[0]).getByRole("button", { name: "삭제" }));
    await screen.findByRole("alertdialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(actions.deleteArticle).not.toHaveBeenCalled();
  });

  it("확인하면 그 글을 삭제하고 '삭제했습니다'를 알린다 (26)", async () => {
    const user = setup();
    render(<SavedArticleList articles={ITEMS} />);
    await user.click(within(screen.getAllByRole("listitem")[2]).getByRole("button", { name: "삭제" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "삭제" }));
    await waitFor(() => expect(actions.deleteArticle).toHaveBeenCalledWith("a3"));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("삭제했습니다", { description: "Thinking in React" }),
    );
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("삭제가 실패하면 대화상자를 닫지 않고 실패를 알린다", async () => {
    actions.deleteArticle.mockResolvedValue({ ok: false });
    const user = setup();
    render(<SavedArticleList articles={ITEMS} />);
    await user.click(within(screen.getAllByRole("listitem")[0]).getByRole("button", { name: "삭제" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "삭제" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("삭제하지 못했습니다", expect.anything()));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe("저장한 글 상세 (22–24, 26)", () => {
  it("메타 줄 맨 앞에 저장일이 있고, 저자·게시일과 새 탭 원문 링크가 이어진다 (23)", () => {
    render(<SavedArticleView article={ROW} />);
    const header = screen.getByRole("heading", { level: 2, name: ROW.title }).closest("header")!;
    const meta = within(header).getByText("2026년 12월 3일 저장");
    expect(meta).toBeInTheDocument();
    expect(within(header).getByText("홍길동")).toBeInTheDocument();
    expect(within(header).getByText("2026년 11월 30일")).toBeInTheDocument();
    const original = within(header).getByRole("link", { name: "원문 보기" });
    expect(original).toHaveAttribute("href", ROW.url);
    expect(original).toHaveAttribute("target", "_blank");
    const metaTexts = [...meta.closest("div")!.children].map((el) => el.textContent);
    expect(metaTexts[0]).toBe("2026년 12월 3일 저장");
  });

  it("저자·게시일이 없으면 그 항목만 빠진다 (23)", () => {
    render(<SavedArticleView article={{ ...ROW, author: "", published: "" }} />);
    expect(screen.queryByText("홍길동")).not.toBeInTheDocument();
    expect(screen.queryByText("2026년 11월 30일")).not.toBeInTheDocument();
    expect(screen.getByText("2026년 12월 3일 저장")).toBeInTheDocument();
  });

  it("저장 버튼 대신 삭제 버튼이 있고, 목록으로 돌아가는 링크가 있다 (24)", () => {
    render(<SavedArticleView article={ROW} />);
    expect(screen.getByRole("button", { name: "삭제" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /저장/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "저장한 글" })).toHaveAttribute("href", "/saved");
  });

  it("내보내기는 변환 직후와 같이 저장한 내용을 Markdown으로 복사한다 (22)", async () => {
    const user = setup();
    render(<SavedArticleView article={ROW} />);
    expect(screen.getByText(/120단어/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "복사하기" }));
    expect(writeText).toHaveBeenCalledWith(
      "# 저장한 글 제목\n\nhttps://blog.example.com/post · 저자: 홍길동 · 게시일: 2026년 11월 30일\n\n본문 **강조** 입니다.",
    );
    expect(screen.getByRole("button", { name: "ChatGPT로 열기" })).toBeInTheDocument();
  });

  it("상세에서 삭제를 확인하면 목록으로 돌아간다 (26)", async () => {
    const user = setup();
    render(<SavedArticleView article={ROW} />);
    await user.click(screen.getByRole("button", { name: "삭제" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "삭제" }));
    await waitFor(() => expect(actions.deleteArticle).toHaveBeenCalledWith(ROW.id));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/saved"));
    expect(toast.success).toHaveBeenCalledWith("삭제했습니다", { description: ROW.title });
  });
});
