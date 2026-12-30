"use client";
// Lets the player choose which decade's cars to play with.
import { formatDecade } from "@/app/lib/decades";
import { cn } from "@/app/lib/utils";

interface Props {
  decades: number[];
  selected: number | null;
  onSelect: (decade: number) => void;
}

export function DecadePicker({ decades, selected, onSelect }: Props) {
  return (
    <div className="flex flex-wrap gap-3">
      {decades.map((decade) => (
        <button
          key={decade}
          onClick={() => onSelect(decade)}
          aria-pressed={selected === decade}
          className={cn(
            "px-6 py-3 rounded-full font-bold tracking-wider transition-all duration-200 border",
            selected === decade
              ? "bg-primary-strong border-primary text-white shadow-[0_0_15px_rgba(220,38,38,0.3)]"
              : "bg-white/5 border-white/10 text-muted-foreground hover:bg-white/10 hover:text-white hover:border-white/20",
          )}
        >
          {formatDecade(decade)}
        </button>
      ))}
    </div>
  );
}
