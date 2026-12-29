// The avatars players can pick: helmets, steering wheels and car keys, drawn as enamel pins to match the badges.
import { useId, type ReactNode } from "react";

const INK = "#17130a";
const CREAM = "#f6ecd2";
const STEEL = "#cfd5dc";
const outline = { stroke: INK, strokeWidth: 3.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

interface Avatar {
  name: string;
  enamel: string;
  art: ReactNode;
}

export const AVATARS = {
  "goggles-helmet": {
    name: "Goggles",
    enamel: "#0f6b45",
    art: (
      <>
        <path d="M24 62h34l-3 14c-1 7-5 11-11 11-8 0-16-10-20-25Z" fill="#7a431d" {...outline} />
        <circle cx={45} cy={79} r={2.6} fill={STEEL} />
        <path d="M17 57C15 32 33 17 54 18c18 1 29 13 30 29l-24 3-3 21-27 2c-8-2-12-8-13-16Z" fill={CREAM} {...outline} />
        <path d="M43 19c7-2 15-2 21 1l-2 27-17 3Z" fill="#d8102f" />
        <path d="M17 49 62 38v11L18 60Z" fill="#7a431d" {...outline} strokeWidth={2.5} />
        <path d="M60 33h23c5 0 8 4 8 9s-4 12-10 12H67c-6 0-9-4-9-10 0-5 0-8 2-11Z" fill={STEEL} {...outline} />
        <path d="M66 39h16c2 0 3 2 3 4 0 3-2 6-5 6H69c-3 0-4-2-4-5Z" fill="#4db4e0" />
        <path d="m69 47 6-8h4l-6 8Z" fill="#fff" opacity={0.75} />
      </>
    ),
  },
  "grand-prix-helmet": {
    name: "Grand Prix",
    enamel: "#1746a8",
    art: (
      <>
        <path d="M14 53C13 30 31 16 53 17c20 1 32 14 34 32l2 20c0 7-4 11-11 12l-22 3c-6 1-10-1-14-5L20 74c-4-5-6-13-6-21Z" fill="#ffc400" {...outline} />
        <path d="M15 48C18 28 34 17 53 17c5 0 10 1 14 3-20 1-36 11-41 34l-6 20c-4-6-6-16-5-26Z" fill="#e2453b" />
        <path d="M45 40c13-4 28-5 41-1l3 18c-13 4-28 4-40 1-5-3-7-13-4-18Z" fill="#20242c" {...outline} />
        <path d="M52 43c10-2 20-2 29 0l1 4c-10-2-20-2-30 0Z" fill="#7fd0f2" />
        <path d="M61 69h20M62 75h15" {...outline} strokeWidth={3} />
        <path d="M14 53C13 30 31 16 53 17c20 1 32 14 34 32l2 20c0 7-4 11-11 12l-22 3c-6 1-10-1-14-5L20 74c-4-5-6-13-6-21Z" fill="none" {...outline} />
      </>
    ),
  },
  "wood-wheel": {
    name: "Wood Rim",
    enamel: "#b3122f",
    art: (
      <>
        <g stroke={INK} strokeWidth={13}><path d="M50 50 20 42M50 50l30-8M50 50v32" /></g>
        <g stroke={STEEL} strokeWidth={7}><path d="M50 50 20 42M50 50l30-8M50 50v32" /></g>
        <g fill={INK}>
          <circle cx={31} cy={45} r={2.2} /><circle cx={38} cy={47} r={1.8} />
          <circle cx={69} cy={45} r={2.2} /><circle cx={62} cy={47} r={1.8} />
          <circle cx={50} cy={70} r={2.2} /><circle cx={50} cy={63} r={1.8} />
        </g>
        <circle cx={50} cy={50} r={33} fill="none" stroke={INK} strokeWidth={12} />
        <circle cx={50} cy={50} r={33} fill="none" stroke="#b86a2c" strokeWidth={6.5} />
        <path d="M22 37a31 31 0 0 1 28-20" fill="none" stroke="#f0b777" strokeWidth={2.5} strokeLinecap="round" />
        <circle cx={50} cy={50} r={10} fill={INK} />
        <circle cx={50} cy={50} r={6.5} fill="#ffc400" />
      </>
    ),
  },
  "formula-wheel": {
    name: "Formula",
    enamel: "#5a2596",
    art: (
      <>
        <path d="M27 25h46c5 0 7 3 9 7l6 14c2 5 1 12-2 18l-5 9c-3 4-11 3-12-2l-2-6H33l-2 6c-1 5-9 6-12 2l-5-9c-3-6-4-13-2-18l6-14c2-4 4-7 9-7Z" fill="#30343d" {...outline} />
        <path d="M21 34 14 48c-1 5 0 10 2 15l5 8M79 34l7 14c1 5 0 10-2 15l-5 8" fill="none" stroke="#e2453b" strokeWidth={6} strokeLinecap="round" />
        <rect x={35} y={31} width={30} height={17} rx={2.5} fill="#9df0c0" stroke={INK} strokeWidth={2.5} />
        <path d="M40 43v-5m5 5v-7m5 7v-4m5 4v-8m5 8v-6" stroke="#0b4a31" strokeWidth={2.6} />
        <circle cx={29} cy={41} r={3.6} fill="#ffc400" /><circle cx={71} cy={41} r={3.6} fill="#2fd05a" />
        <circle cx={29} cy={53} r={3.6} fill="#4db4e0" /><circle cx={71} cy={53} r={3.6} fill="#ff7a1a" />
        <circle cx={42} cy={56} r={4.4} fill={CREAM} /><circle cx={58} cy={56} r={4.4} fill={CREAM} />
        <path d="M42 56v-4M58 56l3-3" stroke={INK} strokeWidth={2} />
      </>
    ),
  },
  "classic-key": {
    name: "Classic Key",
    enamel: "#1f6f86",
    art: (
      <g transform="rotate(45 50 50)">
        <path d="M45 42h10v41l-5 7-5-7v-4l-5-3v-5l5-2v-4l-4-3v-5l4-2Z" fill={STEEL} {...outline} />
        <path d="M51.5 46v36" stroke="#fff" strokeWidth={2.5} />
        <path d="M36 11h28c7 0 11 5 11 12v8c0 9-7 15-16 15H41c-9 0-16-6-16-15v-8c0-7 4-12 11-12Z" fill="#ffc400" {...outline} />
        <path d="M37 35h26" stroke="#b98200" strokeWidth={4} strokeLinecap="round" />
        <circle cx={50} cy={21} r={5.5} fill="#1f6f86" stroke={INK} strokeWidth={3} />
      </g>
    ),
  },
  "remote-fob": {
    name: "Nineties Remote",
    enamel: "#c96a00",
    art: (
      <g transform="rotate(-38 50 50)">
        <path d="M45 8h10v32H45v-6l-4-3 4-3v-4l-4-3 4-3Z" fill={STEEL} {...outline} />
        <path d="M38 34h24c8 0 12 5 12 13l-3 32c-1 8-6 12-13 12H42c-7 0-12-4-13-12l-3-32c0-8 4-13 12-13Z" fill="#30343d" {...outline} />
        <path d="M34 46c0-4 2-6 6-6" fill="none" stroke="#fff" strokeWidth={2.8} strokeLinecap="round" opacity={0.7} />
        <rect x={37} y={48} width={26} height={11} rx={5.5} fill="#e2453b" />
        <rect x={38} y={63} width={24} height={11} rx={5.5} fill={CREAM} />
        <circle cx={50} cy={82} r={3.4} fill="#2fd05a" />
      </g>
    ),
  },
} as const satisfies Record<string, Avatar>;
export type AvatarId = keyof typeof AVATARS;

export function AvatarIcon({ id }: { id: AvatarId }) {
  const gradientId = useId();
  const { enamel, art } = AVATARS[id];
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
