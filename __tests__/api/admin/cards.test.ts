// Tests for the admin APIs behind the card editor.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/app/lib/prisma", () => ({
  prisma: {
    savedCard: { create: vi.fn(), updateManyAndReturn: vi.fn() },
    cardReview: { upsert: vi.fn(), deleteMany: vi.fn() },
    image: { findUnique: vi.fn() },
  },
}));
const uploadStream = vi.hoisted(() => vi.fn());
vi.mock("@/app/lib/cloudinary", () => ({ cloudinary: { uploader: { upload_stream: uploadStream } } }));

import { POST as uploadPhoto } from "@/app/api/admin/card-photos/route";
import { GET as getPhotoUrl } from "@/app/api/admin/card-photos/url/route";
import { DELETE as deleteReview, PUT as putReview } from "@/app/api/admin/card-reviews/route";
import { PUT as putCard } from "@/app/api/admin/cards/[id]/route";
import { POST as postCard } from "@/app/api/admin/cards/route";
import { prisma } from "@/app/lib/prisma";

const SETTINGS = { v: 1, maker: "BMW" };

function request(path: string, method: string, body?: object | FormData) {
  return new NextRequest(`http://localhost/api/admin/${path}`, {
    method,
    body: body instanceof FormData ? body : body && JSON.stringify(body),
  });
}

function getFormWith(file: File) {
  const form = new FormData();
  form.append("file", file);
  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "demo");
  vi.stubEnv("CLOUDINARY_API_SECRET", "secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("saved cards", () => {
  it("should refuse something that isn't a card without saving it", async () => {
    expect((await postCard(request("cards", "POST", { name: "BMW" }))).status).toBe(400);
    expect(prisma.savedCard.create).not.toHaveBeenCalled();
  });

  it("should say when the card being saved was deleted", async () => {
    vi.mocked(prisma.savedCard.updateManyAndReturn).mockResolvedValue([]);
    const res = await putCard(request("cards/c1", "PUT", { name: "BMW", settings: SETTINGS }), { params: Promise.resolve({ id: "c1" }) });
    expect(res.status).toBe(404);
  });
});

describe("card reviews", () => {
  it("should keep one review per make and edition", async () => {
    const data = { status: "approved", settings: SETTINGS, note: "" };
    await putReview(request("card-reviews", "PUT", { make: "BMW", edition: "holo", ...data }));
    expect(prisma.cardReview.upsert).toHaveBeenCalledWith({
      where: { make_edition: { make: "BMW", edition: "holo" } },
      create: { make: "BMW", edition: "holo", ...data },
      update: data,
    });
  });

  it("should not delete anything without a make and edition", async () => {
    expect((await deleteReview(request("card-reviews", "DELETE", { make: "BMW" }))).status).toBe(400);
    expect(prisma.cardReview.deleteMany).not.toHaveBeenCalled();
  });
});

describe("GET /api/admin/card-photos/url", () => {
  it("should find a game photo's original file", async () => {
    vi.mocked(prisma.image.findUnique).mockResolvedValue({ filename: "autoguessr/staging/car", vehicleId: "v1" } as never);
    const res = await getPhotoUrl(request("card-photos/url?source=game:i1", "GET"));
    expect(await res.json()).toEqual({ url: "https://res.cloudinary.com/demo/image/upload/autoguessr/staging/car" });
  });

  it.each(["game:gone", "upload:autoguessr/staging/car", "https://example.com/car.jpg", ""])("should answer 404 for %j", async (source) => {
    vi.mocked(prisma.image.findUnique).mockResolvedValue(null);
    expect((await getPhotoUrl(request(`card-photos/url?source=${encodeURIComponent(source)}`, "GET"))).status).toBe(404);
  });
});

describe("POST /api/admin/card-photos", () => {
  it("should upload to the cards folder, away from the game's photos", async () => {
    uploadStream.mockImplementation((_options, done) => ({ end: () => done(undefined, { public_id: "autoguessr/cards/abc" }) }));
    const res = await uploadPhoto(request("card-photos", "POST", getFormWith(new File(["x"], "car.png", { type: "image/png" }))));
    expect(uploadStream.mock.calls[0][0]).toMatchObject({ folder: "autoguessr/cards" });
    expect(await res.json()).toMatchObject({ publicId: "autoguessr/cards/abc" });
  });

  it.each([
    ["a file that isn't a picture", new File(["x"], "car.svg", { type: "image/svg+xml" }), 400],
    ["a picture over 4 MB", new File([new Uint8Array(4 * 1024 * 1024 + 1)], "car.png", { type: "image/png" }), 413],
  ])("should refuse %s", async (_, file, status) => {
    expect((await uploadPhoto(request("card-photos", "POST", getFormWith(file)))).status).toBe(status);
    expect(uploadStream).not.toHaveBeenCalled();
  });
});
