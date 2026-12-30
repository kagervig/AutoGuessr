"use client";
// Full-page error message with an optional retry and a way back to the home page.
import Link from "next/link";
import { ArrowLeft, RotateCcw } from "lucide-react";

const ACTION_CLASS =
  "flex items-center gap-2 glass-panel rounded-xl px-6 py-3 text-sm font-bold text-white hover:bg-white/10 transition-colors";

interface Props {
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}

export function ErrorScreen({ message, retryLabel = "Try Again", onRetry }: Props) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-4">
      <p role="alert" className="text-center text-red-400">{message}</p>
      <div className="flex flex-wrap justify-center gap-3">
        {onRetry && (
          <button onClick={onRetry} className={ACTION_CLASS}>
            <RotateCcw className="w-4 h-4" /> {retryLabel}
          </button>
        )}
        <Link href="/" className={ACTION_CLASS}>
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>
      </div>
    </main>
  );
}
