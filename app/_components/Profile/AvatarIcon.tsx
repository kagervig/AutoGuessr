// An avatar, drawn as an enamel pin to match the badges.
import { useId } from "react";
import type { AvatarId } from "@/app/lib/avatars";
import { HELMETS } from "./avatar-art/helmets";
import { KEYS } from "./avatar-art/keys";
import { RIMS } from "./avatar-art/rims";
import { CREAM, type AvatarArt } from "./avatar-art/shared";
import { STEERING_WHEELS } from "./avatar-art/steering-wheels";

const ART: Record<AvatarId, AvatarArt> = { ...HELMETS, ...RIMS, ...STEERING_WHEELS, ...KEYS };

export function AvatarIcon({ id }: { id: AvatarId }) {
  const gradientId = useId();
  const { enamel, art } = ART[id];
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={0.32} />
          <stop offset="0.55" stopColor="#fff" stopOpacity={0} />
        </linearGradient>
      </defs>
      <circle cx={50} cy={50} r={50} fill={CREAM} />
      <circle cx={50} cy={50} r={46.5} fill={enamel} />
      <circle cx={50} cy={50} r={46.5} fill={`url(#${gradientId})`} />
      <g transform="translate(6 6) scale(0.88)">{art}</g>
    </svg>
  );
}
