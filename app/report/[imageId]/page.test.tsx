// @vitest-environment happy-dom
// Tests that the report page only offers a way back to this site.
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ReportPage from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const vehicle = {
  make: "Toyota", model: "Supra", year: 1994, trim: null,
  countryOfOrigin: "JP", bodyStyle: "coupe", era: "modern", rarity: "rare",
};

async function renderPage(returnTo: string) {
  render(await ReportPage({
    params: Promise.resolve({ imageId: "img-1" }),
    searchParams: Promise.resolve({ returnTo }),
  }));
  await screen.findByRole("button", { name: "Submit Report" });
}

describe("ReportPage", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: "img-1", imageUrl: "/car.jpg", vehicle }),
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("offers the way back to the results", async () => {
    await renderPage("/results?gameId=g1");
    expect(screen.getByRole("button", { name: "Back to results" })).toBeInTheDocument();
  });

  it.each(["https://evil.example", "//evil.example", "javascript:alert(1)"])("ignores a link to %s", async (returnTo) => {
    await renderPage(returnTo);
    expect(screen.queryByRole("button", { name: "Back to results" })).not.toBeInTheDocument();
  });

  it.each(["Make", "Model", "Year", "Trim", "Country of Origin", "Body Style", "Era", "Rarity", "Comment", /How certain/])(
    "labels the %s field",
    async (label) => {
      await renderPage("/");
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    },
  );
});
