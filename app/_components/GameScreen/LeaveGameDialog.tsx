"use client";
// Asks the player to confirm before leaving a game in progress.
import { Dialog } from "@/app/components/ui/Dialog";

const TITLE_ID = "leave-game-title";
const DETAIL_ID = "leave-game-detail";

interface Props {
  detail: string;
  onStay: () => void;
  onLeave: () => void;
}

export function LeaveGameDialog({ detail, onStay, onLeave }: Props) {
  return (
    <Dialog
      labelledBy={TITLE_ID}
      describedBy={DETAIL_ID}
      onEscape={onStay}
      overlayClassName="px-4"
      className="w-full max-w-sm rounded-3xl border border-white/10 bg-card p-6 text-center shadow-2xl"
    >
      <h2 id={TITLE_ID} className="text-xl font-black tracking-widest uppercase mb-2">Leave this game?</h2>
      <p id={DETAIL_ID} className="text-sm text-muted-foreground mb-6">{detail}</p>
      <div className="flex gap-3">
        <button
          onClick={onStay}
          className="flex-1 rounded-full bg-primary-strong px-5 py-3 text-xs font-black tracking-widest uppercase text-white hover:brightness-110 transition-all"
        >
          Keep Playing
        </button>
        <button
          onClick={onLeave}
          className="flex-1 rounded-full border border-white/20 px-5 py-3 text-xs font-bold tracking-widest uppercase text-white hover:bg-white/10 transition-all"
        >
          Leave
        </button>
      </div>
    </Dialog>
  );
}
