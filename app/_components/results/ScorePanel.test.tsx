// @vitest-environment happy-dom
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ScorePanel } from "./ScorePanel";

const baseProps = {
  score: 1234,
  grade: "A",
  gradeColor: "text-green-400",
  approxMax: 5000,
};

describe("ScorePanel", () => {
  it("renders the score as a formatted number", () => {
    render(<ScorePanel {...baseProps} />);
    expect(screen.getByText((1234).toLocaleString())).toBeInTheDocument();
  });

  it("renders the grade letter", () => {
    render(<ScorePanel {...baseProps} />);
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("shows the share of the maximum", () => {
    render(<ScorePanel {...baseProps} score={2500} />);
    expect(screen.getByText("Scored 50% Overall")).toBeInTheDocument();
  });
});
