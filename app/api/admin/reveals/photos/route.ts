// Returns random active photos for previewing the Hardcore reveals.
import { imageUrl } from "@/app/lib/game";
import { prisma } from "@/app/lib/prisma";

const PHOTO_COUNT = 100;

export async function GET() {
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

  return Response.json({ photos });
}
