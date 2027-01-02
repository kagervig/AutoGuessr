// Admin API that finds the picture behind a photo reference kept in a card's settings.
import type { NextRequest } from "next/server";
import { getGamePhotoUrl, getOriginalUrl, isCardUploadId } from "@/app/lib/card-photos";
import { prisma } from "@/app/lib/prisma";

async function findUrl(source: string): Promise<string | null> {
  const [kind, id] = [source.slice(0, source.indexOf(":")), source.slice(source.indexOf(":") + 1)];
  if (kind === "upload") return isCardUploadId(id) ? getOriginalUrl(id) : null;
  if (kind !== "game") return null;
  // Photos taken out of the game since stay on the cards that use them.
  const image = await prisma.image.findUnique({ where: { id }, select: { filename: true, vehicleId: true } });
  return image && getGamePhotoUrl(image.filename, image.vehicleId);
}

export async function GET(request: NextRequest) {
  const url = await findUrl(request.nextUrl.searchParams.get("source") ?? "");
  if (!url) return Response.json({ error: "This photo is no longer in the game" }, { status: 404 });
  return Response.json({ url });
}
