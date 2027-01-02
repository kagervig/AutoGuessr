// @vitest-environment happy-dom
// Tests for the admin sidebar.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminShell } from "./AdminShell";

vi.mock("next/navigation", () => ({ usePathname: () => "/admin/library-health", useRouter: () => ({ push: vi.fn() }) }));

function mockCounts(ok: boolean) {
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok, json: () => Promise.resolve({ "review-queue": 7, "player-reports": 0 }) })));
}

beforeEach(() => mockCounts(true));
afterEach(() => vi.unstubAllGlobals());

describe("AdminShell", () => {
  it("shows the page's name as the heading", async () => {
    render(<AdminShell>Content</AdminShell>);
    expect(await screen.findByRole("heading", { name: "Library health" })).toBeInTheDocument();
  });

  it("marks the current page", async () => {
    render(<AdminShell>Content</AdminShell>);
    expect(await screen.findByRole("link", { name: "Library health" })).toHaveAttribute("aria-current", "page");
  });

  it("shows how many items are waiting", async () => {
    render(<AdminShell>Content</AdminShell>);
    expect(await screen.findByRole("link", { name: "Review queue 7 waiting" })).toBeInTheDocument();
  });

  it("shows no number when nothing is waiting", async () => {
    render(<AdminShell>Content</AdminShell>);
    await screen.findByText("7");
    expect(screen.getByRole("link", { name: "Player reports" })).toBeInTheDocument();
  });

  it("still lists the pages when the counts can't be loaded", async () => {
    mockCounts(false);
    render(<AdminShell>Content</AdminShell>);
    expect(await screen.findByRole("link", { name: "Review queue" })).toHaveAttribute("href", "/admin/review-queue");
  });

  it("opens the menu on a small screen", async () => {
    render(<AdminShell>Content</AdminShell>);
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(screen.getByRole("button", { name: "Close menu" })).toHaveAttribute("aria-expanded", "true");
  });
});
