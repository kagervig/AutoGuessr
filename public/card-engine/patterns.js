/* AGB part 1: geometry, colour finishes and the pattern library.
   Everything is drawn in code. A pattern is either a repeating tile or generated line art.
   c = colour, w = line weight multiplier, R = seeded random. */
const AGP = (() => {
  const f = n => (Math.round(n * 100) / 100).toString();
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const poly = (p, close) => 'M' + p.map(q => f(q[0]) + ' ' + f(q[1])).join('L') + (close ? 'Z' : '');
  const st = (d, c, w, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f(w)}"${x}/>`;
  const fl = (d, c, x = '') => `<path d="${d}" fill="${c}"${x}/>`;
  const circ = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
  const TAU = Math.PI * 2;
  const starPts = (x, y, r, n = 5, k = .42, a0 = -90) => Array.from({ length: n * 2 }, (_, i) => { const a = (a0 + i * 180 / n) * Math.PI / 180, q = i % 2 ? r * k : r; return [x + q * Math.cos(a), y + q * Math.sin(a)]; });
  const ngon = (x, y, r, n, a0 = -90) => Array.from({ length: n }, (_, i) => { const a = (a0 + i * 360 / n) * Math.PI / 180; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
  const spark = (x, y, L) => `M${f(x - L)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y - L)}Q${f(x)} ${f(y)} ${f(x + L)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y + L)}Q${f(x)} ${f(y)} ${f(x - L)} ${f(y)}Z`;

  // Tiles: [name, group, width, height, draw]
  const T = {
    carbon: ['Carbon twill', 'Metals and composites', 8, 8, (c, w) => fl('M0 0h4v4h-4zM4 4h4v4h-4z', c) + st('M0 1h4M0 3h4M5 4v4M7 4v4', c, .4 * w, ' stroke-opacity=".5"')],
    weave: ['Kevlar weave', 'Metals and composites', 12, 12, (c, w) => fl('M0 1h5v4h-5zM7 1h5v4h-5zM1 7h4v5h-4z', c, ' fill-opacity=".55"') + fl('M7 7h4v5h-4z', c) + st('M0 6h12M6 0v12', c, .5 * w)],
    brushed: ['Brushed metal', 'Metals and composites', 60, 24, (c, w) => { const R = rng(5); let d = ''; for (let i = 0; i < 24; i++) { for (let k = 0; k < 2; k++) { const x = R() * 60, l = f(8 + R() * 22); d += `M${f(x)} ${f(i + .5)}h${l}M${f(x - 60)} ${f(i + .5)}h${l}`; } } return st(d, c, .55 * w); }],
    perlage: ['Engine-turned perlage', 'Metals and composites', 16, 16, (c, w) => [[8, 8], [0, 0], [16, 0], [0, 16], [16, 16]].map(([x, y]) => st(circ(x, y, 7) + circ(x, y, 5) + circ(x, y, 3) + circ(x, y, 1.2), c, .5 * w)).join('')],
    diamond: ['Diamond plate', 'Metals and composites', 20, 20, (c) => fl('M2 5L8 2.6Q9.4 3 8.6 4.4L3 6.6Q1.4 6.4 2 5zM15 1.4L17.4 7.6Q17 9 15.6 8.2L13.4 2.6Q13.6 1 15 1.4zM12 15L18 12.6Q19.4 13 18.6 14.4L13 16.6Q11.4 16.4 12 15zM5 11.4L7.4 17.6Q7 19 5.6 18.2L3.4 12.6Q3.6 11 5 11.4z', c)],
    honeycomb: ['Honeycomb', 'Metals and composites', 13.86, 24, (c, w) => st('M0 4L6.93 0L13.86 4V12L6.93 16L0 12ZM6.93 16V24M0 12V4', c, 1 * w)],
    mesh: ['Grille mesh', 'Metals and composites', 14, 9, (c, w) => st('M0 4.5L7 0L14 4.5L7 9Z', c, 1 * w) + st('M2.4 4.5L7 1.6L11.6 4.5L7 7.4Z', c, .35 * w)],
    louvres: ['Louvres', 'Metals and composites', 30, 10, (c, w) => fl('M2 3Q2 1 4 1H26Q28 1 28 3V4H2Z', c) + st('M2 7H28', c, .5 * w)],
    rivetgrid: ['Riveted panels', 'Metals and composites', 40, 40, (c, w) => st('M0 0H40M0 0V40', c, .8 * w) + fl([4, 14, 24, 34].map(x => circ(x, 4, 1) + circ(4, x, 1)).join(''), c)],
    tread: ['Tyre tread', 'Road and track', 30, 20, (c, w) => fl('M0 14L13 5V9L0 18ZM30 14L17 5V9L30 18Z', c) + st('M4 8L12 2.5M26 8L18 2.5', c, .9 * w) + st('M15 0V20', c, 1.6 * w)],
    lugs: ['Rally blocks', 'Road and track', 26, 18, (c) => fl('M1 1h9v6h-9zM13 3h11v4h-11zM0 11h7v5h-7zM10 10h10v6h-10zM23 11h3v5h-3z', c)],
    checker: ['Chequered flag', 'Road and track', 16, 16, c => fl('M0 0h8v8h-8zM8 8h8v8h-8z', c)],
    chevrons: ['Chevrons', 'Road and track', 24, 14, (c) => fl('M0 7L12 0L24 7V12L12 5L0 12Z', c)],
    kerb: ['Kerb stripes', 'Road and track', 20, 20, c => fl('M0 20L20 0H10L0 10ZM20 20V10L10 20Z', c)],
    road: ['Road markings', 'Road and track', 44, 40, (c, w) => fl('M21 0h2.4v22h-2.4z', c) + st('M3 0V40M41 0V40', c, 1 * w)],
    gears: ['Gears', 'Engineering', 34, 34, (c, w) => { let d = ''; for (const [x, y, r, n] of [[11, 11, 7, 10], [27.5, 26, 5, 8]]) { const p = []; for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * TAU, q = i % 4 < 2 ? r + 2 : r; p.push([x + q * Math.cos(a), y + q * Math.sin(a)]); } d += poly(p, 1) + circ(x, y, r * .4); } return st(d, c, .9 * w); }],
    pistons: ['Pistons', 'Engineering', 26, 34, (c, w) => st('M7 3h12v9h-12zM7 5.5h12M7 7.7h12M11 12L10 24M15 12L16 24' + circ(13, 26.5, 4) + circ(13, 26.5, 1.8), c, .8 * w)],
    blueprint: ['Blueprint grid', 'Engineering', 25, 25, (c, w) => st('M0 0H25M0 0V25', c, .9 * w) + st('M0 5H25M0 10H25M0 15H25M0 20H25M5 0V25M10 0V25M15 0V25M20 0V25', c, .28 * w)],
    pcb: ['Circuit board', 'Engineering', 48, 48, (c, w) => st('M0 8H14L22 16V30L30 38H48M8 48V36L14 30M36 0V12L28 20M48 24H40L34 30M0 24H8L14 18' + circ(14, 30, 2) + circ(28, 20, 2) + circ(34, 30, 2) + circ(14, 18, 2), c, 1 * w)],
    fins: ['Radiator fins', 'Engineering', 12, 14, (c, w) => st('M0 0Q3 7 6 0T12 0M0 7Q3 14 6 7T12 7', c, .8 * w)],
    rotor: ['Drilled rotor', 'Engineering', 22, 22, (c, w) => fl(circ(5, 5, 2) + circ(16, 16, 2) + circ(16, 5, 1.1) + circ(5, 16, 1.1), c) + st('M0 11H22', c, .4 * w)],
    wheels: ['Wheels', 'Engineering', 44, 44, (c, w) => { let d = ''; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - Math.PI / 2, a2 = a + .3; d += `M${f(22 + 4 * Math.cos(a))} ${f(22 + 4 * Math.sin(a))}L${f(22 + 14 * Math.cos(a - .16))} ${f(22 + 14 * Math.sin(a - .16))}M${f(22 + 4 * Math.cos(a2))} ${f(22 + 4 * Math.sin(a2))}L${f(22 + 14 * Math.cos(a + .32))} ${f(22 + 14 * Math.sin(a + .32))}`; } return st(circ(22, 22, 20) + circ(22, 22, 17.6) + circ(22, 22, 14.5) + circ(22, 22, 4) + d, c, .9 * w); }],
    scales: ['Dragon scales', 'Ornament', 18, 12, (c, w) => st('M0 0A9 9 0 0 0 18 0M-9 6A9 9 0 0 0 9 6M9 6A9 9 0 0 0 27 6', c, .9 * w) + st('M4 0A5 5 0 0 0 14 0M-5 6A5 5 0 0 0 5 6M13 6A5 5 0 0 0 23 6', c, .4 * w)],
    waves: ['Seigaiha waves', 'Ornament', 24, 12, (c, w) => { let d = ''; for (const [x, y] of [[0, 12], [24, 12], [12, 18], [12, 6]]) for (const r of [11.4, 8.4, 5.4, 2.4]) d += `M${f(x - r)} ${y}A${r} ${r} 0 0 1 ${f(x + r)} ${y}`; return st(d, c, .8 * w); }],
    fans: ['Deco fans', 'Ornament', 30, 30, (c, w) => { let d = ''; for (const [x, y] of [[15, 30], [0, 15], [30, 15]]) { for (let i = 0; i <= 6; i++) { const a = Math.PI + i / 6 * Math.PI; d += `M${x} ${y}L${f(x + 14 * Math.cos(a))} ${f(y + 14 * Math.sin(a))}`; } d += `M${x - 14} ${y}A14 14 0 0 1 ${x + 14} ${y}M${x - 11} ${y}A11 11 0 0 1 ${x + 11} ${y}`; } return st(d, c, .6 * w); }],
    tartan: ['Tartan', 'Ornament', 36, 36, c => fl('M0 4h36v9h-36z', c, ' fill-opacity=".4"') + fl('M4 0h9v36h-9z', c, ' fill-opacity=".4"') + fl('M0 22h36v2h-36zM22 0h2v36h-2zM0 28h36v1h-36zM28 0h1v36h-1z', c)],
    quilt: ['Diamond quilting', 'Ornament', 20, 20, (c, w) => st('M0 0L20 20M20 0L0 20', c, .8 * w) + fl(circ(10, 10, 1) + circ(0, 0, 1) + circ(20, 0, 1) + circ(0, 20, 1) + circ(20, 20, 1), c)],
    pinstripe: ['Pinstripes', 'Ornament', 9, 9, (c, w) => st('M1 0V9', c, .9 * w) + st('M4 0V9', c, .35 * w)],
    dots: ['Perforated dots', 'Ornament', 9, 9, c => fl(circ(2.25, 2.25, 1.25) + circ(6.75, 6.75, 1.25), c)],
    cubes: ['Stacked cubes', 'Ornament', 20.78, 36, (c, w) => fl('M0 6L10.39 0L20.78 6L10.39 12ZM10.39 30L20.78 24V36H10.39Z', c, ' fill-opacity=".55"') + st('M0 6L10.39 0L20.78 6V18L10.39 24L0 18ZM10.39 12V24M0 6L10.39 12L20.78 6M10.39 24V36M0 18V24L10.39 30L20.78 24', c, .5 * w)],
    greek: ['Greek key', 'Ornament', 24, 24, (c, w) => st('M0 20H20V4H5V14H13V9.5', c, 2 * w)],
    flowers: ['Flower power', 'Ornament', 34, 34, c => fl([0, 72, 144, 216, 288].map(a => { const t = a * Math.PI / 180; return circ(10 + 4.2 * Math.cos(t), 10 + 4.2 * Math.sin(t), 2.7) + circ(27 + 2.7 * Math.cos(t), 27 + 2.7 * Math.sin(t), 1.7); }).join(''), c)],
    plus: ['Tech crosses', 'Ornament', 18, 18, (c, w) => st('M3 6H9M6 3V9', c, .9 * w) + fl(circ(15, 15, .9), c)],
    bolts: ['Lightning bolts', 'Ornament', 30, 30, c => fl('M9 1L3 11H7L5 19L13 8H9L12 1ZM24 13L18 23H22L20 30L28 20H24L27 13Z', c)],
    stars: ['Star field print', 'Ornament', 32, 32, c => fl(poly(starPts(8, 8, 5), 1) + poly(starPts(24, 24, 3.4), 1) + circ(24, 7, .9) + circ(7, 24, .9), c)],
  };

  // Generated line art. Drawn centred on 0,0 out to D in each direction.
  const line = (D, y, fn, step = 6) => { const p = []; for (let x = -D; x <= D; x += step) p.push([x, y + fn(x, y)]); return poly(p); };
  const G = {
    guilloche: ['Guilloché rosettes', 'Engraved line art', (R, c, w, D) => {
      let s = '', holes = '', ros = '', n = 0;
      for (let y = -D; y < D; y += 58 * (.8 + R() * .5)) { const amp = 11 * (.7 + R() * .6), per = 40 * (.8 + R() * .4), b = n++; for (let j = 0; j < 6; j++) { const ph = j / 6 * TAU; s += line(D, y, x => amp * Math.sin(x / per * TAU + ph) + amp * .35 * Math.sin(x / per * 1.57 + b), 4); } }
      const spots = [[-.3, -.46], [.34, .1], [-.36, .5]];
      for (const [sx, sy] of spots) {
        const cx = sx * 330 + (R() - .5) * 40, cy = sy * 420 + (R() - .5) * 40, base = 52 + R() * 40, amp = base * (.08 + R() * .05), k = 16 + Math.floor(R() * 12);
        holes += circ(cx, cy, base * 1.18);
        for (let j = 0; j < 13; j++) { const p = []; for (let i = 0; i <= 300; i++) { const t = i / 300 * TAU, r = base * (1 - j * .045) + amp * Math.sin(k * t + j / 13 * TAU); p.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } ros += poly(p, 1); }
        ros += circ(cx, cy, base * 1.14) + circ(cx, cy, base * .34);
      }
      return `<mask id="~gm" maskUnits="userSpaceOnUse" x="${-D}" y="${-D}" width="${2 * D}" height="${2 * D}"><rect x="${-D}" y="${-D}" width="${2 * D}" height="${2 * D}" fill="#fff"/>${fl(holes, '#000')}</mask><g mask="url(#~gm)">${st(s, c, .55 * w)}</g>${st(ros, c, .6 * w)}`;
    }],
    contours: ['Circuit contours', 'Engraved line art', (R, c, w, D) => {
      const a = [R() * 6, R() * 6, R() * 6], sh = t => 1 + .22 * Math.sin(2 * t + a[0]) + .1 * Math.sin(3 * t + a[1]) + .05 * Math.sin(5 * t + a[2]);
      const ring = k => { const p = []; for (let i = 0; i < 180; i++) { const t = i / 180 * TAU, r = sh(t) * k; p.push([Math.cos(t) * r * 100 + 20, Math.sin(t) * r * 140 - 30]); } return poly(p, 1); };
      let a1 = '', a2 = ''; for (let k = .1, i = 0; k < D / 90; k += .1 * (1 + .3 * Math.sin(i * .9)), i++) (i % 5 === 4) ? a2 += ring(k) : a1 += ring(k);
      return st(a1, c, .6 * w) + st(a2, c, 1.2 * w) + st(ring(1.04), c, 5 * w) + st(ring(1.04), '#0000', 0);
    }],
    airflow: ['Wind-tunnel airflow', 'Engraved line art', (R, c, w, D) => {
      const A = 95, B = 46, ox = 0, oy = -40; let near = '', far = '';
      for (let y0 = -D, i = 0; y0 < D; y0 += 9 * (.85 + .3 * Math.sin(i * .7)), i++) {
        const p = []; for (let x = -D; x <= D; x += 6) { const dx = (x - ox) / A, dy0 = (y0 - oy) / B, r2 = dx * dx + dy0 * dy0; let dy = dy0 * (1 + 1 / Math.max(.6, r2)); if (x > ox) dy += Math.sin((x - ox) / 22 + i) * Math.min(1, (x - ox) / 160) * .25 * Math.exp(-Math.abs(dy0) / 2); p.push([x, oy + dy * B]); }
        if (Math.abs(y0 - oy) < B * 2.4) near += poly(p); else far += poly(p);
      }
      return st(near, c, 1.1 * w) + st(far, c, .6 * w);
    }],
    sunburst: ['Sunburst', 'Engraved line art', (R, c, w, D) => { let d = ''; for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, b = a + TAU / 72 * Math.min(1.5, w); d += `M0 0L${f(D * 1.5 * Math.cos(a))} ${f(D * 1.5 * Math.sin(a))}L${f(D * 1.5 * Math.cos(b))} ${f(D * 1.5 * Math.sin(b))}Z`; } return fl(d, c); }],
    speed: ['Speed lines', 'Engraved line art', (R, c, w, D) => { let d = ''; const ox = D * .5, oy = -20; for (let i = 0; i < 150; i++) { const a = R() * TAU, r0 = 50 + R() * 160, r1 = r0 + 60 + R() * D, q = (.4 + R() * 1.3) * w; const nx = -Math.sin(a), ny = Math.cos(a), x1 = ox + r1 * Math.cos(a), y1 = oy + r1 * Math.sin(a); d += `M${f(ox + r0 * Math.cos(a))} ${f(oy + r0 * Math.sin(a))}L${f(x1 + nx * q)} ${f(y1 + ny * q)}L${f(x1 - nx * q)} ${f(y1 - ny * q)}Z`; } return fl(d, c); }],
    moire: ['Moiré rings', 'Engraved line art', (R, c, w, D) => { let d = ''; for (let r = 4; r < D * 1.3; r += 6) d += circ(-26, -30, r) + circ(26, 20, r); return st(d, c, .7 * w); }],
    topo: ['Mountain contours', 'Engraved line art', (R, c, w, D) => {
      const pk = Array.from({ length: 6 }, () => [(R() - .5) * 2 * D * .8, (R() - .5) * 2 * D * .8, 60 + R() * 90, R() * 6]); let d = '';
      for (const [cx, cy, s, ph] of pk) for (let k = 1; k < 9; k++) { const p = []; for (let i = 0; i < 90; i++) { const t = i / 90 * TAU, r = s * k / 8 * (1 + .16 * Math.sin(2 * t + ph) + .1 * Math.sin(3 * t + ph * 2) + .05 * Math.sin(7 * t + k * .4)); p.push([cx + r * Math.cos(t) * 1.25, cy + r * Math.sin(t)]); } d += poly(p, 1); }
      return st(d, c, .7 * w);
    }],
    swirl: ['Turbo swirl', 'Engraved line art', (R, c, w, D) => { let d = ''; for (let k = 0; k < 28; k++) { const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40, r = 14 + t * D * 1.3, a = k / 28 * TAU + t * 2.6; p.push([r * Math.cos(a), r * Math.sin(a) - 30]); } d += poly(p); } return st(d + circ(0, -30, 13) + circ(0, -30, 6), c, 1.1 * w); }],
    skid: ['Skid marks', 'Engraved line art', (R, c, w, D) => { let d = ''; for (let k = 0; k < 5; k++) { const y = (k - 2) * D * .42 + R() * 40, a = 40 + R() * 50, ph = R() * 6; for (const o of [0, 16]) for (let j = 0; j < 5; j++) { let p = [], on = true; for (let x = -D; x <= D; x += 8) { p.push([x, y + o + j * 2 + a * Math.sin(x / 150 + ph)]); if (R() < .05) { if (p.length > 2) d += poly(p); p = []; x += R() * 14; } } if (p.length > 2) d += poly(p); } } return st(d, c, 1.1 * w); }],
    rain: ['Rain beads', 'Engraved line art', (R, c, w, D) => { let d = '', e = ''; for (let i = 0; i < 520; i++) { const x = (R() - .5) * 2 * D, y = (R() - .5) * 2 * D, r = .7 + R() * R() * 4.2; d += circ(x, y, r); if (r > 2.6) e += `M${f(x)} ${f(y - r)}Q${f(x + 1)} ${f(y - r - 9)} ${f(x + R() * 3)} ${f(y - r - 16 - R() * 20)}`; } return fl(d, c, ' fill-opacity=".8"') + st(e, c, .8 * w); }],
    laser: ['Laser grid horizon', 'Engraved line art', (R, c, w, D) => { let d = `M${-D} 0H${D}`; for (let i = 1; i < 16; i++) d += `M${-D} ${f(i * i * 3.2)}H${D}`; for (let i = -24; i <= 24; i++) d += `M${i * 5} 0L${i * 60} ${D * 1.3}`; for (let i = 1; i < 14; i++) d += `M${-D} ${f(-i * i * 2.4 - 2)}H${D}`; return st(d, c, .9 * w); }],
  };

  // Facets: four groups that catch the light at different tilts.
  const facets = (R, D, cellFn) => { const g = ['', '', '', '']; cellFn((d) => { g[Math.floor(R() * 4)] += d; }); return g; };
  const F = {
    ice: ['Cracked ice', 'Shattered foil', (R, D) => facets(R, D, add => {
      const n = Math.ceil(2 * D / 46), P = []; for (let j = 0; j <= n; j++) { P.push([]); for (let i = 0; i <= n; i++) P[j].push([-D + i * 46 + (R() - .5) * 40, -D + j * 46 + (R() - .5) * 40]); }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = P[j][i], b = P[j][i + 1], c = P[j + 1][i + 1], d = P[j + 1][i], m = [(a[0] + b[0] + c[0] + d[0]) / 4 + (R() - .5) * 16, (a[1] + b[1] + c[1] + d[1]) / 4 + (R() - .5) * 16]; for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) add(poly([p, q, m], 1)); }
    })],
    mosaic: ['Triangle mosaic', 'Shattered foil', (R, D) => facets(R, D, add => { const s = 26, h = s * .866; for (let y = -D, j = 0; y < D; y += h, j++) for (let x = -D - (j % 2) * s / 2; x < D; x += s) { add(poly([[x, y + h], [x + s, y + h], [x + s / 2, y]], 1)); add(poly([[x + s / 2, y], [x + s * 1.5, y], [x + s, y + h]], 1)); } })],
    hexes: ['Hex tiles', 'Shattered foil', (R, D) => facets(R, D, add => { const r = 13, dx = r * 1.732, dy = r * 1.5; for (let y = -D, j = 0; y < D; y += dy, j++) for (let x = -D + (j % 2) * dx / 2; x < D; x += dx) add(poly(ngon(x, y, r - .8, 6), 1)); })],
    confetti: ['Confetti shards', 'Shattered foil', (R, D) => facets(R, D, add => { for (let i = 0; i < 620; i++) { const x = (R() - .5) * 2 * D, y = (R() - .5) * 2 * D, a = R() * TAU, l = 3 + R() * 9, q = 1 + R() * 3; add(poly([[x - l * Math.cos(a), y - l * Math.sin(a)], [x + q * Math.sin(a), y - q * Math.cos(a)], [x + l * Math.cos(a), y + l * Math.sin(a)], [x - q * Math.sin(a), y + q * Math.cos(a)]], 1)); } })],
    galaxy: ['Galaxy stars', 'Shattered foil', (R, D) => facets(R, D, add => { for (let i = 0; i < 420; i++) { const x = (R() - .5) * 2 * D, y = (R() - .5) * 2 * D, r = R(); add(r < .7 ? circ(x, y, .6 + R()) : r < .93 ? spark(x, y, 3 + R() * 6) : circ(x, y, 3 + R() * 7)); } })],
    pixels: ['Pixel squares', 'Shattered foil', (R, D) => facets(R, D, add => { const s = 13; for (let y = -D; y < D; y += s) for (let x = -D; x < D; x += s) if (R() < .82) add(`M${f(x)} ${f(y)}h${s - 1.4}v${s - 1.4}h${-(s - 1.4)}Z`); })],
    diamonds: ['Harlequin diamonds', 'Shattered foil', (R, D) => facets(R, D, add => { const a = 17, b = 27; for (let y = -D, j = 0; y < D; y += b, j++) for (let x = -D + (j % 2) * a; x < D; x += a * 2) add(poly([[x, y - b + 1], [x + a - 1, y], [x, y + b - 1], [x - a + 1, y]], 1)); })],
  };


  // Carbon. Each weave is a grid of crossings: up(i, j) says whether the lengthwise thread is on top.
  // Drawn as two groups, lengthwise and crosswise threads, so each catches the light at its own tilt.
  const md = (a, b) => ((a % b) + b) % b, zig = (i, n) => (md(i, n) < n / 2 ? md(i, n) : n - 1 - md(i, n));
  const WV = { // [name, columns, rows, thread width, strands per thread, up]
    cfplain: ['Plain weave, 1 × 1', 2, 2, 7, 4, (i, j) => md(i + j, 2) < 1],
    cftwill21: ['Twill, 2 × 1', 3, 3, 6, 3, (i, j) => md(i - j, 3) < 2],
    cftwill22: ['Twill, 2 × 2', 4, 4, 6, 4, (i, j) => md(i - j, 4) < 2],
    cftwill44: ['Twill, 4 × 4', 8, 8, 5, 3, (i, j) => md(i - j, 8) < 4],
    cfherring: ['Herringbone twill', 12, 4, 5, 3, (i, j) => md(zig(i, 12) + j, 4) < 2],
    cfdiamond: ['Diamond twill', 12, 12, 4.6, 3, (i, j) => md(zig(i, 12) + zig(j, 12), 4) < 2],
    cfsatin: ['Satin, 5-harness', 5, 5, 6, 3, (i, j) => md(j - 2 * i, 5) !== 0],
    cfbasket: ['Basket weave, 2 × 2', 4, 4, 6, 3, (i, j) => md((i >> 1) + (j >> 1), 2) < 1],
    cfspread: ['Spread tow', 2, 2, 30, 13, (i, j) => md(i + j, 2) < 1],
  };
  function weave(id, c, w, key) {
    const [, n, m, z, q, up] = WV[id], R = rng(hash(id)), gap = z * (z > 20 ? .02 : .05), sw = (z - 2 * gap) / q, fill = Math.min(.97, .74 * w ** .6), tw = n * z, th = m * z, long = z > 20;
    const stops = long ? [[0, .45], [.12, .8], [.5, 1], [.88, .8], [1, .45]] : [[0, .16], [.2, .6], [.5, 1], [.8, .6], [1, .16]], g = (k, v) => `<linearGradient id="~${key}${k}" x1="0" y1="0" x2="${v ? 0 : 1}" y2="${v ? 1 : 0}">${stops.map(([o, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
    const out = [g('w', 1), g('e', 0)], shade = Array.from({ length: q }, () => f(.62 + R() * .38));
    // Follow each thread and draw every stretch where it lies on top
    for (const v of [1, 0]) for (let a = 0; a < (v ? n : m); a++) {
      const L = v ? m : n, on = b => v ? up(a, md(b, L)) : !up(md(b, L), a); let runs = [];
      for (let b = 0; b < L; b++) if (on(b) && !on(b - 1)) { let e = b; while (on(e) && e - b < L) e++; runs.push([b, e]); }
      if (!runs.length && on(0)) runs = [[0, L]];
      for (const [b, e] of runs) for (const o of e > L ? [0, -L] : [0]) for (let k = 0; k < q; k++) { const x = a * z + gap + k * sw + sw * (1 - fill) / 2, y = (b + o) * z - z * .04, l = (e - b) * z + z * .08; out[1 - v] += `<rect ${v ? `x="${f(x)}" y="${f(y)}" width="${f(sw * fill)}" height="${f(l)}"` : `x="${f(y)}" y="${f(x)}" width="${f(l)}" height="${f(sw * fill)}"`} rx="${f(Math.min(1.2, sw * .3))}" fill="url(#~${key}${v ? 'w' : 'e'})" fill-opacity="${shade[k]}"/>`; }
    }
    return { tw, th, out };
  }
  // Forged carbon: chopped flakes lying over each other, no two alike. Flakes that point the same way flash together.
  const FG = { // [name, flake length, flake width, tile, coverage]
    forgedfine: ['Forged, small flakes', 11, 4.6, 210, 1.7],
    forged: ['Forged, medium flakes', 24, 9, 330, 2.1],
    forgedbig: ['Forged, large flakes', 46, 19, 430, 2.4],
    forgedlong: ['Forged, long strands', 62, 4.4, 400, 1.7],
  };
  const f1 = n => (Math.round(n * 10) / 10).toString();
  function forged(id, seed, w) {
    const [, len, wid, T, cov] = FG[id], R = rng(seed * 7919 + hash(id)), B = 24, n = Math.round(T * T * cov / (len * wid) / B), blocks = [];
    const turn = Array.from({ length: B }, (_, i) => (i + R() * .8) / B * 180); for (let i = B - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [turn[i], turn[j]] = [turn[j], turn[i]]; }
    for (let b = 0; b < B; b++) {
      let d = ''; for (let i = 0; i < n; i++) {
        const a = (turn[b] + (R() - .5) * 26) * Math.PI / 180, l = len * (.55 + R() * .9) / 2, q = wid * (.6 + R() * .8) / 2, x = R() * T, y = R() * T, C = Math.cos(a), S = Math.sin(a);
        const p = [[-l + (R() - .5) * q * 2, -q], [l + (R() - .5) * q * 2, -q * (.6 + R() * .5)], [l + (R() - .5) * q * 2, q], [-l + (R() - .5) * q * 2, q * (.6 + R() * .5)]].map(([u, v]) => [u * C - v * S, u * S + v * C]);
        const e = l + q * 2, body = 'l' + [1, 2, 3].map(k => `${f1(p[k][0] - p[k - 1][0])} ${f1(p[k][1] - p[k - 1][1])}`).join(' ') + 'z';
        for (const ox of x < e ? [0, T] : x > T - e ? [0, -T] : [0]) for (const oy of y < e ? [0, T] : y > T - e ? [0, -T] : [0]) d += `M${f1(x + ox + p[0][0])} ${f1(y + oy + p[0][1])}${body}`;
      }
      blocks.push({ d, a: turn[b], g: Math.floor(turn[b] / 45) % 4, v: .5 + R() * .5 });
    }
    return { T, blocks, w };
  }
  function forgedGroup({ T, blocks, w }, g, key, tf, box) {
    const grey = v => { const q = Math.round(255 * v).toString(16).padStart(2, '0'); return '#' + q + q + q; }; let defs = '', s = '';
    blocks.forEach((b, i) => {
      if (b.g !== g) { s += fl(b.d, '#000'); return; }
      defs += `<pattern id="~${key}h${i}" patternUnits="userSpaceOnUse" width="40" height="3.2" patternTransform="rotate(${f(b.a)})"><rect width="40" height="3.2" fill="${grey(b.v * .72)}"/><path d="M0 .6H40M0 2.3H40" stroke="${grey(b.v)}" stroke-width="${f(.8 * w)}"/></pattern>`;
      s += `<path d="${b.d}" fill="url(#~${key}h${i})" stroke="#000" stroke-width=".7"/>`;
    });
    return `${defs}<pattern id="~${key}t" patternUnits="userSpaceOnUse" width="${T}" height="${T}" patternTransform="${tf}"><rect width="${T}" height="${T}" fill="${grey(.13)}"/>${s}</pattern><mask id="~${key}k" maskUnits="userSpaceOnUse" x="${f(box[0])}" y="${f(box[1])}" width="${f(box[2])}" height="${f(box[3])}"><rect x="${f(box[0])}" y="${f(box[1])}" width="${f(box[2])}" height="${f(box[3])}" fill="url(#~${key}t)"/></mask>`;
  }

  const LIST = {}; // id -> {n, g, kind}
  for (const [k, v] of Object.entries(G)) LIST[k] = { n: v[0], g: v[1], kind: 'gen' };
  for (const [k, v] of Object.entries(F)) LIST[k] = { n: v[0], g: v[1], kind: 'facet' };
  for (const [k, v] of Object.entries(T)) LIST[k] = { n: v[0], g: v[1], kind: 'tile' };
  LIST.carbon = { n: 'Simple carbon check', g: 'Carbon fibre', kind: 'tile' };
  for (const [k, v] of Object.entries(WV)) LIST[k] = { n: v[0], g: 'Carbon fibre', kind: 'weave' };
  for (const [k, v] of Object.entries(FG)) LIST[k] = { n: v[0], g: 'Carbon fibre', kind: 'forged' };
  const WEAVES = Object.keys(WV), CARBON = [...WEAVES, ...Object.keys(FG)];

  const memo = new Map();
  const keep = (k, fn) => { if (!memo.has(k)) { if (memo.size > 160) memo.delete(memo.keys().next().value); memo.set(k, fn()); } return memo.get(k); };
  /* Draw a pattern over a box. Returns one SVG string, or four for facet patterns when groups is set. */
  function draw(id, { scale = 1, angle = 0, weight = 1, color = '#000', seed = 1, groups = false, key = 'p' }, box) {
    const L = LIST[id]; if (!L) return groups ? null : '';
    const [x, y, w, h] = box, cx = f(x + w / 2), cy = f(y + h / 2);
    if (L.kind === 'weave') { // two groups: lengthwise, crosswise
      const W = keep(['wv', id, color, weight, key].join(), () => weave(id, color, weight, key));
      const g = W.out.map((d, i) => `<pattern id="~${key}p${i}" patternUnits="userSpaceOnUse" width="${f(W.tw)}" height="${f(W.th)}" patternTransform="translate(${cx} ${cy}) rotate(${f(angle)}) scale(${f(scale)})">${d}</pattern><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="url(#~${key}p${i})"/>`);
      return groups ? g : g.map((d, i) => `<g opacity="${[1, .4][i]}">${d}</g>`).join('');
    }
    if (L.kind === 'forged') {
      const B = keep(['fg', id, seed, weight].join(), () => forged(id, seed, weight)), tf = `translate(${cx} ${cy}) rotate(${f(angle)}) scale(${f(scale)}) translate(${-B.T / 2} ${-B.T / 2})`;
      const g = [0, 1, 2, 3].map(i => forgedGroup(B, i, key + 'f' + i, tf, box) + `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${color}" mask="url(#~${key}f${i}k)"/>`);
      return groups ? g : g.map((d, i) => `<g opacity="${[1, .66, .42, .22][i]}">${d}</g>`).join('');
    }
    if (L.kind === 'tile') {
      const [, , tw, th, fn] = T[id];
      return `<pattern id="~${key}" patternUnits="userSpaceOnUse" width="${tw}" height="${th}" patternTransform="translate(${cx} ${cy}) rotate(${f(angle)}) scale(${f(scale)})">${fn(color, weight)}</pattern><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="url(#~${key})"/>`;
    }
    const D = Math.ceil(Math.min(620, Math.hypot(w, h) / 2 / scale) / 20) * 20, wrap = s => `<g transform="translate(${cx} ${cy}) rotate(${f(angle)}) scale(${f(scale)})">${s}</g>`;
    if (L.kind === 'gen') return wrap(keep([id, D, weight, color, seed].join(), () => G[id][2](rng(seed * 7919 + hash(id)), color, weight, D)).replace(/~gm/g, '~gm' + key));
    const g = keep([id, D, seed].join(), () => F[id][2](rng(seed * 7919 + hash(id)), D));
    if (groups) return g.map(d => wrap(fl(d, color) + (weight > 1 ? st(d, color, weight - 1) : '')));
    return wrap(g.map((d, i) => fl(d, color, ` fill-opacity="${[1, .62, .35, .14][i]}"`)).join(''));
  }
  return { f, rng, hash, poly, st, fl, circ, starPts, ngon, spark, TAU, LIST, WEAVES, CARBON, draw };
})();
