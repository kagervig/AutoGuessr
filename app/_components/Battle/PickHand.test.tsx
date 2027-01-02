// @vitest-environment happy-dom
// Tests for the hand-picking screen leaving cleanly.
import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PickHand } from "./PickHand";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

it("unmounts in browsers where scrollTo returns a promise", () => {
  // Chrome does this, and React would call anything an effect returns as its cleanup.
  vi.spyOn(window, "scrollTo").mockImplementation((() => Promise.resolve()) as never);
  const { unmount } = render(<PickHand cars={[]} mode="easy" initialCarIds={[]} onChangeMode={() => {}} />);
  expect(unmount).not.toThrow();
});
