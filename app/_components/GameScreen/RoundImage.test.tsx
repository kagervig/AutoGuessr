// @vitest-environment happy-dom
// Tests for the RoundImage card: image rendering, round label, and hardcore reveal.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { REVEAL_TYPES, getRevealType } from "@/app/lib/reveal-types";
import { RoundImage } from "./RoundImage";

vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  motion: {
    div: ({ children, ...rest }: React.HTMLAttributes<HTMLDivElement>) => <div {...rest}>{children}</div>,
  },
}));

const TILES = { type: "tiles", settings: getRevealType("tiles").defaults } as const;

const baseProps = {
  imageUrl: "https://example.com/car.jpg",
  currentIndex: 0,
  roundState: "answering" as const,
};

describe("RoundImage", () => {
  describe("image", () => {
    it("renders the car image with the correct src", () => {
      render(<RoundImage {...baseProps} />);
      expect(screen.getByAltText("Identify this car")).toHaveAttribute("src", "https://example.com/car.jpg");
    });
  });

  describe("round label", () => {
    it("shows the round number for non-hardcore mode", () => {
      render(<RoundImage {...baseProps} currentIndex={2} />);
      expect(screen.getByText("Round 3")).toBeInTheDocument();
    });

    it("shows Hardcore label when there is a reveal", () => {
      render(<RoundImage {...baseProps} reveal={TILES} />);
      expect(screen.getByText("Hardcore")).toBeInTheDocument();
    });

    it("does not show a round number when there is a reveal", () => {
      render(<RoundImage {...baseProps} reveal={TILES} currentIndex={1} />);
      expect(screen.queryByText("Round 2")).not.toBeInTheDocument();
    });
  });

  describe("hardcore reveal", () => {
    type Reveal = NonNullable<React.ComponentProps<typeof RoundImage>["reveal"]>;

    async function renderLoaded(reveal: Reveal, roundState: "answering" | "revealed" = "answering") {
      render(<RoundImage {...baseProps} reveal={reveal} roundState={roundState} />);
      fireEvent.load(screen.getByAltText("Identify this car"));
      await waitFor(() => expect(screen.queryByTestId("reveal-pending")).not.toBeInTheDocument());
    }

    it("hides the image until it has loaded", () => {
      render(<RoundImage {...baseProps} reveal={TILES} />);
      expect(screen.getByTestId("reveal-pending")).toBeInTheDocument();
    });

    it.each(REVEAL_TYPES.map(({ id }) => id))("covers the image with %s", async (type) => {
      await renderLoaded({ type, settings: getRevealType(type).defaults });
      expect(screen.getByTestId("reveal")).toBeInTheDocument();
    });

    it("uncovers the image once the round is over", async () => {
      await renderLoaded(TILES, "revealed");
      expect(screen.queryByTestId("reveal")).not.toBeInTheDocument();
    });
  });
});
