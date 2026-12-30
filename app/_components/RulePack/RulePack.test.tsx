// @vitest-environment happy-dom
// Tests for the Rule Pack popup's structure and buttons.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { GameMode } from "@/app/lib/constants";
import { getModeLabel } from "@/app/lib/modes";
import { RulePack } from "./RulePack";

const noop = () => {};

describe("RulePack", () => {
  it("shows the four rule cards", () => {
    render(<RulePack mode={GameMode.Easy} isHidden={false} onHiddenChange={noop} onClose={noop} />);
    expect(screen.getAllByRole("region")).toHaveLength(4);
  });

  it("names the dialog after the mode", () => {
    render(<RulePack mode={GameMode.Easy} isHidden={false} onHiddenChange={noop} onClose={noop} />);
    expect(screen.getByRole("dialog", { name: getModeLabel(GameMode.Easy) })).toBeInTheDocument();
  });

  it("closes when Play is pressed", async () => {
    const onClose = vi.fn();
    render(<RulePack mode={GameMode.Easy} isHidden={false} onHiddenChange={noop} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes when Escape is pressed", async () => {
    const onClose = vi.fn();
    render(<RulePack mode={GameMode.Easy} isHidden={false} onHiddenChange={noop} onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("says 'Back to the game' when the ? opened it during a game", () => {
    render(<RulePack mode={GameMode.Easy} isReplay isHidden={false} onHiddenChange={noop} onClose={noop} />);
    expect(screen.getByRole("button", { name: "Back to the game" })).toBeInTheDocument();
  });

  it("saves the hide choice as soon as the box is pressed", async () => {
    const onHiddenChange = vi.fn();
    render(<RulePack mode={GameMode.Easy} isHidden={false} onHiddenChange={onHiddenChange} onClose={noop} />);
    await userEvent.click(screen.getByRole("checkbox", { name: /don.t show this again/i }));
    expect(onHiddenChange).toHaveBeenCalledWith(true);
  });

  it("announces the next card when Next card is pressed", async () => {
    // hasPack=false deals the cards straight away, so Next works without waiting on the foil timers.
    render(<RulePack mode={GameMode.Easy} hasPack={false} isHidden={false} onHiddenChange={noop} onClose={noop} />);
    await userEvent.click(screen.getByRole("button", { name: /next card/i }));
    expect(document.querySelector("[data-rule-live]")?.textContent).toContain("Card 2 of 4");
  });
});
