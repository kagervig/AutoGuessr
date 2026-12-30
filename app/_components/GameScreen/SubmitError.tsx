"use client";
// Inline message shown when an answer didn't reach the server, with a button to send it again.
interface Props {
  onRetry: () => void;
}

export function SubmitError({ onRetry }: Props) {
  return (
    <div
      role="alert"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-800 bg-red-900/20 px-4 py-3 text-sm text-red-400"
    >
      <p>Your answer couldn&apos;t be submitted. We kept it, so you can send it again.</p>
      <button
        onClick={onRetry}
        className="rounded-lg bg-white px-4 py-2 text-xs font-black tracking-widest uppercase text-black hover:brightness-90 transition-all"
      >
        Try Again
      </button>
    </div>
  );
}
