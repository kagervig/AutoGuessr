// The steering wheel avatars.
import { CREAM, DARK, GOLD, INK, outline, RED, STEEL, type AvatarArt } from "./shared";

function Ring({ d, color, width }: { d: string; color: string; width: number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeWidth={width + 6} />
      <path d={d} stroke={color} strokeWidth={width} />
    </g>
  );
}

const ROUND = "M50 17a33 33 0 1 1 0 66a33 33 0 1 1 0-66Z";
const FLAT_BOTTOM = "M30 79C20 73 15 62 15 50a35 33 0 0 1 70 0c0 12-5 23-15 29Z";

export const STEERING_WHEELS = {
  "classic-wheel": {
    enamel: "#b3122f",
    art: (
      <>
        <Ring d="M50 50 20 42M50 50l30-8M50 50v32" color={STEEL} width={7} />
        <g fill={INK}>
          <circle cx={31} cy={45} r={2.2} /><circle cx={38} cy={47} r={1.8} />
          <circle cx={69} cy={45} r={2.2} /><circle cx={62} cy={47} r={1.8} />
          <circle cx={50} cy={70} r={2.2} /><circle cx={50} cy={63} r={1.8} />
        </g>
        <Ring d={ROUND} color="#b86a2c" width={6.5} />
        <path d="M22 37a31 31 0 0 1 28-20" fill="none" stroke="#f0b777" strokeWidth={2.5} strokeLinecap="round" />
        <circle cx={50} cy={50} r={10} fill={INK} />
        <circle cx={50} cy={50} r={6.5} fill={GOLD} />
      </>
    ),
  },
  "truck-wheel": {
    enamel: "#2f7d9e",
    art: (
      <>
        <Ring d="M50 50 26 30M50 50l24-20M50 50 26 70M50 50l24 20" color={STEEL} width={4.5} />
        <Ring d="M50 13a37 37 0 1 1 0 74a37 37 0 1 1 0-74Z" color={CREAM} width={4.5} />
        <circle cx={50} cy={50} r={15} fill={RED} {...outline} />
        <path d="M41 50h9l4-4v8l-4-4M57 45c3 3 3 7 0 10" fill="none" stroke="#fff" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={78} cy={25} r={8.5} fill={GOLD} {...outline} />
      </>
    ),
  },
  "eighties-wheel": {
    enamel: "#c21f7a",
    art: (
      <>
        <path d="M21 46h58l-6 19c-12 5-34 5-46 0Z" fill="#59606c" {...outline} />
        <Ring d={ROUND} color={DARK} width={8} />
        <rect x={34} y={51} width={32} height={9} rx={2} fill={INK} />
        <path d="M38 55.5h5m4 0h5m4 0h5" stroke="#5ff0e0" strokeWidth={4} />
      </>
    ),
  },
  "sport-wheel": {
    enamel: "#4a5563",
    art: (
      <>
        <path d="M18 46h22l6-5h8l6 5h22v9H66L56 80H44L34 55H18Z" fill="#59606c" {...outline} />
        <Ring d={FLAT_BOTTOM} color={DARK} width={8} />
        <path d="M46 16.5h8" stroke={RED} strokeWidth={8} />
        <circle cx={50} cy={51} r={9} fill={RED} {...outline} strokeWidth={3} />
        <circle cx={29} cy={50.5} r={2.5} fill="#fff" /><circle cx={71} cy={50.5} r={2.5} fill="#fff" />
      </>
    ),
  },
  "formula-wheel": {
    enamel: "#5a2596",
    art: (
      <>
        <path d="M27 25h46c5 0 7 3 9 7l6 14c2 5 1 12-2 18l-5 9c-3 4-11 3-12-2l-2-6H33l-2 6c-1 5-9 6-12 2l-5-9c-3-6-4-13-2-18l6-14c2-4 4-7 9-7Z" fill={DARK} {...outline} />
        <path d="M21 34 14 48c-1 5 0 10 2 15l5 8M79 34l7 14c1 5 0 10-2 15l-5 8" fill="none" stroke={RED} strokeWidth={6} strokeLinecap="round" />
        <rect x={35} y={31} width={30} height={17} rx={2.5} fill="#9df0c0" stroke={INK} strokeWidth={2.5} />
        <path d="M40 43v-5m5 5v-7m5 7v-4m5 4v-8m5 8v-6" stroke="#0b4a31" strokeWidth={2.6} />
        <circle cx={29} cy={41} r={3.6} fill={GOLD} /><circle cx={71} cy={41} r={3.6} fill="#2fd05a" />
        <circle cx={29} cy={53} r={3.6} fill="#4db4e0" /><circle cx={71} cy={53} r={3.6} fill="#ff7a1a" />
        <circle cx={42} cy={56} r={4.4} fill={CREAM} /><circle cx={58} cy={56} r={4.4} fill={CREAM} />
        <path d="M42 56v-4M58 56l3-3" stroke={INK} strokeWidth={2} />
      </>
    ),
  },
  "rally-wheel": {
    enamel: "#1746a8",
    art: (
      <>
        <Ring d="M50 50H20M50 50h30M50 50v30" color={GOLD} width={9} />
        <Ring d={ROUND} color={DARK} width={9} />
        <path d="M45.5 17h9" stroke={GOLD} strokeWidth={9} />
        <circle cx={50} cy={50} r={13} fill={DARK} {...outline} />
        <circle cx={50} cy={50} r={6.5} fill={RED} />
        <path d="m22 72 6 5m-9-31v7m62-7v7m-3 19-6 5" stroke="#8a929d" strokeWidth={2} />
      </>
    ),
  },
} satisfies Record<string, AvatarArt>;
