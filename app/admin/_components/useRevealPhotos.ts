"use client";
// Loads random photos for previewing reveals, and prepares the current one for drawing.
import { useEffect, useState } from "react";
import { createPhotoCanvas } from "@/app/lib/reveal-effects";

const LARGE_WIDTH = 960;
const SMALL_WIDTH = 400;

interface Photo {
  url: string;
  name: string;
}

interface LoadedPhoto {
  url: string;
  large: HTMLCanvasElement;
  small: HTMLCanvasElement;
}

export function useRevealPhotos() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [loaded, setLoaded] = useState<LoadedPhoto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const photo = photos.at(photoIndex);
  const url = photo?.url;

  useEffect(() => {
    fetch("/api/admin/reveals/photos")
      .then((r) => {
        if (!r.ok) throw new Error(`Server returned ${r.status}`);
        return r.json();
      })
      .then((d: { photos: Photo[] }) => {
        setPhotos(d.photos);
        if (d.photos.length === 0) setError("There are no active photos to preview with.");
      })
      .catch(() => setError("Couldn't load photos to preview with."));
  }, []);

  useEffect(() => {
    if (!url) return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      setError(null);
      setLoaded({ url, large: createPhotoCanvas(image, LARGE_WIDTH), small: createPhotoCanvas(image, SMALL_WIDTH) });
    };
    image.onerror = () => setError("This photo couldn't be loaded. Try the next one.");
    image.src = url;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [url]);

  function showNextPhoto() {
    setPhotoIndex((photoIndex + 1) % photos.length);
  }

  return {
    name: photo?.name ?? "",
    photoIndex,
    current: loaded && loaded.url === url ? loaded : null,
    error,
    showNextPhoto,
  };
}
