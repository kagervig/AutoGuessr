// Five looks for the same day: each has its own pack opening, reveal, score, trip to the back and collection.
const WHEEL = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" stroke-width="9"/><circle cx="50" cy="53" r="11" fill="currentColor"/><path d="M13 45q37-11 74 0l-2 9q-16-3-26 2H41q-10-5-26-2zM45 61h10l3 29H42z" fill="currentColor"/></svg>';
const backArt = `<div class="ba"><div>${WHEEL}</div></div>`;
const place = (e, root) => { const a = e.getBoundingClientRect(), b = root.getBoundingClientRect(); return [a.left - b.left + a.width / 2, a.top - b.top + a.height / 2]; };
const hudText = (s, S, animate, was) => { const n = $('[data-n]', s), t = $('[data-t]', s); if (n) n.textContent = `${Math.min(10, S.i + 1)} of 10`; if (t) { if (animate) return countUp(was, S.total, 620, v => { t.textContent = num(v); }); t.textContent = num(S.total); } return Promise.resolve(); };
const extra = b => b ? `<small>with 1,000 for ${BONUS[b].toLowerCase()}</small>` : '';
// Out to one side, then in again underneath the deck.
async function tuck(c, out, back, ms = 300) { await play(c, [{ transform: 'none' }, { transform: out }], { duration: ms, easing: 'cubic-bezier(.5,0,.7,.4)' }); c.style.zIndex = 0; await play(c, [{ transform: back || out }, { transform: 'translateY(6px) scale(.985)' }], { duration: ms, easing: 'cubic-bezier(.2,.7,.3,1)' }); }
const flipTo = (cur, frames, turn, ms) => Promise.all([play(cur, frames, { duration: ms, easing: 'cubic-bezier(.3,.1,.2,1)' }), play($('.turn', cur), turn, { duration: ms, easing: 'cubic-bezier(.3,.1,.2,1)' })]).then(() => { cur.style.transform = ''; });

const digits = n => `<div class="odo" role="img" aria-label="Score">${'<i><span>0<br>1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9</span></i>'.repeat(n)}</div>`;
const roll = (box, v) => { const d = String(Math.round(v)).padStart(5, '0'); $$('.odo i span', box).forEach((x, i) => { x.style.transform = `translateY(${-d[i] * 10}%)`; }); };
const MAX = 16600; // ten right answers at full speed, plus today's three bonuses
const gauge = `<svg class="gauge" viewBox="0 0 200 112" role="img" aria-label="Score dial">${Array.from({ length: 41 }, (_, i) => { const a = Math.PI * (1 - i / 40), l = i % 5 ? 84 : 76; return `<path d="M${100 + 92 * Math.cos(a)} ${102 - 92 * Math.sin(a)}L${100 + l * Math.cos(a)} ${102 - l * Math.sin(a)}" stroke="currentColor" stroke-width="${i % 5 ? 1.3 : 2.6}"/>`; }).join('')}<g class="needle"><path d="M97 102 99.300 20h1.400L103 102z" fill="var(--b)"/><circle cx="100" cy="102" r="7" fill="currentColor"/></g></svg>`;
const aim = (box, v) => { const n = $('.needle', box); if (n) n.style.transform = `rotate(${-90 + 180 * clamp(v / MAX)}deg)`; };

