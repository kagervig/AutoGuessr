// The daily pack: Lights Out and Swap Shop as one design.
// Everything happens on one table. The ten cards are the same ten elements from the wrapper to the binder, so nothing is ever cut or swapped.
(() => {
const BACK = LOOKS.night.back, LK = { back: BACK, packMark: WHEEL, gap: true };
const now = () => performance.now(), lerp = (a, b, t) => a + (b - a) * t, D2R = Math.PI / 180;
const frame = f => requestAnimationFrame(f);
// Every timing between two states, in one place: how long it takes in milliseconds, and how much it bounces (0 none, 1 forever). Motion tuning changes these.
const TUNE0 = { speed: 1, leave: [950], fan: [700, .2], show: [900], gather: [560, .08], flip: [800, .18], fill: [700], beat: [350], zoom: [800, .16], out: [600, .08], tuck: [750, .1], step: [520, .15], home: [650, .35], pick: [650, .15], page: [650], pocket: [650, .12] };
const TUNE = JSON.parse(JSON.stringify(TUNE0)); try { const t = JSON.parse(localStorage.getItem('ag-tune') || '{}'); for (const k in t) if (k in TUNE0) TUNE[k] = t[k]; } catch (_) {}
const ms = (k, share = 1) => (typeof k === 'number' ? k : TUNE[k][0]) * share / TUNE.speed * (CALM ? .6 : 1), nap = (k, share) => WAIT(ms(k, share));
const spring = k => { const d = ms(k) / 1000, b = CALM ? 0 : TUNE[k][1] || 0; return [(2 * Math.PI / d) ** 2, (1 - b) * 4 * Math.PI / d]; };
// Runs a value from 0 to 1.
const tween = (ms, f, ease = t => t) => new Promise(done => { const t0 = now(); frame(function go() { const t = clamp((now() - t0) / Math.max(1, ms)); f(ease(t)); t < 1 ? frame(go) : done(); }); });
const easeIn = t => t * t, easeInOut = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
// Waits for the animation itself to finish. A clock is only the last resort, because a clock that ran out first is what cut the old pack opening short.
function anim(e, frames, ms, easing = 'ease-in', delay = 0) {
  const end = frames[frames.length - 1], set = () => { for (const k in end) if (k !== 'offset') e.style[k] = end[k]; };
  if (!e.animate) { set(); return Promise.resolve(); }
  if (CALM && !('opacity' in end)) { if (end.transform === 'none') { set(); return Promise.resolve(); } frames = [{ opacity: 1 }, { opacity: 0 }]; end.opacity = 0; } // calmer: fade instead of fly
  const a = e.animate(frames, { duration: ms, easing, delay, fill: 'both' }); return Promise.race([new Promise(r => { a.onfinish = r; }), WAIT(ms * 3 + delay + 1500)]).then(() => { set(); a.cancel(); });
}

/* ---------- cards with weight ---------- */
// Each card is a body on springs: x, y from the middle of the table, size s, and turns rx, ry, rz.
const KEYS = ['x', 'y', 's', 'rx', 'ry', 'rz'], NEAR = { x: 1.2, y: 1.2, s: .004, rx: .6, ry: .6, rz: .4 };
function World(table, W) {
  const all = new Set(); let on = false, last = 0, dead = false;
  const step = () => {
    if (dead) return; const t = now(), dt = Math.min(.034, Math.max(.001, (t - last) / 1000)); last = t; let busy = false;
    for (const b of all) { if (b.still) continue; const n = 2, h = dt / n; for (let i = 0; i < n; i++) b.move(h); let rest = !b.hold; for (const k of KEYS) if (Math.abs(b.t[k] - b[k]) > NEAR[k] || Math.abs(b.v[k]) > NEAR[k] * 12) { rest = false; break; }
      if (rest) { for (const k of KEYS) { b[k] = b.t[k]; b.v[k] = 0; } if (Math.abs(b.ry) >= 360) b.ry = b.t.ry = b.ry % 360; b.still = true; } else busy = true; b.paint(); if (rest) b.landed(); }
    if (busy) frame(step); else on = false;
  };
  const wake = () => { if (!on && !dead) { on = true; last = now() - 16; frame(step); } };
  class Body {
    constructor(html, o = {}) { this.el = el('k', html); table.append(this.el); Object.assign(this, { x: 0, y: 0, s: 1, rx: 0, ry: 0, rz: 0, k: 170, c: 22, still: false, hold: false, wait: [] }, o); this.t = {}; this.v = {}; for (const k of KEYS) { this.t[k] = this[k]; this.v[k] = 0; } this.top(o.z || 10); all.add(this); this.fo = null; this.paint(); wake(); }
    top(n) { this.zi = n; this.el.style.zIndex = n; }
    move(h) {
      const T = this.t; let trx = T.rx, try_ = T.ry, trz = T.rz;
      if (this.hold && !CALM) { // held: lean into the movement, hang from the point that is held, and turn further the further it is pulled
        const g = this.g, wild = this.big ? 1 : .55; trx = T.rx + clamp(-this.v.y * .016 - this.pull[1] * .13 * wild - g[1] * 16, -46, 46); try_ = T.ry + clamp(this.v.x * .018 + this.pull[0] * .2 * wild + g[0] * 20, -58, 58); trz = T.rz + clamp(-this.v.x * g[1] * .03 + this.v.y * g[0] * .02, -24, 24);
      }
      for (const k of KEYS) { const to = k === 'rx' ? trx : k === 'ry' ? try_ : k === 'rz' ? trz : T[k], pos = k === 'x' || k === 'y', K = this.hold ? (pos ? 620 : 210) : this.k, C = this.hold ? (pos ? 40 : 20) : this.c; this.v[k] += (K * (to - this[k]) - C * this.v[k]) * h; this[k] += this.v[k] * h; }
      if (this.thrown) { const L = this.room(); ['x', 'y'].forEach((k, i) => { if (Math.abs(this[k]) > L[i]) { this[k] = Math.sign(this[k]) * L[i]; if (this.v[k] * this[k] > 0) this.v[k] *= -.3; } }); } // a throw meets the edge of the screen and comes back
    }
    room() { const w = W.B * this.s, h = w * 1.4; return [Math.max(12, Math.abs(W.VW - w) / 2 - 6), Math.max(12, Math.abs(W.VH - h) / 2 - 6)]; }
    paint() {
      const e = this.el; e.style.transform = `translate3d(${this.x.toFixed(2)}px,${this.y.toFixed(2)}px,0) perspective(1300px) rotateZ(${this.rz.toFixed(2)}deg) rotateX(${this.rx.toFixed(2)}deg) rotateY(${this.ry.toFixed(2)}deg) scale(${this.s.toFixed(4)})`;
      const back = Math.cos(this.ry * D2R) * Math.cos(this.rx * D2R) < 0; if (back !== this.back) { this.back = back; e.classList.toggle('bkup', back); }
      if (this.fo) { const s = this.fo.style, a = ((this.ry + 180) % 360 + 360) % 360 - 180, p = clamp(50 + a * 1.5 + this.x * .14, -20, 120), q = clamp(50 - this.rx * 1.7 + this.y * .14, -20, 120), o = clamp(.18 + (Math.abs(a) + Math.abs(this.rx)) / 34 + Math.hypot(this.v.x, this.v.y) / 2600); s.setProperty('--px', p.toFixed(1) + '%'); s.setProperty('--py', q.toFixed(1) + '%'); s.setProperty('--mx', (100 - p).toFixed(1) + '%'); s.setProperty('--my', q.toFixed(1) + '%'); s.setProperty('--o', o.toFixed(2)); }
    }
    to(o, k, c) { this.thrown = false; if (typeof k === 'string') [this.k, this.c] = spring(k); else if (k) { this.k = k; this.c = c || 2 * Math.sqrt(k) * .84; } Object.assign(this.t, o); this.still = false; wake(); return new Promise(r => this.wait.push(r)); }
    landed() { const w = this.wait; this.wait = []; w.forEach(f => f()); }
    past(test) { return new Promise(r => { const t0 = now(), go = () => test(this) || this.still || now() - t0 > 6000 ? r() : frame(go); go(); }); }
    face(html, foil) { const f = $('.fr', this.el); f.innerHTML = html + (foil || ''); this.fo = foil ? f : null; this.paint(); }
    gone() { all.delete(this); this.landed(); this.el.remove(); }
  }
  // One finger carries the card anywhere. Two fingers also turn and size it. Letting go throws it, and it springs home.
  function carry(b, o = {}) {
    const P = new Map(), e = b.el; let from, moved, t0, two; e.classList.add('grab');
    const at = v => { const r = table.getBoundingClientRect(); return [v.clientX - r.left - r.width / 2, v.clientY - r.top - r.height / 2]; };
    const mid = () => { const a = [...P.values()], n = a.length; return [a.reduce((s, p) => s + p[0], 0) / n, a.reduce((s, p) => s + p[1], 0) / n]; };
    const pair = () => { const [a, c] = [...P.values()]; return [Math.hypot(a[0] - c[0], a[1] - c[1]) || 1, Math.atan2(c[1] - a[1], c[0] - a[0]) / D2R]; };
    const anchor = () => { const m = mid(); from = [m[0] - b.x, m[1] - b.y]; two = P.size > 1 ? [...pair(), b.s, b.rz] : null; };
    const down = v => {
      if (b.locked || (o.if && !o.if())) return; v.preventDefault(); Snd.wake(); P.set(v.pointerId, at(v)); try { e.setPointerCapture(v.pointerId); } catch (_) {}
      if (P.size === 1) { b.hold = true; moved = 0; b.fast = 0; t0 = now(); b.home = o.home ? o.home() : [b.t.x, b.t.y]; b.pull = [0, 0]; b.thrown = false; b.base = { ...b.t }; b.z0 = b.zi; b.top(o.z || 70); const w = b.s * (e.offsetWidth || W.B), p = at(v); b.g = [clamp((p[0] - b.x) / w, -.5, .5), clamp((p[1] - b.y) / w / 1.4, -.5, .5)]; e.classList.add('held'); if (o.down) o.down(); }
      anchor(); b.still = false; wake();
    };
    const move = v => { if (!P.has(v.pointerId) || b.locked) return; const was = P.get(v.pointerId), p = at(v); P.set(v.pointerId, p); const dt = Math.max(4, now() - (b.tm || 0)); b.tm = now(); b.fast = dt > 80 ? 0 : lerp(b.fast || 0, (p[0] - was[0]) / dt * 1000, .5); moved += Math.hypot(p[0] - was[0], p[1] - was[1]); if (moved < 7) return; const m = mid(); const raw = [m[0] - from[0], m[1] - from[1]], L = b.room(); b.pull = [raw[0] - b.home[0], raw[1] - b.home[1]]; [b.t.x, b.t.y] = raw.map((v, i) => { const l = L[i], a = Math.abs(v), f = l * .7; return a < f ? v : Math.sign(v) * (f + (l - f) * (1 - Math.exp((f - a) / (l - f)))); }); b.at = [b.t.x, b.t.y]; if (two && P.size > 1) { const [d, a] = pair(); b.t.s = clamp(two[2] * d / two[0], b.base.s * .5, b.big ? 1.9 : b.base.s * 1.3); b.t.rz = two[3] + a - two[1]; } b.still = false; if (o.move) o.move(b); wake(); };
    const up = v => {
      if (!P.delete(v.pointerId)) return; if (b.locked) { P.clear(); b.hold = false; e.classList.remove('held'); return; } if (P.size) return anchor(); b.hold = false; e.classList.remove('held'); const tap = moved < 7 && now() - t0 < 500; for (const k of ['x', 'y']) b.v[k] = clamp(b.v[k], -2600, 2600);
      if (!b.at) b.at = [b.x, b.y]; if (now() - (b.tm || 0) > 90) b.fast = 0; const flick = b.v.x; b.t.s = b.base.s; b.t.rx = b.base.rx; b.t.ry = b.base.ry; b.t.rz = b.base.rz; b.t.x = b.base.x; b.t.y = b.base.y;
      if (tap) { b.top(b.z0); if (o.tap) o.tap(b); else b.to({}); return; }
      if (o.drop && o.drop(b)) return; if (b.big && !CALM && Math.abs(b.fast || flick) > 750) { b.t.ry = b.base.ry + 360 * Math.sign(b.fast || flick); Snd.slide(); }
      const back = b.to({}, 'home'); b.thrown = true; back.then(() => { if (!b.hold && b.zi === (o.z || 70)) b.top(b.z0); }); Snd.flip();
    };
    e.addEventListener('pointerdown', down); e.addEventListener('pointermove', move); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
  }
  return { Body, carry, all, end() { dead = true; } };
}

/* ---------- the wrapper: five ways in ---------- */
const WAYS = { tear: ['Tear', 'Tear the strip off the top'], peel: ['Peel', 'Peel it open from the bottom corner'], slice: ['Slice', 'Slice down the line'], hold: ['Hold', 'Hold until the lights go out'], pull: ['Pull', 'Pull the cards up and out'] };
// Keeps the part of a shape where x + y stays under c, or the part over it.
const cutBy = (P, c, under) => P.flatMap((a, i) => { const b = P[(i + 1) % P.length], da = c - a[0] - a[1], db = c - b[0] - b[1], ina = under ? da >= 0 : da <= 0, inb = under ? db >= 0 : db <= 0, out = ina ? [a] : []; if (ina !== inb) { const t = da / (da - db); out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); } return out; });
const poly = P => P.length > 2 ? `polygon(${P.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})` : 'polygon(0 0,0 0,0 0)';
// Follows a finger and resolves once the player has clearly opened it. The rest of the opening then plays out in full.
function gesture(front, measure, step, enough) {
  let on = false, p = 0, from, over = false, done; const end = new Promise(r => { done = r; });
  const set = q => { if (q > p) { if (Math.floor(q * 16) > Math.floor(p * 16)) Snd.tear(); p = q; step(p); } if (p >= enough && !over) { over = true; done(p); } };
  const at = v => { const b = front.getBoundingClientRect(); return [v.clientX - b.left, v.clientY - b.top]; };
  front.addEventListener('pointerdown', v => { if (over) return; Snd.wake(); on = true; from = at(v); try { front.setPointerCapture(v.pointerId); } catch (_) {} set(clamp(measure(...at(v), from))); });
  front.addEventListener('pointermove', v => { if (on && !over) set(clamp(measure(...at(v), from))); }); const up = () => { on = false; }; front.addEventListener('pointerup', up); front.addEventListener('pointercancel', up);
  return { end, auto: () => tween(ms(700), t => { if (!over) set(Math.max(p, t)); }, easeInOut) };
}
// Each way gets the wrapper's front and back, the cards inside, and how far away "off the screen" is. It resolves when every piece has left.
const OPENERS = {
  tear(q) {
    const { front, main, W, H, off } = q, N = 14, cut = 15; main.style.clipPath = `polygon(${jag(24, (t, o) => `${t * 100}% ${cut + (o ? 1.1 : -.4)}%`)},100% 100%,0 100%)`;
    const seg = Array.from({ length: N }, (_, i) => { const l = clone(front, `inset(0 ${100 - (i + 1) * 100 / N - .3}% ${100 - cut}% ${i * 100 / N}%)`); l.style.transformOrigin = `${(i + 1) * 100 / N}% ${cut}%`; front.append(l); return l; }), guide = el('guide tearline'); guide.style.top = cut + '%'; front.append(guide);
    const step = p => { guide.style.opacity = 0; seg.forEach((s, i) => { const k = clamp(p * N - i, 0, 6); s.style.transform = k ? `translateY(${-k * k * 1.2}px) rotate(${-k * 5}deg)` : ''; }); }, g = gesture(front, x => x / W, step, .86);
    return { auto: g.auto, run: g.end.then(async p => { guide.remove(); await tween(ms(180), t => step(lerp(p, 1.2, t))); Snd.tear(); const strip = Promise.all(seg.map((s, i) => anim(s, [{ transform: s.style.transform || 'none' }, { transform: `translate(${off * .5 + i * 5}px,${-off * .9 - i * 6}px) rotate(${90 + i * 9}deg)` }], ms('leave', .8)))); await nap(180); q.rise(-26); Snd.slide(); await Promise.all([strip, q.fall(1, 5)]); }) };
  },
  peel(q) {
    const { front, main, W, H, off } = q, flap = el('flap'), guide = el('guide corner'), R = [[0, 0], [W, 0], [W, H], [0, H]], full = W + H; front.append(flap, guide);
    const fold = d => { const c = full - d; main.style.clipPath = d <= 1 ? 'none' : poly(cutBy(R, c, true)); flap.style.clipPath = poly(cutBy(R, c, false).map(([x, y]) => [clamp(c - y, -W, W), clamp(c - x, -H, H)])); flap.style.opacity = d > 2 ? 1 : 0; }; fold(34);
    const span = W * 1.05, step = p => { guide.style.opacity = 0; fold(34 + p * span); }, g = gesture(front, (x, y, f) => Math.max(0, (f[0] - x) + (f[1] - y)) / 1.35 / span, step, .7);
    return { auto: g.auto, run: g.end.then(async p => { guide.remove(); const a = 34 + p * span; q.rise(-10); await tween(ms('leave', .6), t => fold(lerp(a, full, t)), easeInOut); main.style.opacity = 0; Snd.slide(); await Promise.all([anim(flap, [{ transform: 'none' }, { transform: `translate(${-off * .8}px,${-off * .8}px) rotate(-50deg)` }], ms('leave', .75)), q.fall(.9, -4)]); }) };
  },
  slice(q) {
    const { front, main, W, H, off } = q, cut = el('slit'), guide = el('guide down'); front.append(cut, guide); const step = p => { guide.style.opacity = 0; cut.style.height = Math.min(1, p) * 100 + '%'; }, g = gesture(front, (x, y) => y / H, step, .86);
    return { auto: g.auto, run: g.end.then(async p => { guide.remove(); await tween(ms(140), t => step(lerp(p, 1, t))); cut.remove(); const edge = jag(20, (t, o) => `${50 + (o ? .9 : -.9)}% ${100 * t}%`), l = clone(front, `polygon(0 0,${edge},0 100%)`), r = clone(front, `polygon(100% 0,${edge},100% 100%)`); main.style.opacity = 0; front.append(l, r); l.style.transformOrigin = '0 100%'; r.style.transformOrigin = '100% 100%'; Snd.tear(); q.rise(-14);
      await Promise.all([l, r].map((e, i) => { const d = i ? 1 : -1; return anim(e, [{ transform: 'none' }, { transform: `translateX(${d * 26}px) rotate(${d * 9}deg)`, offset: .38, easing: 'ease-in' }, { transform: `translate(${d * off}px,${off * .3}px) rotate(${d * 52}deg)` }], ms('leave', 1.2), 'linear'); }).concat(nap('leave', .4).then(() => q.fall(.8, 0)))); }) };
  },
  hold(q) {
    const { front, main, off } = q, lamps = el('lamps', '<i></i>'.repeat(5)), L = $$('i', lamps); q.above(lamps); let t = null, n = 0, over = false, done; const end = new Promise(r => { done = r; });
    const off5 = () => L.forEach(x => { x.className = ''; }), stop = () => { clearInterval(t); t = null; front.classList.remove('shake'); if (!over) { n = 0; off5(); } }, next = () => { if (n > 4) return; L[n++].className = 'on'; Snd.tone(440, .1, 'square', .05); if (n === 5) { over = true; stop(); done(); } }, start = () => { if (over || t) return; front.classList.add('shake'); next(); t = setInterval(next, 330); }; q.onend(() => clearInterval(t));
    front.addEventListener('pointerdown', e => { Snd.wake(); try { front.setPointerCapture(e.pointerId); } catch (_) {} start(); }); ['pointerup', 'pointercancel'].forEach(k => front.addEventListener(k, () => { if (!over) stop(); }));
    return { auto: start, run: end.then(async () => { await nap(460); off5(); Snd.pop(); const C = [[0, 0], [34, 0], [68, 0], [100, 0], [100, 38], [100, 72], [100, 100], [62, 100], [30, 100], [0, 100], [0, 66], [0, 30]], m = [48, 46], fl = el('flash'); front.parentNode.append(fl); anim(fl, [{ opacity: .85 }, { opacity: 0 }], 480, 'ease-out').then(() => fl.remove()); q.back.style.opacity = 0; q.burst();
      const sh = C.map((a, i) => { const b = C[(i + 1) % C.length], s = clone(front, `polygon(${m[0]}% ${m[1]}%,${a[0]}% ${a[1]}%,${b[0]}% ${b[1]}%)`), dx = (a[0] + b[0]) / 2 - m[0], dy = (a[1] + b[1]) / 2 - m[1], k = off / Math.hypot(dx, dy); front.append(s); return anim(s, [{ transform: 'none' }, { transform: `translate(${dx * k}px,${dy * k}px) rotate(${(i % 2 ? 1 : -1) * (120 + i * 14)}deg)` }], ms('leave', 1.1) + i % 3 * 90, 'cubic-bezier(.2,.5,.6,1)'); }); main.style.opacity = 0; await Promise.all(sh); lamps.remove(); }) };
  },
  pull(q) {
    const { front, H } = q, guide = el('guide up'); front.classList.add('openTop'); front.append(guide); q.lift(-H * .09); const step = p => { guide.style.opacity = 0; q.lift(-H * (.09 + p * .72)); }, g = gesture(front, (x, y, f) => (f[1] - y) / H / .72, step, .8);
    return { auto: g.auto, run: g.end.then(async () => { guide.remove(); Snd.slide(); q.lift(-H * 1.02); await nap(300); const f = q.fall(1, 8); await nap('leave', .35); q.lift(0); await f; }) };
  }
};
let lastWay = ''; const deal = () => { const k = Object.keys(WAYS).filter(w => w !== lastWay); return k[Math.random() * k.length | 0]; };

/* ---------- the big binder ---------- */
const ORDER_OF = ['France', 'Italy', 'USA', 'Japan', 'Germany', 'UK', 'Sweden', 'South Korea', 'Spain', 'Romania'];
function bookOf(kept, lots) {
  const own = [...CARDS.filter(c => c.set === 'owned' || (lots && c.set === 'lots')), ...kept], have = new Set(own.map(label)), gaps = new Map();
  [...CARDS.filter(c => c.set === 'today' && !kept.includes(c)).map(c => ({ ...c, gap: 1 })), ...CARDS.filter(c => c.set === 'lots' && !lots).map(c => ({ make: c.make, model: c.model, country: c.country, year: c.year, gap: 1 })), ...MISSING, ...KNOWN.map(c => ({ ...c, gap: 1 }))].forEach(c => { const l = label(c); if (!have.has(l) && !gaps.has(l)) gaps.set(l, c); });
  const every = [...own, ...gaps.values()], count = {}, m = new Map(); every.forEach(c => { count[c.country] = (count[c.country] || 0) + 1; }); every.forEach(c => { const k = count[c.country] < 5 ? 'More countries' : c.country; (m.get(k) || m.set(k, []).get(k)).push(c); });
  const set = [...m].map(([name, items]) => ({ name, items: items.sort((a, b) => a.year - b.year || (label(a) < label(b) ? -1 : 1)), have: items.filter(c => !c.gap).length, all: items.length })).sort((a, b) => (ORDER_OF.indexOf(a.name) + 99) % 99 - (ORDER_OF.indexOf(b.name) + 99) % 99);
  let no = 0; set.forEach(s => s.items.forEach(c => { c.no = 0; })); const pages = set.flatMap((s, k) => { const o = []; for (let i = 0; i < s.items.length; i += 9) o.push({ k, s, n: i / 9 + 1, of: Math.ceil(s.items.length / 9), items: s.items.slice(i, i + 9).map(c => ({ c, no: ++no })) }); return o; });
  return { set, pages, have: own.length, all: no };
}

/* ---------- which lines a card shows ---------- */
const LINES = [['name', 'Maker', c => c.name, 'text'], ['model', 'Model', c => c.title, 'text'], ['year', 'Year', c => c.title, 'year'], ['home', 'Place', c => c.title, 'home'], ['fact', 'Fact', c => c.quote, 'text'], ['badge', 'Edition', c => c.badge, 'text'], ['flag', 'Flag'], ['rare', 'Rarity'], ['info', 'Body, country and era'], ['foot', 'Footer']];
const INFO = c => [['body', 'Body', c.body], ['country', 'From', c.country], ['era', 'Era', ERA(c.year)]].filter(x => x[2]);
const SHOWN = { info: false }, WORDS = {}; let kit = null;
const loadKit = () => kit || (kit = new Promise((ok, no) => { if (window.CardKit) return ok(window.CardKit); const s = document.createElement('script'); s.src = 'cardkit.js'; s.onload = () => window.CardKit ? ok(window.CardKit) : no(); s.onerror = () => { kit = null; no(); }; document.head.append(s); }));
const edited = c => !!WORDS[c.id] || LINES.some(([k]) => (SHOWN[k] ?? true) !== (k !== 'info'));
const SVGS = new Map();
function drawCard(K, c) {
  const key = c.id + JSON.stringify([SHOWN, WORDS[c.id]]); if (SVGS.has(key)) return SVGS.get(key); const o = K.base(c.id, INFO(c)), on = k => SHOWN[k] ?? true, w = WORDS[c.id] || {}; let hid = 0;
  LINES.forEach(([k, , at, f]) => { if (at && w[k] !== undefined) at(o)[f] = w[k]; }); if (!on('name')) { o.name.text = ' '; } if (!on('model')) { o.title.text = ' '; } if (!on('year')) o.title.ys = 'none'; if (!on('model') && !on('year')) { o.title.on = false; hid++; } if (!on('home')) o.title.sub = false; if (!on('home') && !on('rare')) hid++; if (!on('fact')) { o.quote.on = false; hid++; } o.badge.on = on('badge'); o.badge.flag = on('flag'); o.rare.on = on('rare'); o.foot.on = on('foot'); if (!on('foot')) hid++; if (on('info')) { o.stats.on = true; hid -= 3; }
  o.photo.h = 196 + clamp(hid, 0, 3) * 16; const r = K.draw(o), url = r.mask ? `url("data:image/svg+xml,${encodeURIComponent(r.mask)}")` : '', out = { full: r.svg, foil: FOIL(c).replace(/-webkit-mask-image:[^;]+;mask-image:[^;]+;/, '').replace('<i class="fo"', `<i class="fo" data-m`), url }; if (SVGS.size > 14) SVGS.clear(); SVGS.set(key, out); return out;
}
// Puts the finished card on a body: the still image, or the live drawing once its lines have been changed.
function dress(b, c) { b.card = c; const K = window.CardKit; if (!K || !edited(c)) return b.face(FULL(c), FOIL(c)); const d = drawCard(K, c); b.face(d.full, d.foil); const m = $('[data-m]', b.el); if (m && d.url) m.style.webkitMaskImage = m.style.maskImage = d.url; }

/* ---------- the day ---------- */
function runDaily(root) {
  root.classList.add('dk', 'night'); root.innerHTML = '<div class="ui"></div><div class="table"></div><div class="over"></div>'; const ui = $('.ui', root), table = $('.table', root), over = $('.over', root);
  let dead = false, run = 0, clock = 0, timer = 0, VH = 652, VW = 390, relay = null; const M = { VW: 390, VH: 652, B: 350, cw: 270, zoom: 1, y: 0, zy: 0 }, S = { i: 0, total: 0, left: 0, res: [], kept: [], lots: false }, ends = [];
  const size = () => { const st = root.parentNode; VW = Math.min(460, st.clientWidth || 390); VH = (st.clientHeight || 700) - 48; M.VW = VW; M.VH = VH; M.B = Math.round(Math.min(VW * .93, (VH - 96) / 1.4)); M.cw = Math.round(Math.max(170, Math.min(VW * .74, (VH - 268) / 1.4))); M.y = Math.round(-VH / 2 + 58 + M.cw * .7); M.zy = Math.round(-VH / 2 + 12 + M.B * .7); root.style.setProperty('--B', M.B + 'px'); root.style.setProperty('--cw', M.cw + 'px'); root.style.setProperty('--vh', VH + 'px'); if (relay) relay(); }; size(); addEventListener('resize', size);
  const w = World(table, M), { Body, carry } = w; let deck = [], veil = null;
  const alive = () => !dead && root.isConnected, live = n => alive() && n === run, small = () => M.cw / M.B;
  const clear = () => { run++; clearInterval(clock); clearTimeout(timer); ends.splice(0).forEach(f => f()); w.all.forEach(b => b.gone()); table.innerHTML = ''; over.innerHTML = ''; veil = null; relay = null; deck = []; root.classList.remove('zoomed', 'peek'); return run; };
  const depth = d => ({ x: 0, y: M.y - Math.min(d, 5) * 4, s: small() * (1 - Math.min(d, 5) * .016), rx: 0, rz: d ? Math.sin(d * 7) * .9 : 0 });
  const newBody = (o = {}) => new Body(`<div class="bk">${BACK}</div><div class="fr"></div>`, o);
  const reset = () => Object.assign(S, { i: 0, total: 0, left: 0, res: [], kept: [] });
  const sample = () => { if (S.res.length === 10) return; S.res = TODAY.map((t, i) => { const ok = ![2, 7].includes(i), ms = 4000 + i * 900; return { id: t[0], ok, p: ok ? pts(ms) + (t[2] ? 1000 : 0) : 0, left: ok ? RULES.limit - ms : 0 }; }); S.total = S.res.reduce((a, r) => a + r.p, 0); S.left = S.res.reduce((a, r) => a + r.left, 0); };
  const dim = on => { if (on && !veil) { veil = el('veil'); veil.style.zIndex = 60; const born = now(); veil.onclick = e => { if (now() - born > 400 && e.currentTarget.shut) e.currentTarget.shut(); }; table.append(veil); anim(veil, [{ opacity: 0 }, { opacity: 1 }], 260, 'ease-out'); } else if (!on && veil) { const v = veil; veil = null; v.style.pointerEvents = 'none'; anim(v, [{ opacity: 1 }, { opacity: 0 }], 220, 'ease-out').then(() => v.remove()); } return veil; };

  /* the pack: open it, see it open, watch the wrapper leave, then the same cards become the deck */
  async function pack(way) {
    const me = clear(); reset(); way = WAYS[way] ? way : deal(); lastWay = way; const warm = TODAY.map(t => { const a = new Image(); a.src = `photos/${byId[t[0]].photo}.jpg`; const b = new Image(); b.src = `cards/${t[0]}.webp`; return a.decode ? a.decode().catch(() => {}) : 0; });
    ui.innerHTML = `<div class="open1"><p class="lead">${WAYS[way][1]}</p><div class="ways" role="group" aria-label="Ways to open the pack">${Object.keys(WAYS).map(k => `<button type="button" data-w="${k}" aria-pressed="${k === way}">${WAYS[k][0]}</button>`).join('')}</div><p class="links1"><button type="button" class="skip">Open it for me</button><button type="button" class="tune1">Motion tuning</button></p></div>`; $('.tune1', ui).onclick = tuning;
    const W = Math.round(Math.min(252, VW * .66, (VH - 250) / 1.42)), H = Math.round(W * 1.42), py = -Math.round(VH * .03), off = Math.max(VW, VH) * 1.15, s0 = W * .87 / M.B;
    const back = el('pack pb', '<div class="lay"><div class="face bf"><i class="crimp"></i><i class="crimp b"></i></div></div>'), front = packEl(LK, 0); $('.inner', front).remove(); [back, front].forEach((e, i) => { e.style.setProperty('--pw', W + 'px'); e.style.marginTop = -H / 2 + py + 'px'; e.style.zIndex = i ? 40 : 5; table.append(e); });
    deck = TODAY.map((t, i) => newBody({ y: py + H * .005, s: s0, ry: 180, z: 20 - i })); const main = $('.main', front), lead = $('.lead', ui);
    relay = null; const move = (o, k) => deck.map((b, i) => b.to(typeof o === 'function' ? o(i) : o, k));
    front.addEventListener('pointermove', e => { const b = front.getBoundingClientRect(); front.style.setProperty('--mx', clamp((e.clientX - b.left) / b.width) * 100 + '%'); front.style.setProperty('--my', clamp((e.clientY - b.top) / b.height) * 100 + '%'); });
    const q = { front, back, main, W, H, off, onend: f => ends.push(f), above(e) { e.style.marginTop = py - H / 2 - 66 + 'px'; table.append(e); }, lift: y => move({ y: py + y }, 420), rise: y => move(i => ({ y: py + y - i * .6 }), 150), burst: () => move(i => ({ s: s0 * 1.1, rz: Math.sin(i * 5) * 7 }), 260),
      fall: (share, turn) => Promise.all([back, front].map(e => anim(e, [{ transform: 'none' }, { transform: `translateY(${-10}px)`, offset: .16, easing: 'ease-in' }, { transform: `translateY(${VH * .5 + H}px) rotate(${turn}deg)` }], ms('leave', share), 'linear'))) };
    const o = OPENERS[way](q); $$('.ways button', ui).forEach(b => { b.onclick = () => { Snd.wake(); Snd.tick(); pack(b.dataset.w); }; }); $('.skip', ui).onclick = () => { Snd.wake(); $('.skip', ui).disabled = true; o.auto(); };
    const inn = [{ transform: 'translateY(70px) rotate(-4deg)', opacity: 0 }, { transform: 'none', opacity: 1 }]; [back, front].forEach(e => anim(e, inn, 520, SPRING)); deck.forEach(b => anim(b.el, [{ opacity: 0 }, { opacity: 0, offset: .9 }, { opacity: 1 }], 520));
    root.dataset.step = 'sealed'; await o.run; if (!live(me)) return; // the wrapper has left the screen
    root.dataset.step = 'open'; back.remove(); front.remove(); lead.textContent = 'Ten cards. Everyone gets the same ten.'; $('.ways', ui).style.visibility = 'hidden'; $('.links1', ui).style.visibility = 'hidden'; Snd.shine();
    const fs = Math.min(M.cw * .6, VW * .37) / M.B, sp = Math.min(27, (VW - fs * M.B * 1.42 - 8) / 9); await Promise.all(deck.map((b, i) => nap(i * 38).then(() => b.to({ x: (i - 4.5) * -sp, y: py + Math.abs(i - 4.5) ** 1.7 * 3.2 - 12, s: fs, rz: (i - 4.5) * -4.4 }, 'fan')))); if (!live(me)) return;
    root.dataset.step = 'fan'; await Promise.all([nap('show'), ...warm.map(p => Promise.race([p, WAIT(1500)]))]); if (!live(me)) return; // a beat with all ten face down
    root.dataset.step = 'gather'; anim(lead, [{ opacity: 1 }, { opacity: 0 }], 240); await Promise.all(deck.slice().reverse().map((b, k) => nap(k * 55).then(() => { if (!live(me)) return; Snd.tick(); return b.to(depth(9 - k), 'gather'); }))); if (!live(me)) return; play1(me);
  }

  /* ten rounds */
  function play1(me) {
    root.dataset.step = 'play'; relay = () => deck.forEach((b, d) => { if (!b.big && !b.hold) b.to(depth(d)); });
    ui.innerHTML = `<div class="game1"><div class="hud">${LOOKS.night.hud}</div><div class="hole"></div><div class="time"><i></i></div><div class="quiz wait"></div></div>`; over.innerHTML = '<div class="foot"></div>'; anim($('.game1', ui), [{ opacity: 0 }, { opacity: 1 }], 300, 'ease-out'); hud(); round(me);
  }
  const hud = was => { $$('.secs i', ui).forEach((d, i) => { const r = S.res[i]; d.className = r ? (r.ok ? 'ok' : 'no') : i === S.i ? 'now' : ''; }); const n = $('[data-n]', ui), t = $('[data-t]', ui); n.textContent = `${Math.min(10, S.i + 1)} of 10`; if (was === undefined) t.textContent = num(S.total); else countUp(was, S.total, 620, v => { t.textContent = num(v); }); };
  async function round(me) {
    const [id, wrong, bonus] = TODAY[S.i], c = byId[id], b = deck[0], quiz = $('.quiz', ui), foot = $('.foot', over), r = seeded(987654321 + S.i * 104729); r(); const opts = [label(c), ...wrong].map(t => [r(), t]).sort((a, z) => a[0] - z[0]).map(t => t[1]);
    quiz.className = 'quiz wait'; quiz.innerHTML = opts.map((t, k) => `<button type="button" class="ans"><i>${'ABCD'[k]}</i><span>${t}</span></button>`).join(''); foot.innerHTML = '<button type="button" class="give">Give up</button>'; root.dataset.n = S.i; hud(); b.locked = true; b.face(NEUTRAL(c, `Card ${S.i + 1} of 10`, bonus)); let done = false, peek = false;
    if (!b.can) { b.can = true; carry(b, { home: () => b.big ? [0, M.zy] : [0, M.y], tap: () => b.tap && b.tap(), down: () => b.first && b.first() }); }
    Snd.flip(); b.to({ y: M.y - 30, s: small() * 1.06 }, 'step'); await b.past(x => x.y < M.y - 20); if (!live(me)) return; b.to({ ...depth(0), ry: 0 }, 'flip'); await b.past(x => x.ry < 26); if (!live(me)) return; b.locked = false; quiz.className = 'quiz ask'; root.dataset.ask = S.i;
    const all = $$('.ans', quiz), bar = $('.time i', ui), t0 = now(); timer = setTimeout(() => answer(null, true), RULES.limit); (function tick() { if (done || !live(me)) return; const q = clamp(1 - (now() - t0) / RULES.limit); bar.style.transform = `scaleX(${q})`; bar.classList.toggle('low', q < .25); frame(tick); })();
    const zoom = on => { b.big = on; root.classList.toggle('zoomed', on); const v = dim(on); b.top(on ? 65 : 40); b.z0 = b.zi; if (v) v.shut = () => b.tap && b.tap(); return b.to(on ? { x: 0, y: M.zy, s: 1, rx: 0, ry: 0, rz: 0 } : { ...depth(0), ry: 0 }, on ? 'zoom' : 'step'); };
    // A tap on the card lifts it for a closer look, even before answering. The clock keeps going then, as it would in the game.
    b.tap = () => { if (done) return; peek = !peek; root.classList.toggle('peek', peek); Snd.flip(); zoom(peek); foot.innerHTML = peek ? '<button type="button" class="go backto">Back to the answers</button>' : '<button type="button" class="give">Give up</button>'; if (peek) $('.backto', foot).onclick = b.tap; else $('.give', foot).onclick = () => answer(null); };
    async function answer(btn, late) {
      if (done || !live(me)) return; done = true; clearTimeout(timer); const took = now() - t0, said = btn ? $('span', btn).textContent : '', ok = said === label(c), p = ok ? pts(took) + (bonus ? RULES.bonus : 0) : 0, was = S.total; if (peek) { root.classList.remove('peek'); zoom(false); } b.tap = null;
      all.forEach(x => { x.disabled = true; const t = $('span', x).textContent; x.classList.add(t === label(c) ? 'yes' : x === btn ? 'no' : 'dim'); }); S.res.push({ id, ok, p, left: ok ? RULES.limit - took : 0 }); S.left += ok ? RULES.limit - took : 0; S.total += p; foot.innerHTML = ''; const fr = $('.fr', b.el);
      if (ok) {
        Snd.yes(); const old = fr.innerHTML; dress(b, c); fr.insertAdjacentHTML('afterbegin', `<div class="under">${old}</div>`); const f = $('.full', fr), fo = $('.fo', fr), st = el('burst', `<b>+${num(p)}</b>${extra(bonus)}`); fo.style.opacity = 0; b.el.append(st); Snd.shine(); anim(st, [{ transform: 'scale(3) rotate(30deg)', opacity: 0 }, { transform: 'scale(.9) rotate(-15deg)', opacity: 1, offset: .7 }, { transform: 'scale(1) rotate(-12deg)', opacity: 1 }], 340);
        await anim(f, [{ clipPath: 'circle(0% at 50% 36%)' }, { clipPath: 'circle(92% at 50% 36%)' }], ms('fill'), 'cubic-bezier(.3,.1,.2,1)'); if (!live(me)) return; f.style.clipPath = ''; fo.style.opacity = ''; $('.under', fr).remove(); hud(was); await nap('beat'); if (!live(me)) return;
        anim(st, [{ transform: 'scale(1) rotate(-12deg)', opacity: 1 }, { transform: 'translate(20px,-150px) scale(.2) rotate(20deg)', opacity: 0 }], 380).then(() => st.remove()); root.dataset.ask = ''; if (b.hold) await b.to({}); Snd.slide(); const z = zoom(true); next(true); if (!CALM) { await b.past(x => x.s > .97); if (live(me) && !b.hold && b.big) { b.v.ry += 150; b.v.rx -= 60; b.still = false; b.to({}); } } await z;
      } else { Snd.no(); b.el.classList.add('missed'); $('.low', fr).innerHTML = `<p>The answer</p><b>${label(c)}</b><em>${said ? 'You said ' + said : late ? 'Out of time' : 'You gave up'}</em>`; b.v.x += 900; b.still = false; b.to({}, 260, 9); hud(was); await nap(420); if (!live(me)) return; root.dataset.ask = ''; next(false); }
    }
    function next(ok) {
      foot.innerHTML = `<div class="rate">${RATE}</div><button type="button" class="go cont">${S.i < 9 ? 'Next' : 'See your score'}</button>`; $$('.rate button', foot).forEach(x => { x.onclick = () => { const on = x.classList.contains('on'); $$('.rate button', foot).forEach(y => y.classList.remove('on')); if (!on) x.classList.add('on'); }; });
      if (ok) { const t = el('ztop', `<button type="button" class="info">Edit card info</button>${S.res.filter(x => x.ok).length < 2 ? '<span>Drag it around, or flick it to spin it.</span>' : ''}`); over.append(t); $('.info', t).onclick = () => panel(b, () => zoom(true)); }
      $('.cont', foot).onclick = async e => {
        e.currentTarget.disabled = true; const t = $('.ztop', over), sh = $('.sheet1', over); if (t) t.remove(); if (sh) sh.remove(); foot.innerHTML = ''; quiz.className = 'quiz wait'; b.tap = null; const last = S.i === 9; b.big = false; root.classList.remove('zoomed'); dim(false); b.locked = true; b.hold = false; S.i++; await shuffle(b, me, last); if (!live(me)) return; last ? finish() : round(me);
      };
    }
    all.forEach(x => { x.onclick = () => answer(x); }); $('.give', foot).onclick = () => answer(null);
  }
  // Front of the deck to the back: up and out, round the side, in behind the others while they step forward.
  async function shuffle(b, me, last) {
    b.top(65); Snd.slide(); const side = M.cw * .98, s = small(); b.to({ x: side, y: M.y - 34, s: s * .86, rx: 6, ry: -34, rz: 13 }, 'out'); await b.past(x => x.x > side * .8 && x.s < s * 1.2); if (!live(me)) return;
    deck.push(deck.shift()); b.top(5); Snd.flip(); b.el.classList.remove('missed-now'); const home = b.to({ ...depth(9), ry: 0 }, 'tuck'); deck.slice(0, 9).forEach((o, d) => { o.top(40 - d); setTimeout(() => { if (live(me)) o.to(depth(d), 'step'); }, ms(80 + d * 26)); }); if (!last) await b.past(x => x.x < side * .35); else await home; b.top(31); b.fo = null; const f = $('.fo', b.el), g = $('.gl', b.el); if (f) f.remove(); if (g) g.remove(); Snd.tick();
  }

  /* score and leaderboard */
  function finish() {
    sample(); const me = deck.length ? run : clear(); relay = null; root.dataset.step = 'score'; const st = standing(S.total, S.left), hit = S.res.filter(r => r.ok).length; deck.forEach((b, i) => { b.locked = true; b.to({ y: VH * .5 + M.cw * .9, rz: (i - 4.5) * 5, x: (i - 4.5) * 14 }, 90); }); over.innerHTML = '';
    ui.innerHTML = `<div class="layer fin"><div class="hero">${LOOKS.night.hero}</div><p class="lead">Daily pack, ${DAY}</p><h2 class="tot"><b>0</b><span>points</span></h2><p class="hit">${hit} of 10 right</p><ol class="ten">${S.res.map(r => `<li class="${r.ok ? 'ok' : ''}">${r.p ? num(r.p) : '0'}</li>`).join('')}</ol><dl class="stats"><div><dt>Rank</dt><dd>#${st.rank}</dd></div><div><dt>Players</dt><dd>${st.players}</dd></div><div><dt>Top</dt><dd>${st.top}%</dd></div></dl><h3>Today’s leaderboard</h3>${board(LK, st)}</div><div class="bar1"><button type="button" class="go keep">${hit ? (hit > 1 ? 'Choose your 2 cards' : 'Choose your card') : 'Open your binder'}</button></div>`;
    const tb = $('.tot b', ui); countUp(0, S.total, 1500, v => { tb.textContent = num(v); }).then(() => { if (live(me)) Snd.yes(); }); $$('.ten li', ui).forEach((l, i) => anim(l, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, SPRING, 110 * i)); anim($('.board .me', ui), [{ transform: 'translateX(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 500, SPRING, 1400);
    $('.keep', ui).onclick = () => { Snd.wake(); hit ? choose() : after('cards'); };
  }

  /* keep two: drag them into the two pockets, or tap */
  async function choose() {
    sample(); let me = run; if (deck.length !== 10) { me = clear(); deck = TODAY.map((t, i) => newBody({ y: VH * .5 + M.cw * .9, s: small() * .5, z: 40 - i })); } root.dataset.step = 'choose'; clearInterval(clock);
    const need = Math.min(2, S.res.filter(r => r.ok).length), pick = [null, null].slice(0, need), top = 92, low = 74, rows = 3, gap = 9, H = VH - top - low, h = Math.min((H - 12 - gap * 3) / 4.1, ((VW - 28 - gap * 3) / 4) * 1.4), cw = h / 1.4, ph = h * 1.04;
    ui.innerHTML = `<div class="pick1"><h2>${need > 1 ? 'Keep two of these' : 'Keep this one'}</h2><p class="sub" role="status"></p></div>`; over.innerHTML = `<div class="bar1"><button type="button" class="go add" disabled>Choose ${need}</button></div>`; const add = $('.add', over), why = $('.sub', ui);
    const pk = pick.map((_, i) => { const e = el('pocket', `<span>${need > 1 ? 'Pocket ' + (i + 1) : 'Pocket'}</span>`), x = need > 1 ? (i ? 1 : -1) * (cw * .5 + 12) : 0, y = VH / 2 - low - ph / 2 - 4; Object.assign(e.style, { width: cw + 10 + 'px', height: ph + 6 + 'px', transform: `translate(${x}px,${y}px)`, margin: `${-(ph + 6) / 2}px 0 0 ${-(cw + 10) / 2}px`, zIndex: 2 }); table.append(e); return { e, x, y }; });
    const put = i => { const row = i / 4 | 0, n = row < 2 ? 4 : 2, col = i % 4; return { x: (col - (n - 1) / 2) * (cw + gap), y: -VH / 2 + top + h / 2 + row * (h + gap), s: cw / M.B, rx: 0, ry: 0, rz: 0 }; };
    const by = TODAY.map(t => deck.find(b => b.card && b.card.id === t[0]) || null), used = new Set(by.filter(Boolean)); const rest = deck.filter(b => !used.has(b)); deck = by.map(b => b || rest.shift());
    const where = i => { const k = pick.indexOf(i); return k >= 0 ? { x: pk[k].x, y: pk[k].y, s: cw / M.B * 1.04, rx: 0, ry: 0, rz: 0 } : put(i); };
    const show = () => { deck.forEach((b, i) => { if (!b.hold) { b.top(pick.includes(i) ? 30 : 20); b.z0 = b.zi; b.to(where(i), 'pick'); } }); const n = pick.filter(x => x !== null).length; add.disabled = n < need; add.textContent = n < need ? `Choose ${need - n} more` : need > 1 ? 'Put both in my binder' : 'Put it in my binder'; const l = pick.filter(x => x !== null).pop(); if (l === undefined) { why.textContent = need > 1 ? 'Drag two into the pockets, or tap them.' : 'Drag it into the pocket, or tap it.'; return; } const c = byId[TODAY[l][0]], g = bookOf(pick.filter(x => x !== null).map(x => byId[TODAY[x][0]]), S.lots).set.find(x => x.items.includes(c)); why.innerHTML = `<b>${label(c)}</b> takes ${g.name} to ${g.have} of ${g.all}.`; };
    const choose1 = (i, k) => { const was = pick.indexOf(i); if (was >= 0) pick[was] = null; if (k === undefined) { if (was >= 0) return show(); k = pick.indexOf(null); if (k < 0) k = need - 1; } pick[k] = i; Snd.tick(); Snd.shine(); show(); };
    deck.forEach((b, i) => {
      const r = S.res[i], c = byId[r.id]; b.locked = !r.ok; b.big = false; b.el.classList.toggle('no', !r.ok); b.el.classList.remove('missed'); if (r.ok) { if (!b.card) dress(b, c); if (!$('.fo', b.el)) { $('.fr', b.el).insertAdjacentHTML('beforeend', FOIL(c)); } b.fo = $('.fr', b.el); } else b.face(`<div class="nope"><img src="photos/${c.photo}.jpg" alt=""><span>${label(c)}</span></div>`);
      // the same card gets new hands for this screen
      const e = b.el, n = e.cloneNode(false); while (e.firstChild) n.append(e.firstChild); e.replaceWith(n); b.el = n; if (b.fo) b.fo = $('.fr', n); b.can = false; b.v = { x: 0, y: 0, s: 0, rx: 0, ry: 0, rz: 0 }; n.tabIndex = r.ok ? 0 : -1; n.setAttribute('role', 'button'); n.setAttribute('aria-label', (r.ok ? 'Keep ' : 'Not available: ') + label(c)); n.onkeydown = ev => { if (r.ok && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); choose1(i); } };
      const near = () => pk.findIndex(p => Math.abs(b.at[0] - p.x) < cw * .62 && Math.abs(b.at[1] - p.y) < h * .62); carry(b, { tap: () => choose1(i), move: () => { const k = near(); pk.forEach((p, j) => p.e.classList.toggle('hot', j === k)); }, drop: () => { pk.forEach(p => p.e.classList.remove('hot')); let k = near(); if (k >= 0) { choose1(i, k); return true; } if (pick.includes(i)) { choose1(i); return true; } return false; } });
      setTimeout(() => { if (live(me)) b.to(where(i), 'pick'); }, ms(i * 55));
    }); show(); relay = null;
    add.onclick = async () => { add.disabled = true; Snd.yes(); S.kept = pick.map(i => byId[TODAY[i][0]]); const two = pick.map(i => deck[i]); deck.forEach(b => { b.locked = true; if (!two.includes(b)) b.to({ y: VH * .5 + 300 }, 80); }); pk.forEach(p => anim(p.e, [{ opacity: 1 }, { opacity: 0 }], 240)); ui.innerHTML = over.innerHTML = ''; await Promise.all(two.map((b, i) => { b.top(68 + i); return b.to({ x: two.length > 1 ? (i ? 1 : -1) * VW * .23 : 0, y: -VH * .04, s: VW * .42 / M.B, rz: i ? 5 : -5 }, 'zoom'); })); if (!live(me)) return; deck.filter(b => !two.includes(b)).forEach(b => b.gone()); pk.forEach(p => p.e.remove()); after('cards', two); };
  }

  /* after the day: binder, leaderboard, tomorrow */
  function after(tab, arrive) {
    sample(); if (!S.kept.length && S.res.some(r => r.ok) && !arrive) S.kept = [byId.p504, byId.a156].filter(c => S.res.find(r => r.id === c.id && r.ok)); let me = run; if (!Array.isArray(arrive)) me = clear(); clearInterval(clock); deck = []; root.dataset.step = tab;
    ui.innerHTML = `<div class="layer in after ${tab}"></div><nav class="tabs">${[['cards', 'Binder'], ['board', 'Leaderboard'], ['tomorrow', 'Tomorrow']].map(([k, t]) => `<button type="button" data-t="${k}"${k === tab ? ' aria-current="page"' : ''}>${t}</button>`).join('')}</nav>`; over.innerHTML = ''; const body = $('.layer', ui); $$('.tabs button', ui).forEach(b => { b.onclick = () => { Snd.wake(); after(b.dataset.t); }; });
    if (tab === 'board') { const st = standing(S.total, S.left); body.innerHTML = `<h2>Today’s leaderboard</h2><p class="sub">You’re ${st.rank} of ${st.players}, with ${num(S.total)} points.</p>${board(LK, st)}`; } if (tab === 'tomorrow') tomorrow(body); if (tab === 'cards') binder(body, arrive, me);
  }
  async function binder(body, arrive, me) {
    const bk = bookOf(S.kept, S.lots), P = bk.pages, find = id => P.findIndex(p => p.items.some(x => x.c.id === id && !x.c.gap)); let at = Math.max(0, S.kept[0] ? find(S.kept[0].id) : 0), busy = false, out = null; relay = null; root.dataset.pages = P.length;
    body.innerHTML = `<div class="bhead"><h2>Your binder</h2><p><b>${bk.have}</b> of ${bk.all} cards</p><i class="prog"><i style="width:${bk.have / bk.all * 100}%"></i></i></div><div class="chips">${bk.set.map((s, i) => `<button type="button" data-k="${i}"><b>${s.name}</b><span>${s.have}/${s.all}</span><i style="width:${s.have / s.all * 100}%"></i></button>`).join('')}</div>
      <div class="desk"><div class="book1"><i class="edge l"></i><i class="edge r"></i><div class="spread"></div><i class="ring"></i><i class="ring"></i><i class="ring"></i></div></div><div class="turnp"><button type="button" class="pv" aria-label="Previous page">‹</button><span></span><button type="button" class="nx" aria-label="Next page">›</button><button type="button" class="many">${S.lots ? 'See 20 cards' : 'See 60+ cards'}</button></div>`;
    const book = $('.book1', body), spread = $('.spread', body), say = $('.turnp span', body), desk = $('.desk', body), avail = Math.max(250, VH - 58 - 52 - 66 - 48 - 22), pw = Math.floor(Math.min((VW - 24 - 34 - 26) / 3, (avail - 60) / 3 / 1.4)); book.style.setProperty('--pk', pw + 'px');
    const page = i => { const p = P[i]; if (!p) return '<section class="pg blank"></section>'; return `<section class="pg" data-i="${i}"><h3>${p.s.name}${p.of > 1 ? `<small>${p.n} of ${p.of}</small>` : ''}<b>${p.s.have}/${p.s.all}</b></h3><div class="pk9">${p.items.map(({ c, no }) => c.gap ? `<div class="slot gapc"><u>${no}</u><span>${label(c)}</span></div>` : `<div class="slot"><button type="button" class="slotb${isNew(c, S.kept) ? ' new' : ''}" data-id="${c.id}" aria-label="Open ${label(c)}"><img src="cards/${c.id}.webp" alt="" draggable="false">${isNew(c, S.kept) ? '<u>New</u>' : ''}</button></div>`).join('')}${'<div class="slot none"></div>'.repeat(9 - p.items.length)}</div></section>`; };
    const mark1 = () => { say.textContent = `Page ${at + 1} of ${P.length}`; $('.pv', body).disabled = !at; $('.nx', body).disabled = at === P.length - 1; mark(body, P[at].k); const f = at / Math.max(1, P.length - 1); book.style.setProperty('--el', 3 + f * 12 + 'px'); book.style.setProperty('--er', 15 - f * 12 + 'px'); root.dataset.page = at; [at - 1, at + 1].forEach(i => P[i] && P[i].items.forEach(({ c }) => { if (!c.gap) { const m = new Image(); m.src = `cards/${c.id}.webp`; } })); };
    const rest = () => { spread.innerHTML = page(at); mark1(); };
    // A page that turns on the rings. p runs from 0, flat on the right, to 1, turned over to the left.
    const leaf = (html, p0) => { const e = el('leaf', `<div class="lf">${html}</div><div class="lb"></div><i class="shade"></i>`); spread.append(e); const L = { e, p: 0, set(p) { this.p = p; const a = p * 180; e.style.transform = `perspective(1500px) rotateY(${-a}deg)`; e.classList.toggle('over', a > 90); $('.shade', e).style.opacity = Math.sin(p * Math.PI) * .5; e.style.opacity = p > .82 ? (1 - p) / .18 : 1; } }; L.set(p0); return L; };
    const turn = async to => {
      to = clamp(to, 0, P.length - 1); if (busy || out || to === at) return; busy = true; const d = to > at ? 1 : -1, n = Math.min(5, Math.abs(to - at)), old = at; at = to;
      if (CALM) { rest(); await anim(spread, [{ opacity: .15 }, { opacity: 1 }], 260, 'ease-out'); busy = false; return; } const leaves = Array.from({ length: n }, (_, i) => d > 0 ? leaf(i ? blank : page(old), 0) : leaf(i === n - 1 ? page(to) : blank, 1)); spread.firstElementChild.outerHTML = d > 0 ? page(to) : page(old); leaves.forEach((l, i) => { l.e.style.zIndex = d > 0 ? 20 - i : 10 + i; });
      await Promise.all(leaves.map((l, i) => nap(i * 85).then(() => { Snd.flip(); return tween(ms('page', n > 1 ? .8 : 1), t => l.set(d > 0 ? t : 1 - t), easeInOut); }))); if (!alive() || !spread.isConnected) return; rest(); busy = false;
    }, blank = '<section class="pg"><div class="pk9">' + '<div class="slot none"></div>'.repeat(9) + '</div></section>';
    // A finger on the page itself (not on a card) turns it.
    let sw = null; spread.addEventListener('pointerdown', v => { if (busy || out || v.target.closest('.slotb')) return; Snd.wake(); sw = { x: v.clientX, t: now(), d: 0, id: v.pointerId }; try { spread.setPointerCapture(v.pointerId); } catch (_) {} });
    spread.addEventListener('pointermove', v => { if (!sw || v.pointerId !== sw.id) return; const dx = v.clientX - sw.x, W = spread.clientWidth || 340; if (!sw.d) { if (Math.abs(dx) < 10) return; const d = dx < 0 ? 1 : -1; if (!P[at + d]) return; sw.d = d; sw.l = d > 0 ? leaf(page(at), 0) : leaf(page(at - 1), 1); if (d > 0) spread.firstElementChild.outerHTML = page(at + 1); } sw.p = clamp(sw.d > 0 ? -dx / W : 1 - dx / W); if (!CALM) sw.l.set(sw.p); });
    const letgo = async v => { if (!sw || v.pointerId !== sw.id) return; const s = sw; sw = null; if (!s.d) return; busy = true; const done = s.d > 0 ? s.p > .28 || (now() - s.t < 320 && s.p > .1) : s.p < .72 || (now() - s.t < 320 && s.p < .9), end = (s.d > 0) === done ? 1 : 0, a = s.p; if (done) { at += s.d; Snd.flip(); } await tween(ms('page', .15 + .7 * Math.abs(end - a)), t => s.l.set(lerp(a, end, t)), t => 1 - (1 - t) ** 2); if (!spread.isConnected) return; rest(); busy = false; }; spread.addEventListener('pointerup', letgo); spread.addEventListener('pointercancel', letgo);
    // Any card can be lifted out of its pocket, carried about, and it goes back in when you let go. A tap opens it full screen.
    const spot = s => { const a = s.getBoundingClientRect(), r = table.getBoundingClientRect(); return { x: a.left - r.left - r.width / 2 + a.width / 2, y: a.top - r.top - r.height / 2 + a.height / 2, s: (a.width || pw) / M.B, rx: 0, ry: 0, rz: 0 }; };
    const lift1 = (s, v) => {
      if (busy || out) return; const c = byId[s.dataset.id], h = spot(s), b = newBody({ ...h, z: 66 }); dress(b, c); out = b; s.classList.add('away'); b.t = { ...h }; let big = false;
      const back = async () => { big = false; b.big = false; dim(false); over.innerHTML = ''; root.classList.remove('zoomed'); b.locked = true; await b.to({ ...spot(s), rx: 0, ry: 0, rz: 0 }, 'pocket'); s.classList.remove('away'); b.gone(); if (out === b) out = null; Snd.tick(); };
      const open = () => { if (big) return back(); big = b.big = true; Snd.wake(); Snd.shine(); root.classList.add('zoomed'); dim(true).shut = back; b.top(67); b.z0 = 67; const f = b.to({ x: 0, y: M.zy, s: 1, rx: 0, ry: 0, rz: 0 }, 'zoom'); over.innerHTML = `<div class="foot"><p class="who"><b>${label(c)}</b>${c.set === 'today' ? `${c.year}, ${c.country}` : 'Sample, stand-in photo'}</p><button type="button" class="go close1">Back to binder</button></div><div class="ztop"><button type="button" class="info">Edit card info</button><span>Drag it around, or flick it to spin it.</span></div>`; $('.close1', over).onclick = back; $('.info', over).onclick = () => panel(b, () => b.to({ x: 0, y: M.zy, s: 1 }, 'zoom')); return f; };
      carry(b, { z: 67, home: () => big ? [0, M.zy] : [h.x, h.y], tap: open, drop: () => { if (big) return false; b.locked = true; b.to({ ...spot(s) }, 'pocket').then(() => { s.classList.remove('away'); b.gone(); if (out === b) out = null; Snd.tick(); }); return true; } });
      if (v) { const e = new PointerEvent('pointerdown', { clientX: v.clientX, clientY: v.clientY, pointerId: v.pointerId, pointerType: v.pointerType, bubbles: false }); b.el.dispatchEvent(e); relayTo = b.el; } else open();
    }; let relayTo = null;
    // The finger went down on the pocket, so its moves are passed on to the card that came out of it.
    spread.addEventListener('pointerdown', v => { const s = v.target.closest('.slotb'); if (!s || relayTo) return; v.preventDefault(); lift1(s, v); try { spread.setPointerCapture(v.pointerId); } catch (_) {} }); const pass = v => { if (!relayTo) return; const t = relayTo; if (v.type !== 'pointermove') relayTo = null; t.dispatchEvent(new PointerEvent(v.type, { clientX: v.clientX, clientY: v.clientY, pointerId: v.pointerId })); }; ['pointermove', 'pointerup', 'pointercancel'].forEach(k => spread.addEventListener(k, pass)); spread.addEventListener('click', v => { const s = v.target.closest('.slotb'); if (s && v.detail === 0 && !out) lift1(s); });
    $('.pv', body).onclick = () => turn(at - 1); $('.nx', body).onclick = () => turn(at + 1); $$('.chips button', body).forEach((b, k) => { b.onclick = () => { Snd.wake(); turn(P.findIndex(p => p.k === k)); }; }); $('.many', body).onclick = () => { S.lots = !S.lots; after('cards'); };
    if (!Array.isArray(arrive)) return rest();
    // today's cards arrive: the binder comes up, turns to the right page, and each card slides into its pocket
    at = 0; rest(); busy = true; const hide = () => S.kept.forEach((c, i) => { if (!arrive[i].in) { const s = $(`.slotb[data-id="${c.id}"]`, spread); if (s) s.classList.add('away'); } }); hide(); anim(desk, [{ transform: 'translateY(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, 'ease-out');
    for (let i = 0; i < arrive.length; i++) { const b = arrive[i], c = S.kept[i]; if (!live(me)) return; const p = find(c.id); busy = false; const t = turn(p); hide(); await t; busy = false; hide(); await nap(140); if (!live(me) || !spread.isConnected) return; const s = $(`.slotb[data-id="${c.id}"]`, spread); b.top(69); await b.to({ ...spot(s), rz: 0 }, 'pocket'); if (!live(me)) return; b.in = 1; s.classList.remove('away'); b.gone(); Snd.shine(); Snd.tick(); anim(s, [{ filter: 'brightness(2.2)' }, { filter: 'none' }], 600).then(() => { s.style.filter = ''; }); await nap(420); } busy = false;
  }
  function tomorrow(body) {
    const n = new Date(), end = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1), at = new Date(end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), g = bookOf(S.kept, S.lots).set.filter(x => x.all > x.have && x.have).sort((a, b) => b.have / b.all - a.have / a.all)[0];
    body.innerHTML = `<h2>Tomorrow’s pack</h2><div class="spot"></div><p class="left"><b>00:00:00</b><span>until it opens, at ${at} your time</span></p>${g ? `<p class="want">Your ${g.name} set is at <b>${g.have} of ${g.all}</b>. Still out there: ${g.items.filter(c => c.gap).slice(0, 3).map(label).join(', ')}.</p>` : ''}<div class="streak"><h3>6 days in a row</h3><ol>${Array.from({ length: 7 }, (_, i) => `<li class="${i < 6 ? 'on' : 'next'}">${i + 1}</li>`).join('')}</ol><div class="foils">${[['Silver', 'every day', 0], ['Prism', 'from day 7', 1], ['Gold', 'from day 30', 2]].map(([a, b, t]) => `<figure><div class="pack mini"><div class="lay main">${FACE(LK, t)}</div></div><figcaption><b>${a}</b>${b}</figcaption></figure>`).join('')}</div><p class="fine">The foil only changes how the pack looks. The streak is a sample.</p><button type="button" class="go again">Open another pack now</button></div>`;
    const pk = packEl(LK, 1, new Date(end + 432e5).toLocaleDateString('en-CA', { day: 'numeric', month: 'short', timeZone: 'UTC' })); pk.classList.add('sealed'); $('.spot', body).append(pk); $('.again', body).onclick = () => { Snd.wake(); pack(); }; const t = $('.left b', body), tick = () => { if (!t.isConnected) return clearInterval(clock); const s = Math.max(0, Math.floor((end - Date.now()) / 1000)); t.textContent = [s / 3600 | 0, s / 60 % 60 | 0, s % 60].map(v => String(v).padStart(2, '0')).join(':'); }; tick(); clock = setInterval(tick, 1000);
  }

  /* the card's lines: show, hide or reword them, on the real card design */
  async function panel(b, back) {
    if ($('.sheet1', over)) return; const c = b.card, sh = el('sheet1', '<p class="wait1">Loading the card design</p>'); over.append(sh); root.classList.add('editing'); const s = clamp((VH * .52 - 16) / (M.B * 1.4), .3, 1); b.to({ x: 0, y: -VH / 2 + 8 + M.B * .7 * s, s, rx: 0, ry: 0, rz: 0 }, 'zoom'); const shut = () => { sh.remove(); root.classList.remove('editing'); back(); };
    let K; try { K = await loadKit(); } catch (_) { sh.innerHTML = '<p>The card design didn’t load.</p><button type="button" class="go">Close</button>'; $('button', sh).onclick = shut; return; } if (!sh.isConnected) return; const o = K.base(c.id, INFO(c)); let wait = 0;
    const redraw = () => { clearTimeout(wait); wait = setTimeout(() => { if (b.el.isConnected) dress(b, c); }, 60); };
    sh.innerHTML = `<header><b>What the card shows</b><button type="button" class="done1">Done</button></header><div class="rows">${LINES.map(([k, n, at, f]) => { const v = at ? (WORDS[c.id] || {})[k] ?? at(o)[f] : ''; return `<div><button type="button" role="switch" aria-checked="${SHOWN[k] ?? true}" data-k="${k}" aria-label="Show ${n.toLowerCase()}"><i></i></button>${at ? `<label><span>${n}</span><input data-k="${k}" maxlength="120" autocomplete="off" spellcheck="false" value="${String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></label>` : `<span>${n}</span>`}</div>`; }).join('')}</div><p class="fine">Switches apply to every card you open here. Words apply to this card.</p>`;
    $('.done1', sh).onclick = shut; $$('[role=switch]', sh).forEach(x => { x.onclick = () => { const on = x.getAttribute('aria-checked') !== 'true'; x.setAttribute('aria-checked', on); SHOWN[x.dataset.k] = on; Snd.tick(); redraw(); }; }); $$('input', sh).forEach(x => { x.oninput = () => { (WORDS[c.id] ||= {})[x.dataset.k] = x.value || ' '; redraw(); }; });
  }

  /* motion tuning: change any timing and feel it straight away */
  const DIALS = [['leave', 'Wrapper leaves'], ['fan', 'Cards fan out'], ['show', 'Fan stays open'], ['gather', 'Fan to deck'], ['flip', 'Card turns over'], ['fill', 'Answer fills in'], ['beat', 'Pause before zoom'], ['zoom', 'Zoom'], ['out', 'Shuffle, going out'], ['tuck', 'Shuffle, tucking in'], ['home', 'Springs back'], ['page', 'Page turns'], ['pocket', 'Into the pocket']];
  function tuning() {
    const old = $('.tune', root); if (old) return old.remove(); const t = el('sheet1 tune'), keep = () => { try { localStorage.setItem('ag-tune', JSON.stringify(TUNE)); } catch (_) {} }; root.append(t);
    const draw = () => { t.innerHTML = `<header><b>Motion tuning</b><button type="button" class="done1">Done</button></header><div class="dials"><label><span>Overall speed</span><input type="range" data-k="speed" min=".4" max="2" step=".05" value="${TUNE.speed}"><output>${TUNE.speed.toFixed(2)}×</output></label>${DIALS.map(([k, n]) => `<label><span>${n}</span><input type="range" data-k="${k}" min="0" max="2000" step="10" value="${TUNE[k][0]}"><output>${TUNE[k][0]} ms</output></label>${TUNE[k].length > 1 ? `<label class="bn"><span>bounce</span><input type="range" data-k="${k}" data-b="1" min="0" max=".6" step=".01" value="${TUNE[k][1]}"><output>${Math.round(TUNE[k][1] * 100)}%</output></label>` : ''}`).join('')}</div><div class="calm1"><button type="button" role="switch" aria-checked="${CALM}" aria-label="Calmer motion"><i></i></button><span>Calmer motion</span></div><p class="fine">This phone asks for reduced motion: ${ASKS_LESS ? 'yes' : 'no'}.</p><div class="two"><button type="button" class="soft copy1">Copy values</button><button type="button" class="soft reset1">Reset</button></div>`;
      $('.done1', t).onclick = () => t.remove(); $$('input', t).forEach(x => { x.oninput = () => { const k = x.dataset.k, v = +x.value; if (k === 'speed') TUNE.speed = v; else TUNE[k][x.dataset.b ? 1 : 0] = x.dataset.b ? v : Math.max(1, v); x.nextElementSibling.textContent = k === 'speed' ? v.toFixed(2) + '×' : x.dataset.b ? Math.round(v * 100) + '%' : v + ' ms'; keep(); }; });
      $('[role=switch]', t).onclick = e => { CALM = !CALM; e.currentTarget.setAttribute('aria-checked', CALM); document.documentElement.classList.toggle('calm', CALM); try { localStorage.setItem('ag-motion', CALM ? 'calm' : 'full'); } catch (_) {} }; $('.reset1', t).onclick = () => { Object.assign(TUNE, JSON.parse(JSON.stringify(TUNE0))); keep(); draw(); };
      $('.copy1', t).onclick = e => { const b = e.currentTarget, say = x => { b.textContent = x; setTimeout(() => { b.textContent = 'Copy values'; }, 1600); }, txt = [`Speed ${TUNE.speed}`, ...DIALS.map(([k, n]) => `${n}: ${TUNE[k][0]} ms${TUNE[k].length > 1 ? `, bounce ${Math.round(TUNE[k][1] * 100)}%` : ''}`)].join('\n'); try { navigator.clipboard.writeText(txt).then(() => say('Copied'), () => say('Copying is blocked')); } catch (_) { say('Copying is blocked'); } }; }; draw();
  }
  const JUMP = { tune: tuning, pack: () => pack(), deck: () => { const me = clear(); reset(); deck = TODAY.map((t, i) => newBody({ ...depth(i), ry: 180, z: 40 - i })); play1(me); }, score: () => { clear(); finish(); }, pick: () => { clear(); choose(); }, cards: () => { clear(); sample(); after('cards'); }, tomorrow: () => after('tomorrow') };
  const j = $('#jump'), m = $('#mute'); j.hidden = m.hidden = false; j.value = ''; j.onchange = () => { const k = j.value; j.value = ''; if (JUMP[k]) JUMP[k](); }; const mt = () => { m.classList.toggle('off', !Snd.on); m.setAttribute('aria-label', Snd.on ? 'Turn sound off' : 'Turn sound on'); }; mt(); m.onclick = () => { Snd.on = !Snd.on; try { localStorage.setItem('ag-mute', Snd.on ? '0' : '1'); } catch (_) {} mt(); if (Snd.on) { Snd.wake(); Snd.tick(); } };
  root.dbg = { w, S, get deck() { return deck; }, M, pack }; pack();
  return () => { dead = true; clear(); w.end(); removeEventListener('resize', size); j.hidden = m.hidden = true; };
}
const RATE = '<button type="button" aria-label="Good photo"><svg viewBox="0 0 24 24"><path d="M7 21V10l4-7c1.600 0 2.500 1.200 2.200 2.800L12.500 9H19c1.300 0 2.200 1.200 1.900 2.400l-1.700 7c-.4 1.600-1.400 2.600-3 2.600H7zM3 10h2.500v11H3z"/></svg></button><button type="button" aria-label="Bad photo"><svg viewBox="0 0 24 24"><path d="M17 3v11l-4 7c-1.600 0-2.500-1.200-2.200-2.800l.7-3.200H5c-1.300 0-2.200-1.200-1.900-2.400l1.700-7C5.200 4 6.200 3 7.800 3H17zM21 14h-2.500V3H21z"/></svg></button><button type="button" aria-label="Report this photo"><svg viewBox="0 0 24 24"><path d="M5 2h2v20H5zM8.500 3H20l-3 5 3 5H8.500z"/></svg></button>';
NAMES.daily = 'The daily pack'; GAMES.daily = { start: runDaily };
})();
