// @vitest-environment happy-dom
// Tests for PlayerAvatar's ring space and its guest fallback.
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { PlayerAvatar } from "./PlayerAvatar";

describe("PlayerAvatar", () => {
  it("shows the initials when there is no avatar", () => {
    render(<PlayerAvatar avatarId={null} name="ZZZ" />);
    expect(screen.getByText("ZZZ")).toBeInTheDocument();
  });

  it("marks the ring only when the player has one", () => {
    const { container } = render(<PlayerAvatar avatarId={null} name="ZZZ" hasRing />);
    expect(container.querySelector("[data-ring]")).not.toBeNull();
  });

  it("leaves the ring unmarked for a player without one", () => {
    const { container } = render(<PlayerAvatar avatarId={null} name="ZZZ" />);
    expect(container.querySelector("[data-ring]")).toBeNull();
  });
});
