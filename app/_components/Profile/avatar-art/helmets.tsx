// The helmet avatars.
import { CREAM, DARK, GLASS, GOLD, INK, LEATHER, outline, RED, STEEL, type AvatarArt } from "./shared";

const SIDE_SHELL = "M14 53C13 30 31 16 53 17c20 1 32 14 34 32l2 20c0 7-4 11-11 12l-22 3c-6 1-10-1-14-5L20 74c-4-5-6-13-6-21Z";
const FRONT_SHELL = "M50 13c22 0 35 15 35 37 0 19-7 31-18 35-9 3-25 3-34 0-11-4-18-16-18-35 0-22 13-37 35-37Z";

export const HELMETS = {
  "plain-helmet": {
    enamel: "#5b6472",
    art: (
      <>
        <path d={SIDE_SHELL} fill={CREAM} {...outline} />
        <path d="M24 40c4-9 13-15 24-16" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
        <path d="M46 40c13-3 27-4 40-1l3 17c-13 4-27 4-39 1-5-3-7-12-4-17Z" fill={DARK} {...outline} />
        <path d="M61 70h19" {...outline} strokeWidth={3} />
      </>
    ),
  },
  "seventies-helmet": {
    enamel: "#8f3d00",
    art: (
      <>
        <path d={SIDE_SHELL} fill={CREAM} />
        <path d="M34 22 24 77l9 1 13-59Z" fill={RED} />
        <path d="M46 18 33 78l8 1 13-62Z" fill={GOLD} />
        <path d={SIDE_SHELL} fill="none" {...outline} />
        <path d="M52 33c11-4 23-3 32 3l5 27c-12 4-23 4-33 1-8-6-10-23-4-31Z" fill={DARK} {...outline} />
        <path d="M60 39c7-2 13-1 19 2l1 6c-7-3-14-3-20-1Z" fill={GLASS} />
      </>
    ),
  },
  "rally-helmet": {
    enamel: "#123a8c",
    art: (
      <>
        <path d="M17 55C14 32 31 17 52 18c17 1 27 11 29 26l-21 4-4 28-25 5c-9-3-13-14-14-26Z" fill="#f4f6f8" {...outline} />
        <path d="M36 21c6-2 12-3 17-3l-6 60-8 2Z" fill="#2f7de0" />
        <path d="M54 29 91 34c4 1 4 7 0 8l-35 4c-5-3-6-12-2-17Z" fill={RED} {...outline} />
        <circle cx={38} cy={59} r={11} fill={DARK} {...outline} />
        <circle cx={38} cy={59} r={4} fill={GOLD} />
        <path d="M42 69c8 9 18 12 30 9" fill="none" {...outline} strokeWidth={4.5} />
        <ellipse cx={77} cy={75} rx={8} ry={6} fill={DARK} {...outline} />
      </>
    ),
  },
  "karting-helmet": {
    enamel: "#0f7a3d",
    art: (
      <>
        <path d={FRONT_SHELL} fill="#ff7a1a" {...outline} />
        <path d="M43 14h14v22H43Z" fill={CREAM} />
        <path d="M21 43c18-8 40-8 58 0 2 7 1 13-3 18-16 5-36 5-52 0-4-5-5-11-3-18Z" fill={DARK} {...outline} />
        <path d="M28 46c10-4 22-5 31-4l-5 6c-9-1-17 0-25 3Z" fill={GLASS} />
        <path d="M41 72h18M44 79h12" {...outline} strokeWidth={3.2} />
      </>
    ),
  },
  "grand-prix-helmet": {
    enamel: "#1746a8",
    art: (
      <>
        <path d={SIDE_SHELL} fill={GOLD} />
        <path d="M15 48C18 28 34 17 53 17c5 0 10 1 14 3-20 1-36 11-41 34l-6 20c-4-6-6-16-5-26Z" fill={RED} />
        <path d="M45 40c13-4 28-5 41-1l3 18c-13 4-28 4-40 1-5-3-7-13-4-18Z" fill={DARK} {...outline} />
        <path d="M52 43c10-2 20-2 29 0l1 4c-10-2-20-2-30 0Z" fill={GLASS} />
        <path d="M61 69h20M62 75h15" {...outline} strokeWidth={3} />
        <path d={SIDE_SHELL} fill="none" {...outline} />
      </>
    ),
  },
  "champion-helmet": {
    enamel: "#17171a",
    art: (
      <>
        <g transform="translate(9 2) scale(0.82)">
          <path d={FRONT_SHELL} fill={GOLD} {...outline} />
          <path d="M29 24c-5 5-8 11-9 18" fill="none" stroke="#fff3c0" strokeWidth={5} strokeLinecap="round" />
          <path d="m50 14 4 8 9 1-7 6 2 9-8-4-8 4 2-9-7-6 9-1Z" fill={RED} stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M21 45c18-6 40-6 58 0 2 6 1 12-3 16-16 5-36 5-52 0-4-4-5-10-3-16Z" fill={DARK} {...outline} />
        </g>
        <g fill="none" stroke="#5fc46f" strokeWidth={4.5} strokeLinecap="round">
          <path d="M12 54c2 19 15 32 36 35M88 54C86 73 73 86 52 89" />
          <path d="m13 63-6-3m10 13-7 0m15 9-6 3m16 3-4 5M87 63l6-3M83 73l7 0m-15 9 6 3m-16 3 4 5" />
        </g>
      </>
    ),
  },
  "drag-helmet": {
    enamel: "#c96a00",
    art: (
      <>
        <path d="M40 24C36 8 14 6 9 20" fill="none" stroke={INK} strokeWidth={14} strokeLinecap="round" />
        <path d="M40 24C36 8 14 6 9 20" fill="none" stroke={STEEL} strokeWidth={8} strokeDasharray="4 2.5" />
        <path d={SIDE_SHELL} fill={DARK} />
        <path d="M89 69 60 70c-9 2-12-4-21-3 3 4 1 7-3 7-7-1-8-8-16-8 2-4 7-4 11-2-1-7-8-8-15-10 7-5 17-2 22 4 1-5-2-8-5-11 9 0 13 8 19 11l37 1Z" fill="#ff7a1a" />
        <path d="M89 72 62 73c-7 1-10-3-17-3 7-5 12 0 18-4l25 1Z" fill={GOLD} />
        <path d="M46 36c13-4 28-4 39 0l3 18c-13 3-27 3-38 0-5-3-7-12-4-18Z" fill="#eef2f6" {...outline} />
        <path d="M54 40c9-2 18-2 26 0l1 4c-9-2-18-2-27 0Z" fill={GLASS} />
        <path d={SIDE_SHELL} fill="none" {...outline} />
        <rect x={32} y={18} width={17} height={11} rx={3} fill={RED} {...outline} strokeWidth={3} />
      </>
    ),
  },
  "half-helmet": {
    enamel: "#7a1230",
    art: (
      <>
        <path d="M25 52h50l-5 24c-4 13-36 13-40 0Z" fill={LEATHER} {...outline} />
        <path d="M37 54h26c2 12-2 24-13 24S35 66 37 54Z" fill="#7a1230" {...outline} strokeWidth={3} />
        <path d="M14 52C14 27 30 14 50 14s36 13 36 38c-23 6-49 6-72 0Z" fill="#cfe3d4" {...outline} />
        <circle cx={50} cy={33} r={12} fill="#fff" stroke={INK} strokeWidth={2.5} />
        <path d="M46.5 29 51 26v14" fill="none" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        <path d="M22 44c1-9 5-15 11-19" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
      </>
    ),
  },
} satisfies Record<string, AvatarArt>;
