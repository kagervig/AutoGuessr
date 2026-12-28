// Admin API for searching the game's live photos, and for uploading a picture to use on a card.
import type { NextRequest } from "next/server";
import type { UploadApiResponse } from "cloudinary";
import { CARD_UPLOAD_FOLDER, getOriginalUrl, getPhotoSearch } from "@/app/lib/card-photos";
import { cloudinary } from "@/app/lib/cloudinary";
import { imageUrl } from "@/app/lib/game";
import { prisma } from "@/app/lib/prisma";

const PAGE_SIZE = 24;
const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"];
// Vercel refuses request bodies over 4.5 MB.
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const vehicles = await prisma.vehicle.findMany({ select: { make: true }, distinct: ["make"] });
  const where = getPhotoSearch(searchParams.get("q") ?? "", vehicles.map(({ make }) => make));

  const [images, totalCount] = await Promise.all([
    prisma.image.findMany({
      where,
      orderBy: [{ uploadedAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        filename: true,
        vehicleId: true,
        copyrightHolder: true,
        vehicle: { select: { make: true, model: true, year: true, countryOfOrigin: true } },
      },
    }),
    prisma.image.count({ where }),
  ]);

  return Response.json({
    photos: images.map(({ id, filename, vehicleId, copyrightHolder, vehicle }) => ({
      id,
      thumbnailUrl: imageUrl(filename, vehicleId),
      copyrightHolder,
      ...vehicle,
    })),
    totalCount,
    hasMore: page * PAGE_SIZE < totalCount,
  });
}

function uploadToCloudinary(bytes: Buffer): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder: CARD_UPLOAD_FOLDER, resource_type: "image" }, (error, result) => {
        if (result) resolve(result);
        else reject(error);
      })
      .end(bytes);
  });
}

export async function POST(request: NextRequest) {
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || !UPLOAD_TYPES.includes(file.type)) {
    return Response.json({ error: "Send a JPG, PNG or WebP picture" }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return Response.json({ error: "This picture is over 4 MB" }, { status: 413 });
  }
  if (!process.env.CLOUDINARY_API_SECRET) {
    return Response.json({ error: "Cloudinary isn't set up here" }, { status: 503 });
  }

  try {
    const { public_id: publicId } = await uploadToCloudinary(Buffer.from(await file.arrayBuffer()));
    return Response.json({ publicId, url: getOriginalUrl(publicId) }, { status: 201 });
  } catch (error) {
    console.error("[admin/card-photos POST]", error);
    return Response.json({ error: "Cloudinary refused the picture" }, { status: 502 });
  }
}
