// @vitest-environment happy-dom
// Tests for IdentifyScreen: loading, failures and retrying.
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import IdentifyScreen from "./IdentifyScreen";

vi.mock("@/app/_hooks/useProfile", () => ({ useProfile: () => null }));

// The menu loads this itself, which would use up a reply meant for the page.
vi.mock("@/app/_hooks/useDeckStatus", () => ({ useDeckStatus: () => null }));
vi.mock("next/navigation", () => ({ usePathname: () => "/identify", useRouter: () => ({ push: vi.fn() }) }));

const agreement = { value: null, count: 0, confirmed: false, threshold: 5 };
const image = {
  id: "img-1",
  imageUrl: "/car.jpg",
  ai: { make: null, model: null, year: null },
  suggestions: [{
    id: "s-1", username: "other", suggestedMake: "Saab", suggestedModel: "900", suggestedYear: null, suggestedTrim: null,
    upvotes: 0, downvotes: 0, netVotes: 0,
  }],
  agreements: { make: agreement, model: agreement, year: agreement, trim: agreement },
};
const loaded = { ok: true, json: () => Promise.resolve([image]) };

function stubFetch(...responses: unknown[]) {
  const fetchMock = vi.fn();
  for (const response of responses) {
    if (response instanceof Error) fetchMock.mockRejectedValueOnce(response);
    else fetchMock.mockResolvedValueOnce(response);
  }
  vi.stubGlobal("fetch", fetchMock);
}

beforeEach(() => localStorage.setItem("autoguessr_username", "driver"));
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("IdentifyScreen", () => {
  it("fills in the saved username", async () => {
    stubFetch(loaded);
    render(<IdentifyScreen />);
    await screen.findByAltText("Mystery car");
    expect(screen.getByLabelText("Driver Tag")).toHaveValue("driver");
  });

  it("says so when the images can't be loaded", async () => {
    stubFetch(new Error("offline"));
    render(<IdentifyScreen />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the images");
  });

  it("loads the images after a retry", async () => {
    stubFetch({ ok: false }, loaded);
    render(<IdentifyScreen />);
    await userEvent.click(await screen.findByRole("button", { name: "Try Again" }));
    expect(await screen.findByAltText("Mystery car")).toBeInTheDocument();
  });

  it("explains when a vote fails", async () => {
    stubFetch(loaded, new Error("offline"));
    render(<IdentifyScreen />);
    await userEvent.click(await screen.findByRole("button", { name: "Upvote" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save your vote");
  });

  it("shows the server's reason when it rejects a vote", async () => {
    stubFetch(loaded, { ok: false, json: () => Promise.resolve({ error: "Already voted" }) });
    render(<IdentifyScreen />);
    await userEvent.click(await screen.findByRole("button", { name: "Upvote" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Already voted");
  });

  it("lets the player submit again after the connection fails", async () => {
    stubFetch(loaded, new Error("offline"));
    render(<IdentifyScreen />);
    await userEvent.type(await screen.findByLabelText("Make"), "Saab");
    await userEvent.click(screen.getByRole("button", { name: "Submit Suggestion" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Submit Suggestion" })).toBeEnabled());
  });
});
