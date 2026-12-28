/* The live card: the same layers as AGB.svg(), stacked as page elements so the card can tilt and shine.
   Only layers whose drawing changed are redrawn. Heavy art is turned into pictures once, then only moved and faded. */
const AGL = (() => {
  const { f } = AGP;
  const wrap = (s, x, y, w, h, W = w, H = h) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="${x} ${y} ${w} ${h}">${s.replace(/~/g, 'a')}</svg>`;
  function image(svg) { return new Promise((ok, no) => { const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), im = new Image(); im.onload = () => ok([im, url]); im.onerror = () => { URL.revokeObjectURL(url); no(new Error('draw')); }; im.src = url; }); }
  async function raster(svg, w, h, S, cv = document.createElement('canvas')) { const [im, url] = await image(svg); cv.width = Math.round(w * S); cv.height = Math.round(h * S); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); return cv; }
  const cache = new Map(); // drawing -> blob url
  function keep(k, url) { cache.set(k, url); if (cache.size > 90) { const o = cache.keys().next().value; const u = cache.get(o); cache.delete(o); setTimeout(() => URL.revokeObjectURL(u), 4000); } }
  async function bitmap(svg, w, h, S) { const k = S + '|' + svg; if (cache.has(k)) { const u = cache.get(k); cache.delete(k); cache.set(k, u); return u; } const cv = await raster(svg, w, h, S); const b = await new Promise(r => cv.toBlob(r)); const u = URL.createObjectURL(b); const im = new Image(); im.src = u; try { await im.decode(); } catch (e) { } keep(k, u); return u; }

  function make(host, { onError } = {}) {
    host.innerHTML = '<div class="agl"><div class="agl-t"><div class="agl-sh"></div><div class="agl-c"></div></div></div>';
    const root = host.firstChild, tilt = root.firstChild, sh = tilt.firstChild, card = tilt.lastChild;
    const L = new Map(); let R = null, fine = 0, uid = 0, seq = 0;
    const s = { x: 0, y: 0, o: 0, vx: 0, vy: 0, vo: 0, tx: 0, ty: 0, to: 0 }; let raf = 0, t0 = 0, held = false, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, seen = true;
    const dpr = () => Math.min(2, Math.max(1.5, devicePixelRatio || 1));
    const fail = e => { onError && onError(e); };
    function el(l) {
      const d = document.createElement('div'); d.className = 'agl-l'; d.dataset.id = l.id;
      if (l.t === 'art' && !l.live) { d.appendChild(document.createElement('canvas')); }
      if (l.t === 'foil' || l.t === 'glitter') d.innerHTML = '<i class="p"></i><i class="b"></i><i class="h"></i><i class="d"></i>';
      if (l.t === 'glare') d.innerHTML = '<i></i>';
      return d;
    }
    const keyOf = l => JSON.stringify(l);
    async function paintLayer(e, l, S) {
      const { W, H } = R, tok = e.tok = ++seq, d = e.el;
      if (l.t === 'art') {
        if (l.live) { const p = 'v' + (++uid) + '_'; d.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${l.s.replace(/~/g, p)}</svg>`; e.gr = d.querySelector('.agf'); return; }
        const cv = await raster(wrap(l.s, 0, 0, W, H, W * S, H * S), W, H, S); if (e.tok !== tok) return; const c = d.firstChild; c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); return;
      }
      if (l.t === 'foil' || l.t === 'glitter') {
        const u = await bitmap(wrap(l.mask, 0, 0, W, H, W * S, H * S), W, H, S); if (e.tok !== tok) return;
        d.style.webkitMaskImage = d.style.maskImage = `url(${u})`;
        d.style.mixBlendMode = l.blend || 'normal';
        const [p, b, h, k] = d.children; const amt = l.amt;
        if (l.t === 'glitter') { d.style.opacity = `calc(${f(amt)} * min(1, ${[.5, .2, .35, .12][l.group - 1]} + var(--g${l.group})))`; p.style.cssText = l.color ? `background:${l.color}` : ''; b.style.display = 'none'; h.style.display = 'none'; k.style.cssText = l.color ? 'display:none' : 'background:#fff;opacity:.6'; p.classList.toggle('pt', !l.color); p.style.setProperty('--r', 1); return; }
        d.style.opacity = l.group ? `calc(${f(amt)} * min(1, ${f(AGB.atRest(l))} + ${l.group === 5 ? '(var(--g1) + var(--g3))' : l.group === 6 ? '(var(--g2) + var(--g4))' : `var(--g${l.group})`} * .95 + var(--o) * .15))` : `calc(${f(amt)} * (${f(l.rest)} + ${f(1 - l.rest)} * var(--o)))`;
        if (l.rays) { const z = l.rays; p.className = 'p'; p.style.cssText = `inset:auto;left:${f(z.x - z.S)}px;top:${f(z.y - z.S)}px;width:${f(2 * z.S)}px;height:${f(2 * z.S)}px;background:var(--rays) 0 0/100% 100% no-repeat;transform:rotate(calc(var(--turn) * ${f(l.turn)}))`; } else if (l.tint) { p.className = 'p'; p.style.cssText = `background:${l.tint}`; } else { p.className = 'p pt'; p.style.cssText = l.p2 ? 'background-image:var(--paint2)' : ''; } p.style.setProperty('--r', f(l.rate)); b.className = 'b'; b.style.cssText = l.bars ? `opacity:calc(${f(l.bars)} * (.35 + .65 * var(--o)))` : 'display:none'; h.style.cssText = l.hot ? `opacity:calc(${f(l.hot)} * (.55 + .35 * var(--o)))` : 'display:none'; k.style.cssText = l.dim ? `background:#000;opacity:${f(1 - l.dim)}` : 'display:none'; return;
      }
      if (l.t === 'glint') { const p = 'v' + (++uid) + '_'; d.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><radialGradient id="${p}g" gradientUnits="userSpaceOnUse" cx="80" cy="60" r="${f(W * .62)}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></radialGradient><clipPath id="${p}c"><path d="${l.clip}"/></clipPath><mask id="${p}m" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}" style="mask-type:alpha"><g transform="${l.tf}"><image href="${esc(l.href)}" x="${f(l.box[0])}" y="${f(l.box[1])}" width="${f(l.box[2])}" height="${f(l.box[3])}" preserveAspectRatio="none"/></g></mask><g clip-path="url(#${p}c)"><rect width="${W}" height="${H}" mask="url(#${p}m)" fill="url(#${p}g)"/></g></svg>`; d.style.opacity = `calc(${f(l.amt)} * (.35 + .65 * var(--o)))`; e.lit = d.querySelector('radialGradient'); return; }
      if (l.t === 'glare') { const i = d.firstChild; d.style.opacity = `calc(${f(l.amt)} * (.55 + .45 * var(--o)))`; d.style.mixBlendMode = l.style === 'window' ? 'soft-light' : 'overlay'; const c = l.color;
        i.style.cssText = l.style === 'spot' ? `inset:0;transform:none;background:radial-gradient(circle ${f(H * l.size / 100)}px at calc(var(--lx) * ${W}px) calc(var(--ly) * ${H}px),${c},${c}59 35%,${c}00)` : l.style === 'sweep' ? `left:0;top:-10%;width:${f(l.size * 1.6)}px;height:120%;background:${c}66;transform:translateX(calc(var(--lx) * ${f(W * 1.2)}px - 50%)) skewX(-16deg)` : `left:0;top:0;width:${f(l.size * 2.7)}px;height:${f(l.size * 1.44)}px;background:linear-gradient(90deg,${c}88 0 47%,transparent 47% 53%,${c}88 53%);transform:translate(calc(var(--lx) * ${W}px),calc(var(--ly) * ${H}px)) skewX(-10deg)`; }
    }
    function set(next, { fast = false } = {}) {
      const size = !R || R.W !== next.W || R.H !== next.H, sheets = q => q.paint + q.bars + (q.paint2 || '') + (q.rays || ''), pk = sheets(next), S = fast ? 1 : dpr(); const old = R; R = next; clearTimeout(fine);
      root.style.width = R.W + 'px'; root.style.height = R.H + 'px'; card.style.clipPath = `path('${R.out}')`;
      const m = R.move; root.style.setProperty('--W', R.W + 'px'); root.style.setProperty('--H', R.H + 'px');
      sh.innerHTML = (m.halo ? `<svg style="filter:blur(${m.halo * .5}px)" width="${R.W}" height="${R.H}" viewBox="0 0 ${R.W} ${R.H}"><path d="${R.out}" fill="${R.halo}" stroke="${R.halo}" stroke-width="${m.halo * .5}"/></svg>` : '') + (m.sh ? `<svg class="mv" style="filter:blur(${m.shB * .5}px);opacity:${f(m.sh / 100)}" width="${R.W}" height="${R.H}" viewBox="0 0 ${R.W} ${R.H}"><path d="${R.out}" fill="${R.shC}"/></svg>` : '');
      if (!old || sheets(old) !== pk) { const w = 1.8 * R.W, h = 1.8 * R.H, x = -.4 * R.W, y = -.4 * R.H; const ry = (R.layers.find(l => l.rays) || {}).rays; const tk = root.ptk = (root.ptk || 0) + 1; Promise.all([bitmap(wrap(R.paint, x, y, w, h), w, h, 1), bitmap(wrap(R.bars, x, y, w, h), w, h, 1), R.paint2 ? bitmap(wrap(R.paint2, x, y, w, h), w, h, 1) : '', ry ? bitmap(wrap(R.rays, -ry.S, -ry.S, 2 * ry.S, 2 * ry.S), 2 * ry.S, 2 * ry.S, 1) : '']).then(([a, b, a2, r]) => { if (root.ptk !== tk) return; root.style.setProperty('--paint', `url(${a})`); root.style.setProperty('--bars', `url(${b})`); if (a2) root.style.setProperty('--paint2', `url(${a2})`); if (r) root.style.setProperty('--rays', `url(${r})`); }).catch(fail); }
      const ids = new Set(); let prev = null, jobs = [];
      for (const l of R.layers) { ids.add(l.id); let e = L.get(l.id); const k = keyOf(l); if (e && (e.t !== l.t || !!e.live !== !!l.live)) { e.el.remove(); L.delete(l.id); e = null; } if (!e) { e = { el: el(l), t: l.t, live: l.live, key: '', S: 0 }; L.set(l.id, e); } const at = prev ? prev.nextSibling : card.firstChild; if (at !== e.el) card.insertBefore(e.el, at); prev = e.el; if (e.key !== k || size) { e.key = k; e.S = S; jobs.push(paintLayer(e, l, S)); } }
      for (const [id, e] of L) if (!ids.has(id)) { e.tok = -1; e.el.remove(); L.delete(id); }
      if (fast) fine = setTimeout(sharpen, 320);
      apply(); kick(); return Promise.all(jobs).catch(fail);
    }
    function sharpen() { const S = dpr(); for (const l of R.layers) { const e = L.get(l.id); if (e && e.S < S && !(l.t === 'art' && l.live) && l.t !== 'glare' && l.t !== 'glint') { e.S = S; paintLayer(e, l, S).catch(fail); } } }
    function apply() {
      if (!R) return; const m = R.move, q = AGB.light(m, s.x, s.y, Math.max(0, Math.min(1, s.o))), st = root.style, v = (k, x) => st.setProperty(k, x);
      tilt.style.transform = `rotateX(${f(-s.y * 2 * m.x)}deg) rotateY(${f(s.x * 2 * m.y)}deg)`;
      v('--dx', f(-s.x * R.W * .55 * R.moveK) + 'px'); v('--dy', f(-s.y * R.H * .4 * R.moveK) + 'px'); v('--turn', f((s.x + s.y * .7) * 70) + 'deg'); v('--lx', q.lx.toFixed(3)); v('--ly', q.ly.toFixed(3)); v('--o', q.o.toFixed(3)); q.g.forEach((g, i) => v('--g' + (i + 1), (calm ? 0 : g).toFixed(3)));
      v('--sx', f((.5 - q.lx) * m.shD * 1.3) + 'px'); v('--sy', f(m.shD * (.55 + (.5 - q.ly) * .9)) + 'px');
      const t = L.get('text'); if (t && t.gr) t.gr.setAttribute('gradientTransform', `translate(${f(-s.x * 220 * R.moveK)} ${f(-s.y * 120 * R.moveK)})`);
      const g = L.get('glint'); if (g && g.lit) { g.lit.setAttribute('cx', f(q.lx * R.W)); g.lit.setAttribute('cy', f(q.ly * R.H)); }
    }
    // If this device can't keep up, drop the finest sparkle layers so tilting stays smooth
    let last = 0, slow = 0, count = 0;
    function pace(now) { const d = now - last; last = now; if (d > 200 || d <= 0) return; count++; slow += d; if (count >= 40) { if (slow / count > 32) root.classList.add('lite'); count = slow = 0; } }
    function step(now) {
      raf = 0; if (!R) return; pace(now); const m = R.move, k = m.stiff / 100, b = m.bounce / 100; let run = false;
      if (!held && m.idle !== 'none' && !calm && seen) { t0 += .006 + m.speed / 100 * .03; run = true; if (m.idle === 'sway') { s.tx = Math.sin(t0) * .3; s.ty = Math.cos(t0 * .7) * .16; s.to = .75; } if (m.idle === 'roll') { s.tx = Math.cos(t0) * .3; s.ty = Math.sin(t0) * .3; s.to = .85; } if (m.idle === 'shine') { const c = (t0 % 7) / 7; s.tx = s.ty = 0; s.to = 0; s.x = 0; const z = c < .3 ? c / .3 : -1; s.x = s.y = s.o = s.vx = s.vy = s.vo = 0; if (z >= 0) { const e = Math.sin(z * Math.PI); s.x = Math.sin(z * Math.PI * 2) * .45; s.y = -.1 * e; s.o = e; apply(); tilt.style.transform = 'none'; raf = requestAnimationFrame(step); return; } } }
      if (calm) { s.x = s.tx; s.y = s.ty; s.o = s.to; } else for (const [p, v, t] of [['x', 'vx', 'tx'], ['y', 'vy', 'ty'], ['o', 'vo', 'to']]) { s[v] = (s[v] + (s[t] - s[p]) * k) * b; s[p] += s[v]; }
      apply(); if (run || Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vo) > .0004 || Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(s.to - s.o) > .001) kick();
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
    const target = (x, y, o) => { held = o > 0; s.tx = Math.max(-.5, Math.min(.5, x)); s.ty = Math.max(-.5, Math.min(.5, y)); s.to = o; kick(); };
    const from = (e, area) => { const b = area.getBoundingClientRect(); target((e.clientX - b.left) / b.width - .5, (e.clientY - b.top) / b.height - .5, 1); };
    function bind(area) {
      area.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.pressure > 0 || e.buttons) from(e, root); });
      area.addEventListener('pointerdown', e => from(e, root));
      for (const n of ['pointerleave', 'pointercancel']) area.addEventListener(n, () => target(0, 0, 0));
      area.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') target(0, 0, 0); });
      if ('IntersectionObserver' in window) new IntersectionObserver(q => { seen = q[0].isIntersecting; if (seen) kick(); }).observe(area);
    }
    return { set, target, bind, el: root, setCalm: v => { calm = v; apply(); kick(); }, get R() { return R; } };
  }
  return { make, raster, image, wrap };
})();
