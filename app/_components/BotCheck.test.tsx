// @vitest-environment happy-dom
// Tests for BotCheck: when a check is needed, and what happens when it passes or fails.
import { useEffect } from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { BotCheck } from "./BotCheck";

vi.mock("next/script", () => ({
  default: function ScriptStub({ onReady }: { onReady: () => void }) {
    useEffect(() => { onReady(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return null;
  },
}));

type WidgetOptions = { callback: (token: string) => void; "error-callback": () => void };
const turnstile = { render: vi.fn<(el: HTMLElement, options: WidgetOptions) => string>(() => "widget-1"), remove: vi.fn() };

function renderCheck() {
  return render(<BotCheck>{(token) => <p>Game with {token ?? "no token"}</p>}</BotCheck>);
}

function latestWidget() {
  return turnstile.render.mock.lastCall![1];
}

describe("BotCheck", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("turnstile", turnstile);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "site-key");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("starts the game without a check when no site key is set", () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
    renderCheck();
    expect(screen.getByText("Game with no token")).toBeInTheDocument();
  });

  it("holds the game back until the check passes", () => {
    renderCheck();
    expect(screen.queryByText(/Game with/)).not.toBeInTheDocument();
  });

  it("gives the game its token", () => {
    renderCheck();
    act(() => latestWidget().callback("token-1"));
    expect(screen.getByText("Game with token-1")).toBeInTheDocument();
  });

  it("removes the widget once the check passes", () => {
    renderCheck();
    act(() => latestWidget().callback("token-1"));
    expect(turnstile.remove).toHaveBeenCalledWith("widget-1");
  });

  it("offers another try when the check fails", async () => {
    renderCheck();
    act(() => { latestWidget()["error-callback"](); });
    await userEvent.click(screen.getByRole("button", { name: "Try Again" }));
    act(() => latestWidget().callback("token-2"));
    expect(screen.getByText("Game with token-2")).toBeInTheDocument();
  });
});
