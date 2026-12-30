// @vitest-environment happy-dom
// Tests for the Dialog focus and keyboard behaviour.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { Dialog } from "./Dialog";

function Example({ open, onEscape }: { open: boolean; onEscape?: () => void }) {
  return (
    <>
      <button>Outside</button>
      {open && (
        <Dialog labelledBy="title" onEscape={onEscape}>
          <h2 id="title">Leave?</h2>
          <button>First</button>
          <button>Last</button>
        </Dialog>
      )}
    </>
  );
}

describe("Dialog", () => {
  it("is announced as a dialog named by its title", () => {
    render(<Example open />);
    expect(screen.getByRole("dialog", { name: "Leave?" })).toBeInTheDocument();
  });

  it("moves focus into the dialog when it opens", () => {
    render(<Example open />);
    expect(screen.getByRole("dialog")).toHaveFocus();
  });

  it("wraps Tab from the last control to the first", async () => {
    render(<Example open />);
    screen.getByText("Last").focus();
    await userEvent.tab();
    expect(screen.getByText("First")).toHaveFocus();
  });

  it("wraps Shift+Tab from the first control to the last", async () => {
    render(<Example open />);
    screen.getByText("First").focus();
    await userEvent.tab({ shift: true });
    expect(screen.getByText("Last")).toHaveFocus();
  });

  it("calls onEscape when Escape is pressed", async () => {
    const onEscape = vi.fn();
    render(<Example open onEscape={onEscape} />);
    await userEvent.keyboard("{Escape}");
    expect(onEscape).toHaveBeenCalledOnce();
  });

  it("returns focus to the control that opened it", () => {
    const { rerender } = render(<Example open={false} />);
    screen.getByText("Outside").focus();
    rerender(<Example open />);
    rerender(<Example open={false} />);
    expect(screen.getByText("Outside")).toHaveFocus();
  });
});
