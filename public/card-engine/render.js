/* AGB part 4: the renderer. AGB.build(card, photo) turns one settings object into an ordered list of layers.
   AGB.svg() flattens them into a single SVG (stills, exports, a server); live.js stacks the same layers for the tilting card.
   The same settings always give the same card: every random choice comes from a saved seed. */
const AGB = (() => {
  const { f, rng, hash, poly, st, fl, circ, starPts, ngon, spark, TAU } = AGP;
  const FIXED = { $w: '#ffffff', $k: '#000000', $gold: '#d9a93c', $silver: '#d4d9de', $steel: '#a9b0b7', $copper: '#c4703a', $gun: '#3a4047' };
  const cr = (a, b) => { const x = lum(a) + .05, y = lum(b) + .05; return x > y ? x / y : y / x; };
  const LIGHT = '#f6f2ea', DARK = '#1b1712';

  /* ---------- text, measured from the stored font widths ---------- */
  const wmap = {};
  const widths = (id, w) => { const k = id + w; if (!wmap[k]) { const F = AGFONTS[id], s = Array.from(F.m[w] || F.m[F.w[F.w.length - 1]]), m = new Map(); for (let i = 0; i < s.length; i += 4) m.set(s[i], parseInt(s[i + 1] + s[i + 2] + s[i + 3], 16) * 4); wmap[k] = m; } return wmap[k]; };
  const wt = (id, bold) => { const F = AGFONTS[id] || AGFONTS.inter; return bold ? F.w[F.w.length - 1] : F.w[0]; };
  function tw(s, id, bold, size, ls = 0) { const m = widths(id, wt(id, bold)); let t = 0, n = 0; for (const ch of String(s)) { t += m.get(ch) ?? 620; n++; } return t * size / 1000 + Math.max(0, n) * ls * size; }
  const fit = (s, id, bold, w, max, min = 5, ls = 0) => { const a = tw(s, id, bold, max, ls) * 1.02; return a <= w ? max : Math.max(min, Math.floor(max * w / a * 4) / 4); };
  function cut(s, id, bold, w, size, ls = 0) { s = String(s); if (tw(s, id, bold, size, ls) <= w) return s; while (s.length > 1 && tw(s + '…', id, bold, size, ls) > w) s = s.slice(0, -1).trimEnd(); return s + '…'; }
  function wrap(s, id, bold, w, size, maxLines) {
    const go = z => { const L = []; let l = ''; for (const q of String(s).split(/\s+/).filter(Boolean)) { const t = l ? l + ' ' + q : q; if (tw(t, id, bold, z) > w && l) { L.push(l); l = q; } else l = t; } if (l) L.push(l); return L; };
    let z = size, L = go(z); while ((L.length > maxLines || L.some(l => tw(l, id, bold, z) > w)) && z > 6) { z -= .25; L = go(z); } return { L, z };
  }
  const T = (x, y, s, { font = 'inter', bold = 0, size = 10, fill = '#000', al = 'l', ls = 0, slant = 0, extra = '' } = {}) => {
    const an = { l: 'start', c: 'middle', r: 'end' }[al], dx = al === 'r' ? ls * size : al === 'c' ? ls * size / 2 : 0;
    return `<text ${slant ? `transform="translate(${f(x + dx)} ${f(y)}) skewX(${-slant})"` : `x="${f(x + dx)}" y="${f(y)}"`} font-family="ag-${font}" font-weight="${wt(font, bold)}" font-size="${f(size)}" fill="${fill}" text-anchor="${an}"${ls ? ` letter-spacing="${f(ls * size)}"` : ''}${extra}>${esc(s)}</text>`;
  };
  const casing = (s, c) => c === 'up' ? String(s).toUpperCase() : c === 'low' ? String(s).toLowerCase() : String(s);

  /* ---------- foil ---------- */
  function foilStops(h, P) {
    let c;
    if (h.color === 'custom') c = [h.k1, h.k2, h.k3, h.k4];
    else if (h.color === 'brand') { const up = z => isDark(z) ? mix(z, '#ffffff', .45) : z, p = up(P.p), a = up(cr(P.a, P.p) < 1.3 ? '#ffffff' : P.a); c = [p, mix(p, '#ffffff', .6), a, mix(a, '#ffffff', .6)]; }
    else c = (FOILS[h.color].match(/#[0-9a-f]{6}/gi) || []).slice(0, -1);
    const sat = h.sat / 100, bri = h.bri / 100;
    return c.map(z => { const A = hx(z), g = .3 * A[0] + .59 * A[1] + .11 * A[2]; return toHex(A.map(v => (g + (v - g) * sat) * Math.min(1, bri) + 255 * Math.max(0, bri - 1) * .9)); });
  }
  const lerpStops = (s, t) => { const n = s.length, q = ((t % 1) + 1) % 1 * n, i = Math.floor(q); return mix(s[i % n], s[(i + 1) % n], q - i); };
  function grad(id, s, L, ang, sharp, ox = 0, oy = 0) { const a = ang * Math.PI / 180, n = s.length, st2 = []; s.forEach((c, i) => { st2.push([i / n, c]); if (sharp) st2.push([(i + .96) / n, c]); }); st2.push([1, sharp ? s[n - 1] : s[0]]); return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" spreadMethod="repeat" x1="${f(ox)}" y1="${f(oy)}" x2="${f(ox + L * Math.cos(a))}" y2="${f(oy + L * Math.sin(a))}">${st2.map(([o, c]) => `<stop offset="${f(o)}" stop-color="${c}"/>`).join('')}</linearGradient>`; }
  // The coloured sheet behind every foil area. Bigger than the card, so it can slide as the card tilts.
  function paint(h, P, W, H) {
    const s = foilStops(h, P), L = 230 * h.scale, a = h.angle, X = -.4 * W, Y = -.4 * H, w = 1.8 * W, hh = 1.8 * H, all = c => `<rect x="${f(X)}" y="${f(Y)}" width="${f(w)}" height="${f(hh)}" fill="${c}"/>`;
    if (h.style === 'rings') { const n = s.length; return `<radialGradient id="~fp" gradientUnits="userSpaceOnUse" spreadMethod="repeat" cx="${W * .5}" cy="${H * .36}" r="${f(L)}">${[...s, s[0]].map((c, i) => `<stop offset="${f(i / n)}" stop-color="${c}"/>`).join('')}</radialGradient>` + all('url(#~fp)'); }
    if (h.style === 'sweep') { const n = 120, R = Math.hypot(w, hh), k = Math.max(1, Math.round(3 / h.scale)); let o = ''; for (let i = 0; i < n; i++) { const b = i / n * TAU + a * Math.PI / 180, e = b + TAU / n + .012; o += `<path d="M${W / 2} ${f(H * .4)}L${f(W / 2 + R * Math.cos(b))} ${f(H * .4 + R * Math.sin(b))}L${f(W / 2 + R * Math.cos(e))} ${f(H * .4 + R * Math.sin(e))}Z" fill="${lerpStops(s, i / n * k)}"/>`; } return o; }
    if (h.style === 'plaid') return grad('~fp', s, L, a) + grad('~fq', s.slice().reverse(), L * .7, a + 90) + all('url(#~fp)') + `<g opacity=".5">${all('url(#~fq)')}</g>`;
    if (h.style === 'liquid') { const R = rng(h.seed * 31 + 5); let d = '', o = all(s[0]); for (let i = 0; i < 26; i++) { const r = (70 + R() * 130) * h.scale, c = s[i % s.length]; d += `<radialGradient id="~l${i}"><stop offset="0" stop-color="${c}"/><stop offset=".5" stop-color="${c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`; o += `<ellipse cx="${f(X + R() * w)}" cy="${f(Y + R() * hh)}" rx="${f(r * (1 + R()))}" ry="${f(r)}" fill="url(#~l${i})"/>`; } return `<defs>${d}</defs>` + o; }
    return grad('~fp', s, L, a, h.style === 'prism') + all('url(#~fp)');
  }
  const bars = (W, H) => { const s = `<linearGradient id="~br" gradientUnits="userSpaceOnUse" spreadMethod="repeat" x1="0" y1="0" x2="118" y2="-74">${[[0, 0], [.3, 0], [.36, .75], [.4, 0], [.62, 0], [.66, .4], [.69, 0], [1, 0]].map(([o, a]) => `<stop offset="${o}" stop-color="#fff" stop-opacity="${a}"/>`).join('')}</linearGradient>`; return s + `<rect x="${f(-.4 * W)}" y="${f(-.4 * H)}" width="${f(1.8 * W)}" height="${f(1.8 * H)}" fill="url(#~br)"/>`; };

  // Rays fanning out from behind the photo. A square sheet centred on x, y that turns with the tilt.
  function rays(h, P, W, H, x, y) {
    const s = foilStops(h, P), S = Math.ceil(Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y))), n = h.rayN, R = rng(h.seed * 53 + 11); let d = '', o = '';
    s.forEach((c, i) => { d += `<radialGradient id="~y${i}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${S}"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="${mix(c, '#ffffff', .35)}"/><stop offset="1" stop-color="${c}" stop-opacity=".75"/></radialGradient>`; });
    for (let i = 0; i < n; i++) { const a = (i + R() * .5) / n * TAU, w = TAU / n * (.2 + R() * .34), q = S * 1.3, p = (b, e) => `M0 0L${f(q * Math.cos(b))} ${f(q * Math.sin(b))}L${f(q * Math.cos(e))} ${f(q * Math.sin(e))}Z`; o += `<path d="${p(a, a + w)}" fill="url(#~y${i % s.length})" fill-opacity=".5"/><path d="${p(a + w * .22, a + w * .78)}" fill="url(#~y${i % s.length})"/>`; }
    return { x, y, S, s: `<defs>${d}<clipPath id="~yc"><path d="M${-S} ${-S}H${S}V${S}H${-S}Z"/></clipPath></defs><g clip-path="url(#~yc)">${o}</g>` };
  }

  /* ---------- emblems and small marks: all original, none are real badges ---------- */
  function emblem(k, x, y, r, c, c2 = 'none') {
    const L = (d, w = .1) => st(d, c, r * w, ' stroke-linecap="round" stroke-linejoin="round"');
    if (k === 'wheel') { let d = ''; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = a + .34; d += `M${f(x + r * .2 * Math.cos(a))} ${f(y + r * .2 * Math.sin(a))}L${f(x + r * .7 * Math.cos(a - .1))} ${f(y + r * .7 * Math.sin(a - .1))}A${f(r * .7)} ${f(r * .7)} 0 0 1 ${f(x + r * .7 * Math.cos(b))} ${f(y + r * .7 * Math.sin(b))}Z`; } return L(circ(x, y, r * .94), .12) + L(circ(x, y, r * .76), .05) + fl(d, c) + L(circ(x, y, r * .16), .06); }
    if (k === 'steer') return L(circ(x, y, r * .9), .17) + fl(`M${f(x - r * .84)} ${f(y - r * .14)}Q${x} ${f(y - r * .34)} ${f(x + r * .84)} ${f(y - r * .14)}L${f(x + r * .8)} ${f(y + r * .1)}Q${f(x + r * .3)} ${f(y + r * .04)} ${f(x + r * .13)} ${f(y + r * .86)}H${f(x - r * .13)}Q${f(x - r * .3)} ${f(y + r * .04)} ${f(x - r * .8)} ${f(y + r * .1)}Z`, c) + fl(circ(x, y - r * .02, r * .17), c2 === 'none' ? '#0006' : c2);
    if (k === 'flag') { const g = r * .3; let d = ''; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) { const q = z => Math.sin(z * 1.1) * r * .08; d += `M${f(x - r * .62 + i * g)} ${f(y - r * .8 + j * g + q(i))}h${f(g)}v${f(g)}h${f(-g)}z`; } return fl(d, c) + L(`M${f(x - r * .66)} ${f(y - r * .9)}V${f(y + r * .95)}`, .09) + L(`M${f(x - r * .62)} ${f(y - r * .8)}h${f(g * 5)}v${f(g * 4)}h${f(-g * 5)}`, .04); }
    if (k === 'gauge') { let d = ''; for (let i = 0; i <= 10; i++) { const a = (150 + i * 24) * Math.PI / 180; d += `M${f(x + r * .66 * Math.cos(a))} ${f(y + r * .66 * Math.sin(a))}L${f(x + r * .8 * Math.cos(a))} ${f(y + r * .8 * Math.sin(a))}`; } return L(circ(x, y, r * .94), .09) + L(d, .06) + L(`M${x} ${y}L${f(x + r * .44)} ${f(y - r * .4)}`, .09) + fl(circ(x, y, r * .13), c); }
    if (k === 'bolt') return fl(poly([[x + r * .2, y - r], [x - r * .56, y + r * .14], [x - r * .06, y + r * .14], [x - r * .22, y + r], [x + r * .58, y - r * .2], [x + r * .06, y - r * .2]], 1), c);
    if (k === 'star') return fl(poly(starPts(x, y, r), 1), c);
    if (k === 'q') return L(`M${f(x - r * .42)} ${f(y - r * .36)}C${f(x - r * .42)} ${f(y - r * 1.02)} ${f(x + r * .5)} ${f(y - r * 1.02)} ${f(x + r * .46)} ${f(y - r * .32)}C${f(x + r * .44)} ${f(y + r * .04)} ${x} ${f(y - r * .02)} ${x} ${f(y + r * .36)}`, .24) + fl(circ(x, y + r * .8, r * .16), c);
    if (k === 'road') return fl(poly([[x - r * .22, y - r * .8], [x + r * .22, y - r * .8], [x + r * .9, y + r * .85], [x - r * .9, y + r * .85]], 1), c) + st(`M${x} ${f(y - r * .7)}V${f(y + r * .85)}`, c2 === 'none' ? '#0008' : c2, r * .1, ` stroke-dasharray="${f(r * .24)} ${f(r * .16)}"`);
    return '';
  }
  const ICON = { // 16 x 16 line icons
    power: 'M9 1.5L3.5 9H7.5L6.5 14.5L12.5 6.5H8.5Z', top: 'M2 11.5A6.3 6.3 0 1 1 14 11.5M8 10L11 5.6M4 11.5H4.1M12 11.5H12.1', zs: 'M8 4.2A5 5 0 1 0 8 14.2A5 5 0 1 0 8 4.2M8 4.2V2M6.4 1.6H9.6M8 9.2L10 7', weight: 'M4.6 6H11.4L13.4 14H2.6ZM8 6A2 2 0 1 0 8 2A2 2 0 1 0 8 6', torque: 'M12.8 6A5.4 5.4 0 1 0 13.2 9.6M13.4 2.6V6.2H9.8', engine: 'M4 5H11V7H13V12H9L7.5 13.5H4V11H2V7H4ZM5.5 2.8H9.5M7.5 2.8V5', cyl: 'M4 2.5H12V7.5H4ZM4 4.2H12M8 7.5V11M8 14A1.6 1.6 0 1 0 8 10.8A1.6 1.6 0 1 0 8 14',
    drive: 'M3 2.5V5.5M13 2.5V5.5M3 4H13M8 4V12M3 10.5V13.5M13 10.5V13.5M3 12H13', gear: 'M3 3V13M8 3V13M13 3V8H3', length: 'M1.5 6V12M14.5 6V12M1.5 9H14.5M4 7L1.8 9L4 11M12 7L14.2 9L12 11', made: 'M2 13.5V7L6 9.5V7L10 9.5V3H13.5V13.5Z', price: 'M2.5 8.5L8.5 2.5H13.5V7.5L7.5 13.5ZM11 5H11.1', design: 'M3 13L4 10L11 3L13 5L6 12ZM9.6 4.4L11.6 6.4', seats: 'M5 2.5L6 9H11.5M6 9L5.6 13.5M11 9V13.5', eco: 'M8 2Q13 8 12 10.6A4.2 4.2 0 0 1 4 10.6Q3 8 8 2', score: 'M8 14A6 6 0 1 0 8 2A6 6 0 1 0 8 14M6.2 6.4Q6.4 4.8 8 4.8T9.8 6.4Q9.8 7.6 8 8.4V9M8 11.2H8.1' };
  const rareMark = (k, x, y, s, c) => { const r = s / 2; return k === 'prism' ? fl(poly(starPts(x, y, r * 1.3, 4, .3), 1) + poly(starPts(x, y, r * .9, 4, .42, -45), 1), c) : k === 'star' ? fl(poly(starPts(x, y, r * 1.15), 1), c) : k === 'dot' ? fl(circ(x, y, r * .9), c) : k === 'hex' ? fl(poly(ngon(x, y, r, 6), 1), c) : k === 'bolt' ? emblem('bolt', x, y, r * 1.2, c) : k === 'wheel' ? emblem('wheel', x, y, r * 1.1, c) : k === 'piston' ? fl(`M${f(x - r * .45)} ${f(y - r)}h${f(r * .9)}v${f(r * 2)}h${f(-r * .9)}z`, c) : k === 'flag' ? fl(poly([[x - r * .7, y - r], [x + r * .9, y - r * .3], [x - r * .7, y + r * .3]], 1) + `M${f(x - r * .9)} ${f(y - r)}h${f(r * .22)}v${f(r * 2)}h${f(-r * .22)}z`, c) : fl(poly(ngon(x, y, r, 4), 1), c); };

  /* ---------- stats helpers ---------- */
  const numv = s => { const m = /-?[\d,]*\.?\d+/.exec(String(s)); return m ? parseFloat(m[0].replace(/,/g, '')) : NaN; };
  function unit(id, v, S) {
    const n = numv(v); if (!isFinite(n)) return v; const g = (x, u) => Math.round(x).toLocaleString('en-US') + ' ' + u;
    if (id === 'power' && /hp|kw|ps/i.test(v)) { const hp = /kw/i.test(v) ? n * 1.34102 : /ps/i.test(v) ? n * .98632 : n; const u = /kw/i.test(v) ? 'kW' : /ps/i.test(v) ? 'PS' : 'hp'; return u === S.up ? v : g(S.up === 'kW' ? hp / 1.34102 : S.up === 'PS' ? hp / .98632 : hp, S.up); }
    if (id === 'top' && /mph|km/i.test(v)) { const m = /km/i.test(v) ? n / 1.609344 : n; return (/km/i.test(v) ? 'km/h' : 'mph') === S.us ? v : g(S.us === 'mph' ? m : m * 1.609344, S.us); }
    if (id === 'weight' && /kg|lb/i.test(v)) { const k = /lb/i.test(v) ? n * .45359237 : n; return (/lb/i.test(v) ? 'lb' : 'kg') === S.uw ? v : g(S.uw === 'kg' ? k : k / .45359237, S.uw); }
    return v;
  }
  function pct(id, v) { const n = numv(v); if (!isFinite(n) || !n) return 0; const hp = /kw/i.test(v) ? n * 1.341 : n, m = /km\/h/i.test(v) ? n / 1.609 : n, k = /lb/i.test(v) ? n * .4536 : n; const q = { power: hp / 1300, top: m / 280, zs: (11 - n) / 9, weight: (3000 - k) / 2600, torque: n / 1200, engine: (n > 60 ? n / 1000 : n) / 8, cyl: n / 16, gear: n / 10, seats: n / 9, score: n / 10, price: Math.log10(n) / 8, made: Math.log10(n) / 7, length: (n > 100 ? n / 1000 : n) / 6 }[id]; return q === undefined ? 0 : Math.max(.06, Math.min(1, q)); }

  /* ---------- photo filters, as one colour matrix so every viewer gets the same result ---------- */
  function matrix(p, P) {
    let M = [1, 0, 0, 0, 1, 0, 0, 0, 1], o = [0, 0, 0];
    const mul = (A, b = [0, 0, 0]) => { const R = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R.push(A[i * 3] * M[j] + A[i * 3 + 1] * M[3 + j] + A[i * 3 + 2] * M[6 + j]); o = [0, 1, 2].map(i => A[i * 3] * o[0] + A[i * 3 + 1] * o[1] + A[i * 3 + 2] * o[2] + b[i]); M = R; };
    const sat = s => mul([.213 + .787 * s, .715 - .715 * s, .072 - .072 * s, .213 - .213 * s, .715 + .285 * s, .072 - .072 * s, .213 - .213 * s, .715 - .715 * s, .072 + .928 * s]);
    const sc = (r, g, b, k = [0, 0, 0]) => mul([r, 0, 0, 0, g, 0, 0, 0, b], k);
    if (p.look === 'mono') sat(0); if (p.look === 'sepia') { sat(0); sc(1.08, .92, .7, [.04, .02, 0]); } if (p.look === 'cool') sc(.88, 1, 1.16); if (p.look === 'warm') sc(1.12, 1.01, .84); if (p.look === 'night') { sat(.6); sc(.42, .5, .78); } if (p.look === 'faded') { sat(.6); sc(.78, .76, .72, [.17, .16, .15]); }
    if (p.look === 'duo') { sat(0); const a = hx(mix(P.p, '#000000', .55)).map(v => v / 255), b = hx(mix(P.a, '#ffffff', .6)).map(v => v / 255); mul([b[0] - a[0], 0, 0, 0, b[1] - a[1], 0, 0, 0, b[2] - a[2]], a); }
    if (p.sat !== 100) sat(p.sat / 100); if (p.con !== 100) { const k = p.con / 100; sc(k, k, k, Array(3).fill(.5 - .5 * k)); } if (p.bri !== 100) { const k = p.bri / 100; sc(k, k, k); }
    const id = M.every((v, i) => Math.abs(v - (i % 4 ? 0 : 1)) < 1e-6) && o.every(v => Math.abs(v) < 1e-6);
    return id ? null : [0, 1, 2].map(i => `${f(M[i * 3] )} ${f(M[i * 3 + 1])} ${f(M[i * 3 + 2])} 0 ${(o[i]).toFixed(3)}`).join(' ') + ' 0 0 0 1 0';
  }

  /* ---------- backgrounds ---------- */
  function background(b, C, P, W, H) {
    const c1 = C(b.c1), c2 = C(b.c2), c3 = C(b.c3), t = b.at / 100, k = b.mix / 100, full = x => `<rect width="${W}" height="${H}" fill="${x}"/>`, op = ` fill-opacity="${f(k)}"`, y = H * t;
    let s = full(c1);
    if (b.style === 'fade') s = `<linearGradient id="~b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(c1, c2, k)}"/><stop offset="${f(.4 + t * .6)}" stop-color="${c1}"/></linearGradient>` + full('url(#~b)');
    if (b.style === 'glow') s = `<radialGradient id="~b" gradientUnits="userSpaceOnUse" cx="${W / 2}" cy="${f(y)}" r="${f(H * .72)}"><stop offset="0" stop-color="${mix(c1, c2, k)}"/><stop offset="1" stop-color="${c1}"/></radialGradient>` + full('url(#~b)');
    if (b.style === 'split') s += fl(`M0 0H${W}V${f(y)}H0Z`, c2, op) + fl(`M0 ${f(y)}h${W}v3h${-W}z`, c3, op);
    if (b.style === 'diag') s += fl(`M0 0H${W}V${f(y * .6)}L0 ${f(y * 1.4)}Z`, c2, op) + fl(`M${W} ${f(y * .6 + 5)}L0 ${f(y * 1.4 + 5)}v7L${W} ${f(y * .6 + 12)}Z`, c3, op);
    if (b.style === 'wedge') s += fl(`M0 0H${f(W * .5)}L0 ${f(y * 1.6)}Z`, c2, op) + fl(`M${W} ${H}H${f(W * .4)}L${W} ${f(H - y * 1.4)}Z`, c3, op);
    if (b.style === 'twin') { const x = W * t, w = W * .1; s += fl(`M${f(x)} 0h${f(w)}v${H}h${f(-w)}zM${f(x + w * 1.5)} 0h${f(w)}v${H}h${f(-w)}z`, c2, op) + fl(`M${f(x - 4)} 0h1.5v${H}h-1.5zM${f(x + w * 2.5 + 2.5)} 0h1.5v${H}h-1.5z`, c3, op); }
    if (b.style === 'side') { const x = W * t * .5; s += fl(`M0 0h${f(x)}v${H}h${f(-x)}z`, c2, op) + fl(`M${f(x + 3)} 0h4v${H}h-4zM${f(x + 10)} 0h1.5v${H}h-1.5z`, c3, op); }
    if (b.style === 'sun') { let d = ''; const R = W + H; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, e = a + TAU / 36; d += `M${W / 2} ${f(y)}L${f(W / 2 + R * Math.cos(a))} ${f(y + R * Math.sin(a))}L${f(W / 2 + R * Math.cos(e))} ${f(y + R * Math.sin(e))}Z`; } s += fl(d, c2, op); }
    if (b.style === 'arcs') for (let i = 6; i > 0; i--) s += fl(circ(W, H, i * W * .11 * (1 + t)), i % 2 ? c1 : i % 4 ? c3 : c2, op);
    if (b.style === 'horizon') { let d = ''; for (let i = 0; i < 9; i++) d += `M0 ${f(y + i * i * 3.4 + 2)}H${W}v${f(1 + i * .5)}H0Z`; s += fl(`M0 0H${W}V${f(y)}H0Z`, c2, op) + fl(circ(W / 2, y, W * .24), c3, op) + fl(`M0 ${f(y)}H${W}V${H}H0Z`, c1) + fl(d, c2, op); }
    if (b.style === 'chevron') for (let i = 0; i < 3; i++) { const q = y + i * H * .16; s += fl(`M0 ${f(q)}L${W / 2} ${f(q + W * .3)}L${W} ${f(q)}v${f(H * .08)}L${W / 2} ${f(q + W * .3 + H * .08)}L0 ${f(q + H * .08)}Z`, i === 1 ? c3 : c2, op); }
    if (b.style === 'cross') { const x = W * .32, w = W * .13; s += fl(`M${f(x)} 0h${f(w)}V${H}h${f(-w)}zM0 ${f(y)}h${W}v${f(w)}H0Z`, c2, op) + fl(`M${f(x + w * .32)} 0h${f(w * .36)}V${H}h${f(-w * .36)}zM0 ${f(y + w * .32)}h${W}v${f(w * .36)}H0Z`, c3, op); }
    if (b.style === 'blocks') s += fl(`M0 0h${f(W * .62)}v${f(y)}H0Z`, c2, op) + fl(`M${f(W * .62)} 0H${W}v${f(y * .5)}H${f(W * .62)}Z`, c3, op) + fl(`M${f(W * .8)} ${f(H * .8)}H${W}V${H}H${f(W * .8)}Z`, c2, op) + fl(`M0 ${f(H * .9)}h${f(W * .3)}V${H}H0Z`, c3, op);
    if (b.style === 'steps') for (let i = 0; i < 6; i++) { const q = W * (1 - t) - i * W * .1; s += fl(`M${f(q + H * .3)} 0h${f(W * .05)}L${f(q + W * .05)} ${H}h${f(-W * .05)}Z`, i % 2 ? c3 : c2, ` fill-opacity="${f(k * (1 - i * .14))}"`); }
    if (b.style === 'hills') { for (let i = 0; i < 4; i++) { let d = `M0 ${H}`; for (let x = 0; x <= W; x += 12) d += `L${x} ${f(y + i * H * .13 + 22 * Math.sin(x / 46 + i * 2.1) + 10 * Math.sin(x / 19 + i))}`; s += fl(d + `V${H}Z`, mix(i % 2 ? c3 : c2, c1, i * .22), op); } }
    return s;
  }

  /* ---------- the card ---------- */
  function build(c, A = {}) {
    const W = c.card.w, H = c.card.h, full = c.layout.mode === 'full', side = c.layout.mode === 'side';
    const base = { p: c.colors.p, s: c.colors.s, a: c.colors.a };
    const tint = { $p: base.p, $s: base.s, $a: base.a, $pd: mix(base.p, '#000000', isDark(base.p) ? .4 : .62), $pl: mix(base.p, '#ffffff', .5), $sd: mix(base.s, '#000000', .3), $sl: mix(base.s, '#ffffff', .5), $ad: mix(base.a, '#000000', .45), $al: mix(base.a, '#ffffff', isDark(base.a) ? .62 : .4), ...FIXED };
    const C0 = v => tint[v] || v;
    // What the text sits on, used to choose readable ink
    const blend0 = { glow: .3, fade: .3, sun: .3, arcs: .3, blocks: .3 }[c.bg.style] || 0;
    const on0 = c.holo.on; const ground = !full && blend0 ? mix(C0(c.bg.c1), C0(c.bg.c2), blend0 * c.bg.mix / 100) : full ? mix(C0(c.bg.c1), '#000000', isDark(C0(c.bg.c1)) ? .3 : 0) : C0(c.bg.c1), dark = isDark(ground);
    tint.$ink = c.colors.ink === 'auto' ? (dark ? LIGHT : DARK) : C0(c.colors.ink);
    const lifted = dark ? mix(ground, '#ffffff', on0 ? c.holo.body / 100 * .1 : .05) : mix(ground, '#000000', .1);
    const need = (list, bg, min, fb) => list.find(x => cr(x, bg) >= min) || fb;
    const toward = dark ? '#ffffff' : '#000000';
    tint.$ink2 = c.colors.ink2 === 'auto' ? need([base.a, base.p, mix(base.a, toward, .35), mix(base.p, toward, .4), mix(base.a, toward, .6), mix(base.p, toward, .65), mix(base.p, toward, .8)], lifted, 5.4, tint.$ink) : C0(c.colors.ink2);
    const C = v => tint[v] || (/^#/.test(v) ? v : '#888888');
    const P = { ...base, C };
    const h = c.holo, on = h.on, S = c.card;
    const out = poly(FP.outline(S.shape, W, H, S.r, 0), 1);
    const pad = S.pad, box = [pad, pad, W - 2 * pad, H - 2 * pad];

    /* sizes of each part */
    const showStat = c.stats.items.filter(i => i[3]), cols = Math.min(c.stats.cols, Math.max(1, showStat.length)), rows = Math.ceil(showStat.length / cols);
    const colX = side ? pad + (W - 2 * pad) * c.layout.split / 100 + 10 : pad, colW = side ? W - pad - colX : W - 2 * pad;
    const quoteX = c.quote.mark === 'none' ? 0 : c.quote.mark === 'bar' ? 9 : 20;
    const q = wrap(c.quote.text, c.quote.font, 0, colW - quoteX - 2, c.quote.size, side ? 8 : 5);
    const hts = {
      head: Math.max(c.name.size * 1.1, 30), photo: c.photo.h, title: c.title.on ? c.title.size * 1.3 : 0, sub: c.title.sub || (c.rare.on && c.rare.at === 'sub') ? Math.max(c.title.subS * 1.3, c.rare.on && c.rare.at === 'sub' ? c.rare.size + 2 : 0) : 0,
      quote: c.quote.on && c.quote.text ? q.L.length * q.z * 1.34 + (c.quote.mark === 'key' ? q.z * 1.3 : 0) : 0, time: c.time.on && c.time.items.length ? c.time.size * 3.5 + 2 : 0,
      stats: c.stats.on && rows ? rows * c.stats.rh + (rows - 1) * c.stats.gap : 0, foot: c.foot.on ? c.foot.size * 1.35 + (c.foot.code !== 'none' ? 8 : 0) : 0 };
    const info = new Set(['quote', 'time', 'stats']);
    let flow = c.layout.order.filter(k => hts[k] > 0); const outOf = full || side ? ['photo'] : []; flow = flow.filter(k => !outOf.includes(k));
    const gap = S.gap, rect = {}; let k = 1;
    const padOf = (a, b) => (info.has(a) !== info.has(b) ? 5 : 0); // room for the panel edge
    const sum = () => flow.reduce((t, x, i) => t + hts[x] + (i ? gap + padOf(flow[i - 1], x) : 0), 0);
    let over = sum() - box[3];
    if (over > 0 && hts.photo && flow.includes('photo')) { const cutBy = Math.min(over, Math.max(0, hts.photo - 80)); hts.photo -= cutBy; over = sum() - box[3]; }
    if (over > 0) k = Math.max(.45, (box[3] - (flow.includes('photo') ? hts.photo : 0)) / (sum() - (flow.includes('photo') ? hts.photo : 0)));
    let spare = Math.max(0, box[3] - sum()), extra = 0;
    if (k === 1 && spare > 0 && !full) { if (c.layout.spare === 'photo' && flow.includes('photo')) hts.photo += spare; else if (c.layout.spare === 'gaps' && flow.length > 1) extra = spare / (flow.length - 1); }
    let y = pad;
    if (full) { // name at the top, everything else at the bottom
      const top = flow[0] === 'head' ? ['head'] : [], bot = flow.filter(x => !top.includes(x)); if (top.length) rect.head = [colX, pad, colW, hts.head];
      let t = bot.reduce((s, x, i) => s + hts[x] + (i ? gap + padOf(bot[i - 1], x) : 0), 0); const lim = H - 2 * pad - (top.length ? hts.head + gap : 0); k = Math.min(1, lim * .8 / t); y = H - pad - t * k;
      bot.forEach((x, i) => { if (i) y += (gap + padOf(bot[i - 1], x)) * k; rect[x] = [colX, y, colW, hts[x] * k]; y += hts[x] * k; });
      rect.photo = [c.photo.bleed > 0 ? Math.max(0, 9 - c.photo.bleed) : 9, 0, 0, 0]; const z = rect.photo[0]; rect.photo = [z, z, W - 2 * z, H - 2 * z];
    } else {
      flow.forEach((x, i) => { const z = x === 'photo' ? 1 : k; if (i) y += (gap + padOf(flow[i - 1], x)) * k + extra; rect[x] = [colX, y, colW, hts[x] * z]; y += hts[x] * z; });
      if (flow.includes('foot') && flow[flow.length - 1] === 'foot') rect.foot[1] = H - pad - rect.foot[3];
      if (side) rect.photo = [pad, pad, (W - 2 * pad) * c.layout.split / 100, H - 2 * pad];
      if (rect.photo) { const b = c.photo.bleed; rect.photo = [rect.photo[0] - b, rect.photo[1], rect.photo[2] + (side ? b : 2 * b), rect.photo[3]]; }
    }
    const zoomed = (x, fn) => { const r = rect[x]; if (!r) return ''; if (k === 1) return fn(r); return `<g transform="translate(${f(r[0])} ${f(r[1])}) scale(${f(k)})">${fn([0, 0, r[2] / k, r[3] / k])}</g>`; };

    // Two-tone backgrounds can put the name on the second colour
    const headOn = rect.head && !full && (c.bg.style === 'split' ? H * c.bg.at / 100 > rect.head[1] + rect.head[3] * .6 : c.bg.style === 'diag' ? H * c.bg.at / 100 * .7 > rect.head[1] + rect.head[3] * .6 : false), hGround = headOn ? mix(ground, C0(c.bg.c2), c.bg.mix / 100) : ground, hInk = isDark(hGround) ? LIGHT : DARK, hTo = isDark(hGround) ? '#ffffff' : '#000000';
    const card = { W, H, r: S.r, shape: S.shape, win: c.photo.shape, winR: c.photo.r, photo: rect.photo || [pad, pad, W - 2 * pad, 100], head: rect.head || [pad, pad, 200, 34] };
    const L = [], add = (id, s, x) => { if (s) L.push({ id, t: 'art', s, ...x }); };
    const box0 = [0, 0, W, H];
    const TX = (id, o, key) => id && o > 0 ? `<g opacity="${f(o / 100)}">${AGP.draw(id, { ...key }, key.box || box0)}</g>` : '';
    const rest = h.rest / 100, foil = (id, mask, amt, x = {}) => { if (on && mask && amt > 0) L.push({ id, t: 'foil', mask, amt: amt / 100, rest, blend: h.blend, bars: h.bars / 100, hot: h.hot / 100, rate: 1, ...(x.group && h.still ? { still: h.still / 100 } : {}), ...x }); };
    const two = h.c2 !== 'none' ? { p2: 1 } : {}, tintOf = (v, v2, i) => { const z = i && v2 !== 'foil' ? v2 : v; return z === 'foil' ? {} : { tint: C(z) }; };
    // Which tilt each part of a pattern answers to
    const GRP = { facet: [1, 2, 3, 4], weave: [5, 6], forged: [1, 2, 3, 4] };

    /* background */
    let bg = background(c.bg, C, P, W, H);
    if (c.bg.flag) bg += `<svg x="0" y="0" width="${W}" height="${H}" viewBox="0 0 30 20" preserveAspectRatio="none" opacity="${f(c.bg.flag / 100)}">${FLAGS[c.badge.cc].s}</svg>`;
    bg += TX(c.bg.tex, c.bg.texO, { scale: c.bg.texS, angle: c.bg.texA, weight: c.bg.texW, color: C(c.bg.texC), seed: c.bg.seed, key: 'x1' }) + TX(c.bg.tex2, c.bg.tex2O, { scale: c.bg.tex2S, angle: c.bg.tex2A, color: C(c.bg.tex2C), seed: c.bg.seed + 1, key: 'x2' });
    if (c.bg.vig) bg += `<radialGradient id="~v" gradientUnits="userSpaceOnUse" cx="${W / 2}" cy="${H / 2}" r="${f(Math.hypot(W, H) / 2)}"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${f(c.bg.vig / 100 * .75)}"/></radialGradient><rect width="${W}" height="${H}" fill="url(#~v)"/>`;
    add('bg', bg);
    const winP = rect.photo ? poly(FP.win(c.photo.shape, rect.photo, c.photo.r, 0), 1) : '';

    /* body foil: two patterns over a light plain foil, fading out behind the words */
    const textRects = [...flow].filter(x => x !== 'photo' && rect[x]).map(x => rect[x]);
    const fadeMask = `<mask id="~fm" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>${h.fade ? textRects.map(([x, yy, w, hh]) => [6, 3, 0].map(q => `<rect x="${f(x - q - 2)}" y="${f(yy - q)}" width="${f(w + 2 * q + 4)}" height="${f(hh + 2 * q)}" rx="${q + 3}" fill="#000" fill-opacity="${f(1 - (1 - h.fade / 100) ** (1 / 3))}"/>`).join('')).join('') : ''}${winP && !full ? fl(winP, '#000') : ''}</mask>`;
    const pat = (id, key, s, a, w, o, seed) => { if (!id || !o) return null; const g = AGP.draw(id, { scale: s, angle: a, weight: w, color: '#fff', seed, groups: !!GRP[AGP.LIST[id].kind], key }, box0); return Array.isArray(g) ? g.map(z => `<g opacity="${f(o / 100)}">${z}</g>`) : [`<g opacity="${f(o / 100)}">${g}</g>`]; };
    const inFade = s => fadeMask + `<g mask="url(#~fm)">${s}</g>`;
    let RAYS = '';
    if (on && h.body) {
      if (h.fill) foil('bfill', inFade(`<rect width="${W}" height="${H}" fill="#fff" fill-opacity="${f(h.fill / 100)}"/>`), h.body, { rate: .7 });
      for (const [n, id, s, a, w, o, rate, t1, t2] of [[1, h.p1, h.p1S, h.p1A, h.p1W, h.p1O, 1, h.p1T, h.p1T2], [2, h.p2, h.p2S, h.p2A, h.p2W, h.p2O, -.8, h.p2T, h.p2T2]]) { const g = pat(id, 'm' + n, s, a, w, o, h.seed + n); if (g) g.forEach((z, i) => foil('b' + n + (g.length > 1 ? 'g' + i : ''), inFade(z), h.body, { rate, group: g.length > 1 ? GRP[AGP.LIST[id].kind][i] : 0, bars: n === 1 ? h.bars / 100 : 0, ...(n === 2 ? two : {}), ...tintOf(t1, t2, g.length === 2 && i) })); }
      if (h.et && h.etO) { const e = c2 => AGP.draw(h.et, { scale: h.etS, angle: 0, weight: .8, color: c2, seed: h.seed + 5, key: c2 === '#000' ? 'et1' : 'et2' }, box0); add('etch', inFade(`<g opacity="${f(h.etO / 100)}"><g transform="translate(.7 .8)" opacity=".75">${e('#000')}</g><g opacity=".8">${e('#fff')}</g></g>`)); }
      if (h.ray) { const q = rect.photo, r = rays(h, base, W, H, q ? q[0] + q[2] / 2 : W / 2, q ? q[1] + q[3] / 2 : H * .4); foil('rays', inFade(`<rect width="${W}" height="${H}" fill="#fff"/>`), h.ray, { rays: { x: r.x, y: r.y, S: r.S }, turn: h.raySp / 100, bars: 0, hot: 0 }); RAYS = r.s; }
    }

    /* photo */
    const ph = A.photo; let img = null;
    if (rect.photo) {
      const [x, yy, w, hh] = rect.photo, p = c.photo, mtx = matrix(p, base);
      const filt = mtx ? `<filter id="~pf" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix type="matrix" values="${mtx}"/></filter>` : '';
      let s = `<clipPath id="~pc"><path d="${winP}"/></clipPath>`;
      s += filt + `<g clip-path="url(#~pc)"><rect x="${f(x)}" y="${f(yy)}" width="${f(w)}" height="${f(hh)}" fill="${mix(ground, '#808080', .4)}"/>`;
      if (ph) {
        const z = Math.max(w / ph.w, hh / ph.h) * p.zoom, iw = ph.w * z, ih = ph.h * z, ix = x + (w - iw) * p.x / 100, iy = yy + (hh - ih) * p.y / 100;
        img = { ix, iy, iw, ih, z, mir: p.flip ? `translate(${f(2 * ix + iw)} 0) scale(-1 1)` : '' };
        const moved = ph.cut && c.car.on && (c.car.size !== 100 || c.car.dx || c.car.dy), href = moved && ph.plate ? ph.plate : ph.href;
        s += `<g${img.mir ? ` transform="${img.mir}"` : ''}><image href="${esc(href)}" x="${f(ix)}" y="${f(iy)}" width="${f(iw)}" height="${f(ih)}" preserveAspectRatio="none"${mtx ? ' filter="url(#~pf)"' : ''}/></g>`;
      } else s += emblem('road', x + w / 2, yy + hh / 2, 34, mix(ground, tint.$ink, .4));
      if (p.tint) s += `<rect x="${f(x)}" y="${f(yy)}" width="${f(w)}" height="${f(hh)}" fill="${C(p.tintC)}" fill-opacity="${f(p.tint / 100)}" style="mix-blend-mode:color"/>`;
      if (p.tex) s += TX(p.tex, p.texO, { scale: p.texS, color: '#000', key: 'pt', box: rect.photo });
      if (p.vig) s += `<radialGradient id="~pv" cx=".5" cy=".5" r=".72"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${f(p.vig / 100)}"/></radialGradient><rect x="${f(x)}" y="${f(yy)}" width="${f(w)}" height="${f(hh)}" fill="url(#~pv)"/>`;
      add('photo', s + '</g>', { live: 1 });
      if (on && h.photo) {
        // With a cutout the car is drawn again on top, so foil never covers it. Without one, the middle stays clear.
        const cl = `<clipPath id="~pc"><path d="${winP}"/></clipPath>`, clear = ph && ph.cut && c.car.on ? '' : `<radialGradient id="~pm" cx=".5" cy=".56" r=".5" gradientTransform="translate(-.06 -.06) scale(1.12)"><stop offset=".62" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient><mask id="~pk" maskUnits="userSpaceOnUse" x="${f(x)}" y="${f(yy)}" width="${f(w)}" height="${f(hh)}"><rect x="${f(x)}" y="${f(yy)}" width="${f(w)}" height="${f(hh)}" fill="url(#~pm)"/></mask>`;
        const wr = z => cl + clear + `<g clip-path="url(#~pc)"><g${clear ? ' mask="url(#~pk)"' : ''}>${z}</g></g>`;
        foil('pfill', wr(`<rect x="${f(x)}" y="${f(yy)}" width="${f(w)}" height="${f(hh)}" fill="#fff" fill-opacity=".5"/>`), h.photo, { blend: 'color-dodge', dim: .5 });
        if (h.p3) { const kd = AGP.LIST[h.p3].kind, fc = !!GRP[kd], g = AGP.draw(h.p3, { scale: h.p3S, angle: h.p3A, weight: 1, color: '#fff', seed: h.seed + 3, groups: fc, key: 'm3' }, rect.photo); (kd === 'weave' ? g : fc ? [g[0] + g[2], g[1] + g[3]] : [g]).forEach((z, i) => foil('p3' + (fc ? 'g' + i : ''), wr(h.p3O < 100 ? `<g opacity="${f(h.p3O / 100)}">${z}</g>` : z), h.photo, { blend: 'color-dodge', dim: .62, group: kd === 'facet' ? i + 1 : fc ? i + 5 : 0, rate: -.7, bars: 0, ...(i ? two : {}), ...tintOf(h.p3T, h.p3T2, kd === 'weave' && i) })); }
      }
      if (full && c.layout.scrim) { const kk = c.layout.scrim / 100, ty = rect[flow.find(z => z !== 'head')]?.[1] ?? H * .6; const id = '~sc'; add('scrim', `<clipPath id="~pc"><path d="${winP}"/></clipPath><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}"><stop offset="0" stop-color="${ground}" stop-opacity="${f(rect.head ? kk * .9 : 0)}"/><stop offset="${f((pad + hts.head * .6) / H)}" stop-color="${ground}" stop-opacity="${f(rect.head ? kk * .7 : 0)}"/><stop offset="${f((pad + hts.head * 2) / H)}" stop-color="${ground}" stop-opacity="0"/><stop offset="${f(Math.max(.05, ty / H - .13))}" stop-color="${ground}" stop-opacity="0"/><stop offset="${f(Math.min(.98, ty / H + .015))}" stop-color="${ground}" stop-opacity="${f(kk)}"/><stop offset="1" stop-color="${ground}" stop-opacity="${f(Math.min(1, kk * 1.08))}"/></linearGradient><rect clip-path="url(#~pc)" width="${W}" height="${H}" fill="url(#${id})"/>`); }
    }

    /* panel and boxes */
    let pn = '', pm = ''; const runs = []; flow.forEach((x, i) => { if (!info.has(x)) return; const last = runs[runs.length - 1]; if (last && flow[i - 1] === last[last.length - 1]) last.push(x); else runs.push([x]); });
    for (const r of runs) { const a = rect[r[0]], b = rect[r[r.length - 1]], z = [a[0] - 6, a[1] - 5, a[2] + 12, b[1] + b[3] - a[1] + 10], d = poly(FP.outline('round', z[2], z[3], Math.min(c.panel.r, z[3] / 2), 0).map(([u, v]) => [u + z[0], v + z[1]]), 1);
      pn += fl(d, C(c.panel.bg), ` fill-opacity="${f(c.panel.op / 100)}"`); if (c.panel.tex) pn += `<clipPath id="~pp${runs.indexOf(r)}"><path d="${d}"/></clipPath><g clip-path="url(#~pp${runs.indexOf(r)})">${TX(c.panel.tex, c.panel.texO, { color: C(c.panel.lineC), key: 'pp', box: z })}</g>`;
      if (c.panel.line) { pn += st(d, C(c.panel.lineC), c.panel.line, ' stroke-opacity=".7"'); pm += st(d, '#fff', c.panel.line + .6); } }

    /* words */
    let X = '', NF = ''; const ink = tint.$ink, ink2 = tint.$ink2;
    const chip = c.badge, chT = chip.on ? chip.text : '';
    if (rect.head) { const zz = zoomed('head', ([x, yy, w, hh]) => {
      let s = '', cw = 0; const mid = yy + hh / 2;
      if (chT) {
        const f0 = chip.size, tw0 = tw(chT.toUpperCase(), chip.font, 1, f0, .08), bw = Math.min(w * .5, tw0 + 14), sz = fit(chT.toUpperCase(), chip.font, 1, bw - 12, f0, 5, .08), bh = f0 * 1.9, bx = x + w - bw, by = mid - bh / 2; cw += bw;
        const bgc = chip.bg === 'auto' ? need([base.a, base.p, mix(base.a, hTo, .5)], hGround, 2.2, hInk) : C(chip.bg), fgc = chip.fg === 'auto' ? (chip.shape === 'line' || chip.shape === 'text' ? need([base.a, mix(base.a, hTo, .5)], hGround, 4.5, hInk) : cr(LIGHT, bgc) >= cr('#000000', bgc) ? '#ffffff' : '#000000') : C(chip.fg);
        const sh = { rect: () => poly(FP.outline('round', bw, bh, 4, 0).map(([a, b]) => [a + bx, b + by]), 1), pill: () => poly(FP.outline('round', bw, bh, bh / 2, 0).map(([a, b]) => [a + bx, b + by]), 1), slant: () => poly([[bx + 5, by], [bx + bw, by], [bx + bw - 5, by + bh], [bx, by + bh]], 1), tag: () => poly([[bx + bh * .4, by], [bx + bw, by], [bx + bw, by + bh], [bx + bh * .4, by + bh], [bx - 2, mid]], 1), hex: () => poly([[bx + 5, by], [bx + bw - 5, by], [bx + bw, mid], [bx + bw - 5, by + bh], [bx + 5, by + bh], [bx, mid]], 1) }[chip.shape];
        if (sh) { s += fl(sh(), bgc); } else if (chip.shape === 'line') { const d = poly(FP.outline('round', bw, bh, 4, 0).map(([a, b]) => [a + bx, b + by]), 1); s += st(d, bgc, 1.2); }
        s += T(bx + bw / 2, mid + sz * .36, chT.toUpperCase(), { font: chip.font, bold: 1, size: sz, fill: fgc, al: 'c', ls: .08 });
      }
      if (chip.flag) { const fz = chip.fz, fh = chip.fs === 'rect' ? fz * .667 : fz, fx = x + w - cw - (cw ? 6 : 0) - (chip.fs === 'rect' ? fz : fz), fy = mid - fh / 2; cw += fz + 6;
        const d = chip.fs === 'round' ? circ(fx + fz / 2, mid, fz / 2) : chip.fs === 'shield' ? `M${f(fx)} ${f(fy)}h${f(fz)}v${f(fz * .5)}q0 ${f(fz * .35)} ${f(-fz / 2)} ${f(fz * .5)}q${f(-fz / 2)} ${f(-fz * .15)} ${f(-fz / 2)} ${f(-fz * .5)}z` : poly(FP.outline('round', fz, fh, 2, 0).map(([a, b]) => [a + fx, b + fy]), 1);
        const vw = chip.fs === 'rect' ? [fx, fy, fz, fh] : [fx - fz * .25, fy, fz * 1.5, fz];
        s += `<clipPath id="~fg"><path d="${d}"/></clipPath><g clip-path="url(#~fg)"><svg x="${f(vw[0])}" y="${f(vw[1])}" width="${f(vw[2])}" height="${f(vw[3])}" viewBox="0 0 30 20" preserveAspectRatio="none">${FLAGS[chip.cc].s}</svg></g>` + st(d, '#000', .8, ' stroke-opacity=".35"'); }
      const nm = c.name, str = casing(nm.text, nm.case), nw = Math.max(40, w - cw - (cw ? 10 : 0) - Math.abs(nm.slant) * .35 - nm.out), sz = fit(str, nm.font, 1, nw, nm.size, 6, nm.ls / 100), cap = AGFONTS[nm.font].cap || .7;
      const nx = nm.al === 'l' ? x + nm.out / 2 : nm.al === 'c' ? x + nw / 2 : x + nw, ny = mid + sz * cap / 2, plate = c.frame.filter(z => z.on && FP.LIST[z.id].cat === 'Name backings' && z.id !== 'underline').pop();
      const under = plate ? C(plate.c1) : hGround, col = nm.color === 'auto' ? (plate ? (cr(LIGHT, under) >= 3 ? LIGHT : DARK) : on && h.name ? hInk : need([base.p, base.a, mix(base.p, hTo, .4)], hGround, 4.5, hInk)) : C(nm.color);
      const o = { font: nm.font, bold: 1, size: sz, al: nm.al, ls: nm.ls / 100, slant: nm.slant };
      if (nm.sh) s += T(nx + nm.shD * .7, ny + nm.shD, str, { ...o, fill: C(nm.shC), extra: ` fill-opacity="${f(nm.sh / 100)}"` });
      if (nm.out) s += T(nx, ny, str, { ...o, fill: C(nm.outC), extra: ` stroke="${C(nm.outC)}" stroke-width="${f(nm.out * 2)}" stroke-linejoin="round"` });
      s += T(nx, ny, str, { ...o, fill: col });
      if (on && h.name) { const lit = isDark(under); NF = T(nx, ny, str, { ...o, fill: 'url(#~nf)', extra: ` fill-opacity="${f(h.name / 100)}"` }); s += NF; const stp = foilStops(h, base).map(z => { let q2 = mix(z, lit ? '#ffffff' : '#000000', lit ? .42 : .45), n = 0; while (cr(q2, under) < 4.5 && n++ < 8) q2 = mix(q2, lit ? '#ffffff' : '#000000', .2); return q2; }); s = grad('~nf', stp, 150 * Math.max(.4, h.scale), h.angle).replace('<linearGradient', '<linearGradient class="agf"') + s; }
      return s; }); X += zz; }
    const rare = (x, yy, al) => { const r = c.rare, g = r.size * 1.55, n = r.of; let s = '', m = ''; const x0 = al === 'r' ? x - (n - 1) * g - r.size / 2 : x + r.size / 2; for (let i = 0; i < n; i++) { const onn = i < r.n; s += `<g${onn ? '' : ' opacity=".25"'}>${rareMark(r.shape, x0 + i * g, yy, r.size, onn ? C(r.color) : ink)}</g>`; if (onn) m += rareMark(r.shape, x0 + i * g, yy, r.size, '#fff'); } return [s, m]; };
    const put = (id, fn) => { const t = zoomed(id, r => { const [s, m] = fn(r); return s + '\u0001' + (m || ''); }); if (!t) return; const g = /^<g transform="[^"]*">/.exec(t); const i = t.indexOf('\u0001'), wrapIt = z => g && k !== 1 ? g[0] + z + '</g>' : z; const a = t.slice(g && k !== 1 ? g[0].length : 0, i), b = t.slice(i + 1, g && k !== 1 ? -4 : undefined); X += wrapIt(a); if (b) pm += wrapIt(b); };
    put('title', ([x, yy, w, hh]) => { const t = c.title, str = casing(t.text, t.case), ys = t.ys === 'big' ? t.size * 1.35 : t.size * .87, yw = t.ys === 'none' || !t.year ? 0 : tw(t.year, t.font, 1, ys) + (t.ys === 'box' ? 12 : 0), sz = fit(str, t.font, 1, w - yw - (yw ? 9 : 0), t.size, 6), by = yy + hh / 2 + t.size * .36; let s = T(x + 1, by, str, { font: t.font, bold: 1, size: sz, fill: C(t.color) }), m = ''; if (yw) { if (t.ys === 'box') { const bx = poly(FP.outline('round', yw, ys * 1.5, 3, 0).map(([a, b]) => [a + x + w - yw, b + yy + hh / 2 - ys * .75]), 1), yc = C(t.yc); s += fl(bx, yc) + T(x + w - yw / 2, yy + hh / 2 + ys * .36, t.year, { font: t.font, bold: 1, size: ys, al: 'c', fill: cr(LIGHT, yc) > cr('#000000', yc) ? '#fff' : '#000' }); } else s += T(x + w - 1, by, t.year, { font: t.font, bold: 1, size: ys, al: 'r', fill: C(t.yc) }); } return [s, m]; });
    put('sub', ([x, yy, w, hh]) => { const t = c.title, r = c.rare, rw = r.on && r.at === 'sub' ? r.of * r.size * 1.55 + 8 : 0, str = String(t.home).toUpperCase(), sz = fit(str, t.font, 1, w - rw, t.subS, 5.5, .07); const [a, b] = rw ? rare(x + w - 1, yy + hh / 2, 'r') : ['', '']; return [(t.sub ? T(x + 1, yy + hh / 2 + sz * .36, str, { font: t.font, bold: 1, size: sz, fill: ink2, ls: .07 }) : '') + a, b]; });
    put('quote', ([x, yy, w, hh]) => { const Q = c.quote, col = C(Q.color); let s = '', y0 = yy, m = ''; if (Q.mark === 'quote') s += T(x, yy + q.z * 2, '“', { font: 'dm-serif-display', size: q.z * 3, fill: ink2 }); if (Q.mark === 'bar') { const d = `M${x} ${f(yy)}h3v${f(hh)}h-3z`; s += fl(d, ink2); m += fl(d, '#fff'); } if (Q.mark === 'key') { s += T(x, yy + q.z, 'Did you know?', { font: Q.font, bold: 1, size: q.z, fill: ink2 }); y0 += q.z * 1.3; } const ox = Q.mark === 'key' ? 0 : quoteX; q.L.forEach((l, i) => { s += T(Q.al === 'c' ? x + ox + (w - ox) / 2 : x + ox, y0 + q.z * (.98 + i * 1.34), l, { font: Q.font, size: q.z, fill: col, al: Q.al }); }); return [s, m]; });
    put('time', ([x, yy, w, hh]) => { const t = c.time, n = t.items.length, g = w / n, col = C(t.color), z = t.size; let s = '', m = ''; const y1 = yy + 6;
      if (t.style === 'road') { s += fl(`M${f(x)} ${f(yy + 1)}h${f(w)}v10h${f(-w)}z`, '#2b2e32') + st(`M${f(x + 3)} ${y1}h${f(w - 6)}`, '#ffd23f', 1.1, ' stroke-dasharray="8 6"'); } else if (t.style === 'dots' || t.style === 'flags') { const d = `M${f(x + g / 2)} ${f(y1 - .75)}h${f(w - g)}v1.5h${f(g - w)}z`; s += fl(d, col, ' fill-opacity=".5"'); m += fl(d, '#fff', ' fill-opacity=".8"'); } else if (t.style === 'ticks') { let d = `M${f(x)} ${f(yy + 9)}h${f(w)}`; for (let i = 0; i <= 40; i++) d += `M${f(x + i * w / 40)} ${f(yy + 9)}v${i % 5 ? -3 : -6}`; s += st(d, col, .8); m += st(d, '#fff', .9); }
      t.items.forEach(([a, b], i) => { const cx = x + g * (i + .5); if (t.style === 'dots') { s += fl(circ(cx, y1, 4.4), col); m += fl(circ(cx, y1, 4.4), '#fff'); } if (t.style === 'road') s += fl(circ(cx, y1, 5), '#fff') + fl(circ(cx, y1, 3), col); if (t.style === 'flags') { const d = `M${f(cx - 1)} ${f(yy - 1)}h1.4v12h-1.4zM${f(cx + .4)} ${f(yy - 1)}l9 3l-9 3.4z`; s += fl(d, col); m += fl(d, '#fff'); } if (t.style === 'ticks') { const d = poly([[cx - 3.4, yy], [cx + 3.4, yy], [cx, yy + 7]], 1); s += fl(d, col); m += fl(d, '#fff'); } if (t.style === 'boxes') { const d = poly(FP.outline('round', g - 5, hh, 4, 0).map(([u, v]) => [u + cx - g / 2 + 2.5, v + yy]), 1); s += fl(d, ink, ' fill-opacity=".08"') + st(d, col, .8, ' stroke-opacity=".7"'); m += st(d, '#fff', 1); } const up = t.style === 'boxes' ? -4 : 0; s += T(cx, yy + 13 + z * .92 + up, a, { bold: 1, size: fit(a, 'inter', 1, g - 4, z), al: 'c', fill: ink }) + T(cx, yy + 13 + z * 2.05 + up, cut(b, 'inter', 0, g - 6, Math.max(7, fit(b, 'inter', 0, g - 6, z * .95, z * .74))), { size: fit(b, 'inter', 0, g - 6, z * .95, z * .74), al: 'c', fill: ink }); }); return [s, m]; });
    put('stats', ([x, yy, w]) => { const t = c.stats, g = t.gap, bw = (w - g * (cols - 1)) / cols, col = C(t.color), bh = t.rh; let s = '', m = '';
      showStat.forEach(([id, lab, raw], i) => { const cx = x + (i % cols) * (bw + g), cy = yy + Math.floor(i / cols) * (bh + g), v = unit(id, raw, t) || '—', pc = pct(id, raw), lb = String(lab).toUpperCase(), ic = t.icons && ICON[id] ? 1 : 0; const R = (a, b, ww, hh2, r) => poly(FP.outline('round', ww, hh2, Math.min(r, hh2 / 2, ww / 2), 0).map(([p1, p2]) => [p1 + a, p2 + b]), 1); const box2 = R(cx, cy, bw, bh, t.r), bgf = t.bgO ? fl(box2, C(t.bg), ` fill-opacity="${f(t.bgO / 100)}"`) : ''; const icon = (a, b, z) => `<g transform="translate(${f(a)} ${f(b)}) scale(${f(z / 16)})">${st(ICON[id], col, 1.5, ' stroke-linecap="round" stroke-linejoin="round"')}</g>`;
        const lbl = (a, b, ww, al = 'l', z = t.ls) => T(a, b, lb, { font: t.lfont, bold: 1, size: fit(lb, t.lfont, 1, ww, z, 4, .1), fill: col, al, ls: .1 }), val = (a, b, ww, al = 'l', z = t.size) => T(a, b, v, { font: t.font, bold: 1, size: fit(v, t.font, 1, ww, z, 5), fill: ink, al });
        if (t.style === 'boxes') { const il = ic ? 20 : 0; s += bgf + (ic ? icon(cx + 6, cy + bh / 2 - 8.5, 16) : '') + lbl(cx + 8 + il, cy + bh * .16 + t.ls * .8, bw - 14 - il) + val(cx + 8 + il, cy + bh * .82 - (t.bars ? 1.5 : 0), bw - 14 - il); if (t.bars && pc) { const cid = `~sb${i}`; const d = `<clipPath id="${cid}"><path d="${box2}"/></clipPath><path clip-path="url(#${cid})" d="M${f(cx)} ${f(cy + bh - 3)}h${f(bw * pc)}v3h${f(-bw * pc)}z" `; s += d + `fill="${col}"/>`; m += `<path d="M${f(cx + 1)} ${f(cy + bh - 3)}h${f(bw * pc - 1)}v2.6h${f(1 - bw * pc)}z" fill="#fff"/>`; } }
        else if (t.style === 'rows') { const by = cy + bh / 2, vw = Math.min(bw * .5, tw(v, t.font, 1, t.size)), il = ic ? 16 : 0; s += (ic ? icon(cx, by - 7, 13) : '') + lbl(cx + il, by + t.ls * .36, bw - vw - 14 - il) + val(cx + bw, by + t.size * .36, bw * .52, 'r'); const lw = Math.min(bw - vw - 14 - il, tw(lb, t.lfont, 1, t.ls, .1)); s += st(`M${f(cx + il + lw + 5)} ${f(by + 3)}H${f(cx + bw - vw - 5)}`, ink, .8, ' stroke-opacity=".4" stroke-dasharray="1 3" stroke-linecap="round"'); if (t.bars && pc) { const d = `M${f(cx)} ${f(cy + bh - 2)}h${f(bw * pc)}v1.6h${f(-bw * pc)}z`; s += fl(d, col); m += fl(d, '#fff'); } }
        else if (t.style === 'blocks') { const n = 10, bx = cx + 1, ww = (bw - 2) / n; s += lbl(cx + 1, cy + t.ls, bw * .52) + val(cx + bw - 1, cy + t.size * .85, bw * .46, 'r'); for (let j = 0; j < n; j++) { const d = poly([[bx + j * ww + 2, cy + bh * .58], [bx + j * ww + ww, cy + bh * .58], [bx + j * ww + ww - 2, cy + bh * .9], [bx + j * ww, cy + bh * .9]], 1), o = j / n < pc; s += fl(d, o ? col : ink, o ? '' : ' fill-opacity=".14"'); if (o) m += fl(d, '#fff'); } }
        else if (t.style === 'dials') { const r = Math.min(bh * .46, bw * .22), dx = cx + r + 3, dy = cy + bh / 2 + r * .12, A2 = a => [dx + r * Math.cos(a), dy + r * Math.sin(a)], a0 = Math.PI * .8, a1 = a0 + Math.PI * 1.4 * pc, a2 = a0 + Math.PI * 1.4, arcd = (u, vv) => `M${A2(u).map(f).join(' ')}A${f(r)} ${f(r)} 0 ${vv - u > Math.PI ? 1 : 0} 1 ${A2(vv).map(f).join(' ')}`; s += st(arcd(a0, a2), ink, r * .22, ' stroke-opacity=".18"') + (pc ? st(arcd(a0, a1), col, r * .22) + st(`M${f(dx)} ${f(dy)}L${f(dx + r * .7 * Math.cos(a1))} ${f(dy + r * .7 * Math.sin(a1))}`, ink, 1.3, ' stroke-linecap="round"') : '') + fl(circ(dx, dy, r * .14), ink); if (pc) m += st(arcd(a0, a1), '#fff', r * .22); const tx = dx + r + 7; s += lbl(tx, cy + bh * .36, cx + bw - tx) + val(tx, cy + bh * .36 + t.size * 1.02, cx + bw - tx); }
        else if (t.style === 'big') { const z = Math.min(bh * .62, t.size * 1.7); s += val(cx + bw / 2, cy + bh * .62, bw - 4, 'c', z) + lbl(cx + bw / 2, cy + bh * .94, bw - 4, 'c'); if (i % cols) s += st(`M${f(cx - g / 2)} ${f(cy + 4)}V${f(cy + bh - 3)}`, ink, .8, ' stroke-opacity=".25"'); }
        else { if (Math.floor(i / cols) % 2 === 0) s += fl(`M${f(cx)} ${f(cy)}h${f(bw)}v${f(bh)}h${f(-bw)}z`, C(t.bg), ` fill-opacity="${f(t.bgO / 100)}"`); const il = ic ? 17 : 0; s += (ic ? icon(cx + 4, cy + bh / 2 - 6.5, 13) : '') + lbl(cx + 6 + il, cy + bh / 2 + t.ls * .36, bw * .5 - il) + val(cx + bw - 6, cy + bh / 2 + t.size * .36, bw * .44, 'r'); const d = `M${f(cx)} ${f(cy + bh)}h${f(bw)}`; s += st(d, col, .7, ' stroke-opacity=".5"'); m += st(d, '#fff', .7); } }); return [s, m]; });
    put('foot', ([x, yy, w, hh]) => { const t = c.foot, z = t.size, col = C(t.color); let left = [t.set, t.no].filter(Boolean).join(' · '), s = '', rg = String(t.right || ''), m = ''; const cw = { none: 0, bar: 46, dots: 14, check: 36 }[t.code], half = w - cw - (cw ? 8 : 0), lw = tw(left, 'inter', 1, z, .1), rw = tw(rg, 'inter', 1, z, .1), sc = Math.min(1, (half - (rg ? 10 : 0)) / Math.max(1, (lw + rw) * 1.02)), zz = z * sc, by = yy + hh - z * .25; s += T(x, by, left, { bold: 1, size: zz, fill: col, ls: .1 }); const rx = x + w - (cw ? cw + 8 : 0); if (rg) s += T(rx, by, rg, { bold: 1, size: zz, fill: col, ls: .1, al: 'r', extra: '' }); if (c.rare.on && c.rare.at === 'foot') { const [a, b] = rare(x + lw * sc + 10, by - zz * .36, 'l'); s += a; m += b; }
      const R = rng(hash(t.no + t.set)), y0 = yy + hh - 14; if (t.code === 'bar') { let d = '', px = x + w - cw; while (px < x + w - 1) { const q2 = .8 + Math.floor(R() * 3) * .8; d += `M${f(px)} ${f(y0)}h${f(q2)}v14h${f(-q2)}z`; px += q2 + .8 + Math.floor(R() * 2) * .8; } s += fl(d, ink); } if (t.code === 'dots') { let d = ''; for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) if (R() < .5 || (a < 2 && b < 2)) d += `M${f(x + w - 14 + a * 2)} ${f(y0 + b * 2)}h2v2h-2z`; s += fl(d, ink); } if (t.code === 'check') { let d = ''; for (let a = 0; a < 9; a++) for (let b = 0; b < 3; b++) if ((a + b) % 2) d += `M${f(x + w - 36 + a * 4)} ${f(y0 + 2 + b * 4)}h4v4h-4z`; s += fl(d, col); m += fl(d, '#fff'); } return [s, m]; });
    if (c.rare.on && c.rare.at === 'photo' && rect.photo) { const [x, yy, w, hh] = rect.photo, z = c.rare.size, bw = c.rare.of * z * 1.55 + 6; const [a, b] = rare(x + w - 9, yy + hh - 9 - z / 2, 'r'); X += fl(poly(FP.outline('round', bw, z + 7, 5, 0).map(([u, v]) => [u + x + w - 5 - bw, v + yy + hh - 12.5 - z]), 1), ground, ' fill-opacity=".8"') + a; pm += b; }
    // Soft shade under the words that sit straight on the background
    if (c.panel.words && !full) { const sc = dark ? '#000000' : '#ffffff', soft = (id, col) => { const r = rect[id]; if (r) pn = [9, 6, 3.5, 1.5].map(q => `<rect x="${f(r[0] - q)}" y="${f(r[1] - q * .55)}" width="${f(r[2] + q * 2)}" height="${f(r[3] + q * 1.1)}" rx="${f(q + 2)}" fill="${col}" fill-opacity="${f(c.panel.words / 100 * .24)}"/>`).join('') + pn; }; soft('title', sc); soft('sub', sc); soft('foot', sc); if (!c.frame.some(z => z.on && FP.LIST[z.id].cat === 'Name backings')) soft('head', isDark(hGround) ? '#000000' : '#ffffff'); }
    add('panel', pn);

    /* frame: art, then one foil layer that knows which pieces are holo */
    const F0 = c.frame.filter(z => z.on && FP.LIST[z.id]);
    let fr = F0.map((z, i) => FP.draw(card, z, i, null, C)).join('');
    if (S.edgeW) fr += st(poly(FP.outline(S.shape, W, H, S.r, S.edgeW / 2), 1), C(S.edge), S.edgeW, ' stroke-linejoin="round"');
    add('frame', fr);
    if (on && h.frame && (F0.some(z => z.holo > 0) || h.rim)) { const sec = (g, x) => foil(g ? 'ff2' : 'ff', (h.turns ? `<pattern id="~hs" patternUnits="userSpaceOnUse" width="56" height="56" patternTransform="rotate(-32)"><rect x="${g * 28}" width="28" height="56" fill="#fff"/></pattern>` : '') + `<mask id="~hm" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${F0.map((z, i) => z.holo > 0 ? `<g opacity="${f(z.holo / 100)}">${FP.draw(card, { ...z, op: 100 }, i, '#ffffff', C)}</g>` : FP.draw(card, z, i, '#000000', C)).join('')}${h.rim ? st(poly(FP.outline(S.shape, W, H, S.r, h.rim / 2), 1), '#fff', h.rim) : ''}</mask><rect width="${W}" height="${H}" fill="${h.turns ? 'url(#~hs)' : '#fff'}" mask="url(#~hm)"/>`, h.frame, { blend: h.blendF, ...x }); if (h.turns) { sec(0, { group: 5 }); sec(1, { group: 6, rate: -1, ...two }); } else sec(0, {}); }
    foil('pf', pm, h.panel, { blend: 'hard-light', rate: -1, ...two });

    /* the car, past the edge of the photo. Same size and place as in the photo, so it reads as one flat picture */
    const cc = c.car;
    if (img && ph.cut && cc.on) {
      const [x, yy, w, hh] = rect.photo, z = img.z, m2 = cc.size / 100, cx = img.ix + img.iw / 2, cy = img.iy + img.ih * .8;
      const ix = img.ix - (ph.cut.pad || 0) * z, iw = ph.cut.w * z, ih = ph.cut.h * z;
      const hx2 = x + w / 2, hy = yy + hh / 2; let clip = winP; const ex = [cc.bl ? x - cc.bl : x, cc.bt ? yy - cc.bt : yy, cc.br ? x + w + cc.br : x + w, cc.bb ? yy + hh + cc.bb : yy + hh], rc = (a, b, d, e) => `M${f(a)} ${f(b)}H${f(d)}V${f(e)}H${f(a)}Z`;
      const ov = 24; if (cc.bt) clip += rc(x + (cc.bl ? 0 : 6), ex[1], x + w - (cc.br ? 0 : 6), yy + ov); if (cc.bb) clip += rc(x + (cc.bl ? 0 : 6), yy + hh - ov, x + w - (cc.br ? 0 : 6), ex[3]); if (cc.bl) clip += rc(ex[0], cc.bt ? ex[1] : yy + 6, x + ov, cc.bb ? ex[3] : yy + hh - 6); if (cc.br) clip += rc(x + w - ov, cc.bt ? ex[1] : yy + 6, ex[2], cc.bb ? ex[3] : yy + hh - 6);
      const tf = `translate(${f(cc.dx)} ${f(cc.dy)})${m2 !== 1 ? ` translate(${f(cx)} ${f(cy)}) scale(${f(m2)}) translate(${f(-cx)} ${f(-cy)})` : ''}${img.mir ? ' ' + img.mir : ''}`;
      const mtx = matrix(c.photo, base); let fx = '';
      const steps = []; let src = 'SourceGraphic'; if (mtx) { steps.push(`<feColorMatrix type="matrix" values="${mtx}" result="c"/>`); src = 'c'; }
      const und = []; if (cc.shadow) { steps.push(`<feGaussianBlur in="SourceAlpha" stdDeviation="${f(4 / z / m2)}"/><feOffset dy="${f(4 / z / m2)}"/><feComponentTransfer result="s"><feFuncR type="linear" slope="0"/><feFuncG type="linear" slope="0"/><feFuncB type="linear" slope="0"/><feFuncA type="linear" slope="${f(cc.shadow / 100)}"/></feComponentTransfer>`); und.push('s'); }
      const stick = z * m2, inPx = v => f(v); if (cc.glow) { steps.push(`<feMorphology in="SourceAlpha" operator="dilate" radius="${inPx(cc.glow * .25)}"/><feGaussianBlur stdDeviation="${inPx(cc.glow * .5)}" result="gb"/><feFlood flood-color="${C(cc.glowC)}"/><feComposite in2="gb" operator="in" result="g"/>`); und.push('g'); }
      if (cc.line) { steps.push(`<feMorphology in="SourceAlpha" operator="dilate" radius="${inPx(cc.line)}" result="lb"/><feFlood flood-color="${C(cc.lineC)}"/><feComposite in2="lb" operator="in" result="l"/>`); und.push('l'); }
      if (steps.length) { if (und.length) steps.push(`<feMerge>${und.map(u => `<feMergeNode in="${u}"/>`).join('')}<feMergeNode in="${src}"/></feMerge>`); fx = `<filter id="~cf" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="${f(ix - 30)}" y="${f(img.iy - 30)}" width="${f(iw + 60)}" height="${f(ih + 60)}">${steps.join('').replace(/stdDeviation="([\d.]+)"\/><feOffset dy="([\d.]+)"/, `stdDeviation="4"/><feOffset dy="4"`)}</filter>`; }
      add('car', `<clipPath id="~cc"><path d="${clip}"/></clipPath>${fx}<g clip-path="url(#~cc)"><g transform="${tf}"><image href="${esc(ph.cut.href)}" x="${f(ix)}" y="${f(img.iy)}" width="${f(iw)}" height="${f(ih)}" preserveAspectRatio="none"${fx ? ' filter="url(#~cf)"' : ''}/></g></g>`, { live: 1 });
      if (on && cc.glint && ph.hl) L.push({ id: 'glint', t: 'glint', href: ph.hl, clip, tf, box: [ix, img.iy, iw, ih], amt: cc.glint / 100 });
    }
    add('text', X, { live: 1, text: 1 });

    /* seal and stamp */
    const sl = c.seal;
    if (sl.on) { const x = W * sl.x / 100, yy = H * sl.y / 100, r = sl.size / 2, col = C(sl.color); const shp = { scal: () => { const p = []; for (let i = 0; i < 144; i++) { const a = i / 144 * TAU; const rr = r * (.94 + .06 * Math.cos(a * 18)); p.push([x + rr * Math.cos(a), yy + rr * Math.sin(a)]); } return poly(p, 1); }, round: () => circ(x, yy, r), star: () => poly(starPts(x, yy, r, 16, .84), 1), hex: () => poly(ngon(x, yy, r, 6), 1), shield: () => `M${f(x - r * .82)} ${f(yy - r)}H${f(x + r * .82)}V${f(yy + r * .1)}Q${f(x + r * .8)} ${f(yy + r * .7)} ${f(x)} ${f(yy + r)}Q${f(x - r * .8)} ${f(yy + r * .7)} ${f(x - r * .82)} ${f(yy + r * .1)}Z`, oval: () => `M${f(x - r * 1.3)} ${f(yy)}a${f(r * 1.3)} ${f(r * .86)} 0 1 0 ${f(r * 2.6)} 0a${f(r * 1.3)} ${f(r * .86)} 0 1 0 ${f(-r * 2.6)} 0Z` }[sl.shape]();
      const g = z => `<g transform="rotate(${sl.rot} ${f(x)} ${f(yy)})">${z}</g>`, bx = [x - r * 1.4, yy - r * 1.4, r * 2.8, r * 2.8], sm = FP.stops(col, 'chrome');
      add('seal', `<linearGradient id="~sg" gradientUnits="userSpaceOnUse" x1="${f(x - r)}" y1="${f(yy - r)}" x2="${f(x + r)}" y2="${f(yy + r)}">${sm.map(([o, z]) => `<stop offset="${o}" stop-color="${z}"/>`).join('')}</linearGradient><clipPath id="~sc"><path d="${shp}"/></clipPath>` + g(`<path d="${shp}" transform="translate(1 1.6)" fill="#000" fill-opacity=".4"/>` + fl(shp, 'url(#~sg)') + `<g clip-path="url(#~sc)" opacity=".35">${AGP.draw(sl.tex, { scale: r / 90, color: '#000', key: 'sl' }, bx)}</g>` + fl(circ(x, yy, r * .62), mix(col, '#000000', .55), ' fill-opacity=".55"') + emblem(sl.mark, x, yy, r * .46, mix(col, '#ffffff', .75))));
      foil('sf', g(fl(shp, '#fff')), 85, { blend: 'hard-light', rate: 2 }); }
    if (sl.st && sl.text) { const z = sl.sz, w = tw(sl.text, sl.font, 1, z, .06) + z * .9, hh = z * 1.6, col = C(sl.sc), x = W * sl.sx / 100, yy = H * sl.sy / 100, R = rng(hash(sl.text)); let holes = ''; for (let i = 0; i < 40; i++) holes += circ(x - w / 2 + R() * w, yy - hh / 2 + R() * hh, .3 + R() * 1.1); add('stamp', `<mask id="~sk" maskUnits="userSpaceOnUse" x="${f(x - w)}" y="${f(yy - w)}" width="${f(2 * w)}" height="${f(2 * w)}"><rect x="${f(x - w)}" y="${f(yy - w)}" width="${f(2 * w)}" height="${f(2 * w)}" fill="#fff"/>${fl(holes, '#000')}</mask><g opacity="${f(sl.so / 100)}" transform="rotate(${sl.srot} ${f(x)} ${f(yy)})"><g mask="url(#~sk)">${st(poly(FP.outline('round', w, hh, z * .2, 0).map(([a, b]) => [a + x - w / 2, b + yy - hh / 2]), 1), col, z * .12)}${T(x, yy + z * .35, sl.text, { font: sl.font, bold: 1, size: z, al: 'c', ls: .06, fill: col })}</g></g>`, { live: 1, text: 1 }); }

    /* wear */
    add('wear', wear(c.wear, W, H, S, rect), { live: c.wear.price ? 1 : 0, text: c.wear.price ? 1 : 0 });

    /* sheen, glitter, glare */
    if (on && h.all) foil('sheen', `<rect width="${W}" height="${H}" fill="#fff"/>`, h.all, { blend: 'soft-light', rate: 1.4 });
    const gt = c.glit;
    const gAt = L.findIndex(l => l.id === 'car'); // glitter goes under the car, so the paint stays clean
    if (gt.amt) for (let i = 1; i <= 4; i++) L.splice(gAt < 0 ? L.length : gAt, 0, { id: 'gl' + i, t: 'glitter', group: i, mask: glitter(gt, i, W, H, S, rect.photo), color: gt.color === 'foil' ? null : C(gt.color), amt: gt.bright / 100 });
    if (gt.gl !== 'none' && gt.glO) L.push({ id: 'glare', t: 'glare', style: gt.gl, amt: gt.glO / 100, size: gt.glS, color: C(gt.glC) });
    if (full) { // the car fills the card here, so the shade and panel go over it and stay under the words
      const up = L.filter(l => ['scrim', 'panel', 'pf'].includes(l.id)), rest2 = L.filter(l => !up.includes(l)), at = rest2.findIndex(l => l.id === 'text'); up.sort((a, b) => ['scrim', 'panel', 'pf'].indexOf(a.id) - ['scrim', 'panel', 'pf'].indexOf(b.id)); rest2.splice(at < 0 ? rest2.length : at, 0, ...up); L.length = 0; L.push(...rest2);
    }
    return { W, H, out, layers: L, paint: paint(h, base, W, H), ...(two.p2 ? { paint2: paint({ ...h, color: h.c2, style: h.style2, scale: h.scale2, angle: h.angle2, seed: h.seed + 40 }, base, W, H) } : {}), ...(RAYS ? { rays: RAYS } : {}), bars: bars(W, H), foilOn: on, move: c.move, moveK: h.move / 100, halo: C(c.move.haloC), shC: C(c.move.shC), rect, k, stops: foilStops(h, base), C, base, ground, ink: tint.$ink, ink2: tint.$ink2 };
  }

  function glitter(g, i, W, H, S, ph) {
    const R = rng(1000 + i * 77), n = Math.round(W * H / 181440 * g.amt * 3.2), z = g.size; let d = '';
    const ok = (x, y) => { const e = Math.min(x, y, W - x, H - y) < 15, p = ph && x > ph[0] && x < ph[0] + ph[2] && y > ph[1] && y < ph[1] + ph[3]; return g.area === 'all' || (g.area === 'edge' ? e || p : g.area === 'frame' ? e : p); };
    for (let c = 0, q = 0; c < n && q < n * 40; q++) { const x = R() * W, y = R() * H; if (!ok(x, y)) continue; c++; const u = R(), s = (u < .72 ? .55 : u < .95 ? 1.05 : 3.6) * z; const sh = g.shape === 'mix' ? (u < .95 ? 'dot' : 'star') : g.shape; const k = g.shape === 'mix' ? s : s * 1.25 + .25; d += sh === 'star' ? spark(x, y, k * 1.1 + 1) : sh === 'square' ? `M${f(x - k)} ${f(y - k)}h${f(2 * k)}v${f(2 * k)}h${f(-2 * k)}z` : sh === 'hex' ? poly(ngon(x, y, k * 1.2, 6), 1) : sh === 'dia' ? poly(ngon(x, y, k * 1.4, 4), 1) : circ(x, y, k); }
    return fl(d, '#fff');
  }
  const PRICE = '';
  function wear(w, W, H, S, rect) {
    const R = rng(w.seed * 7919 + 13), sub = n => rng(w.seed * 7919 + hash(n)); let s = '', d = '';
    if (w.fade) s += `<linearGradient id="~wf" x1="0" y1="0" x2="1" y2="${f(R())}"><stop offset="0" stop-color="#fff4dc" stop-opacity="${f(w.fade / 100 * .6)}"/><stop offset=".7" stop-color="#fff4dc" stop-opacity="0"/></linearGradient><rect width="${W}" height="${H}" fill="url(#~wf)"/>`;
    if (w.edges) for (let i = 0; i < 7; i++) s += st(poly(FP.outline(S.shape, W, H, S.r, i * 3.4), 1), '#6a4418', 5, ` stroke-opacity="${f(w.edges / 100 * .3 * (1 - i / 7))}"`);
    if (w.fox) { const Q = sub('fox'); for (let i = 0; i < w.fox; i++) { const x = Q() * W, y = Q() * H, r = .8 + Q() * Q() * 6; s += fl(circ(x, y, r), '#8a5a2a', ` fill-opacity="${f(.08 + Q() * .14)}"`) + fl(circ(x, y, r * .5), '#6b3f18', ' fill-opacity=".12"'); } }
    if (w.ring) { const Q = sub('ring'); for (let i = 0; i < w.ring; i++) { const x = W * (.15 + Q() * .7), y = H * (.15 + Q() * .7), r = 32 + Q() * 16, c = TAU * r, a = c * (.55 + Q() * .4); s += `<g transform="rotate(${f(Q() * 360)} ${f(x)} ${f(y)})">` + st(circ(x, y, r), '#6f431c', 3.2, ` stroke-opacity=".22" stroke-dasharray="${f(a)} ${f(c)}"`) + st(circ(x, y, r + 1.5), '#6f431c', .8, ` stroke-opacity=".4" stroke-dasharray="${f(a * .8)} ${f(c)}"`) + '</g>'; } }
    if (w.grain) { const Q = sub('grain'); let a = '', b = ''; for (let i = 0; i < 520; i++) { const x = Q() * W, y = Q() * H, t = Q() * TAU, l = 1 + Q() * 5; (i % 2 ? (a += `M${f(x)} ${f(y)}l${f(l * Math.cos(t))} ${f(l * Math.sin(t))}`) : (b += `M${f(x)} ${f(y)}l${f(l * Math.cos(t))} ${f(l * Math.sin(t))}`)); } s += st(a, '#3b2a1a', .5, ` stroke-opacity="${f(w.grain / 100 * .4)}"`) + st(b, '#fff', .5, ` stroke-opacity="${f(w.grain / 100 * .4)}"`); }
    if (w.crease) { const Q = sub('crease'); for (let i = 0; i < w.crease; i++) { const corner = Q() < .6; let p; if (corner) { const cx = Q() < .5 ? 0 : W, cy = Q() < .5 ? 0 : H, a = 40 + Q() * 90, b = 40 + Q() * 90; p = [[cx + (cx ? -a : a), cy], [cx, cy + (cy ? -b : b)]]; } else { const y = H * (.2 + Q() * .6); p = [[0, y], [W, y + (Q() - .5) * 80]]; } const N = 9, pts = Array.from({ length: N + 1 }, (_, j) => { const t = j / N; return [p[0][0] + (p[1][0] - p[0][0]) * t + (j % N ? (Q() - .5) * 3 : 0), p[0][1] + (p[1][1] - p[0][1]) * t + (j % N ? (Q() - .5) * 3 : 0)]; }); s += st(poly(pts), '#3b2412', 1.6, ' stroke-opacity=".35" transform="translate(.7 .9)"') + st(poly(pts), '#fffaf0', 1.1, ' stroke-opacity=".75"'); } }
    if (w.scratch) { const Q = sub('scratch'); d = ''; for (let i = 0; i < w.scratch; i++) { const x = Q() * W, y = Q() * H, a = Q() * TAU, l = 14 + Q() * 90; d += `M${f(x)} ${f(y)}q${f(l * .5 * Math.cos(a) + Q() * 4)} ${f(l * .5 * Math.sin(a) + Q() * 4)} ${f(l * Math.cos(a))} ${f(l * Math.sin(a))}`; } s += st(d, '#fff', .55, ' stroke-opacity=".5"'); }
    if (w.scuff) { const Q = sub('scuff'), P = FP.perim(FP.outline(S.shape, W, H, S.r, 0)); d = ''; const n = w.scuff * 3; for (let i = 0; i < n; i++) { const p = P.at(Q() * P.L), z = Q() * Q() * (2 + w.scuff / 14), l = 1 + Q() * 6; d += `M${f(p.x - p.tx * l)} ${f(p.y - p.ty * l)}L${f(p.x + p.nx * z)} ${f(p.y + p.ny * z)}L${f(p.x + p.tx * l)} ${f(p.y + p.ty * l)}Z`; } s += fl(d, '#f6eddc', ' fill-opacity=".9"'); }
    if (w.white) { const Q = sub('white'), z = 4 + w.white * .16; for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [W, H, -1, -1], [0, H, 1, -1]]) { const a = z * (.6 + Q() * .8) + S.r * .5, b = z * (.6 + Q() * .8) + S.r * .5, m = 7; let p = [[cx, cy], [cx + sx * a, cy]]; for (let j = 1; j < m; j++) { const t = j / m; p.push([cx + sx * a * (1 - t) * (.7 + Q() * .5), cy + sy * b * t * (.7 + Q() * .5)]); } p.push([cx, cy + sy * b]); s += fl(poly(p, 1), '#f6eddc', ' fill-opacity=".92"') + st(poly(p.slice(1)), '#7a5a36', .7, ' stroke-opacity=".5"'); } }
    if (w.pins) { const Q = sub('pins'); for (let i = 0; i < w.pins; i++) { const x = W * (.1 + Q() * .8), y = 5 + Q() * 9; s += fl(circ(x + .5, y + .6, 2.2), '#fff', ' fill-opacity=".5"') + fl(circ(x, y, 1.9), '#1a110a'); } }
    if (w.tape) { const Q = sub('tape'); for (let i = 0; i < w.tape; i++) { const x = W * [.5, .08, .92][i] + (Q() - .5) * 60 * (i ? 0 : 1), y = i ? 10 : 4, a = i === 1 ? -42 : i === 2 ? 42 : (Q() - .5) * 14, l = 78; let e = `M${-l / 2} -11`; for (let j = 0; j < 6; j++) e += `L${-l / 2 + (j % 2 ? 0 : 2.4)} ${f(-11 + j * 4.4)}`; e += `L${l / 2} 11`; for (let j = 0; j < 6; j++) e += `L${l / 2 - (j % 2 ? 0 : 2.4)} ${f(11 - j * 4.4)}`; s += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})">` + fl(e + 'Z', '#000', ' fill-opacity=".18" transform="translate(.8 1.4)"') + fl(e + 'Z', '#efdfb4', ' fill-opacity=".78"') + st(`M${-l * .2} -11v22M${l * .13} -11v22`, '#fff', 3, ' stroke-opacity=".18"') + '</g>'; } }
    if (w.price) { const p = rect.photo || [20, 60, W - 40, 150]; s += `<g transform="rotate(-8 ${f(p[0] + 34)} ${f(p[1] + p[3] - 14)})">` + T(p[0] + 12, p[1] + p[3] - 10, w.price, { font: 'caveat', size: 24, fill: '#3d3380' }) + '</g>'; }
    return s;
  }

  /* ---------- the card back ---------- */
  function back(c) {
    const W = c.card.w, H = c.card.h, b = c.back, d = AGS.clone(c);
    const base = { p: c.colors.p, a: c.colors.a, s: c.colors.s };
    const m = AGS.clone(AGS.DEF); m.card = d.card; m.colors = d.colors; m.move = d.move; m.glit = { ...d.glit, area: 'frame' };
    m.bg = { ...m.bg, style: 'glow', c1: b.c1, c2: b.c2, at: 50, mix: 80, tex: b.tex, texC: b.texC, texO: b.texO, texS: b.texS, flag: 0, vig: 35 };
    m.holo = { ...d.holo, body: b.holo, photo: 0, fade: 0, p1: b.tex, p1S: b.texS, p1A: 0, p2: '', p1O: 70, et: '', p1T: 'foil', p1T2: 'foil' }; m.frame = b.frame ? d.frame.filter(z => !['Photo trims', 'Dividers', 'Name backings'].includes(FP.LIST[z.id].cat)) : [];
    for (const k of ['quote', 'time', 'stats', 'foot', 'title', 'rare', 'badge']) m[k].on = false; m.title.sub = false; m.badge.flag = false; m.name.text = ' '; m.layout.order = ['head', 'photo', 'title', 'sub', 'quote', 'time', 'stats', 'foot']; m.car.on = false; m.photo.h = 0; m.layout.mode = 'stack';
    const R = build(m, {}); R.layers = R.layers.filter(l => !['photo', 'text', 'panel', 'wear', 'pfill'].includes(l.id) && !/^p3/.test(l.id));
    const tint = { $p: base.p, $s: base.s, $a: base.a, $pd: mix(base.p, '#000000', isDark(base.p) ? .4 : .62), $al: mix(base.a, '#ffffff', .4), $ink: R.ink, $ink2: R.ink2, $ad: mix(base.a, '#000000', .45), $pl: mix(base.p, '#ffffff', .5), $sd: mix(base.s, '#000000', .3), $sl: mix(base.s, '#ffffff', .5), ...FIXED }, C = v => tint[v] || v;
    const x = W / 2, y = H * .44, r = b.size / 2, mc = C(b.mc), z = fit(b.text, b.font, 1, W * .78, b.ts, 8, .06), plateY = y + (b.mark === 'none' ? 0 : r) + 26 + z;
    const art = (b.mark === 'none' ? '' : `<radialGradient id="~bk"><stop offset=".6" stop-color="${C(b.c1)}" stop-opacity=".92"/><stop offset="1" stop-color="${C(b.c1)}" stop-opacity="0"/></radialGradient><circle cx="${x}" cy="${f(y)}" r="${f(r * 1.35)}" fill="url(#~bk)"/>` + `<g transform="translate(1.4 2)" opacity=".55">${emblem(b.mark, x, y, r, '#000')}</g>` + emblem(b.mark, x, y, r, mc, C(b.c1)));
    const words = `<rect x="${f(W * .08)}" y="${f(plateY - z * 1.1)}" width="${f(W * .84)}" height="${f(z * 1.5 + (b.sub ? 18 : 0))}" rx="8" fill="${C(b.c1)}" fill-opacity=".82"/>` + T(x, plateY, b.text, { font: b.font, bold: 1, size: z, al: 'c', ls: .06, fill: mc }) + (b.sub ? T(x, plateY + 17, b.sub, { size: 11, al: 'c', fill: R.ink }) : '');
    const at = R.layers.findIndex(l => l.id === 'frame'); R.layers.splice(at < 0 ? R.layers.length : at, 0, { id: 'emb', t: 'art', s: art }); if (b.mark !== 'none' && R.foilOn) { const ff = { id: 'embf', t: 'foil', mask: emblem(b.mark, x, y, r, '#fff', '#fff'), amt: b.holo / 100, rest: c.holo.rest / 100, blend: 'hard-light', bars: .4, hot: .5, rate: 1 }; R.layers.splice(R.layers.findIndex(l => l.id === 'emb') + 1, 0, ff); }
    R.layers.push({ id: 'words', t: 'art', live: 1, text: 1, s: words }); const gi = R.layers.findIndex(l => l.t === 'glitter'); if (gi > 0) R.layers.splice(gi, 0, R.layers.pop()); return R;
  }

  /* ---------- light ---------- */
  // x, y run from -0.5 to 0.5 (tilt), o from 0 (resting) to 1 (being tilted)
  function light(mv, x, y, o) { const rx = mv.lx / 100, ry = mv.ly / 100, lx = rx + (x + .5 - rx) * o, ly = ry + (y + .5 - ry) * o, th = Math.atan2(y, x), rho = Math.min(1, Math.hypot(x, y) * 3) * o; const g = [1, 2, 3, 4].map(i => Math.max(0, Math.cos(th - (i - 1) * Math.PI / 2 - .4)) ** 5 * rho); return { x, y, o, lx, ly, g }; }
  // Groups 1 to 4 flash in one tilt direction each. 5 flashes when tilted either way sideways, 6 up or down.
  const REST = [.62, .42, .28, .5, .62, .4], atRest = l => l.rest * (REST[l.group - 1] + (1 - REST[l.group - 1]) * (l.still || 0));
  const shine = (l, L) => l.group ? Math.min(1, l.amt * (atRest(l) + (l.group === 5 ? L.g[0] + L.g[2] : l.group === 6 ? L.g[1] + L.g[3] : L.g[l.group - 1]) * .95 + .15 * L.o)) : Math.min(1, l.amt * (l.rest + (1 - l.rest) * L.o));

  /* ---------- one flat SVG ---------- */
  let uid = 0;
  function svg(R, { pose = [0, 0, 0], width, fonts = '', shadow = false, bg = '', inner = false } = {}) {
    const { W, H } = R, u = 'c' + (++uid), L = light(R.move, ...pose), P = (s, i) => s.replace(/~/g, u + i + '_'), dx = -L.x * W * .55 * R.moveK, dy = -L.y * H * .4 * R.moveK; let s = '';
    const extra = (R.paint2 ? `<g id="${u}pt2">${P(R.paint2, 'p2')}</g>` : '') + (R.rays ? `<g id="${u}ray">${P(R.rays, 'ry')}</g>` : '');
    const cap = `<radialGradient id="${u}hs" gradientUnits="userSpaceOnUse" cx="${f(L.lx * W)}" cy="${f(L.ly * H)}" r="${f(W * .62)}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
    let defs = `<clipPath id="${u}o"><path d="${R.out}"/></clipPath>` + (R.foilOn ? `<g id="${u}pt">${P(R.paint, 'p')}</g><g id="${u}bars">${P(R.bars, 'b')}</g>` + extra + cap : R.layers.some(l => l.t === 'glitter') ? `<g id="${u}pt">${P(R.paint, 'p')}</g>` : '');
    R.layers.forEach((l, i) => {
      if (l.t === 'art') s += `<g>${P(l.s, i)}</g>`;
      else if (l.t === 'foil') { const mk = `<mask id="${u}m${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${P(l.mask, i)}</mask>`; s += mk + `<g mask="url(#${u}m${i})" opacity="${f(shine(l, L))}" style="mix-blend-mode:${l.blend}">${l.rays ? `<use href="#${u}ray" transform="translate(${f(l.rays.x)} ${f(l.rays.y)}) rotate(${f((L.x + L.y * .7) * 70 * l.turn)})"/>` : l.tint ? `<rect width="${W}" height="${H}" fill="${l.tint}"/>` : `<use href="#${u}pt${l.p2 ? '2' : ''}" transform="translate(${f(dx * l.rate)} ${f(dy * l.rate)})"/>`}${l.bars ? `<use href="#${u}bars" opacity="${f(l.bars * (.35 + .65 * L.o))}" transform="translate(${f(-dx * 1.3)} ${f(-dy * 1.3)})"/>` : ''}${l.hot ? `<rect width="${W}" height="${H}" fill="url(#${u}hs)" fill-opacity="${f(l.hot * (.55 + .35 * L.o))}"/>` : ''}${l.dim ? `<rect width="${W}" height="${H}" fill="#000" fill-opacity="${f(1 - l.dim)}"/>` : ''}</g>`; }
      else if (l.t === 'glint') s += `<clipPath id="${u}g${i}"><path d="${l.clip}"/></clipPath><mask id="${u}h${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}" style="mask-type:alpha"><g transform="${l.tf}"><image href="${esc(l.href)}" x="${f(l.box[0])}" y="${f(l.box[1])}" width="${f(l.box[2])}" height="${f(l.box[3])}" preserveAspectRatio="none"/></g></mask><g clip-path="url(#${u}g${i})" opacity="${f(l.amt * (.35 + .65 * L.o))}"><rect width="${W}" height="${H}" mask="url(#${u}h${i})" fill="url(#${u}hs)"/></g>`;
      else if (l.t === 'glitter') s += `<mask id="${u}m${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">${P(l.mask, i)}</mask><g mask="url(#${u}m${i})" opacity="${f(l.amt * Math.min(1, [.5, .2, .35, .12][l.group - 1] + L.g[l.group - 1]))}">${l.color ? `<rect width="${W}" height="${H}" fill="${l.color}"/>` : `<use href="#${u}pt"/><rect width="${W}" height="${H}" fill="#fff" fill-opacity=".6"/>`}</g>`;
      else if (l.t === 'glare') { const a = f(l.amt * (.55 + .45 * L.o)); if (l.style === 'spot') s += `<radialGradient id="${u}q" gradientUnits="userSpaceOnUse" cx="${f(L.lx * W)}" cy="${f(L.ly * H)}" r="${f(H * l.size / 100)}"><stop offset="0" stop-color="${l.color}"/><stop offset=".35" stop-color="${l.color}" stop-opacity=".35"/><stop offset="1" stop-color="${l.color}" stop-opacity="0"/></radialGradient><rect width="${W}" height="${H}" fill="url(#${u}q)" opacity="${a}" style="mix-blend-mode:overlay"/>`; else { const w = l.size * 1.6, cx = L.lx * W * 1.2; const sw = l.style === 'sweep' ? `M${f(cx - w / 2)} -20h${f(w)}l-150 ${H + 40}h${f(-w)}z` : `M${f(cx)} ${f(L.ly * H)}h${f(w * .8)}l-14 ${f(w * .9)}h${f(-w * .8)}zM${f(cx + w * .9)} ${f(L.ly * H)}h${f(w * .8)}l-14 ${f(w * .9)}h${f(-w * .8)}z`; s += `<path d="${sw}" fill="${l.color}" fill-opacity=".4" opacity="${a}" style="mix-blend-mode:${l.style === 'sweep' ? 'overlay' : 'soft-light'}"/>`; } }
    });
    const body = `<defs>${fonts ? `<style>${fonts}</style>` : ''}${defs}</defs><g clip-path="url(#${u}o)" style="isolation:isolate">${s}</g>`;
    if (inner) return body;
    const m = shadow ? 30 : 0, vb = [-m, -m, W + 2 * m, H + 2 * m]; const sh = shadow ? [[16, .05], [11, .07], [7, .09], [3, .12]].map(([g, a]) => `<path d="${R.out}" transform="translate(0 10)" fill="${R.shC}" stroke="${R.shC}" stroke-width="${g * 2}" stroke-linejoin="round" opacity="${f(a * R.move.sh / 50)}"/>`).join('') : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${vb.join(' ')}"${width ? ` width="${width}" height="${f(width * vb[3] / vb[2])}"` : ''}>${bg ? `<rect x="${-m}" y="${-m}" width="${vb[2]}" height="${vb[3]}" fill="${bg}"/>` : ''}${sh}${body}</svg>`;
  }
  const usedFonts = c => { const s = new Set(['inter', c.name.font, c.badge.font, c.title.font, c.quote.font, c.stats.font, c.stats.lfont, c.back.font]); if (c.quote.mark === 'quote') s.add('dm-serif-display'); if (c.seal.st) s.add(c.seal.font); if (c.wear.price) s.add('caveat'); return [...s]; };
  return { build, back, svg, light, shine, atRest, tw, fit, wrap, cr, emblem, ICON, paint, foilStops, background, usedFonts, wt, unit, FIXED };
})();
