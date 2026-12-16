import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LoginForm } from "@/components/login-form";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const signInWithPassword = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { signInWithPassword } }),
}));

const RETURN_TO_ARTICLE = "/?url=https%3A%2F%2Fblog.example.com%2Fpost";

beforeEach(() => {
  vi.clearAllMocks();
  signInWithPassword.mockResolvedValue({ error: null });
  window.history.replaceState(null, "", "/auth/login");
});

describe("저장하려다 로그인하는 경우 (9–11)", () => {
  it("변환하던 글로 돌아가는 로그인이면 안내 문구를 보인다 (9)", () => {
    render(<LoginForm next={RETURN_TO_ARTICLE} />);
    expect(screen.getByText("로그인하면 방금 변환하던 글로 돌아갑니다.")).toBeInTheDocument();
  });

  it("다른 곳으로 돌아가는 로그인에는 안내 문구가 없다 (9)", () => {
    render(<LoginForm next="/settings" />);
    expect(screen.queryByText("로그인하면 방금 변환하던 글로 돌아갑니다.")).not.toBeInTheDocument();
  });

  it("로그인에 성공하면 변환하던 글로 돌아간다 (10)", async () => {
    window.history.replaceState(null, "", `/auth/login?next=${encodeURIComponent(RETURN_TO_ARTICLE)}`);
    const user = userEvent.setup();
    render(<LoginForm next={RETURN_TO_ARTICLE} />);
    await user.type(screen.getByLabelText("이메일"), "reader@example.com");
    await user.type(screen.getByLabelText("비밀번호"), "pw-123456");
    await user.click(screen.getByRole("button", { name: "로그인" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith(RETURN_TO_ARTICLE));
  });

  it("회원가입으로 넘어가도 돌아갈 곳을 유지한다 (11)", () => {
    render(<LoginForm next={RETURN_TO_ARTICLE} />);
    expect(screen.getByRole("link", { name: "회원가입" })).toHaveAttribute(
      "href",
      "/auth/sign-up?next=%2F%3Furl%3Dhttps%253A%252F%252Fblog.example.com%252Fpost",
    );
  });

  it("돌아갈 곳이 없으면 회원가입 링크는 그대로다", () => {
    render(<LoginForm />);
    expect(screen.getByRole("link", { name: "회원가입" })).toHaveAttribute("href", "/auth/sign-up");
  });
});
