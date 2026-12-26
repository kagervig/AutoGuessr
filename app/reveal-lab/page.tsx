// Local-only page for comparing ways to hide the photo in Hardcore.
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { imageUrl } from "@/app/lib/game";
import { prisma } from "@/app/lib/prisma";
import { RevealLab } from "./_components/RevealLab";

const PHOTO_COUNT = 100;

export const metadata: Metadata = { title: "Reveal lab — Autoguessr" };

export default async function RevealLabPage() {
  if (process.env.NODE_ENV === "production") notFound();
  await connection();

  const chosen = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Image" WHERE "isActive" = true ORDER BY RANDOM() LIMIT ${PHOTO_COUNT}
  `;
  const images = await prisma.image.findMany({
    where: { id: { in: chosen.map(({ id }) => id) } },
    select: { id: true, filename: true, vehicleId: true, vehicle: { select: { make: true, model: true, year: true } } },
  });
  const imagesById = new Map(images.map((image) => [image.id, image]));
  const photos = chosen.flatMap(({ id }) => {
    const image = imagesById.get(id);
    if (!image) return [];
    const { make, model, year } = image.vehicle;
    return [{ url: imageUrl(image.filename, image.vehicleId), name: `${year} ${make} ${model}` }];
  });

  return <RevealLab photos={photos} />;
}
