"use client";
// Applies the visitor's reduced-motion setting to every framer-motion animation below it.
import { MotionConfig } from "framer-motion";

export function MotionPreferences({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
