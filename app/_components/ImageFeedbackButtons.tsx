"use client";
// Buttons for rating a round's photo or reporting a problem with it.
import { ThumbsUp, ThumbsDown, Flag } from "lucide-react";
import { cn } from "@/app/lib/utils";

export interface ImageFeedbackProps {
  imageRating: "up" | "down" | null;
  imageReported: boolean;
  onRate: (value: "up" | "down") => void;
  onReport: () => void;
}

const FEEDBACK_BUTTON_CLASS =
  "w-11 h-11 rounded-xl flex items-center justify-center border transition-colors disabled:pointer-events-none";
const FEEDBACK_IDLE_CLASS = "bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white/80";

export function ImageFeedbackButtons({ imageRating, imageReported, onRate, onReport }: ImageFeedbackProps) {
  return (
    <div className="flex gap-2">
      <button
        onClick={() => onRate("up")}
        aria-label="Thumbs up"
        aria-pressed={imageRating === "up"}
        className={cn(
          FEEDBACK_BUTTON_CLASS,
          imageRating === "up" ? "bg-green-500/20 border-green-500/40 text-green-400" : FEEDBACK_IDLE_CLASS,
        )}
      >
        <ThumbsUp className="w-4 h-4" />
      </button>
      <button
        onClick={() => onRate("down")}
        aria-label="Thumbs down"
        aria-pressed={imageRating === "down"}
        className={cn(
          FEEDBACK_BUTTON_CLASS,
          imageRating === "down" ? "bg-red-500/20 border-red-500/40 text-red-400" : FEEDBACK_IDLE_CLASS,
        )}
      >
        <ThumbsDown className="w-4 h-4" />
      </button>
      <button
        onClick={onReport}
        aria-label="Report image"
        aria-pressed={imageReported}
        disabled={imageReported}
        className={cn(
          FEEDBACK_BUTTON_CLASS,
          imageReported ? "bg-orange-500/20 border-orange-500/40 text-orange-400" : FEEDBACK_IDLE_CLASS,
        )}
      >
        <Flag className="w-4 h-4" />
      </button>
    </div>
  );
}