const LOOKS = {
  dealer: {
    name: 'The Dealer', open: 'tear', used: 272, back: backArt, packMark: WHEEL, sets: 'era', col: 'fan', colName: 'Your hand',
    hud: '<p data-n></p><p class="pot"><i class="chip"></i><i class="chip c2"></i><i class="chip c3"></i><b data-t>0</b></p>', hero: '<div class="stack">' + '<i class="chip"></i><i class="chip c2"></i><i class="chip c3"></i>'.repeat(3) + '</div>',
    reveal: cur => flipTo(cur, [{ transform: 'none' }, { transform: 'translateY(-26px) scale(1.07)', offset: .5 }, { transform: 'none' }], [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }], 620),
    async score(s, S, p, init, x) { if (init) return hudText(s, S); if (!p) return; const root = s.parentNode, [ax, ay] = place(x.cur, root), [bx, by] = place($('.pot', s), root); const tag = el('win', `+${num(p)}${extra(x.bonus)}`); x.cur.append(tag); play(tag, [{ transform: 'translate(-50%,20px) scale(.5)', opacity: 0 }, { transform: 'translate(-50%,0) scale(1)', opacity: 1 }], { duration: 320, easing: SPRING });
      const chips = [0, 1, 2, 3, 4].map(i => { const c = el('chip fly c' + (i % 3 + 1), '', 'i'); root.append(c); return play(c, [{ transform: `translate(${ax}px,${ay}px) scale(1.5)`, opacity: 1 }, { transform: `translate(${ax + (i - 2) * 44}px,${ay - 34}px) scale(1.7)`, opacity: 1, offset: .35 }, { transform: `translate(${bx - 34}px,${by}px) scale(1)`, opacity: 1 }], { duration: 620, delay: i * 55, easing: 'cubic-bezier(.4,0,.3,1)' }).then(() => { c.remove(); Snd.tone(1900 + i * 160, .05, 'square', .03); }); }); await Promise.all(chips); play($('.pot', s), [{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 300 }); await hudText(s, S, true, x.was); },
    back2: c => tuck(c, 'translateX(112%) rotate(9deg)'), total() {}
  },
  swap: {
    name: 'Swap Shop', open: 'peel', used: 146, max: .86, onCard: true, back: backArt, packMark: WHEEL, sets: 'country', col: 'binder', colName: 'Your binder',
    hud: '<p data-n></p><p class="dots">' + '<i></i>'.repeat(10) + '</p><p class="tot2"><b data-t>0</b></p>', hero: '<div class="burst xl"><b>Done!</b></div>',
    async reveal(cur, s, L) { cur.classList.add('up'); const cover = el('cd flat cover', L.back); $('.mid', s).append(cover); await play(cover, [{ transform: 'none', opacity: 1 }, { transform: 'translate(-14px,-10px) rotate(-3deg)', opacity: 1, offset: .25 }, { transform: 'translate(-128%,-34px) rotate(-24deg)', opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.5,0,.5,1)' }); cover.remove(); },
    async score(s, S, p, init, x) { $$('.dots i', s).forEach((d, i) => { const r = S.res[i]; d.className = r ? (r.ok ? 'ok' : 'no') : i === S.i ? 'now' : ''; }); if (init) return hudText(s, S); if (!p) return; const b = el('burst', `<b>+${num(p)}</b>${extra(x.bonus)}`); x.cur.append(b); Snd.noise(.06, 700, .3, .1); await play(b, [{ transform: 'scale(3) rotate(30deg)', opacity: 0 }, { transform: 'scale(.9) rotate(-15deg)', opacity: 1, offset: .7 }, { transform: 'scale(1) rotate(-12deg)', opacity: 1 }], { duration: 340, easing: 'ease-in' }); await hudText(s, S, true, x.was); },
    back2: c => tuck(c, 'translate(70%,-46%) rotate(20deg) scale(.9)', 'translate(70%,-46%) rotate(20deg) scale(.9)', 280), total() {}
  },
  parts: {
    name: 'Parts Counter', open: 'slice', used: 290, back: backArt, packMark: WHEEL, sets: 'decade', col: 'drum', colName: 'Your card file',
    hud: '<p data-n></p>' + digits(5), hero: digits(5),
    async reveal(cur, s) { if (!$('.rings', s)) $('.mid', s).append(el('rings', '<i></i><i></i>')); await play($('.turn', cur), [{ transform: 'rotateX(172deg)' }, { transform: 'rotateX(80deg)', offset: .45 }, { transform: 'rotateX(-14deg)', offset: .75 }, { transform: 'rotateX(6deg)', offset: .89 }, { transform: 'rotateX(0deg)' }], { duration: 720, easing: 'cubic-bezier(.4,0,.4,1)' }); },
    async score(s, S, p, init, x) { roll(s, S.total); if (init) return hudText(s, S); if (!p) return; const t = el('ticket', `+${num(p)}${extra(x.bonus)}`); x.cur.append(t); for (let i = 0; i < 7; i++) Snd.tone(900 + i * 40, .03, 'square', .03, i * .08); await play(t, [{ transform: 'translateY(-60%)', opacity: 0 }, { transform: 'translateY(6%)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 420 }); await WAIT(CALM ? 0 : 380); },
    back2: c => c.classList.remove('up') || play($('.turn', c), [{ transform: 'rotateX(0deg)', opacity: 1 }, { transform: 'rotateX(86deg)', opacity: 1, offset: .5 }, { transform: 'rotateX(176deg)', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.4,0,.5,1)' }), total: (s, v) => { roll(s, 0); setTimeout(() => roll(s, v), 60); }
  },
  night: {
    name: 'Lights Out', open: 'hold', used: 280, back: backArt, packMark: WHEEL, sets: 'make', col: 'grid', colName: 'Your grid', gap: true,
    hud: '<p data-n></p><p class="secs">' + '<i></i>'.repeat(10) + '</p><p class="tot2"><b data-t>0</b></p>', hero: '<p class="flag"></p>',
    async reveal(cur, s) { const l = el('beam'); $('.mid', s).append(l); play(l, [{ transform: 'translateX(-120%) skewX(-18deg)' }, { transform: 'translateX(220%) skewX(-18deg)' }], { duration: 700 }).then(() => l.remove()); await flipTo(cur, [{ transform: 'scale(.55)' }, { transform: 'scale(1.08)', offset: .7 }, { transform: 'none' }], [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(900deg)' }], 860); },
    async score(s, S, p, init, x) { $$('.secs i', s).forEach((d, i) => { const r = S.res[i]; d.className = r ? (r.ok ? 'ok' : 'no') : i === S.i ? 'now' : ''; }); if (init) return hudText(s, S); if (!p) return; const l = el('lap', `<b>+${num(p)}</b>${extra(x.bonus)}`); x.cur.append(l); await play(l, [{ transform: 'translateX(-110%)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.1,.9,.2,1)' }); await hudText(s, S, true, x.was); },
    back2: c => tuck(c, 'translateX(150%) skewX(-14deg)', 'translateX(-150%) skewX(-14deg)', 260), total() {}
  },
  showroom: {
    name: 'The Showroom', open: 'lift', used: 326, back: backArt, packMark: WHEEL, sets: 'body', col: 'shelves', colName: 'Your showroom',
    hud: `<p data-n></p>${gauge}<p class="tot2"><b data-t>0</b></p>`, hero: gauge,
    reveal: cur => flipTo(cur, [{ transform: 'none' }, { transform: 'translateY(-44px) scale(.94)', offset: .3 }, { transform: 'translateY(-44px) scale(1.02)', offset: .75 }, { transform: 'none' }], [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(0deg)', offset: .2 }, { transform: 'rotateY(540deg)', offset: .8 }, { transform: 'rotateY(540deg)' }], 1050),
    async score(s, S, p, init, x) { aim(s, S.total); if (init) return hudText(s, S); if (!p) return; Snd.tone(110, .7, 'sawtooth', .035, 0, 330); const t = el('plateup', `+${num(p)}${extra(x.bonus)}`); x.cur.append(t); play(t, [{ transform: 'translate(-50%,40%)', opacity: 0 }, { transform: 'translate(-50%,0)', opacity: 1 }], { duration: 360 }); await hudText(s, S, true, x.was); },
    back2: c => tuck(c, 'translateY(-34%) scale(.92)', 'translateY(-34%) scale(.92)', 300), total: (s, v) => { aim(s, 0); setTimeout(() => aim(s, v), 60); }
  }
};

/* ---------- five ways to look through a collection ---------- */
const chips = g => `<div class="chips">${g.map((x, i) => `<button type="button" data-k="${i}"><b>${x.name}</b><span>${x.loose ? x.have : x.have + '/' + x.all}</span>${x.loose ? '' : `<i style="width:${x.have / x.all * 100}%"></i>`}</button>`).join('')}</div>`;
const mark = (box, k) => $$('.chips button', box).forEach((b, i) => { const on = i === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (on) { const p = b.parentNode; p.scrollLeft = b.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2; } });
const isNew = (c, kept) => kept.some(k => k.id === c.id);
const holder = (g, id) => { for (let k = 0; k < g.length; k++) { const i = g[k].items.findIndex(c => c.id === id && !c.gap); if (i >= 0) return [k, i]; } return null; };
const VIEWS = {
  // A hand of cards held in a fan; swipe to bring one to the front.
  fan(box, g, kept) {
    box.innerHTML = chips(g) + '<div class="fan"></div><p class="cap"></p>'; const f = $('.fan', box), cap = $('.cap', box); let cur = 0;
    const lay = () => { const w = f.clientWidth || 390, mid = f.scrollLeft + w / 2; let best = 1e9, bi = 0; $$('.fi', f).forEach((e, i) => { const d = (e.offsetLeft + e.offsetWidth / 2 - mid) / (e.offsetWidth || 120), a = Math.abs(d); e.firstChild.style.transform = `translateY(${Math.min(120, a * a * 9)}px) rotate(${clamp(d, -5, 5) * 7}deg) scale(${a < .5 ? 1.18 - a * .3 : 1.03})`; e.style.zIndex = 50 - Math.round(a * 4); if (a < best) { best = a; bi = i; } }); const c = g[cur].items[bi]; if (c) cap.innerHTML = c.gap ? `<b>${label(c)}</b>Still missing` : `<b>${label(c)}</b>${c.year}, ${c.ed.toLowerCase()}`; };
    const set = k => { cur = k; mark(box, k); f.innerHTML = '<div class="pad"></div>' + g[k].items.map(c => `<div class="fi">${slot(c, isNew(c, kept))}</div>`).join('') + '<div class="pad"></div>'; f.scrollLeft = 0; const n = $$('.fi', f), m = n[Math.min(n.length - 1, 1)]; if (m) f.scrollLeft = m.offsetLeft + m.offsetWidth / 2 - f.clientWidth / 2; lay(); };
    f.onscroll = lay; $$('.chips button', box).forEach((b, k) => { b.onclick = () => { Snd.flip(); set(k); }; }); const h = kept[0] && holder(g, kept[0].id); set(h ? h[0] : 0);
    return { go(id) { const p = holder(g, id); if (!p) return null; set(p[0]); const e = $$('.fi', f)[p[1]]; f.scrollLeft = e.offsetLeft + e.offsetWidth / 2 - f.clientWidth / 2; lay(); return e.firstChild; } };
  },
  // Nine-pocket pages. Empty pockets are the cards you still need.
  binder(box, g, kept) {
    const pages = g.flatMap((x, k) => { const o = []; for (let i = 0; i < x.items.length; i += 9) o.push({ k, x, n: i / 9 + 1, of: Math.ceil(x.items.length / 9), items: x.items.slice(i, i + 9) }); return o; });
    box.innerHTML = chips(g) + `<div class="book"><i class="ring"></i><i class="ring"></i><i class="ring"></i><div class="pages" tabindex="0" aria-label="Binder pages">${pages.map(p => `<section class="page"><h3>${p.x.name}${p.of > 1 ? ` <small>page ${p.n} of ${p.of}</small>` : ''}<b>${p.x.have}/${p.x.all}</b></h3><div class="pk9">${p.items.map(c => slot(c, isNew(c, kept))).join('')}${'<div class="slot none"></div>'.repeat(9 - p.items.length)}</div></section>`).join('')}</div></div><div class="turnp"><button type="button" aria-label="Previous page">‹</button><span></span><button type="button" aria-label="Next page">›</button></div>`;
    const v = $('.pages', box), P = $$('.page', box), [pr, nx] = $$('.turnp button', box), say = $('.turnp span', box), at = () => clamp(Math.round(v.scrollLeft / (v.clientWidth || 1)), 0, pages.length - 1) | 0;
    const upd = () => { const w = v.clientWidth || 1, x = v.scrollLeft / w, i = at(); P.forEach((p, k) => { const d = k - x; p.style.transform = d < 0 && d > -1 ? `perspective(1400px) rotateY(${d * 62}deg)` : ''; }); say.textContent = `Page ${i + 1} of ${pages.length}`; pr.disabled = !i; nx.disabled = i === pages.length - 1; mark(box, pages[i].k); };
    const to = (i, smooth) => { const x = i * v.clientWidth; if (smooth && v.scrollTo && !CALM) v.scrollTo({ left: x, behavior: 'smooth' }); else { v.scrollLeft = x; upd(); } }; v.onscroll = upd; pr.onclick = () => { Snd.flip(); to(at() - 1, true); }; nx.onclick = () => { Snd.flip(); to(at() + 1, true); }; $$('.chips button', box).forEach((b, k) => { b.onclick = () => { Snd.flip(); to(pages.findIndex(p => p.k === k), true); }; }); upd();
    return { wait: 420, go(id) { const i = pages.findIndex(p => p.items.some(c => c.id === id && !c.gap)); if (i < 0) return null; to(i); return $(`.slot[data-id="${id}"]`, P[i]); } };
  },
  // A card file on a wheel, sorted by decade; scroll to spin it.
  drum(box, g, kept) {
    const all = g.flatMap((x, k) => x.items.map(c => ({ c, k }))), STEP = 84; box.innerHTML = chips(g) + `<div class="dscroll" tabindex="0" aria-label="Card file"><div class="dstage">${all.map(({ c, k }, i) => `<div class="di" data-i="${i}"><b class="tab" style="left:${(k % 4) * 24 + 2}%">${g[k].name}</b>${slot(c, isNew(c, kept))}</div>`).join('')}</div><div style="height:${(all.length - 1) * STEP}px"></div></div><p class="cap"></p>`;
    const v = $('.dscroll', box), D = $$('.di', box), cap = $('.cap', box); let lastI = -1;
    const upd = () => { const p = v.scrollTop / STEP, i = clamp(Math.round(p), 0, all.length - 1); D.forEach((e, n) => { const d = n - p, a = Math.abs(d); if (a > 3.6) { e.style.display = 'none'; return; } e.style.display = ''; e.style.transform = `translateZ(-330px) rotateX(${-d * 23}deg) translateZ(330px)`; e.style.zIndex = 40 - Math.round(a * 8); e.style.filter = `brightness(${1 - Math.min(.5, a * .16)})`; }); if (i !== lastI) { if (lastI >= 0) Snd.tick(); lastI = i; const { c, k } = all[i]; cap.innerHTML = c.gap ? `<b>${label(c)}</b>Still missing` : `<b>${label(c)}</b>${c.year}, ${c.ed.toLowerCase()}`; mark(box, k); } };
    v.onscroll = upd; const to = i => { v.scrollTop = i * STEP; upd(); }; $$('.chips button', box).forEach((b, k) => { b.onclick = () => { Snd.flip(); to(all.findIndex(x => x.k === k)); }; }); const s0 = kept[0] ? all.findIndex(x => x.c.id === kept[0].id && !x.c.gap) : 0; to(Math.max(0, s0));
    return { go(id) { const i = all.findIndex(x => x.c.id === id && !x.c.gap); if (i < 0) return null; to(i); return $('.slot', D[i]); } };
  },
  // A starting grid for each maker.
  grid(box, g, kept) {
    box.innerHTML = g.map(x => `<section class="team"><h3><span>${x.name}</span><b>${x.loose ? x.have : x.have + '/' + x.all}</b>${x.loose ? '' : `<i style="width:${x.have / x.all * 100}%"></i>`}</h3><div class="bays">${x.items.map((c, i) => `<div class="bay"><em>${i + 1}</em>${slot(c, isNew(c, kept))}</div>`).join('')}</div></section>`).join('');
    return { go(id) { const e = $(`.slot[data-id="${id}"]`, box); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'center' }); return e; } };
  },
  // Lit glass shelves, one for each body style.
  shelves(box, g, kept) {
    box.innerHTML = g.map(x => `<section class="shelf"><h3>${x.name}<b>${x.have} of ${x.all}</b></h3><div class="row">${x.items.map(c => slot(c, isNew(c, kept))).join('')}</div></section>`).join('');
    return { go(id) { const e = $(`.slot[data-id="${id}"]`, box); if (!e) return null; const r = e.parentNode; r.scrollLeft = e.offsetLeft - r.clientWidth / 2 + e.offsetWidth / 2; if (e.scrollIntoView) e.scrollIntoView({ block: 'center', inline: 'center' }); return e; } };
  }
};
Object.keys(LOOKS).forEach(k => { NAMES[k] = LOOKS[k].name; GAMES[k] = { start: root => runDeck(root, k) }; });
// The five previews on the first screen: the real pack between two real cards.
$$('.pv5').forEach(b => { const [k, x, y] = b.dataset.k.split(' '); b.innerHTML = [x, y].map(id => `<div class="cd flat"><img class="full" src="cards/${id}.webp" alt="" draggable="false"></div>`).join(''); b.append(packEl(LOOKS[k], 0)); });
