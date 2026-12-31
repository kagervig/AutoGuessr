// Which mode and period is showing, small drawing helpers, and drawing the board again when they change.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const stage = $('#stage'), DESIGNS = [];
const modeOf = id => MODES.find(m => m.id === id);
// Movement always plays here. 'Calmer motion' under Try other states shows what the game should do with Reduce Motion on: slower and shorter, never nothing.
const calm = () => S.st.calm;
let uid = 0;
/** A player's avatar, or their initials for a guest. */
function pin(p, cls = '') {
  if (!p.av) return `<span class="pin ini ${cls}"><svg viewBox="0 0 100 100" data-r><circle cx="50" cy="50" r="50" fill="#f6ecd2"/><circle cx="50" cy="50" r="46.500" fill="#3a3a42"/><text x="50" y="65" font-family="Anton" font-size="42" text-anchor="middle" fill="#fff">${p.name}</text></svg></span>`;
  const [e, art] = AVATARS[p.av], g = 'g' + uid++;
  return `<span class="pin ${cls}"><svg viewBox="0 0 100 100" aria-hidden="true" data-r><defs><linearGradient id="${g}" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><circle cx="50" cy="50" r="50" fill="#f6ecd2"/><circle cx="50" cy="50" r="46.500" fill="${e}"/><circle cx="50" cy="50" r="46.500" fill="url(#${g})"/><g transform="translate(6 6) scale(.88)">${art}</g></svg></span>`;
}
/** Largest font size, up to max, at which a name fits a width. k is the lettering's average letter width. */
const fit = (t, w, max, k = .5) => Math.min(max, Math.floor(w / (String(t).length * k) * 10) / 10);
const back = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M20 12H5M11 5l-7 7 7 7"/></svg>';
/** Mode buttons. draw(mode) returns what is inside each one. */
const modeBtns = (cls, draw, list = MODES) => `<div class="${cls}" role="group" aria-label="Game mode" data-keep="${cls}">${list.map(m => `<button type="button" data-m="${m.id}" aria-pressed="${m.id === S.mode}" style="--c:${m.c};--k:${m.ink};--l:${m.l};--d:${m.d}">${draw(m)}</button>`).join('')}</div>`;
const periodBtns = (cls = '') => `<div class="per ${cls}" role="group" aria-label="Period">${PERIODS.map(([id, t]) => `<button type="button" data-p="${id}" aria-pressed="${id === S.period}">${t}</button>`).join('')}</div>`;
/** Card Battle has two kinds, ranked apart. */
const kindBtns = (cls = '') => S.mode === 'battle' ? `<div class="per kind ${cls}" role="group" aria-label="Kind of battle">${[['', 'Easy'], ['1', 'Blind']].map(([v, t]) => `<button type="button" data-b="${v}" aria-pressed="${!!v === S.blind}">${t}</button>`).join('')}</div>` : '';
const home = () => `<a class="home" href="#" data-home>${back}<span>Home</span></a>`;

/* state */
const S = { d: 0, mode: 'all', period: 'week', blind: false, st: { daily: 'open' } }, memo = {};
let live = null, last = '';
function draw(why) {
  const D = DESIGNS[S.d], W = stage.clientWidth, H = stage.clientHeight, wide = W >= 960, m = modeOf(S.mode), b = board(S.mode, S.period, S.blind);
  const focus = document.activeElement && stage.contains(document.activeElement) ? ['m', 'p', 'b', 'k'].map(k => document.activeElement.dataset[k] !== undefined ? `[data-${k}="${document.activeElement.dataset[k]}"]` : '').join('') : '';
  const keeps = Object.fromEntries($$('[data-keep]', stage).map(e => [e.dataset.keep, e.scrollLeft])), top = stage.scrollTop;
  if (live && live.end) live.end();
  stage.className = `d${S.d + 1} ${D.cls || ''} ${wide ? 'wide' : 'slim'}${wide && W < 1180 ? ' mid' : ''}`; stage.style.cssText = `--w:${W}px;--h:${H}px;--c:${m.c};--l:${m.l};--d:${m.d};--k:${m.ink}`;
  live = D.draw({ W, H, wide, m, ...b, why, before: last }) || {};
  last = S.mode + S.period + S.blind;
  if (why === 'open') stage.scrollTop = 0; else { stage.scrollTop = top; $$('[data-keep]', stage).forEach(e => { e.scrollLeft = keeps[e.dataset.keep] || 0; }); if (focus) { const f = $(focus, stage); if (f) f.focus({ preventScroll: true }); } }
  $$('[data-keep]', stage).forEach(e => { const on = $('[aria-pressed=true]', e); if (on && e.scrollWidth > e.clientWidth) { const x = on.offsetLeft - (e.clientWidth - on.offsetWidth) / 2; if (why === 'open') e.scrollLeft = x; else e.scrollTo({ left: x, behavior: 'smooth' }); } });
}
stage.addEventListener('click', e => {
  const t = e.target.closest('[data-m],[data-p],[data-b],[data-home]'); if (!t) return; if (t.dataset.home !== undefined) { e.preventDefault(); return; }
  if (t.dataset.m) S.mode = memo[S.d] = t.dataset.m; if (t.dataset.p) S.period = t.dataset.p; if (t.dataset.b !== undefined) S.blind = !!t.dataset.b;
  draw('change');
});
/** Runs an entrance on each element, one after the other. */
function enter(els, frames, o = {}) { if (calm()) { frames = [{ opacity: 0 }, { opacity: 1 }]; o = { ...o, step: 0 }; } els.forEach((e, i) => e.animate && e.animate(frames, { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.1)', fill: 'backwards', ...o, delay: (o.delay || 0) + i * (o.step === undefined ? 35 : o.step) })); }
