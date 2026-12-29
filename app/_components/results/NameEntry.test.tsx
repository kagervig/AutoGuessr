// @vitest-environment happy-dom
// Tests for saving a score under a player's name.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { NameEntry, toInitials } from "./NameEntry";

it.each([["Kris_037", "KRI"], ["g7", "G"], ["_037_", "X"]])("turns %s into initials the leaderboard accepts", (name, initials) => {
  expect(toInitials(name)).toBe(initials);
});

it("tells the page once the score is saved", async () => {
  global.fetch = vi.fn().mockResolvedValue({ ok: true });
  const onSubmitted = vi.fn();
  render(<NameEntry gameId="g-1" username="Kris" onSubmitted={onSubmitted} />);
  fireEvent.click(screen.getByRole("button", { name: "Save to the leaderboard as Kris" }));
  await waitFor(() => expect(onSubmitted).toHaveBeenCalledOnce());
});

it("says why a score couldn't be saved", async () => {
  global.fetch = vi.fn().mockResolvedValue({ ok: false, json: () => Promise.resolve({ error: "Initials already set" }) });
  render(<NameEntry gameId="g-1" username="Kris" onSubmitted={vi.fn()} />);
  fireEvent.click(screen.getByRole("button"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Initials already set");
});
