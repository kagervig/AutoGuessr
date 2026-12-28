// The Daily as a pack of ten cards. One flow, five looks (looks.js).
// Rules copied from the game's code: 10 cards, 4 answers, 30 seconds each, once a day, new day at midnight UTC.
const RULES = { cards: 10, limit: 30000, right: 700, speed: 100, times: 1.7, bonus: 1000 };
const BONUS = { rare: 'Rare find', hard: 'Hardcore image', cotd: 'Car of the Day' };
const byId = Object.fromEntries(CARDS.map(c => [c.id, c]));
const label = c => c.make + ' ' + c.model;
const num = n => Math.round(n).toLocaleString('en-CA');
const pts = ms => Math.floor((RULES.right + Math.max(0, Math.round(RULES.speed * (1 - ms / RULES.limit)))) * RULES.times);

// Today's pack: the car, its three wrong answers and any bonus the game would flag.
const TODAY = [
  ['twingo', ['Fiat Seicento', 'Ford Ka', 'Daewoo Matiz']],
  ['p504', ['Volvo 145', 'Citroën CX', 'Mercedes-Benz W123']],
  ['chr', ['Nissan Juke', 'Hyundai Kona', 'Honda HR-V']],
  ['a156', ['Lancia Lybra', 'Volvo S40', 'Rover 75'], 'cotd'],
  ['p404', ['Datsun 620', 'Toyota Hilux', 'Ford P100']],
  ['ranger', ['Toyota Hilux', 'Nissan Navara', 'Mitsubishi L200']],
  ['abarth', ['Porsche 356 coupé', 'Alpine A110 coupé', 'Lancia Fulvia coupé'], 'rare'],
  ['p505', ['Volvo 240', 'BMW 5 Series', 'Opel Rekord']],
  ['puma', ['Nissan Juke', 'Renault Captur', 'Mazda CX-3']],
  ['p504b', ['Renault 12', 'Citroën GS', 'Volvo 145'], 'hard']
];

