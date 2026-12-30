// @vitest-environment happy-dom
// Tests that edits to a staged image can't be lost without warning.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StagingImagePanel from "./StagingImagePanel";

const { mockPush } = vi.hoisted(() => ({ mockPush: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
vi.mock("./ImagesPanel", () => ({ default: () => <p>Images panel</p> }));

const NO_AGREEMENT = { value: null, count: 0, confirmed: false };

function makeImage(id: string, model: string) {
  return {
    id,
    imageUrl: `https://example.com/${id}.jpg`,
    filename: id,
    status: "PENDING_REVIEW",
    createdAt: "2024-01-01T00:00:00Z",
    ai: { make: null, model: null, year: null, bodyStyle: null, confidence: null },
    admin: {
      make: "Toyota", model, year: 1994, trim: null, bodyStyle: "coupe", rarity: "rare", era: "retro",
      regionSlug: "japan", countryOfOrigin: "Japan", categories: [], isHardcoreEligible: false, notes: `${model} notes`,
      copyrightHolder: null, isCropped: false, isLogoVisible: false, isModelNameVisible: false,
      hasMultipleVehicles: false, isFaceVisible: false, isVehicleUnmodified: true,
    },
    confirmed: { make: null, model: null, year: null, trim: null },
    agreements: { make: NO_AGREEMENT, model: NO_AGREEMENT, year: NO_AGREEMENT, trim: NO_AGREEMENT },
    suggestionCount: 0,
  };
}

const IMAGES = [makeImage("img-1", "Supra"), makeImage("img-2", "Celica")];
let saveResponse: { ok: boolean; json: () => Promise<unknown> };

beforeEach(() => {
  mockPush.mockReset();
  saveResponse = { ok: true, json: () => Promise.resolve({ id: "img-1" }) };
  vi.stubGlobal("fetch", vi.fn((url: string, init?: RequestInit) => {
    if (init?.method === "PUT") return Promise.resolve(saveResponse);
    if (url.startsWith("/api/admin/staging?")) {
      const body = JSON.stringify({ items: IMAGES, counts: { PENDING_REVIEW: 2 }, totalCount: 2, totalPages: 1 });
      return Promise.resolve({ ok: true, text: () => Promise.resolve(body) });
    }
    return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
  }));
});
afterEach(() => vi.unstubAllGlobals());

async function openFirstImage() {
  render(<StagingImagePanel />);
  await userEvent.click(screen.getByText("Staging"));
  await userEvent.click(await screen.findByText("Toyota Supra"));
}

async function editFirstImage() {
  await openFirstImage();
  fireEvent.change(screen.getByDisplayValue("Supra notes"), { target: { value: "Supra notes edited" } });
}

async function editThenOpenSecondImage() {
  await editFirstImage();
  await userEvent.click(screen.getByText("Toyota Celica"));
}

describe("StagingImagePanel checkboxes", () => {
  it("shows the ticked image's own details when nothing else is selected", async () => {
    render(<StagingImagePanel />);
    await userEvent.click(screen.getByText("Staging"));
    await screen.findByText("Toyota Celica");
    fireEvent.click(screen.getAllByRole("checkbox")[1]);
    expect(screen.getByDisplayValue("Celica notes")).toBeInTheDocument();
  });
});

describe("StagingImagePanel unsaved edits", () => {
  it("opens another image straight away when nothing was edited", async () => {
    await openFirstImage();
    await userEvent.click(screen.getByText("Toyota Celica"));
    expect(screen.getByDisplayValue("Celica notes")).toBeInTheDocument();
  });

  it("asks before opening another image", async () => {
    await editThenOpenSecondImage();
    expect(screen.getByRole("dialog", { name: "Save your changes?" })).toBeInTheDocument();
  });

  it("keeps the edits on Cancel", async () => {
    await editThenOpenSecondImage();
    await userEvent.click(screen.getByText("Cancel"));
    expect(screen.getByDisplayValue("Supra notes edited")).toBeInTheDocument();
  });

  it("opens the other image on Discard", async () => {
    await editThenOpenSecondImage();
    await userEvent.click(screen.getByText("Discard"));
    expect(screen.getByDisplayValue("Celica notes")).toBeInTheDocument();
  });

  it("sends the edits on Save", async () => {
    await editThenOpenSecondImage();
    await userEvent.click(screen.getByText("Save"));
    const save = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === "PUT")!;
    expect(JSON.parse(save[1]!.body as string).notes).toBe("Supra notes edited");
  });

  it("opens the other image after Save", async () => {
    await editThenOpenSecondImage();
    await userEvent.click(screen.getByText("Save"));
    expect(await screen.findByDisplayValue("Celica notes")).toBeInTheDocument();
  });

  it("stays on the edited image when Save fails", async () => {
    saveResponse = { ok: false, json: () => Promise.resolve({ error: "Unknown region" }) };
    await editThenOpenSecondImage();
    await userEvent.click(screen.getByText("Save"));
    await screen.findByText("Unknown region");
    expect(screen.getByDisplayValue("Supra notes edited")).toBeInTheDocument();
  });

  it("asks before changing the status filter", async () => {
    await editFirstImage();
    await userEvent.click(screen.getByText(/^Rejected \(/));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("asks before rejecting the image", async () => {
    await editFirstImage();
    await userEvent.click(screen.getByText("Reject"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("asks before switching admin tab", async () => {
    await editFirstImage();
    await userEvent.click(screen.getByText("Images"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("restores the saved details after Discard when the image stays selected", async () => {
    await editFirstImage();
    await userEvent.click(screen.getByText("Images"));
    await userEvent.click(screen.getByText("Discard"));
    await userEvent.click(screen.getByText("Staging"));
    expect(screen.getByDisplayValue("Supra notes")).toBeInTheDocument();
  });

  it("asks before following the link to the game", async () => {
    await editFirstImage();
    await userEvent.click(screen.getByText("← Game"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("has the browser warn before the page closes", async () => {
    await editFirstImage();
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it("lets the page close once the edits are saved", async () => {
    await editFirstImage();
    await userEvent.click(screen.getByText("Save changes"));
    await waitFor(() => expect(screen.getByText("Save changes")).toBeEnabled());
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});
