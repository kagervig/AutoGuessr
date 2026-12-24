// @vitest-environment happy-dom
// Tests for SurvivalScorePanel — survival results display.
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { SurvivalScorePanel } from "./SurvivalScorePanel";

const baseProps = {
  score: 114000,
  survivalStreak: 50,
  survivalRank: { rank: 3, total: 42 },
  personalBest: null,
};

describe("SurvivalScorePanel", () => {
  it("renders the formatted score", () => {
    render(<SurvivalScorePanel {...baseProps} />);
    expect(screen.getByText((114000).toLocaleString())).toBeInTheDocument();
  });

  it("renders the round count", () => {
    render(<SurvivalScorePanel {...baseProps} />);
    expect(screen.getByText("50")).toBeInTheDocument();
  });

  it("renders the leaderboard rank", () => {
    render(<SurvivalScorePanel {...baseProps} />);
    expect(screen.getByText("#3")).toBeInTheDocument();
    expect(screen.getByText("of 42")).toBeInTheDocument();
  });

  it("shows New PB! when score equals personalBest", () => {
    render(<SurvivalScorePanel {...baseProps} score={1000} personalBest={1000} />);
    expect(screen.getByText("New PB!")).toBeInTheDocument();
  });

  it("shows New PB! when score exceeds personalBest", () => {
    render(<SurvivalScorePanel {...baseProps} score={2000} personalBest={1000} />);
    expect(screen.getByText("New PB!")).toBeInTheDocument();
  });

  it("shows PB value when score is below personalBest", () => {
    render(<SurvivalScorePanel {...baseProps} score={500} personalBest={1234} />);
    expect(screen.getByText(`PB: ${(1234).toLocaleString()}`)).toBeInTheDocument();
    expect(screen.queryByText("New PB!")).not.toBeInTheDocument();
  });

  it("omits rank section when survivalRank is null", () => {
    render(<SurvivalScorePanel {...baseProps} survivalRank={null} />);
    expect(screen.queryByText(/#\d/)).not.toBeInTheDocument();
  });

  it("omits rounds section when survivalStreak is null", () => {
    render(<SurvivalScorePanel {...baseProps} survivalStreak={null} />);
    expect(screen.queryByText("50")).not.toBeInTheDocument();
  });
});
