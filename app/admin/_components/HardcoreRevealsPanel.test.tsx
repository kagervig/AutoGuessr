// @vitest-environment happy-dom
// Tests that reveal settings can't be lost without warning.
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REVEAL_TYPES } from "@/app/lib/reveal-types";
import { AdminShell } from "./AdminShell";
import HardcoreRevealsPanel from "./HardcoreRevealsPanel";

const { mockPush } = vi.hoisted(() => ({ mockPush: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/admin/hardcore-reveals", useRouter: () => ({ push: mockPush }) }));

const RESPONSES: Record<string, object> = {
  "/api/admin/reveals": { reveals: REVEAL_TYPES.map(({ id, defaults }) => ({ type: id, settings: defaults, isEnabled: true })) },
  "/api/admin/reveals/photos": { photos: [] },
  "/api/admin/todo-counts": {},
};

beforeEach(() => {
  mockPush.mockReset();
  vi.stubGlobal("fetch", vi.fn((url: string) => Promise.resolve({ ok: true, json: () => Promise.resolve(RESPONSES[url]) })));
});
afterEach(() => vi.unstubAllGlobals());

async function editThenLeave() {
  render(<AdminShell><HardcoreRevealsPanel /></AdminShell>);
  fireEvent.change(await screen.findByLabelText(/Seconds between tiles/), { target: { value: "6" } });
  await userEvent.click(screen.getByRole("link", { name: "Regions" }));
}

describe("HardcoreRevealsPanel", () => {
  it("asks before leaving with unsaved settings", async () => {
    await editThenLeave();
    expect(screen.getByRole("dialog", { name: "Save your changes?" })).toBeInTheDocument();
  });

  it("sends the settings on Save", async () => {
    await editThenLeave();
    await userEvent.click(screen.getAllByRole("button", { name: "Save" }).at(-1)!);
    const save = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === "PATCH")!;
    expect(JSON.parse(save[1]!.body as string)).toMatchObject({ type: "tiles", settings: { every: 6 } });
  });

  it("opens the other page after Save", async () => {
    await editThenLeave();
    await userEvent.click(screen.getAllByRole("button", { name: "Save" }).at(-1)!);
    await vi.waitFor(() => expect(mockPush).toHaveBeenCalledWith("/admin/regions"));
  });
});
