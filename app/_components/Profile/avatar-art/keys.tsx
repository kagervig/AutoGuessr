// The car key avatars.
import { CREAM, DARK, GOLD, INK, LEATHER, outline, RED, STEEL, type AvatarArt } from "./shared";

const BLADE = "M45 42h10v41l-5 7-5-7v-4l-5-3v-5l5-2v-4l-4-3v-5l4-2Z";

/** A small key hanging from a ring, for the ones where the fob is the star. */
function HangingKey({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path d="M-3.5 8h7v26l-3.5 5-3.5-5v-3l-4-2v-4l4-1Z" fill={STEEL} {...outline} strokeWidth={3} />
      <circle r={10} fill={STEEL} {...outline} strokeWidth={3} />
      <circle cy={-3} r={3} fill={INK} />
    </g>
  );
}

const PIPS = [[-6, -6], [6, 6], [-6, 6], [6, -6], [0, 0]];
function Die({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <rect x={-14} y={-14} width={28} height={28} rx={7} fill="#fff" {...outline} />
      {PIPS.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={3} fill={INK} />)}
    </g>
  );
}

export const KEYS = {
  "classic-key": {
    enamel: "#1f6f86",
    art: (
      <g transform="rotate(45 50 50)">
        <path d={BLADE} fill={STEEL} {...outline} />
        <path d="M51.5 46v36" stroke="#fff" strokeWidth={2.5} />
        <path d="M36 11h28c7 0 11 5 11 12v8c0 9-7 15-16 15H41c-9 0-16-6-16-15v-8c0-7 4-12 11-12Z" fill={GOLD} {...outline} />
        <path d="M37 35h26" stroke="#b98200" strokeWidth={4} strokeLinecap="round" />
        <circle cx={50} cy={21} r={5.5} fill="#1f6f86" stroke={INK} strokeWidth={3} />
      </g>
    ),
  },
  "folding-key": {
    enamel: "#a50d2a",
    art: (
      <g transform="rotate(20 50 50)">
        <path d="M52 32 88 20l5 6-4 6-6 0-3 4-6 0-3 4-14 5Z" fill={STEEL} {...outline} />
        <rect x={25} y={20} width={32} height={66} rx={13} fill={DARK} {...outline} />
        <circle cx={47} cy={34} r={6} fill={STEEL} stroke={INK} strokeWidth={2.5} />
        <circle cx={41} cy={53} r={6} fill={CREAM} /><circle cx={41} cy={70} r={6} fill={RED} />
      </g>
    ),
  },
  "leather-key": {
    enamel: "#3f6b2a",
    art: (
      <>
        <HangingKey transform="translate(68 40) rotate(-24) scale(1.15)" />
        <path d="M25 41 40 33l14 11-2 34c0 6-4 9-9 9l-15-1c-5 0-8-4-8-9Z" fill={LEATHER} {...outline} />
        <path d="m28 46 11-6 9 8-2 28c0 3-2 5-5 5l-10-1c-3 0-5-2-5-5Z" fill="none" stroke="#f0b777" strokeWidth={2} strokeDasharray="4 3" />
        <circle cx={52} cy={25} r={14} fill="none" stroke={INK} strokeWidth={8} />
        <circle cx={52} cy={25} r={14} fill="none" stroke={STEEL} strokeWidth={3.5} />
      </>
    ),
  },
  "remote-key": {
    enamel: "#c96a00",
    art: (
      <g transform="rotate(-38 50 50)">
        <path d="M45 8h10v32H45v-6l-4-3 4-3v-4l-4-3 4-3Z" fill={STEEL} {...outline} />
        <path d="M38 34h24c8 0 12 5 12 13l-3 32c-1 8-6 12-13 12H42c-7 0-12-4-13-12l-3-32c0-8 4-13 12-13Z" fill={DARK} {...outline} />
        <path d="M34 46c0-4 2-6 6-6" fill="none" stroke="#fff" strokeWidth={2.8} strokeLinecap="round" opacity={0.7} />
        <rect x={37} y={48} width={26} height={11} rx={5.5} fill={RED} />
        <rect x={38} y={63} width={24} height={11} rx={5.5} fill={CREAM} />
        <circle cx={50} cy={82} r={3.4} fill="#2fd05a" />
      </g>
    ),
  },
  "card-key": {
    enamel: "#0f7a6a",
    art: (
      <g transform="rotate(-14 50 50)">
        <rect x={25} y={13} width={50} height={74} rx={8} fill="#f4f6f8" {...outline} />
        <path d="M25 66h50v13a8 8 0 0 1-8 8H33a8 8 0 0 1-8-8Z" fill={DARK} {...outline} />
        <path d="M34 47c1-6 4-8 7-10 6-3 13-2 17 2 4 1 8 3 8 8v3H34Z" fill={RED} stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
        <circle cx={42} cy={51} r={4.5} fill={INK} /><circle cx={59} cy={51} r={4.5} fill={INK} />
        <path d="M44 26c4-3 8-3 12 0" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      </g>
    ),
  },
  "dice-key": {
    enamel: "#c21f4a",
    art: (
      <>
        <path d="M52 16C38 24 33 32 33 46M52 16c10 10 16 22 16 38" fill="none" stroke={INK} strokeWidth={4} />
        <circle cx={52} cy={17} r={7} fill="none" stroke={INK} strokeWidth={7} />
        <circle cx={52} cy={17} r={7} fill="none" stroke={STEEL} strokeWidth={3} />
        <Die transform="translate(33 56) rotate(-14) scale(1.15)" />
        <Die transform="translate(67 67) rotate(12) scale(1.15)" />
      </>
    ),
  },
  "barn-key": {
    enamel: "#5c3a1e",
    art: (
      <g transform="rotate(45 50 50)" fillRule="evenodd">
        <path d="M46 42h8v32h13v5h-5v5h5v6H46Z" fill="#c98a4b" {...outline} />
        <path d="M50 8c7 0 11 4 11 9 8-1 13 4 13 10s-5 11-13 10c-1 5-5 9-11 9s-10-4-11-9c-8 1-13-4-13-10s5-11 13-10c0-5 4-9 11-9Zm0 14a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z" fill="#c98a4b" {...outline} />
        <path d="M41 50h18" {...outline} strokeWidth={6} />
      </g>
    ),
  },
  "gold-key": {
    enamel: "#17171a",
    art: (
      <>
        <g transform="rotate(45 50 50)">
          <path d={BLADE} fill={GOLD} {...outline} />
          <circle cx={50} cy={29} r={20} fill={GOLD} {...outline} />
          <path d="m50 16 4 8 9 1-6.5 6 1.5 9-8-4-8 4 1.5-9L37 25l9-1Z" fill={RED} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
        </g>
        <path d="M24 17v14m-7-7h14M80 66v12m-6-6h12" stroke="#fff3c0" strokeWidth={3.5} strokeLinecap="round" />
      </>
    ),
  },
} satisfies Record<string, AvatarArt>;