/* ---------- small helpers ---------- */
const el = (cls, html = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// Runs one animation, leaves the element in its last frame, and always finishes.
function play(e, frames, o = {}) {
  const last = frames[frames.length - 1], set = () => { for (const k in last) if (k !== 'offset' && k !== 'easing') e.style[k] = last[k]; };
  if (CALM || !e.animate) { set(); return Promise.resolve(); }
  return new Promise(done => {
    const a = e.animate(frames, { duration: 400, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both', ...o });
    let ended = false; const end = () => { if (ended) return; ended = true; set(); try { a.cancel(); } catch (_) {} done(); };
    a.onfinish = end; setTimeout(end, (o.duration || 400) + (o.delay || 0) + 200);
  });
}
const SPRING = 'cubic-bezier(.3,1.5,.5,1)';
function countUp(from, to, ms, set) {
  if (CALM || !window.requestAnimationFrame) { set(to); return Promise.resolve(); }
  return new Promise(done => { const t0 = performance.now(); let over = false; const fin = () => { if (!over) { over = true; set(to); done(); } };
    const f = t => { if (over) return; const p = clamp((t - t0) / ms), q = 1 - (1 - p) ** 3; set(Math.round(from + (to - from) * q)); p < 1 ? requestAnimationFrame(f) : fin(); }; requestAnimationFrame(f); setTimeout(fin, ms + 300); });
}

/* ---------- sound: made in code, starts only after a tap ---------- */
const Snd = {
  on: (() => { try { return localStorage.getItem('ag-mute') !== '1'; } catch (_) { return true; } })(), c: null,
  wake() { if (!this.on) return null; try { this.c = this.c || new (window.AudioContext || window.webkitAudioContext)(); if (this.c.state === 'suspended') this.c.resume(); } catch (_) { this.c = null; } return this.c; },
  tone(f, d = .12, type = 'sine', v = .12, at = 0, to) { const c = this.on && this.c; if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + .02); },
  noise(d = .15, f = 3000, v = .16, at = 0, q = .8) { const c = this.on && this.c; if (!c) return; const n = c.sampleRate * d | 0, b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; l.type = 'bandpass'; l.frequency.value = f; l.Q.value = q; g.gain.value = v; s.connect(l); l.connect(g); g.connect(c.destination); s.start(c.currentTime + at); },
  tick() { this.noise(.03, 5200, .1); }, tear() { this.noise(.05, 4200 + Math.random() * 1800, .16); }, pop() { this.noise(.3, 900, .4); this.tone(120, .25, 'sine', .25, 0, 50); },
  flip() { this.noise(.09, 2600, .16); }, slide() { this.noise(.16, 1500, .12); },
  yes() { [660, 880, 1320].forEach((f, i) => this.tone(f, .22, 'triangle', .11, i * .07)); }, no() { this.tone(170, .28, 'sawtooth', .07, 0, 90); },
  shine() { [1320, 1760, 2217, 2637].forEach((f, i) => this.tone(f, .35, 'sine', .05, i * .05)); }
};

/* ---------- the card ---------- */
const NEUTRAL = (c, n, bonus, extra = '') => `<div class="nt" style="--t:${c.r / 5.04}%;--l:${c.l / 3.6}%"><header><b>${n}</b>${bonus ? `<span>${BONUS[bonus]} +1,000</span>` : ''}</header>
  <img class="ph" src="photos/${c.photo}.jpg" alt="The car on card ${n}" draggable="false"><div class="low">${extra || `<p>Which car is this?</p><span class="wm">${WHEEL}</span>`}</div></div>`;
const FULL = c => `<img class="full" src="cards/${c.id}.webp" alt="${label(c)}, ${c.year}, ${c.ed} card" draggable="false">`;
const FOIL = c => { const m = c.set !== 'lots' && c.foil ? `-webkit-mask-image:url(cards/${c.id}-f.webp);mask-image:url(cards/${c.id}-f.webp);` : c.foil ? 'opacity:.35;' : 'display:none;'; const s = c.ed === 'Super holo' || !c.foil ? ['#ff5f6d', '#ffd76e', '#7dffb0', '#6ecbff', '#c58bff'] : c.foil; return `<i class="fo" style="${m}--g:${[...s, s[0]].join(',')}"></i><i class="gl"></i>`; };
function cardEl(L, c, n, bonus, extra) { return el('cd', `<div class="turn"><div class="side bk">${L.back}</div><div class="side fr">${c ? NEUTRAL(c, n, bonus, extra) : ''}</div></div>`); }
const still = (c, cls = '') => `<div class="cd flat ${cls}">${FULL(c)}</div>`;

// Tilt and light follow the finger.
function tilt(e, amount = 1) {
  const move = v => { const b = e.getBoundingClientRect(), x = clamp((v.clientX - b.left) / b.width), y = clamp((v.clientY - b.top) / b.height); const s = e.style; s.setProperty('--ry', (x - .5) * 26 * amount + 'deg'); s.setProperty('--rx', (.5 - y) * 22 * amount + 'deg'); s.setProperty('--mx', x * 100 + '%'); s.setProperty('--my', y * 100 + '%'); s.setProperty('--px', x * 100 + '%'); s.setProperty('--py', y * 100 + '%'); s.setProperty('--o', 1); };
  const rest = () => { const s = e.style; s.setProperty('--ry', '0deg'); s.setProperty('--rx', '0deg'); s.setProperty('--o', 0); };
  e.addEventListener('pointermove', move); e.addEventListener('pointerdown', move); e.addEventListener('pointerleave', rest); e.addEventListener('pointerup', v => { if (v.pointerType !== 'mouse') rest(); }); e.addEventListener('pointercancel', rest);
}

/* ---------- the silver pack ---------- */
const FACE = (L, tier = 0, day = DAY) => `<div class="face t${tier}"><i class="crimp"></i><i class="crimp b"></i><div class="lab">${L.packMark}<b>AutoGuessr</b><span>Daily pack, 10 cards</span><em>${day}</em></div></div>`;
function packEl(L, tier, day) { return el('pack', `<div class="inner">${'<div class="cd flat">' + L.back + '</div>'}</div><div class="lay main">${FACE(L, tier, day)}</div>`); }
// Follows a finger across the pack and turns it into progress from 0 to 1.
function drag(e, measure, step, done) {
  let on = false, p = 0, from = null, over = false;
  const upd = v => { const b = e.getBoundingClientRect(), q = clamp(measure((v.clientX - b.left) / b.width, (v.clientY - b.top) / b.height, from)); if (q > p) { if (Math.floor(q * 14) > Math.floor(p * 14)) Snd.tear(); p = q; step(p); } if (p >= .9 && !over) { over = true; on = false; done(); } };
  e.addEventListener('pointerdown', v => { if (over) return; Snd.wake(); on = true; const b = e.getBoundingClientRect(); from = [(v.clientX - b.left) / b.width, (v.clientY - b.top) / b.height]; try { e.setPointerCapture(v.pointerId); } catch (_) {} upd(v); });
  e.addEventListener('pointermove', v => { if (on && !over) upd(v); });
  const up = () => { on = false; }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
}
const clone = (pack, clip) => { const l = el('lay', pack.querySelector('.main').innerHTML); l.style.clipPath = clip; return l; };
const jag = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i % 2)).join(',');
const OPEN = {
  tear: { hint: 'Tear the top off: drag across the strip', setup(pack, done) {
    const main = $('.main', pack), N = 12, cut = 15; main.style.clipPath = `polygon(${jag(24, (t, o) => `${t * 100}% ${cut + (o ? 1.1 : -.4)}%`)},100% 100%,0 100%)`;
    const seg = Array.from({ length: N }, (_, i) => { const l = clone(pack, `inset(0 ${100 - (i + 1) * 100 / N - .3}% ${100 - cut}% ${i * 100 / N}%)`); l.classList.add('seg'); l.style.transformOrigin = `${(i + 1) * 100 / N}% ${cut}%`; pack.append(l); return l; });
    const guide = el('guide tearline'); guide.style.top = cut + '%'; pack.append(guide);
    drag(pack, x => x, p => { guide.style.opacity = 0; seg.forEach((s, i) => { const q = clamp(p * N - i, 0, 5); s.style.transform = q ? `translateY(${-q * q * 1.3}px) rotate(${-q * 5}deg)` : ''; }); }, async () => { guide.remove(); await Promise.all(seg.map((s, i) => play(s, [{ transform: s.style.transform || 'none', opacity: 1 }, { transform: `translate(${120 + i * 6}px,${-190 - i * 7}px) rotate(${60 + i * 8}deg)`, opacity: 0 }], { duration: 520, easing: 'ease-in' }))); done(); });
  } },
  peel: { hint: 'Peel it: pull the bottom corner up', setup(pack, done) {
    const main = $('.main', pack), flap = el('flap'), guide = el('guide corner'); pack.append(flap, guide);
    const fold = k => { const b = pack.getBoundingClientRect(), W = b.width || 230, H = b.height || 322, d = k * (W + H * .55); const pts2 = d <= W ? [[W, H - d], [W - d, H]] : [[W, H - d], [0, H - (d - W)]];
      main.style.clipPath = d <= 1 ? 'none' : `polygon(0 0,${W}px 0,${W}px ${Math.max(0, H - d)}px,${pts2[1][0]}px ${pts2[1][1]}px${d <= W ? `,0 ${H}px` : ''})`;
      flap.style.clipPath = `polygon(${W}px ${H - d}px,${pts2[1][0]}px ${pts2[1][1]}px,${d <= W ? `${W - d}px ${H - d}px` : `0 ${H - d}px`})`; flap.style.opacity = d > 2 ? 1 : 0; };
    fold(.1); drag(pack, (x, y, f) => .1 + Math.hypot(Math.max(0, f[0] - x), Math.max(0, f[1] - y)) * .8, p => { guide.style.opacity = 0; fold(p); }, async () => { guide.remove(); await Promise.all([main, flap].map(l => play(l, [{ transform: 'none', opacity: 1 }, { transform: 'translate(-160px,-200px) rotate(-38deg)', opacity: 0 }], { duration: 480, easing: 'ease-in' }))); done(); });
  } },
  slice: { hint: 'Slice it open: swipe down the line', setup(pack, done) {
    const main = $('.main', pack), cut = el('slit'), guide = el('guide down'); pack.append(cut, guide);
    drag(pack, (x, y) => y, p => { guide.style.opacity = 0; cut.style.height = p * 100 + '%'; }, async () => {
      guide.remove(); cut.remove(); const edge = (a, b) => jag(20, (t, o) => `${50 + (o ? .9 : -.9)}% ${a + (b - a) * t}%`); const l = clone(pack, `polygon(0 0,${edge(0, 100)},0 100%)`), r = clone(pack, `polygon(100% 0,${edge(0, 100)},100% 100%)`); main.style.opacity = 0; pack.append(l, r);
      l.style.transformOrigin = '0 100%'; r.style.transformOrigin = '100% 100%'; await Promise.all([play(l, [{ transform: 'none', opacity: 1 }, { transform: 'translateX(-10px) rotate(-7deg)', opacity: 1, offset: .35 }, { transform: 'translate(-210px,90px) rotate(-40deg)', opacity: 0 }], { duration: 760 }), play(r, [{ transform: 'none', opacity: 1 }, { transform: 'translateX(10px) rotate(7deg)', opacity: 1, offset: .35 }, { transform: 'translate(210px,90px) rotate(40deg)', opacity: 0 }], { duration: 760 })]); done(); });
  } },
  hold: { hint: 'Hold the pack until the lights go out', setup(pack, done) {
    const lamps = el('lamps', '<i></i>'.repeat(5)); pack.parentNode.prepend(lamps); let t = null, n = 0, over = false; const L = $$('i', lamps);
    const stop = () => { clearInterval(t); t = null; pack.classList.remove('shake'); if (!over) { n = 0; L.forEach(x => { x.className = ''; }); } };
    const go = async () => { over = true; stop(); await WAIT(CALM ? 0 : 420); L.forEach(x => { x.className = ''; }); Snd.pop(); const main = $('.main', pack), C = [[0, 0], [34, 0], [68, 0], [100, 0], [100, 38], [100, 72], [100, 100], [62, 100], [30, 100], [0, 100], [0, 66], [0, 30]], mid = [48, 46]; const sh = C.map((a, i) => { const b = C[(i + 1) % C.length]; const s = clone(pack, `polygon(${mid[0]}% ${mid[1]}%,${a[0]}% ${a[1]}%,${b[0]}% ${b[1]}%)`); const dx = (a[0] + b[0]) / 2 - mid[0], dy = (a[1] + b[1]) / 2 - mid[1]; pack.append(s); return play(s, [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 5}px,${dy * 5}px) rotate(${(i % 2 ? 1 : -1) * (40 + i * 9)}deg) scale(.7)`, opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.1,.7,.3,1)' }); }); main.style.opacity = 0; const f = el('flash'); pack.parentNode.append(f); play(f, [{ opacity: .9 }, { opacity: 0 }], { duration: 500 }).then(() => f.remove()); await Promise.all(sh); lamps.remove(); done(); };
    pack.addEventListener('pointerdown', e => { if (over || t) return; Snd.wake(); try { pack.setPointerCapture(e.pointerId); } catch (_) {} pack.classList.add('shake'); const next = () => { L[n].className = 'on'; n++; Snd.tone(440, .1, 'square', .05); if (n === 5) go(); }; next(); t = setInterval(() => { if (n < 5) next(); }, 330); });
    ['pointerup', 'pointercancel'].forEach(k => pack.addEventListener(k, () => { if (!over) stop(); }));
  } },
  lift: { hint: 'Pull the cards up and out', setup(pack, done) {
    const main = $('.main', pack), inner = $('.inner', pack), guide = el('guide up'); pack.classList.add('openTop'); pack.append(guide); const set = p => { inner.style.transform = `translateY(${-9 - p * 78}%)`; }; set(0);
    drag(pack, (x, y, f) => (f[1] - y) * 1.15, p => { guide.style.opacity = 0; set(p); }, async () => { guide.remove(); Snd.slide(); await Promise.all([play(inner, [{ transform: inner.style.transform }, { transform: 'translateY(-104%)' }], { duration: 260 }), play(main, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(70%)', opacity: 0 }], { duration: 460, delay: 160, easing: 'ease-in' })]); done(); });
  } }
};

/* ---------- sample players, scored by the same rules ---------- */
const PEOPLE = (() => {
  const A = 'apex,turbo,clutch,gravel,midnight,chrome,diesel,boxer,pitwall,rally,torque,coupe,vtec,estate,redline,camber'.split(','), B = ['_vera', 'fox', 'hunter', '99', '_ned', 'queen', 'run', '_lou', 'wes', 'kate', '88', '_jo', 'gus', 'rosa', 'tom'], name = i => { const k = (i * 37 + 5) % 240; return A[k % 16] + B[k / 16 | 0]; }, r = seeded(28), out = [];
  for (let i = 0; i < 212; i++) { let s = 0, left = 0; const skill = .3 + r() * .65; TODAY.forEach(t => { if (r() < skill) { const ms = 2500 + r() * 14000; s += pts(ms) + (t[2] ? RULES.bonus : 0); left += RULES.limit - ms; } }); out.push({ n: name(i), s, left }); }
  return out;
})();
function standing(score, left) { // better score first, then more time left on right answers
  const all = [...PEOPLE, { n: 'You', s: score, left, me: 1 }].sort((a, b) => b.s - a.s || b.left - a.left).map((p, i) => ({ ...p, rank: i + 1 })), me = all.find(p => p.me);
  return { all, me, rank: me.rank, players: all.length, top: Math.max(1, Math.ceil(me.rank / all.length * 100)) };
}
function board(L, st) {
  const pick = new Set([0, 1, 2, 3, 4]); for (let i = st.rank - 3; i <= st.rank + 1; i++) if (i >= 0 && i < st.players) pick.add(i); const ids = [...pick].sort((a, b) => a - b), best = st.all[0].s; let h = '';
  ids.forEach((i, k) => { const p = st.all[i]; if (k && i - ids[k - 1] > 1) h += `<li class="gap">${i - ids[k - 1] - 1} more</li>`; const tie = st.all.some(q => q !== p && q.s === p.s && ids.includes(st.all.indexOf(q))); h += `<li class="${p.me ? 'me' : ''}${p.rank < 4 ? ' p' + p.rank : ''}" style="--w:${Math.max(4, p.s / best * 100)}%"><b>${p.rank}</b><span>${p.n}${tie ? `<small>${(p.left / 1000).toFixed(1)}s left</small>` : ''}</span><i>${L.gap && p.rank > 1 ? '−' + num(best - p.s) : ''}</i><strong>${num(p.s)}</strong></li>`; });
  return `<ol class="board">${h}</ol><p class="fine">Everyone had the same ten cards. Equal scores are split by time left on right answers. Players and scores are samples.</p>`;
}

/* ---------- sets ---------- */
const ERA = y => y < 1970 ? 'Classic' : y < 2000 ? 'Retro' : y < 2015 ? 'Modern' : 'Contemporary'; // the game's own four eras
const MISSING = [['Peugeot', '205 GTI', 'France', 1984, 'Hatchback'], ['Citroën', 'DS', 'France', 1955, 'Sedan'], ['Renault', 'Clio', 'France', 1990, 'Hatchback'], ['Lancia', 'Delta', 'Italy', 1979, 'Hatchback'], ['Fiat', 'Panda', 'Italy', 1980, 'Hatchback'], ['Alfa Romeo', 'Spider', 'Italy', 1966, 'Convertible'], ['Ford', 'Focus', 'USA', 1998, 'Hatchback'], ['Chevrolet', 'Camaro', 'USA', 1966, 'Coupe'], ['Toyota', 'MR2', 'Japan', 1984, 'Coupe'], ['Honda', 'S2000', 'Japan', 1999, 'Convertible'], ['Audi', 'TT', 'Germany', 1998, 'Coupe'], ['Volkswagen', 'Golf', 'Germany', 1974, 'Hatchback'], ['Volvo', '240 Estate', 'Sweden', 1974, 'Wagon'], ['Land Rover', 'Range Rover', 'UK', 1970, 'SUV'], ['Abarth', '124 Spider', 'Italy', 2016, 'Convertible'], ['Tesla', 'Model 3', 'USA', 2017, 'Sedan']].map(([make, model, country, year, body]) => ({ gap: 1, make, model, country, year, body }));
const GROUP = { era: c => ERA(c.year), country: c => c.country, decade: c => Math.floor(c.year / 10) * 10 + 's', make: c => c.make, body: c => ({ Coupe: 'Coupes', Sedan: 'Sedans', SUV: 'SUVs', Pickup: 'Pickups', Hatchback: 'Hatchbacks', Wagon: 'Wagons', Convertible: 'Convertibles' })[c.body] };
function sets(kind, kept, lots) {
  const own = [...CARDS.filter(c => c.set === 'owned' || (lots && c.set === 'lots')), ...kept], gaps = [...MISSING, ...CARDS.filter(c => c.set === 'today' && !kept.includes(c)).map(c => ({ ...c, gap: 1 }))], m = new Map();
  own.concat(gaps).forEach(c => { const k = GROUP[kind](c); (m.get(k) || m.set(k, []).get(k)).push(c); });
  let out = [...m].map(([name, items]) => ({ name, items: items.sort((a, b) => a.year - b.year), have: items.filter(c => !c.gap).length, all: items.length }));
  if (kind === 'make') { const big = out.filter(s => s.all > 1), one = out.filter(s => s.all === 1 && s.have); out = big; if (one.length) out.push({ name: 'One-offs', items: one.flatMap(s => s.items), have: one.length, all: one.length, loose: 1 }); }
  out = out.filter(s => s.have || s.items.some(c => c.set === 'today'));
  const eras = ['Classic', 'Retro', 'Modern', 'Contemporary']; return kind === 'decade' ? out.sort((a, b) => parseInt(a.name) - parseInt(b.name)) : kind === 'era' ? out.sort((a, b) => eras.indexOf(a.name) - eras.indexOf(b.name)) : out.sort((a, b) => !!a.loose - !!b.loose || b.items.some(c => kept.includes(c)) - a.items.some(c => kept.includes(c)) || b.all - a.all);
}
const slot = (c, isNew) => c.gap ? `<div class="slot gapc"><span>${label(c)}</span><em>${c.set === 'today' ? 'In today’s pack' : 'Not found yet'}</em></div>` : `<button type="button" class="slot${isNew ? ' new' : ''}" data-id="${c.id}" aria-label="Open ${label(c)}"><img loading="lazy" src="cards/${c.id}.webp" alt="" draggable="false">${isNew ? '<u>New</u>' : ''}</button>`;

// Opens a card large. The foil follows the finger.
function openCard(root, list, at) {
  const o = el('big'); root.append(o); let i = at;
  const show = d => { const c = list[i]; o.innerHTML = `<button type="button" class="x" aria-label="Close">✕</button><div class="cd live">${FULL(c)}${FOIL(c)}</div><p><b>${label(c)}</b>${c.year}, ${c.country}. ${c.ed}.${c.set === 'today' ? '' : ' Sample card, stand-in photo.'}</p><nav><button type="button" class="pv" aria-label="Previous card"${i ? '' : ' disabled'}>‹</button><span>${i + 1} of ${list.length}</span><button type="button" class="nx" aria-label="Next card"${i < list.length - 1 ? '' : ' disabled'}>›</button></nav>`; const cd = $('.cd', o); tilt(cd);
    $('.x', o).onclick = () => o.remove(); $('.pv', o).onclick = () => { i--; show(-1); }; $('.nx', o).onclick = () => { i++; show(1); }; Snd.wake(); Snd.shine();
    play(cd, [{ transform: d ? `translateX(${d * 70}px)` : 'scale(.7) rotateY(-40deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: SPRING }).then(() => { cd.style.transform = ''; if (CALM || !window.requestAnimationFrame) return; const t0 = performance.now(), s = cd.style; let live = true; cd.addEventListener('pointerdown', () => { live = false; }); (function sweep(t) { if (!live || !cd.isConnected) return; const p = (t - t0) / 1300; if (p >= 1) { s.setProperty('--o', 0); return; } s.setProperty('--mx', p * 130 - 15 + '%'); s.setProperty('--px', p * 100 + '%'); s.setProperty('--o', Math.sin(Math.max(0, p) * Math.PI)); requestAnimationFrame(sweep); })(t0); }); };
  show(0);
}

/* ---------- the day, start to finish ---------- */
function runDeck(root, key) {
  const L = LOOKS[key]; let dead = false, timer = 0, raf = 0; const S = { i: 0, total: 0, left: 0, res: [], kept: [], lots: false };
  const alive = () => !dead && root.isConnected;
  root.classList.add('dk'); const size = () => { const st = root.parentNode, W = Math.min(460, st.clientWidth || 390), H = (st.clientHeight || 700) - 48; root.style.setProperty('--cw', Math.round(Math.max(190, Math.min(W * (L.max || .74), (H - L.used) / 1.4))) + 'px'); root.style.setProperty('--vh', H + 'px'); }; size(); addEventListener('resize', size);
  const screen = (cls, html) => { cancelAnimationFrame(raf); clearTimeout(timer); root.innerHTML = `<div class="scr ${cls}">${html}</div>`; root.parentNode.scrollTop = 0; return root.firstChild; };
  const sample = () => { if (S.res.length === 10) return; S.res = TODAY.map((t, i) => { const ok = ![2, 7].includes(i), ms = 4000 + i * 900; return { id: t[0], ok, p: ok ? pts(ms) + (t[2] ? 1000 : 0) : 0, left: ok ? RULES.limit - ms : 0 }; }); S.total = S.res.reduce((a, r) => a + r.p, 0); S.left = S.res.reduce((a, r) => a + r.left, 0); };

  function pack() {
    const s = screen('open', `<p class="lead">${OPEN[L.open].hint}</p><div class="spot"></div><button type="button" class="skip">Open it for me</button>`), spot = $('.spot', s), pk = packEl(L, 0); spot.append(pk); let gone = false;
    const light = e => { const b = pk.getBoundingClientRect(); pk.style.setProperty('--mx', clamp((e.clientX - b.left) / b.width) * 100 + '%'); pk.style.setProperty('--my', clamp((e.clientY - b.top) / b.height) * 100 + '%'); }; pk.addEventListener('pointermove', light); pk.addEventListener('pointerdown', light);
    const out = async () => { if (gone || !alive()) return; gone = true; Snd.pop(); $('.lead', s).textContent = 'Ten cards. Same ten for everyone.'; $('.skip', s).hidden = true; const inner = $('.inner', pk); inner.style.opacity = 0;
      const cs = Array.from({ length: 10 }, (_, i) => { const c = el('cd flat fly', L.back); spot.append(c); return c; }); await Promise.all(cs.map((c, i) => { const a = (i - 4.5); return play(c, [{ transform: 'translate(-50%,-50%) scale(.72)', opacity: 1 }, { transform: `translate(calc(-50% + ${a * 27}px),calc(-50% + ${Math.abs(a) * 7 - 34}px)) rotate(${a * 7}deg) scale(.72)`, opacity: 1, offset: .42 }, { transform: `translate(calc(-50% + ${a * 27}px),calc(-50% + ${Math.abs(a) * 7 - 34}px)) rotate(${a * 7}deg) scale(.72)`, opacity: 1, offset: .62 }, { transform: `translate(-50%,-50%) translateY(${-i * .7}px) scale(1)`, opacity: 1 }], { duration: 1500, delay: i * 26, easing: 'cubic-bezier(.4,0,.2,1)' }); })); if (alive()) rounds(); };
    OPEN[L.open].setup(pk, out); $('.skip', s).onclick = () => { Snd.wake(); pk.classList.add('gone'); out(); };
    if (!CALM) play(pk, [{ transform: 'translateY(60px) rotate(-4deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: SPRING });
  }

  function rounds() {
    const s = screen('game', `<div class="hud">${L.hud}</div><div class="mid"><div class="pile">${'<div class="cd flat">' + L.back + '</div>'.repeat(1)}<div class="cd flat">${L.back}</div><div class="cd flat">${L.back}</div></div></div><div class="time"><i></i></div><div class="quiz"></div><div class="foot"></div>`);
    TODAY.forEach(t => { const a = new Image(); a.src = `photos/${byId[t[0]].photo}.jpg`; const b = new Image(); b.src = `cards/${t[0]}.webp`; }); L.score(s, S, 0, true); next(s);
  }
  async function next(s) {
    if (!alive()) return; const [id, wrong, bonus] = TODAY[S.i], c = byId[id], mid = $('.mid', s), quiz = $('.quiz', s), foot = $('.foot', s), r = seeded(987654321 + S.i * 104729); r(); const opts = [label(c), ...wrong].map(t => [r(), t]).sort((a, b) => a[0] - b[0]).map(t => t[1]);
    const btns = opts.map((t, k) => `<button type="button" class="ans"><i>${'ABCD'[k]}</i><span>${t}</span></button>`).join(''); const cur = cardEl(L, c, `Card ${S.i + 1} of 10`, bonus, L.onCard ? `<p>Which car is this?</p><div class="in">${btns}</div>` : ''); cur.classList.add('cur'); mid.append(cur);
    s.dataset.n = S.i; quiz.innerHTML = L.onCard ? '' : btns; quiz.className = 'quiz wait'; foot.innerHTML = '<button type="button" class="give">Give up</button>'; L.score(s, S, 0, true);
    Snd.flip(); await L.reveal(cur, s, L); if (!alive()) return; cur.classList.add('up'); quiz.className = 'quiz ask'; cur.classList.add('ask');
    const all = $$('.ans', s), bar = $('.time i', s), t0 = performance.now(); let done = false; const deadline = () => answer(null);
    timer = setTimeout(deadline, RULES.limit); if (window.requestAnimationFrame) (function tick() { if (done || !alive()) return; const q = clamp(1 - (performance.now() - t0) / RULES.limit); bar.style.transform = `scaleX(${q})`; bar.classList.toggle('low', q < .25); raf = requestAnimationFrame(tick); })();
    async function answer(b) {
      if (done || !alive()) return; done = true; clearTimeout(timer); const ms = performance.now() - t0, said = b ? $('span', b).textContent : '', ok = said === label(c), p = ok ? pts(ms) + (bonus ? RULES.bonus : 0) : 0;
      all.forEach(x => { x.disabled = true; const t = $('span', x).textContent; if (t === label(c)) x.classList.add('yes'); else if (x === b) x.classList.add('no'); else x.classList.add('dim'); });
      S.res.push({ id, ok, p, left: ok ? RULES.limit - ms : 0 }); S.left += ok ? RULES.limit - ms : 0; const was = S.total; S.total += p; const fr = $('.fr', cur); foot.innerHTML = '';
      if (ok) { Snd.yes(); await WAIT(CALM ? 0 : 160); fr.insertAdjacentHTML('beforeend', FULL(c) + FOIL(c)); const f = $('.full', fr), o = $('.fo', fr); Snd.shine(); play(o, [{ opacity: 0 }, { opacity: 1, offset: .4 }, { opacity: .3 }], { duration: 1100 }).then(() => { o.style.opacity = ''; }); play(cur, [{ scale: '1' }, { scale: '1.045', offset: .3 }, { scale: '1' }], { duration: 520 }); await play(f, [{ clipPath: 'circle(0% at 50% 36%)' }, { clipPath: 'circle(90% at 50% 36%)' }], { duration: 620, easing: 'cubic-bezier(.3,.1,.2,1)' }); f.style.clipPath = ''; tilt(cur, .6); }
      else { Snd.no(); cur.classList.add('missed'); $('.low', fr).innerHTML = `<p>The answer</p><b>${label(c)}</b><em>${said ? 'You said ' + said : b === null && ms >= RULES.limit - 50 ? 'Out of time' : 'You gave up'}</em>`; play(cur, [{ translate: '0' }, { translate: '-9px' }, { translate: '8px' }, { translate: '-5px' }, { translate: '0' }], { duration: 360, easing: 'linear' }); }
      if (!alive()) return; await L.score(s, S, p, false, { ok, was, cur, bonus }); if (!alive()) return; result(ok, p, bonus);
    }
    function result(ok, p, b) {
      foot.innerHTML = `<div class="rate"><button type="button" aria-label="Good photo"><svg viewBox="0 0 24 24"><path d="M7 21V10l4-7c1.600 0 2.500 1.200 2.200 2.800L12.500 9H19c1.300 0 2.200 1.200 1.900 2.400l-1.700 7c-.4 1.600-1.400 2.600-3 2.600H7zM3 10h2.500v11H3z"/></svg></button><button type="button" aria-label="Bad photo"><svg viewBox="0 0 24 24"><path d="M17 3v11l-4 7c-1.600 0-2.500-1.200-2.200-2.800l.7-3.200H5c-1.300 0-2.200-1.200-1.900-2.400l1.700-7C5.200 4 6.200 3 7.800 3H17zM21 14h-2.500V3H21z"/></svg></button><button type="button" aria-label="Report this photo"><svg viewBox="0 0 24 24"><path d="M5 2h2v20H5zM8.500 3H20l-3 5 3 5H8.500z"/></svg></button></div><button type="button" class="go cont">${S.i < 9 ? 'Continue' : 'See your score'}</button>`;
      $$('.rate button', foot).forEach(x => { x.onclick = () => { const on = x.classList.contains('on'); $$('.rate button', foot).forEach(y => y.classList.remove('on')); if (!on) x.classList.add('on'); }; });
      $('.cont', foot).onclick = async e => { e.currentTarget.disabled = true; Snd.slide(); quiz.classList.add('wait'); S.i++; if (S.i < 10) { const old = cur; old.classList.remove('cur'); old.classList.add('leaving'); await L.back2(old, s); old.remove(); next(s); } else { await L.back2(cur, s); if (alive()) finish(); } };
    }
    all.forEach(b => { b.onclick = () => answer(b); }); $('.give', foot).onclick = () => answer(null);
  }

  function finish() {
    sample(); const st = standing(S.total, S.left), hit = S.res.filter(r => r.ok).length;
    const s = screen('fin', `<p class="lead">Daily pack, ${DAY}</p><div class="hero">${L.hero}</div><h2 class="tot"><b>0</b><span>points</span></h2><p class="hit">${hit} of 10 right</p><ol class="ten">${S.res.map(r => `<li class="${r.ok ? 'ok' : ''}"><i></i>${r.p ? num(r.p) : '0'}</li>`).join('')}</ol>
      <dl class="stats"><div><dt>Rank</dt><dd>#${st.rank}</dd></div><div><dt>Players</dt><dd>${st.players}</dd></div><div><dt>Top</dt><dd>${st.top}%</dd></div></dl><h3>Today’s leaderboard</h3>${board(L, st)}<div class="stick"><button type="button" class="go keep">${hit ? `Choose ${Math.min(2, hit) === 1 ? 'your card' : 'your 2 cards'}` : 'See your collection'}</button></div>`);
    L.total(s, S.total); countUp(0, S.total, 1500, v => { $('.tot b', s).textContent = num(v); }).then(() => Snd.yes()); $$('.ten li', s).forEach((l, i) => play(l, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { delay: 120 * i, duration: 300, easing: SPRING })); const me = $('.board .me', s); play(me, [{ transform: 'translateX(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { delay: 1500, duration: 500, easing: SPRING });
    $('.keep', s).onclick = () => hit ? choose() : after('cards');
  }

  function choose() {
    sample(); const need = Math.min(2, S.res.filter(r => r.ok).length), pick = []; const s = screen('pick', `<h2>${need > 1 ? 'Keep two of these' : 'Keep this one'}</h2><p class="sub">Only the cards you got right can join your deck.</p><div class="ten10">${S.res.map((r, i) => { const c = byId[r.id]; return r.ok ? `<button type="button" class="opt" aria-pressed="false" data-id="${r.id}"><img src="cards/${r.id}.webp" alt="${label(c)}"><u></u></button>` : `<div class="opt off"><img src="photos/${c.photo}.jpg" alt=""><span>${label(c)}</span></div>`; }).join('')}</div><p class="why" role="status">Tap a card to choose it.</p><div class="stick"><button type="button" class="go add" disabled>Choose ${need}</button></div>`), add = $('.add', s), why = $('.why', s);
    $$('.opt', s).forEach((o, i) => play(o, [{ transform: `translate(${(2 - i % 4) * 40}px,160px) rotate(${(i % 2 ? 1 : -1) * 14}deg) scale(.5)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { delay: i * 45, duration: 460, easing: SPRING }).then(() => { o.style.transform = ''; }));
    $$('button.opt', s).forEach(b => { b.onclick = () => { const id = b.dataset.id, k = pick.indexOf(id); Snd.wake(); Snd.tick(); if (k >= 0) pick.splice(k, 1); else { if (pick.length === need) pick.shift(); pick.push(id); } $$('button.opt', s).forEach(x => { const n = pick.indexOf(x.dataset.id); x.classList.toggle('on', n >= 0); x.setAttribute('aria-pressed', n >= 0); $('u', x).textContent = n >= 0 ? n + 1 : ''; }); add.disabled = pick.length < need; add.textContent = pick.length < need ? `Choose ${need - pick.length} more` : need > 1 ? 'Add both to my deck' : 'Add it to my deck';
      if (pick.length) { const c = byId[pick[pick.length - 1]], g = sets(L.sets, pick.map(x => byId[x]), false).find(x => x.items.some(y => y.id === c.id && !y.gap)); why.innerHTML = `<b>${c.make} ${c.model}</b> takes ${g.loose ? 'your one-offs' : g.name} to ${g.have} of ${g.all}.`; } else why.textContent = 'Tap a card to choose it.'; }; });
    add.onclick = async () => { add.disabled = true; Snd.yes(); S.kept = pick.map(x => byId[x]); await Promise.all($$('.opt', s).map(o => o.classList.contains('on') ? play(o, [{ transform: 'none' }, { transform: 'translateY(-14px) scale(1.12)', offset: .4 }, { transform: 'translateY(70vh) scale(.6)' }], { duration: 760, easing: 'cubic-bezier(.5,0,.6,1)' }) : play(o, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }))); if (alive()) after('cards', true); };
  }

  let clock = 0;
  function after(tab, arrive) {
    sample(); if (!S.kept.length && S.res.some(r => r.ok) && !arrive) S.kept = [byId.p504, byId.a156].filter(c => S.res.find(r => r.id === c.id && r.ok)).slice(0, 2); clearInterval(clock);
    const s = screen('after ' + tab, `<div class="body"></div><nav class="tabs">${[['cards', 'My cards'], ['board', 'Leaderboard'], ['tomorrow', 'Tomorrow']].map(([k, t]) => `<button type="button" data-t="${k}"${k === tab ? ' aria-current="page"' : ''}>${t}</button>`).join('')}</nav>`), body = $('.body', s); $$('.tabs button', s).forEach(b => { b.onclick = () => after(b.dataset.t); });
    if (tab === 'board') { const st = standing(S.total, S.left); body.innerHTML = `<h2>Today’s leaderboard</h2><p class="sub">You’re ${st.rank} of ${st.players}, with ${num(S.total)} points.</p>${board(L, st)}`; }
    if (tab === 'tomorrow') tomorrow(body);
    if (tab === 'cards') cards(body, arrive);
  }
  async function cards(body, arrive) {
    const g = sets(L.sets, S.kept, S.lots), own = g.flatMap(x => x.items.filter(c => !c.gap)), near = g.filter(x => !x.loose && x.all - x.have > 0 && x.all - x.have < 3).length;
    body.innerHTML = `<div class="chd"><h2>${L.colName}</h2><button type="button" class="many" aria-pressed="${S.lots}">${S.lots ? 'Show 20 cards' : 'Show 64 cards'}</button></div><p class="sub">${own.length} cards.${near ? ` ${near} ${near > 1 ? 'sets are' : 'set is'} one or two cards short.` : ''}</p><div class="col v-${L.col}"></div><p class="fine">Cards marked New are yours from today. The rest are samples with stand-in photos.</p>`;
    $('.many', body).onclick = () => { S.lots = !S.lots; cards(body); }; const box = $('.col', body), v = VIEWS[L.col](box, g, S.kept, L); $('.many', body).textContent = S.lots ? 'Show fewer cards' : 'Show 60+ cards';
    box.addEventListener('click', e => { const b = e.target.closest('.slot[data-id]'); if (!b || b.dataset.moved) return; openCard(root, own, own.findIndex(c => c.id === b.dataset.id)); });
    if (!arrive || CALM) return;
    for (const c of S.kept) { const t = v.go(c.id); if (!t) continue; t.style.opacity = 0; await WAIT(v.wait || 380); if (!alive() || !t.isConnected) return; const b = t.getBoundingClientRect(), R = root.getBoundingClientRect(), f = el('cd flat arr', FULL(c) + FOIL(c)); root.append(f); const w = parseFloat(getComputedStyle(root).getPropertyValue('--cw')) || 270; f.style.left = b.left - R.left + b.width / 2 - w / 2 + 'px'; f.style.top = b.top - R.top + b.height / 2 - w * .7 + 'px'; const k = b.width / w; const vx = R.width / 2 - (b.left - R.left + b.width / 2), vy = innerHeight * .42 - (b.top + b.height / 2);
      Snd.slide(); await play(f, [{ transform: `translate(${vx}px,${vy + 420}px) scale(.8)`, opacity: 1 }, { transform: `translate(${vx}px,${vy}px) scale(.92)`, opacity: 1, offset: .4 }, { transform: `translate(${vx}px,${vy}px) scale(.92)`, opacity: 1, offset: .62 }, { transform: `translate(0,0) scale(${k})`, opacity: 1 }], { duration: 1500, easing: 'cubic-bezier(.4,0,.2,1)' }); t.style.opacity = ''; f.remove(); Snd.shine(); Snd.tick(); play(t, [{ filter: 'brightness(2.2)' }, { filter: 'none' }], { duration: 700 }).then(() => { t.style.filter = ''; }); await WAIT(260); if (!alive()) return; }
  }
  function tomorrow(body) {
    const n = new Date(), end = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1), at = new Date(end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), g = sets(L.sets, S.kept, S.lots).filter(x => !x.loose && x.all > x.have).sort((a, b) => (a.all - a.have) - (b.all - b.have))[0];
    body.innerHTML = `<h2>Tomorrow’s pack</h2><div class="spot"></div><p class="left"><b>00:00:00</b><span>until it opens, at ${at} your time</span></p>${g ? `<p class="want">Your ${g.name} set is at <b>${g.have} of ${g.all}</b>. Still out there: ${g.items.filter(c => c.gap).slice(0, 3).map(label).join(', ')}.</p>` : ''}
      <div class="streak"><h3>6 days in a row</h3><ol>${Array.from({ length: 7 }, (_, i) => `<li class="${i < 6 ? 'on' : 'next'}">${i + 1}</li>`).join('')}</ol><div class="foils">${[['Silver', 'every day', 0], ['Prism', 'from day 7', 1], ['Gold', 'from day 30', 2]].map(([a, b, t]) => `<figure><div class="pack mini"><div class="lay main">${FACE(L, t)}</div></div><figcaption><b>${a}</b>${b}</figcaption></figure>`).join('')}</div><p class="fine">The foil only changes how the pack looks. Every pack holds the same ten cards for everyone. The streak is a sample.</p></div>`;
    const pk = packEl(L, 1, new Date(end + 432e5).toLocaleDateString('en-CA', { day: 'numeric', month: 'short', timeZone: 'UTC' })); pk.classList.add('sealed'); $('.spot', body).append(pk); const light = e => { const b = pk.getBoundingClientRect(); pk.style.setProperty('--mx', clamp((e.clientX - b.left) / b.width) * 100 + '%'); pk.style.setProperty('--my', clamp((e.clientY - b.top) / b.height) * 100 + '%'); }; pk.addEventListener('pointermove', light); pk.addEventListener('pointerdown', e => { light(e); Snd.wake(); Snd.tick(); play(pk, [{ rotate: '0deg' }, { rotate: '-3deg' }, { rotate: '3deg' }, { rotate: '0deg' }], { duration: 320 }); });
    const t = $('.left b', body), tick = () => { if (!t.isConnected) return clearInterval(clock); const s = Math.max(0, Math.floor((end - Date.now()) / 1000)); t.textContent = [s / 3600 | 0, s / 60 % 60 | 0, s % 60].map(v => String(v).padStart(2, '0')).join(':'); }; tick(); clock = setInterval(tick, 1000);
  }

  const JUMP = { pack: () => { Object.assign(S, { i: 0, total: 0, left: 0, res: [], kept: [] }); pack(); }, deck: () => { Object.assign(S, { i: 0, total: 0, left: 0, res: [], kept: [] }); rounds(); }, score: finish, pick: choose, cards: () => { sample(); if (!S.kept.length) S.kept = [byId.p504, byId.a156]; after('cards', true); }, tomorrow: () => after('tomorrow') };
  const j = $('#jump'), m = $('#mute'); j.hidden = m.hidden = false; j.value = ''; j.onchange = () => { const k = j.value; j.value = ''; if (JUMP[k]) JUMP[k](); }; const mt = () => { m.classList.toggle('off', !Snd.on); m.setAttribute('aria-label', Snd.on ? 'Turn sound off' : 'Turn sound on'); }; mt(); m.onclick = () => { Snd.on = !Snd.on; try { localStorage.setItem('ag-mute', Snd.on ? '0' : '1'); } catch (_) {} mt(); if (Snd.on) { Snd.wake(); Snd.tick(); } };
  root.jump = k => JUMP[k](); pack();
  return () => { dead = true; clearTimeout(timer); clearInterval(clock); cancelAnimationFrame(raf); removeEventListener('resize', size); j.hidden = m.hidden = true; };
}
