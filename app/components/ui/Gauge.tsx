// Shared drawing for the round gauges: the dial, its tick marks and the geometry behind them.
export const CX = 100;
export const CY = 100;
export const TRACK_R = 76;
export const START_ANGLE = 140;
const OUTER_R = 88;
const END_ANGLE = 400;
export const SWEEP = END_ANGLE - START_ANGLE;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

export function GaugeDial({ id }: { id: string }) {
  return (
    <>
      <defs>
        <radialGradient id={`gaugeGlow-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#111" />
          <stop offset="100%" stopColor="#000" />
        </radialGradient>
      </defs>

      {/* Outer bezel ring */}
      <circle cx={CX} cy={CY} r={OUTER_R + 6} fill="#1a1a1a" stroke="#666" strokeWidth="1.5" />
      <circle cx={CX} cy={CY} r={OUTER_R + 4} fill="none" stroke="#777" strokeWidth="0.5" />

      {/* Background disc */}
      <circle cx={CX} cy={CY} r={OUTER_R} fill={`url(#gaugeGlow-${id})`} />

      {/* Track background */}
      <path
        d={describeArc(CX, CY, TRACK_R, START_ANGLE, END_ANGLE)}
        fill="none"
        stroke="#1f1f1f"
        strokeWidth="10"
        strokeLinecap="round"
      />
    </>
  );
}

export function GaugeTicks({ showLabels = false }: { showLabels?: boolean }) {
  const ticks = Array.from({ length: 11 }, (_, i) => i);
  const minorTicks = Array.from({ length: 51 }, (_, i) => i);

  return (
    <>
      {/* Minor tick marks */}
      {minorTicks.map((i) => {
        const angle = START_ANGLE + (i / 50) * SWEEP;
        const inner = polarToCartesian(CX, CY, OUTER_R - 6, angle);
        const outer = polarToCartesian(CX, CY, OUTER_R - 2, angle);
        return (
          <line key={i} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="#333" strokeWidth="0.5" />
        );
      })}

      {/* Major tick marks + labels */}
      {ticks.map((i) => {
        const angle = START_ANGLE + (i / 10) * SWEEP;
        const inner = polarToCartesian(CX, CY, OUTER_R - 10, angle);
        const outer = polarToCartesian(CX, CY, OUTER_R - 2, angle);
        const label = polarToCartesian(CX, CY, OUTER_R - 28, angle);
        return (
          <g key={i}>
            <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="#666" strokeWidth="1.2" />
            {showLabels && (
              <text
                x={label.x} y={label.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="9"
                fill="#8a8a8a"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {i * 10}
              </text>
            )}
          </g>
        );
      })}
    </>
  );
}
