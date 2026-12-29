// The car wheel avatars.
import { CREAM, DARK, getAngles, GOLD, INK, outline, RED, STEEL, type AvatarArt } from "./shared";

function Tire({ hole = 30, children }: { hole?: number; children: React.ReactNode }) {
  return (
    <>
      <circle cx={50} cy={50} r={41} fill={DARK} {...outline} />
      <circle cx={50} cy={50} r={hole} fill={INK} />
      {children}
    </>
  );
}

function Around({ count, children }: { count: number; children: React.ReactNode }) {
  return getAngles(count).map((angle) => <g key={angle} transform={`rotate(${angle} 50 50)`}>{children}</g>);
}

export const RIMS = {
  "alloy-rim": {
    enamel: "#0f6b45",
    art: (
      <Tire>
        <circle cx={50} cy={50} r={36} fill="none" stroke="#fff" strokeWidth={1.8} strokeDasharray="20 36.5" opacity={0.6} />
        <circle cx={50} cy={50} r={21} fill="#7d858f" />
        <path d="M67 33a24 24 0 0 1 0 34l-8-8a13 13 0 0 0 0-18Z" fill={RED} />
        <Around count={5}><path d="M45 48 42 22h16l-3 26Z" fill={STEEL} stroke={INK} strokeWidth={2} /></Around>
        <circle cx={50} cy={50} r={29} fill="none" stroke={STEEL} strokeWidth={5} />
        <circle cx={50} cy={50} r={9.5} fill={STEEL} stroke={INK} strokeWidth={2} />
        <circle cx={50} cy={50} r={4.5} fill={GOLD} stroke={INK} strokeWidth={2} />
      </Tire>
    ),
  },
  "steel-rim": {
    enamel: "#2f7d9e",
    art: (
      <Tire>
        <circle cx={50} cy={50} r={28} fill={RED} />
        <Around count={8}><circle cx={50} cy={28} r={3.6} fill={INK} /></Around>
        <circle cx={50} cy={50} r={16} fill={STEEL} stroke={INK} strokeWidth={2.5} />
        <path d="M40 47c1-5 5-8 10-8" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
      </Tire>
    ),
  },
  "wire-rim": {
    enamel: "#8d1230",
    art: (
      <Tire hole={33}>
        <Around count={18}><path d="M48 50 54 19M52 50 46 19" stroke={STEEL} strokeWidth={1.5} /></Around>
        <circle cx={50} cy={50} r={32} fill="none" stroke={STEEL} strokeWidth={4.5} />
        <circle cx={50} cy={50} r={8} fill={STEEL} stroke={INK} strokeWidth={2} />
        <path d="M50 50 63 37M50 50l5 18M50 50l-18-5" stroke={INK} strokeWidth={10} strokeLinecap="round" />
        <path d="M50 50 63 37M50 50l5 18M50 50l-18-5" stroke={GOLD} strokeWidth={5.5} strokeLinecap="round" />
      </Tire>
    ),
  },
  "deep-dish-rim": {
    enamel: "#5a2596",
    art: (
      <Tire hole={35}>
        <circle cx={50} cy={50} r={33.5} fill="#eef2f6" />
        <path d="M50 16.5a33.5 33.5 0 0 1 0 67Z" fill="#a9b2bd" />
        <circle cx={50} cy={50} r={21} fill={INK} />
        <Around count={4}><path d="M42 50 40 30h20l-2 20Z" fill={DARK} stroke="#8a929d" strokeWidth={1.8} /></Around>
        <circle cx={50} cy={50} r={8} fill={GOLD} stroke={INK} strokeWidth={2} />
      </Tire>
    ),
  },
  "turbofan-rim": {
    enamel: "#c9a000",
    art: (
      <Tire hole={33}>
        <circle cx={50} cy={50} r={32} fill="#f4f6f8" />
        <Around count={12}><path d="M50 21c7 5 9 12 7 20" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" /></Around>
        <circle cx={50} cy={50} r={32} fill="none" stroke={RED} strokeWidth={4} />
        <circle cx={50} cy={50} r={9} fill={RED} stroke={INK} strokeWidth={2.5} />
      </Tire>
    ),
  },
  "mesh-rim": {
    enamel: "#17171a",
    art: (
      <Tire hole={33}>
        <Around count={10}>
          <path d="M50 42 42 20M50 42l8-22" stroke={INK} strokeWidth={7} />
          <path d="M50 42 42 20M50 42l8-22" stroke={GOLD} strokeWidth={4} />
        </Around>
        <circle cx={50} cy={50} r={32} fill="none" stroke="#eef2f6" strokeWidth={5} />
        <circle cx={50} cy={50} r={11} fill={GOLD} stroke={INK} strokeWidth={2.5} />
        <circle cx={50} cy={50} r={5} fill={RED} />
      </Tire>
    ),
  },
  "off-road-rim": {
    enamel: "#a8743a",
    art: (
      <>
        <Around count={14}><rect x={44} y={4} width={12} height={16} rx={2.5} fill={DARK} stroke={INK} strokeWidth={2.5} /></Around>
        <circle cx={50} cy={50} r={37} fill={DARK} />
        <circle cx={50} cy={50} r={24} fill={CREAM} stroke={INK} strokeWidth={3} />
        <Around count={6}><path d="M44 32h12l-3 8h-6Z" fill={INK} /></Around>
        <circle cx={50} cy={50} r={7} fill={RED} stroke={INK} strokeWidth={2.5} />
      </>
    ),
  },
  "whitewall-rim": {
    enamel: "#1f8a86",
    art: (
      <Tire>
        <circle cx={50} cy={50} r={29} fill="none" stroke="#fff" strokeWidth={9} />
        <circle cx={50} cy={50} r={23} fill={STEEL} stroke={INK} strokeWidth={2.5} />
        <Around count={3}><path d="M44 50 47 29h6l3 21Z" fill="#eef2f6" stroke={INK} strokeWidth={2} /></Around>
        <circle cx={50} cy={50} r={7} fill={RED} stroke={INK} strokeWidth={2.5} />
      </Tire>
    ),
  },
} satisfies Record<string, AvatarArt>;
