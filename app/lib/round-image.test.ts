// Tests for the round image loader.
import { describe, it, expect } from "vitest";
import { roundImageLoader } from "./round-image";

const BASE = "https://res.cloudinary.com/demo/image/upload";

describe("roundImageLoader", () => {
  it("requests the width Next.js asks for", () => {
    expect(roundImageLoader({ src: `${BASE}/w_850,f_auto/car.jpg`, width: 640 })).toBe(`${BASE}/w_640,f_auto/car.jpg`);
  });

  it("never asks for more than 850 pixels", () => {
    expect(roundImageLoader({ src: `${BASE}/w_850,f_auto/car.jpg`, width: 1920 })).toBe(`${BASE}/w_850,f_auto/car.jpg`);
  });

  it("leaves signed URLs unchanged", () => {
    const signed = `${BASE}/s--abc123--/if_ar_lt_1.0/c_fill,w_850/if_end/f_auto/car.jpg`;
    expect(roundImageLoader({ src: signed, width: 640 })).toBe(signed);
  });

  it("leaves other hosts unchanged", () => {
    expect(roundImageLoader({ src: "https://img.test/w_850/car.jpg", width: 640 })).toBe("https://img.test/w_850/car.jpg");
  });
});
