// @vitest-environment happy-dom
// Tests for InitialsEntry.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { it, expect, vi } from "vitest";
import { InitialsEntry } from "./InitialsEntry";

it("submits fewer than three initials as typed", async () => {
  global.fetch = vi.fn().mockResolvedValue({ ok: true } as Response);
  render(<InitialsEntry gameId="game-1" onSubmitted={vi.fn()} />);
  await userEvent.type(screen.getByLabelText("Initial 1"), "c");
  await userEvent.click(screen.getByRole("button", { name: "Submit" }));
  const body = JSON.parse(vi.mocked(global.fetch).mock.calls[0][1]!.body as string);
  expect(body.initials).toBe("C");
});
