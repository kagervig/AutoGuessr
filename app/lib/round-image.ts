// Works out which size of a round image to request, so preloads and the displayed image share a URL.
import { getImageProps } from "next/image";
import type { ImageLoaderProps } from "next/image";

const MAX_WIDTH = 850;

export const ROUND_IMAGE_SIZES = `(max-width: ${MAX_WIDTH}px) 100vw, ${MAX_WIDTH}px`;

export function roundImageLoader({ src, width }: ImageLoaderProps): string {
  // A signature covers the whole transformation, so changing the width would invalidate it.
  if (!src.includes("res.cloudinary.com") || src.includes("/upload/s--")) return src;

  // If it's a Cloudinary URL, replace the width parameter with the one requested by Next.js
  // Cap it at 850px to ensure we never serve overly large images even on high-DPI screens
  return src.replace(/w_\d+/, `w_${Math.min(width, MAX_WIDTH)}`);
}

/** Starts loading the same file that RoundImage will show for this URL. The browser reuses it only if crossOrigin matches too. */
export function preloadRoundImage(url: string, onSettled?: () => void, crossOrigin?: "anonymous"): HTMLImageElement {
  const { props } = getImageProps({
    loader: roundImageLoader,
    src: url,
    alt: "",
    fill: true,
    sizes: ROUND_IMAGE_SIZES,
  });
  const img = new Image();
  if (crossOrigin) img.crossOrigin = crossOrigin;
  if (onSettled) {
    img.onload = onSettled;
    img.onerror = onSettled;
  }
  img.sizes = props.sizes ?? "";
  img.srcset = props.srcSet ?? "";
  img.src = props.src;
  return img;
}

export function cancelImageLoad(img: HTMLImageElement) {
  img.srcset = "";
  img.src = "";
}
