"use client";
// Secondary button that ends the current round with no answer.
interface Props {
  isDisabled: boolean;
  onGiveUp: () => void;
}

export function GiveUpButton({ isDisabled, onGiveUp }: Props) {
  return (
    <button
      onClick={onGiveUp}
      disabled={isDisabled}
      className="mt-3 w-full py-2 rounded-xl border border-white/10 text-white/60 text-xs font-bold tracking-widest uppercase hover:border-white/20 hover:text-white transition-all disabled:pointer-events-none"
    >
      Give Up
    </button>
  );
}
