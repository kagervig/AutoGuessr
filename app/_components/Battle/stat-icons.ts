// The icon that goes with each stat on the battle screens.
import { Factory, Gauge, type LucideIcon, Tag, Timer, Weight, Zap } from "lucide-react";
import type { BattleStatKey } from "@/app/lib/battle-stats";

export const STAT_ICONS: Record<BattleStatKey, LucideIcon> = {
  powerHp: Zap, topSpeedKmh: Gauge, zeroTo100: Timer, weightKg: Weight, marketValueUsd: Tag, numberBuilt: Factory,
};
