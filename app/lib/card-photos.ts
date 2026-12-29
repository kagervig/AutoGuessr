// Finds photos for the admin card editor: published game photos, and pictures uploaded for cards.
import type { Prisma } from "@/app/generated/prisma/client";
import { imageUrl } from "./game";

export const CARD_UPLOAD_FOLDER = "autoguessr/cards";

const UPLOAD_ID_PATTERN = new RegExp(`^${CARD_UPLOAD_FOLDER}/[\\w-]+$`);

function getCloudName(): string | undefined {
  return process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
}

export function isCardUploadId(publicId: string): boolean {
  return UPLOAD_ID_PATTERN.test(publicId);
}

/** The stored file, uncropped, since the card does its own cropping and exports at a larger size than the game shows. */
export function getOriginalUrl(publicId: string): string | null {
  const cloudName = getCloudName();
  return cloudName ? `https://res.cloudinary.com/${cloudName}/image/upload/${publicId}` : null;
}

export function getGamePhotoUrl(filename: string, vehicleId: string): string {
  return getOriginalUrl(filename) ?? imageUrl(filename, vehicleId);
}

function simplify(text: string): string {
  return text.normalize("NFD").replace(/[^a-z0-9]/gi, "").toLowerCase();
}

/**
 * Every word has to match the make, the model or the year, so "porsche 911 1973" finds one car.
 *
 * @param makes - Every make in the game, so "citroen" finds Citroën and "mercedesbenz" finds Mercedes-Benz.
 */
export function getPhotoSearch(query: string, makes: string[]): Prisma.ImageWhereInput {
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { isActive: true };
  return {
    isActive: true,
    vehicle: {
      AND: words.map((word) => {
        const plainWord = simplify(word);
        const matchingMakes = plainWord ? makes.filter((make) => simplify(make).includes(plainWord)) : [];
        return {
          OR: [
            { make: { in: matchingMakes } },
            { model: { contains: word, mode: "insensitive" as const } },
            ...(/^\d{4}$/.test(word) ? [{ year: Number(word) }] : []),
          ],
        };
      }),
    },
  };
}
