"use client";
// A badge drawn like the enamel ones on a car's grille: a metal rim for its tier, coloured enamel and a symbol.
import { useId } from "react";
import {
  CalendarDays, Clock, Factory, Flag, Gauge, Gem, Globe, Hourglass, Layers, Library, ScanSearch, Sparkles, Star, Timer, Trophy,
  TriangleAlert, Zap, type LucideIcon,
} from "lucide-react";
import type { BadgeId, BadgeTier } from "@/app/lib/badges";

const SHAPES = {
  round: "M50 5a45 45 0 1 1 0 90a45 45 0 1 1 0-90Z",
  shield: "M50 5 90 16v36c0 21-15 35-40 43C25 87 10 73 10 52V16Z",
  hexagon: "M50 4 91 27v46L50 96 9 73V27Z",
};

const LOOKS: Record<BadgeId, { shape: keyof typeof SHAPES; enamel: string; Icon: LucideIcon }> = {
  "first-daily": { shape: "round", enamel: "#0f7a3d", Icon: Flag },
  collector: { shape: "shield", enamel: "#a50d2a", Icon: Layers },
  "country-sets": { shape: "round", enamel: "#1746a8", Icon: Globe },
  "full-binder": { shape: "shield", enamel: "#17171a", Icon: Library },
  streak: { shape: "hexagon", enamel: "#b04a00", Icon: Zap },
  century: { shape: "hexagon", enamel: "#17171a", Icon: Star },
  "perfect-daily": { shape: "shield", enamel: "#1746a8", Icon: Trophy },
  "clean-hardcore": { shape: "shield", enamel: "#4b1a7d", Icon: Sparkles },
  quick: { shape: "round", enamel: "#a50d2a", Icon: Gauge },
  maker: { shape: "hexagon", enamel: "#0b4a31", Icon: Factory },
  decade: { shape: "hexagon", enamel: "#1f4e63", Icon: CalendarDays },
  "time-attack": { shape: "round", enamel: "#4b1a7d", Icon: Timer },
  "higher-lower": { shape: "round", enamel: "#1f4e63", Icon: Hourglass },
  community: { shape: "shield", enamel: "#0b4a31", Icon: ScanSearch },
  stalled: { shape: "hexagon", enamel: "#7a4a00", Icon: TriangleAlert },
  "barn-find": { shape: "hexagon", enamel: "#4b1a7d", Icon: Gem },
  "time-traveller": { shape: "round", enamel: "#17171a", Icon: Clock },
};

const METALS: Record<BadgeTier, [light: string, base: string, dark: string]> = {
  1: ["#f3c69b", "#b8733a", "#6e3d17"],
  2: ["#ffffff", "#b4bcc6", "#646d78"],
  3: ["#fff0b0", "#e0ab24", "#86600a"],
};

interface Props {
  id: BadgeId;
  /** Null for a badge that isn't earned yet, which is only an outline. */
  tier: BadgeTier | null;
  /** Draws a question mark in place of the symbol. */
  isHidden?: boolean;
}

export function BadgeIcon({ id, tier, isHidden = false }: Props) {
  const gradientId = useId();
  const { shape, enamel, Icon } = LOOKS[id];
  const path = SHAPES[shape];
  const symbol = <Icon x={30} y={29} width={40} height={40} strokeWidth={2.2} />;

  if (!tier) {
    return (
      <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full opacity-60">
        <path d={path} fill="none" stroke="currentColor" strokeWidth={2.5} strokeDasharray="6 5" />
        {isHidden ? <text x={50} y={65} textAnchor="middle" fontSize={42} fontWeight={800} fill="currentColor">?</text> : symbol}
      </svg>
    );
  }
  const [light, base, dark] = METALS[tier];
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full" style={{ color: light }}>
      <defs>
        <linearGradient id={`${gradientId}-metal`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.45" stopColor={base} />
          <stop offset="0.6" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`${gradientId}-shine`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={0.42} />
          <stop offset="0.5" stopColor="#fff" stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={path} fill={`url(#${gradientId}-metal)`} />
      <g transform="translate(9 9) scale(0.82)">
        <path d={path} fill={enamel} stroke={dark} strokeWidth={1.5} />
        <path d={path} fill={`url(#${gradientId}-shine)`} />
      </g>
      {symbol}
    </svg>
  );
}
