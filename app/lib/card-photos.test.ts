// Tests for finding photos for the admin card editor.
import { afterEach, describe, expect, it, vi } from "vitest";
import { getGamePhotoUrl, getPhotoSearch, isCardUploadId } from "./card-photos";

const MAKES = ["BMW", "Citroën", "Mercedes-Benz", "Porsche"];

function getFirstWordMakes(query: string) {
  return getPhotoSearch(query, MAKES).vehicle?.AND;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getPhotoSearch", () => {
  it("should only ever find live photos", () => {
    expect(getPhotoSearch("", MAKES)).toEqual({ isActive: true });
    expect(getPhotoSearch("bmw", MAKES).isActive).toBe(true);
  });

  it.each([
    ["citroen", "Citroën"],
    ["mercedesbenz", "Mercedes-Benz"],
    ["PORS", "Porsche"],
  ])("should find the make for %s", (query, make) => {
    expect(getFirstWordMakes(query)).toEqual([
      { OR: [{ make: { in: [make] } }, { model: { contains: query, mode: "insensitive" } }] },
    ]);
  });

  it("should match a four digit number against the year as well as the model", () => {
    expect(getFirstWordMakes("2002")).toEqual([
      { OR: [{ make: { in: [] } }, { model: { contains: "2002", mode: "insensitive" } }, { year: 2002 }] },
    ]);
  });

  it("should not match every make when a word has no letters or numbers", () => {
    expect(getFirstWordMakes("-")).toEqual([
      { OR: [{ make: { in: [] } }, { model: { contains: "-", mode: "insensitive" } }] },
    ]);
  });
});

describe("getGamePhotoUrl", () => {
  it("should return the stored file without any changes", () => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "demo");
    expect(getGamePhotoUrl("autoguessr/staging/car", "v1")).toBe("https://res.cloudinary.com/demo/image/upload/autoguessr/staging/car");
  });

  it("should return a placeholder when Cloudinary isn't set up", () => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "");
    vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "");
    expect(getGamePhotoUrl("car", "v1")).toContain("picsum.photos/seed/v1/");
  });
});

describe("isCardUploadId", () => {
  it.each([
    ["autoguessr/cards/abc_1-2", true],
    ["autoguessr/staging/abc", false],
    ["autoguessr/cards/../staging/abc", false],
  ])("should answer for %s", (id, expected) => {
    expect(isCardUploadId(id)).toBe(expected);
  });
});
