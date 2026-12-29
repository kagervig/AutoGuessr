/* The editor page: controls, history, random cards, saving and export. The card itself is drawn by render.js and live.js, and game.js talks to the server. */
{
  const $ = id => document.getElementById(id), { f } = AGP;
  const h = (tag, p = {}, ...kids) => { const e = document.createElement(tag); for (const k in p) { const v = p[k]; if (v == null || v === false) continue; if (k === 'on') for (const n in v) e.addEventListener(n, v[n]); else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v; else if (k in e && !/^(list|form|type|style)$/.test(k) && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v); } for (const c of kids.flat()) if (c != null && c !== false) e.append(c); return e; };
  const ICO = { undo: 'M8 5L3.5 9.5L8 14M4 9.5H14A5.5 5.5 0 0 1 14 20.5H9', redo: 'M16 5L20.5 9.5L16 14M20 9.5H10A5.5 5.5 0 0 0 10 20.5H15', x: 'M6 6L18 18M18 6L6 18', up: 'M12 19V5M6 11L12 5L18 11', down: 'M12 5V19M6 13L12 19L18 13', eye: 'M2.5 12Q7 5.5 12 5.5T21.5 12Q17 18.5 12 18.5T2.5 12M12 9A3 3 0 1 0 12 15A3 3 0 1 0 12 9', off: 'M2.5 12Q7 5.5 12 5.5T21.5 12M4 4L20 20', copy: 'M9 9H20V20H9ZM15 9V4H4V15H9', bin: 'M4 7H20M9 7V4H15V7M6 7L7 20H17L18 7M10 11V16M14 11V16', lock: 'M6 11H18V20H6ZM8.5 11V8A3.5 3.5 0 0 1 15.5 8V11', open: 'M6 11H18V20H6ZM8.5 11V7.5A3.5 3.5 0 0 1 15 6', reset: 'M5 5V10H10M5.5 10A7.5 7.5 0 1 1 5 14' };
  const ico = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[n]}"/></svg>`;
  const ibtn = (n, label, fn, x = {}) => h('button', { class: 'ic', 'aria-label': label, title: label, html: ico(n), type: 'button', on: { click: fn }, ...x });
  const store = { get(k) { try { return JSON.parse(localStorage.getItem('agb:' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('agb:' + k, JSON.stringify(v)); } catch (e) { } } };
  let sayT; const say = t => { $('say').textContent = t; $('say').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('say').classList.remove('on'), 2600); };

  /* ---------- photos ---------- */
  const CUTS = { abarth: [1128, 48], 'alfa-156': [1129, 49], 'c-hr': [1080, 0] };
  const SAMPLES = { abarth: 'Red coupé', 'alfa-156': 'Silver saloon', 'c-hr': 'White crossover', twingo: 'Red hatchback', 'ford-puma': 'Black crossover', 'ford-ranger': 'Black pickup', 'peugeot-404-pickup': 'Loaded pickup', 'peugeot-504-rear': 'Blue estate, rear', 'peugeot-504-taxi': 'Blue estate, front', 'peugeot-505-34': 'Gold saloon', 'peugeot-505': 'Gold saloon, side' };
  const known = new Map(), urls = new Map();
    const loadImg = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
  // Uploads go to the game's Cloudinary account, and are kept in this browser when that fails
  const idb = fn => new Promise((ok, no) => { const r = indexedDB.open('agb', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('p', 'readwrite'), q = fn(t.objectStore('p')); t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); }; });
  async function srcOf(id) { if (urls.has(id)) return urls.get(id); let u; if (/^(game|upload):/.test(id)) u = URL.createObjectURL(await AGGAME.picture(id)); else if (id.startsWith('local:')) { const b = await idb(s => s.get(id)); if (!b) throw new Error('missing'); u = URL.createObjectURL(b); } else u = `photos/${id}.jpg`; urls.set(id, u); return u; }
  const loading = new Map();
  function photoNow(c) { // what is ready now; anything still loading redraws the card when it arrives
    const id = c.photo.src, key = id + '|' + c.car.cut; if (known.has(key)) return known.get(key);
    const p = SAMPLES[id] ? { href: `photos/${id}.jpg`, w: 1080, h: 600 } : null; if (p && CUTS[id]) { const [w, pad] = CUTS[id]; p.cut = { href: `photos/${id}-cut.webp`, w, h: 600, pad }; p.hl = `photos/${id}-hl.webp`; p.plate = `photos/${id}-plate.jpg`; }
    known.set(key, p); if (p && !c.car.cut) return p;
    loading.set(key, (async () => { try { let q = p ? { ...p } : null; if (!q) { const u = await srcOf(id), im = await loadImg(u); q = { href: u, w: im.naturalWidth, h: im.naturalHeight }; } if (c.car.cut) { const u = await srcOf(c.car.cut); await loadImg(u); q.cut = { href: u, w: q.w, h: q.h, pad: 0 }; delete q.hl; delete q.plate; } known.set(key, q); draw(); } catch (e) { say(id.startsWith('local:') ? 'That photo isn’t in this browser. Pick it again under Photo.' : 'That photo didn’t load: ' + (e.message || 'try again')); } finally { loading.delete(key); } })()); return p;
  }
  // The same, once it has loaded, for finished pictures
  async function photoReady(c) { photoNow(c); await loading.get(c.photo.src + '|' + c.car.cut); return known.get(c.photo.src + '|' + c.car.cut) || null; }
  async function takeFile(file, png) {
    const u = URL.createObjectURL(file); let im; try { im = await loadImg(u); } catch (e) { throw new Error('This file isn’t a picture the browser can open. Try a JPG or PNG.'); }
    const k = Math.min(1, 1500 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
    const b = await new Promise(r => cv.toBlob(r, png ? 'image/png' : 'image/jpeg', .88));
    let id, why = ''; try { id = await AGGAME.upload(b); urls.set(id, URL.createObjectURL(b)); return { id }; } catch (e) { why = e.message || 'the upload was refused'; }
    id = 'local:' + Date.now().toString(36) + Math.floor(Math.random() * 1e4); urls.set(id, URL.createObjectURL(b)); try { await idb(s => s.put(b, id)); } catch (e) { why += ', and this browser won’t keep it after you close the page'; } return { id, why };
  }

  /* ---------- state and history ---------- */
  const st = { c: null, name: '', id: null, sect: 'start', start: null, locks: new Set(store.get('locks') || []), back: false, small: false, open: -1 };
  const past = [], next = []; let lastKey = '', lastT = 0;
  const live = AGL.make($('live'), { onError: () => { } }); live.bind($('stage'));
  let R = null, frameReq = 0, fastReq = false;
  function draw(fast) { fastReq = fast; if (frameReq) return; frameReq = requestAnimationFrame(() => { frameReq = 0; R = st.back ? AGB.back(st.c) : AGB.build(st.c, { photo: photoNow(st.c) }); live.set(R, { fast: fastReq }); size(); }); }
  let saveT; const remember = () => { clearTimeout(saveT); saveT = setTimeout(() => store.set('draft', snapshot()), 500); revTouch(); };
  const snapshot = () => ({ c: AGS.pack(st.c), name: st.name, id: st.id, sect: st.sect, rev: st.rev || null });
  function mark(key) { const now = Date.now(); if (key && key === lastKey && now - lastT < 900) { lastT = now; return; } past.push(JSON.stringify(st.c)); if (past.length > 120) past.shift(); next.length = 0; lastKey = key || ''; lastT = now; btns(); }
  function put(path, v, { fast, key } = {}) { mark(key || path); const [a, b] = path.split('.'); st.c[a][b] = v; draw(fast); remember(); }
  function change(fn, { redraw = true, key } = {}) { mark(key); fn(st.c); draw(); remember(); if (redraw) panel(); }
  function whole(c, msg) { mark(); st.c = c; draw(); remember(); panel(); if (msg) say(msg); }
  const step = (a, b) => { if (!a.length) return; b.push(JSON.stringify(st.c)); st.c = JSON.parse(a.pop()); lastKey = ''; btns(); draw(); remember(); panel(); };
  const btns = () => { $('undo').disabled = !past.length; $('redo').disabled = !next.length; };

  /* ---------- stage ---------- */
  const mqPhone = matchMedia('(max-width:760px)'), phone = () => mqPhone.matches, scroller = () => phone() ? $('panel') : $('body'); // on a phone the search box scrolls away with the settings
  function size() { if (!R) return; const b = $('fit').getBoundingClientRect(), edge = phone() ? 12 : 44, k = st.small ? 180 / R.W : Math.max(.2, Math.min((b.width - edge) / R.W, (b.height - edge) / R.H, 1.6)); const l = $('live'); l.style.width = R.W * k + 'px'; l.style.height = R.H * k + 'px'; live.el.style.transform = `scale(${k})`; live.el.style.transformOrigin = '0 0'; }
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(size); ro.observe($('fit')); }

  /* ---------- small pictures for the pickers ---------- */
  const pic = new Map(); let pn = 0;
  function svgURL(key, make) { if (!pic.has(key)) { if (pic.size > 500) { const k = pic.keys().next().value; URL.revokeObjectURL(pic.get(k)); pic.delete(k); } pic.set(key, URL.createObjectURL(new Blob([make().replace(/~/g, 'q')], { type: 'image/svg+xml' }))); } return pic.get(key); }
  const seenO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seenO.unobserve(e.target); e.target.src = e.target._make(); } }), { rootMargin: '300px' }) : null;
  const lazy = (make, alt = '') => { const im = h('img', { alt }); im._make = make; if (seenO) seenO.observe(im); else im.src = make(); return im; };
  const S0 = (w, hh, s, vb) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hh}" viewBox="${vb || `0 0 ${w} ${hh}`}">${s}</svg>`;
  const patPic = id => svgURL('pt' + id, () => S0(120, 84, `<rect width="120" height="84" fill="#1c3238"/>` + AGP.draw(id, { color: '#ffe3a3', scale: { tile: 1, weave: 1.2, forged: .9 }[AGP.LIST[id].kind] || .55 }, [0, 0, 120, 84])));
  const VIEW = { 'Side ornaments': '100 -2 160 108', 'Photo trims': '4 44 150 101', 'Dividers': '4 160 150 101', 'Name backings': '4 -4 200 135' }, VIEW1 = { exhaust: '100 400 160 108', vents: '230 190 140 95', gearmid: '230 190 140 95', towhook: '-2 420 130 88', winglow: '4 44 150 101' };
  function piecePic(p) { const o = AGS.piece(p), C = R ? R.C : v => v; const key = 'pc' + JSON.stringify([o, C(o.c1), C(o.c2), R && R.ground]); return svgURL(key, () => { const card = { W: 360, H: 504, r: 16, shape: 'round', win: 'round', winR: 8, photo: [21, 62, 318, 150], head: [21, 21, 170, 34] }; const a = FP.LIST[p.id], one = a.cat === 'Lines and inlays' || a.cat === 'Hardware' ? '0 0 104 70' : a.cat === 'Bands' ? '0 0 92 62' : a.cat === 'Corners' ? '0 0 110 74' : '0 0 130 88'; return S0(240, 162, `<path d="${AGP.poly(FP.outline('round', 360, 504, 16, 0), 1)}" fill="${R ? mix(R.ground, '#808080', .18) : '#3a4654'}"/><rect x="21" y="62" width="318" height="150" rx="8" fill="#8a97a5"/>` + FP.draw(card, { ...o, on: true }, 0, null, C), VIEW1[p.id] || VIEW[a.cat] || one); }); }

  // Finished pictures of a card (thumbnails and exports), with the photo and fonts built in
  const inl = new Map();
  function dataURL(src, max, type) { const k = src + max; if (!inl.has(k)) inl.set(k, loadImg(src).then(im => { const z = Math.min(1, max / im.naturalWidth), cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * z); cv.height = Math.round(im.naturalHeight * z); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); return cv.toDataURL(type, .9); }).catch(() => { inl.delete(k); return ''; })); return inl.get(k); }
  const fcss = new Map();
  function fontData(id, w) { const k = id + '-' + w; if (!fcss.has(k)) fcss.set(k, fetch(`/card-engine/fonts/${k}.woff2`).then(r => r.blob()).then(b => new Promise(ok => { const q = new FileReader(); q.onload = () => ok(`@font-face{font-family:'ag-${id}';font-weight:${w};src:url(${q.result}) format('woff2')}`); q.readAsDataURL(b); })).catch(() => '')); return fcss.get(k); }
  async function fullSVG(c, { back, max = 1500, width, shadow, pose } = {}) {
    let ph = back ? null : await photoReady(c); if (ph) { ph = JSON.parse(JSON.stringify(ph)); ph.href = await dataURL(ph.href, max, 'image/jpeg'); if (ph.cut && c.car.on) { ph.cut.href = await dataURL(ph.cut.href, max, 'image/png'); if (ph.hl) ph.hl = await dataURL(ph.hl, max, 'image/png'); if (ph.plate) ph.plate = await dataURL(ph.plate, max, 'image/jpeg'); } }
    const fonts = (await Promise.all(AGB.usedFonts(c).flatMap(id => AGFONTS[id].w.map(w => fontData(id, w))))).join(''), q = back ? AGB.back(c) : AGB.build(c, { photo: ph });
    return { svg: AGB.svg(q, { fonts, width: width || q.W, shadow, pose }), W: q.W, H: q.H };
  }
  async function shot(c, width, o = {}) {
    const m = o.shadow ? 60 : 0, { svg, W, H } = await fullSVG(c, { ...o, width: undefined, max: width > 500 ? 1500 : 420 }), k = width / (W + m), cv = document.createElement('canvas'); cv.width = Math.round((W + m) * k); cv.height = Math.round((H + m) * k); const g = cv.getContext('2d'), s2 = svg.replace(/width="[\d.]+" height="[\d.]+"/, `width="${cv.width}" height="${cv.height}"`);
    const [im, u] = await AGL.image(s2); const tries = /apple/i.test(navigator.vendor || '') ? 3 : 1; // Safari needs a moment before pictures inside an SVG appear
    for (let i = 0; i < tries; i++) { if (i) await new Promise(r => setTimeout(r, 90)); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height); } URL.revokeObjectURL(u); return cv;
  }
  const thumbs = new Map(); let chain = Promise.resolve();
  function thumb(packed, alt) { const key = typeof packed === 'string' ? packed : JSON.stringify(packed), im = h('img', { alt }); const go = () => { if (thumbs.has(key)) { im.src = thumbs.get(key); return; } chain = chain.then(async () => { if (!im.isConnected) return; try { const cv = await shot(AGS.unpack(JSON.parse(key)), 220); const b = await new Promise(r => cv.toBlob(r)); thumbs.set(key, URL.createObjectURL(b)); im.src = thumbs.get(key); } catch (e) { } await new Promise(r => setTimeout(r, 10)); }); }; if (seenO) { im._make = () => { go(); return thumbs.get(key) || 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA='; }; seenO.observe(im); } else go(); return im; }

  /* ---------- control rows ---------- */
  let rid = 0; const pct = (v, a, b) => `--v:${f((v - a) / (b - a) * 100)}%`;
  function rangeRow(n, v, q, set) {
    const id = 'r' + (++rid), r = h('input', { type: 'range', id, min: q.min, max: q.max, step: q.step, style: pct(v, q.min, q.max) }), b = h('input', { type: 'number', min: q.min, max: q.max, step: q.step, 'aria-label': n + ', number', inputmode: 'decimal' }); r.value = v; b.value = v;
    r.addEventListener('input', () => { r.style.cssText = pct(r.value, q.min, q.max); b.value = r.value; set(+r.value, true); }); r.addEventListener('change', () => set(+r.value, false));
    b.addEventListener('change', () => { const x = Math.min(q.max, Math.max(q.min, +b.value || 0)); b.value = r.value = x; r.style.cssText = pct(x, q.min, q.max); set(x, false); });
    return h('div', { class: 'row' }, h('label', { for: id }, n + (q.u && q.u !== 'px' ? ` (${q.u})` : '')), r, b);
  }
  const TOK = [['$p', 'Main'], ['$pd', 'Main, darker'], ['$pl', 'Main, lighter'], ['$s', 'Paper'], ['$sd', 'Paper, darker'], ['$a', 'Accent'], ['$ad', 'Accent, darker'], ['$al', 'Accent, lighter'], ['$ink', 'Text'], ['$ink2', 'Small text'], ['$w', 'White'], ['$k', 'Black'], ['$gold', 'Gold'], ['$copper', 'Copper'], ['$steel', 'Steel'], ['$silver', 'Silver'], ['$gun', 'Gunmetal']];
  const AUTOC = { 'colors.ink': () => R.ink, 'colors.ink2': () => R.ink2 };
  const cname = v => v === 'auto' ? 'Automatic' : v === 'foil' ? 'Foil colour' : (TOK.find(t => t[0] === v) || [0, v])[1];
  const RAIN = 'conic-gradient(#ff4f9a,#ffd23f,#3df5c4,#5a8bff,#c46bff,#ff4f9a)';
  function colorRow(n, v, q, set, path) {
    const show = z => z === 'foil' ? RAIN : z === 'auto' ? (AUTOC[path] ? AUTOC[path]() : `linear-gradient(135deg,${R.ink} 50%,${R.ground} 50%)`) : R.C(z);
    const i = h('i', { style: `background:${show(v)}` }), s = h('span', {}, cname(v)), b = h('button', { class: 'cb', type: 'button', 'aria-expanded': 'false', 'aria-label': `${n}: ${cname(v)}` }, i, s), row = h('div', { class: 'row wide' }, h('span', { class: 'lb' }, n), b); let dots = null;
    const pick = (z, fast) => { v = z; i.style.background = show(z); s.textContent = cname(z); set(z, fast); if (dots) dots.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === z)); };
    b.addEventListener('click', () => { if (dots) { dots.remove(); dots = null; b.setAttribute('aria-expanded', 'false'); return; } b.setAttribute('aria-expanded', 'true'); dots = h('div', { class: 'dots' }); if (q.auto) dots.append(h('button', { class: 't', type: 'button', 'data-v': 'auto', 'aria-pressed': v === 'auto' ? 'true' : 'false', on: { click: () => pick('auto') } }, 'Automatic')); if (q.foil) dots.append(h('button', { class: 't', type: 'button', 'data-v': 'foil', 'aria-pressed': v === 'foil' ? 'true' : 'false', on: { click: () => pick('foil') } }, 'Foil colour')); if (!q.raw) for (const [t, l] of TOK) dots.append(h('button', { type: 'button', 'data-v': t, title: l, 'aria-label': l, 'aria-pressed': v === t ? 'true' : 'false', on: { click: () => pick(t) } }, h('i', { style: `background:${R.C(t)}` }))); const ci = h('input', { type: 'color' }); ci.value = /^#/.test(v) ? v : (/^#/.test(show(v)) ? show(v) : '#888888'); ci.addEventListener('input', () => pick(ci.value, true)); ci.addEventListener('change', () => pick(ci.value, false)); dots.append(h('label', {}, ci, 'Any colour')); row.append(dots); if (q.raw) ci.focus(); });
    return row;
  }
  function pickArt(q, k) {
    if (q.art === 'shape') return S0(50, 66, `<path d="${AGP.poly(FP.outline(k, 100, 132, 17, 0), 1)}" fill="#8fb4ba" stroke="#0f2226" stroke-width="2"/>`, '-4 -4 108 140');
    if (q.art === 'win') return S0(72, 46, `<path d="${AGP.poly(FP.win(k, [4, 4, 136, 80], 14), 1)}" fill="#8fb4ba" stroke="#0f2226" stroke-width="2.5"/>`, '0 0 144 88');
    if (q.art === 'bg') { const u = 'g' + (++pn); return S0(72, 52, AGB.background({ ...st.c.bg, style: k, mix: Math.max(60, st.c.bg.mix) }, R.C, R.base, 360, 504).replace(/~/g, u), '0 0 360 504'); }
    if (q.art === 'foil' && k === 'none') return '';
    if (q.art === 'paint2') { const u = 'g' + (++pn), z = st.c.holo; return S0(72, 52, AGB.paint({ ...z, color: z.c2 === 'none' ? z.color : z.c2, scale: z.scale2, angle: z.angle2, style: k }, R.base, 360, 504).replace(/~/g, u), '0 100 360 260'); }
    if (q.art === 'foil') { const s = AGB.foilStops({ ...st.c.holo, color: k, sat: 100, bri: 100 }, R.base); return `<div style="width:100%;height:100%;background:linear-gradient(115deg,${[...s, s[0]].join(',')})"></div>`; }
    if (q.art === 'paint') { const u = 'g' + (++pn); return S0(72, 52, AGB.paint({ ...st.c.holo, style: k }, R.base, 360, 504).replace(/~/g, u), '0 100 360 260'); }
    return '';
  }
  function pickRow(n, v, q, set) {
    const ks = Object.keys(q.o), art = q.art; const box = h('div', { class: art ? 'pics' : 'seg', role: 'group', 'aria-label': n }); for (const k of ks) box.append(h('button', { type: 'button', 'aria-pressed': k === v ? 'true' : 'false', on: { click: e => { box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === e.currentTarget)); set(k); } } }, art ? h('span', { class: 'art' + (art === 'shape' || art === 'win' ? ' fit' : ''), html: pickArt(q, k) }) : null, q.o[k]));
    return h('div', { class: 'row tall' }, h('span', { class: 'lb' }, n), box);
  }
  function patternRow(n, v, q, set) { const im = h('img', { alt: '' }), s = h('span'); const show = () => { s.textContent = v ? AGP.LIST[v].n : 'None'; im.hidden = !v; if (v) im.src = patPic(v); }; show(); return h('div', { class: 'row wide' }, h('span', { class: 'lb' }, n), h('button', { class: 'cb', type: 'button', on: { click: () => openPatterns(n, v, q, z => { v = z; show(); set(z); }) } }, im, s)); }
  function openPatterns(n, v, q, set) { const box = h('div'); const add = (id, el, l) => h('button', { type: 'button', 'aria-pressed': id === v ? 'true' : 'false', on: { click: () => { $('dlg').close(); set(id); } } }, h('span', { class: 'art' }, el), l); if (q.none) box.append(h('div', { class: 'pics' }, add('', h('span', {}, ''), 'None'))); for (const g of [...new Set(Object.values(AGP.LIST).map(x => x.g))]) box.append(h('h3', {}, g), h('div', { class: 'pics big' }, Object.keys(AGP.LIST).filter(k => AGP.LIST[k].g === g).map(k => add(k, lazy(() => patPic(k)), AGP.LIST[k].n)))); dialog(n, box); }
  function fontRow(n, v, set) { const b = h('button', { class: 'cb', type: 'button' }); const show = () => { b.replaceChildren(h('span', { style: `font-family:'ag-${v}';font-weight:${AGFONTS[v].w.at(-1)};font-size:18px;padding-left:6px` }, AGFONTS[v].n)); }; show(); b.addEventListener('click', () => dialog(n, h('div', { class: 'fonts' }, Object.keys(AGFONTS).map(k => h('button', { type: 'button', 'aria-pressed': k === v ? 'true' : 'false', on: { click: () => { v = k; show(); $('dlg').close(); set(k); } } }, h('b', { style: `font-family:'ag-${k}';font-weight:${AGFONTS[k].w.at(-1)}` }, st.c.name.text || 'AutoGuessr'), h('small', {}, AGFONTS[k].n)))))); return h('div', { class: 'row wide' }, h('span', { class: 'lb' }, n), b); }
  function textRow(n, v, q, set) { const id = 't' + (++rid), e = h(q.long ? 'textarea' : 'input', { id, rows: q.long ? 3 : null, type: q.long ? null : 'text', maxlength: 400, autocomplete: 'off' }); e.value = v; e.addEventListener('input', () => set(e.value)); return h('div', { class: 'row ' + (q.long ? 'tall' : 'wide') }, h('label', { class: 'lb', for: id }, n), e); }
  function boolRow(n, v, set) { const id = 'b' + (++rid), e = h('input', { type: 'checkbox', class: 'sw', id, role: 'switch' }); e.checked = v; e.addEventListener('change', () => set(e.checked)); return h('div', { class: 'row wide' }, h('label', { for: id }, n), e); }
  const mover = (arr, i, done) => [ibtn('up', 'Move up', () => { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; done(); }, { disabled: i === 0 }), ibtn('down', 'Move down', () => { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; done(); }, { disabled: i === arr.length - 1 })];
  const PARTS = { head: 'Maker name and badge', photo: 'Photo', title: 'Model and year', sub: 'Home and rarity', quote: 'Fact', time: 'Timeline', stats: 'Stats', foot: 'Footer' };

  function field(sid, q) {
    const path = sid + '.' + q.k, v = st.c[sid][q.k], set = (z, fast) => put(path, z, { fast });
    if (q.if) { const [k, vs] = q.if; if (!vs.includes(st.c[sid][k])) return null; }
    const dep = () => AGS.SECT.find(s => s.id === sid).f.some(z => z.if && z.if[0] === q.k);
    if (q.t === 'range') return rangeRow(q.n, v, q, set);
    if (q.t === 'color') return colorRow(q.n, v, q, (z, fast) => { set(z, fast); }, path);
    if (q.t === 'bool') return boolRow(q.n, v, set);
    if (q.t === 'pick') return pickRow(q.n, v, q, z => { set(z); if (path === 'card.shape' && z !== 'square') { } if (dep()) panel(); });
    if (q.t === 'pattern') return patternRow(q.n, v, q, z => { set(z); if (dep()) panel(); });
    if (q.t === 'font') return fontRow(q.n, v, set);
    if (q.t === 'text') return textRow(q.n, v, q, set);
    if (q.t === 'country') { const s = h('select', { 'aria-label': q.n }, Object.keys(FLAGS).sort((a, b) => FLAGS[a].n < FLAGS[b].n ? -1 : 1).map(k => h('option', { value: k }, FLAGS[k].n))); s.value = v; s.addEventListener('change', () => set(s.value)); return h('div', { class: 'row wide' }, h('span', { class: 'lb' }, q.n), s); }
    if (q.t === 'order') { const box = h('div', { class: 'list' }); const redo = () => { box.replaceChildren(...st.c.layout.order.map((k, i) => { const a = st.c.layout.order.slice(); return h('div', { class: 'li' }, h('span', { class: 'grow' }, PARTS[k]), mover(a, i, () => { put(path, a); redo(); })); })); }; redo(); return h('div', { class: 'row tall' }, h('span', { class: 'lb' }, q.n), box); }
    if (q.t === 'moments') { const box = h('div', { class: 'list' }); const redo = () => { const a = st.c.time.items.map(x => x.slice()); box.replaceChildren(...a.map((m, i) => { const mk = (j, l, w) => { const e = h('input', { type: 'text', 'aria-label': `${l} ${i + 1}`, style: w ? 'width:84px;flex:none' : 'flex:1' }); e.value = m[j]; e.addEventListener('input', () => { m[j] = e.value; put(path, a.map(x => x.slice())); }); return e; }; return h('div', { class: 'li' }, mk(0, 'Year', 1), mk(1, 'Car'), ibtn('bin', 'Remove', () => { a.splice(i, 1); put(path, a, { key: 'x' + Date.now() }); redo(); })); }), a.length < 6 ? h('button', { type: 'button', on: { click: () => { a.push(['2024', 'New']); put(path, a, { key: 'x' + Date.now() }); redo(); } } }, 'Add a moment') : ''); }; redo(); return h('div', { class: 'row tall' }, h('span', { class: 'lb' }, q.n), box); }
    if (q.t === 'stats') { const box = h('div', { class: 'list' }); const redo = () => { const a = st.c.stats.items.map(x => x.slice()), done = () => { put(path, a.map(x => x.slice()), { key: 'x' + Date.now() }); redo(); }; box.replaceChildren(...a.map((m, i) => { const mk = (j, l) => { const e = h('input', { type: 'text', 'aria-label': `${l}: ${m[1]}`, placeholder: l }); e.value = m[j]; e.addEventListener('input', () => { m[j] = e.value; put(path, a.map(x => x.slice())); }); return e; }; const sw = h('input', { type: 'checkbox', class: 'sw', 'aria-label': 'Show ' + m[1], style: 'flex:none' }); sw.checked = !!m[3]; sw.addEventListener('change', () => { m[3] = sw.checked ? 1 : 0; put(path, a.map(x => x.slice())); }); return h('div', { class: 'li' }, sw, mk(1, 'Label'), mk(2, 'Value'), mover(a, i, done)); }), h('p', { class: 'note' }, 'The numbers that come with each maker are rough samples. Nobody has checked them.')); }; redo(); return h('div', { class: 'row tall' }, h('span', { class: 'lb' }, q.n), box); }
    if (q.t === 'photo') { const file = h('input', { type: 'file', accept: 'image/*', id: 'photofile', hidden: true }); file.addEventListener('change', async () => { if (!file.files[0]) return; say('Adding your photo'); try { const { id, why } = await takeFile(file.files[0]); change(c => { c.photo.src = id; c.car.cut = ''; c.photo.x = c.photo.y = 50; }); say(why ? 'Kept in this browser only: ' + why : 'Photo added'); } catch (e) { say(e.message); } }); const mine = SAMPLES[v] ? [] : [v]; return h('div', { class: 'row tall' }, h('div', { class: 'acts' }, h('button', { type: 'button', class: 'main', on: { click: openGamePhotos } }, 'Choose a game photo'), h('button', { type: 'button', on: { click: () => file.click() } }, 'Upload a photo'), h('button', { type: 'button', on: { click: fromPhoto } }, 'Take colours from photo'), file), h('div', { class: 'pics big' }, [...mine, ...Object.keys(SAMPLES)].map(k => { const im = h('img', { alt: '' }); if (SAMPLES[k]) im.src = `photos/${k}.jpg`; else srcOf(k).then(u => { im.src = u; }, () => { }); return h('button', { type: 'button', 'aria-pressed': k === v ? 'true' : 'false', on: { click: () => { change(c => { c.photo.src = k; if (SAMPLES[k]) c.car.cut = ''; }); } } }, h('span', { class: 'art' }, im), SAMPLES[k] ? SAMPLES[k] + (CUTS[k] ? ', cut out' : '') : 'On this card'); }))); }
    if (q.t === 'cutout') { const file = h('input', { type: 'file', accept: 'image/png,image/webp', id: 'cutfile', hidden: true }); file.addEventListener('change', async () => { if (!file.files[0]) return; try { const { id, why } = await takeFile(file.files[0], true); change(c => { c.car.cut = id; c.car.on = true; }); say(why ? 'Kept in this browser only: ' + why : 'Cutout added'); } catch (e) { say(e.message); } }); const has = CUTS[st.c.photo.src] && !v; return h('div', { class: 'row tall' }, h('p', { class: 'note' }, v ? 'Your own cutout is on this card.' : has ? 'This photo has a cutout, so the car can break out of the frame.' : 'This photo has no cutout yet, so the car stays inside the frame. Add a see-through PNG of the car, the same size as the photo.'), h('div', { class: 'acts' }, h('button', { type: 'button', on: { click: () => file.click() } }, v ? 'Change cutout' : 'Add a cutout'), v ? h('button', { type: 'button', on: { click: () => change(c => { c.car.cut = ''; }) } }, 'Remove') : null, file)); }
    return null;
  }
  // Live photos from the game, searched on the server
  let fillIn = store.get('fill') !== false;
  function openGamePhotos() {
    const q = h('input', { type: 'search', id: 'gameq', placeholder: 'Make, model or year', 'aria-label': 'Search the game’s photos', autocomplete: 'off' }), note = h('p', { class: 'note', role: 'status' }), grid = h('div', { class: 'pics big' }), more = h('button', { type: 'button', hidden: true, on: { click: () => load(page + 1) } }, 'Show more'); let page = 1, turn = 0, wait;
    const load = async n => {
      const t = ++turn; more.disabled = true; if (n === 1) note.textContent = 'Searching'; let r; try { r = await AGGAME.photos(q.value, n); } catch (e) { if (t === turn) { note.textContent = 'Couldn’t get the photos: ' + e.message; more.disabled = false; } return; }
      if (t !== turn) return; page = n; if (n === 1) grid.replaceChildren(); note.textContent = r.totalCount ? `${r.totalCount.toLocaleString()} live photo${r.totalCount === 1 ? '' : 's'}` : 'No live photos match. Try fewer words.'; more.hidden = !r.hasMore; more.disabled = false;
      grid.append(...r.photos.map(p => h('button', { type: 'button', 'aria-pressed': st.c.photo.src === 'game:' + p.id ? 'true' : 'false', on: { click: () => pickGamePhoto(p) } }, h('span', { class: 'art' }, h('img', { alt: '', loading: 'lazy', src: p.thumbnailUrl })), `${p.year} ${p.make} ${p.model}`)));
    };
    q.value = st.rev ? st.rev.m : ''; q.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => load(1), 250); });
    dialog('Choose a game photo', h('div', {}, q, boolRow('Fill in make, model and year', fillIn, v => { fillIn = v; store.set('fill', v); }), note, grid, h('div', { class: 'acts' }, more))); load(1);
  }
  const plain = t => t.normalize('NFD').replace(/[^a-z0-9]/gi, '').toLowerCase();
  const COUNTRY = { unitedstates: 'US', unitedstatesofamerica: 'US', us: 'US', uk: 'UK', greatbritain: 'UK', england: 'UK', korea: 'KR', czechrepublic: 'CZ', turkey: 'TR' };
  const countryCode = t => COUNTRY[plain(t)] || Object.keys(FLAGS).find(k => plain(FLAGS[k].n) === plain(t));
  function pickGamePhoto(p) {
    $('dlg').close(); let kept = false; const key = 'game:' + p.id + '|'; if (!known.get(key)) known.delete(key); // picking a photo that failed tries it again
    change(c => {
      c.photo.src = 'game:' + p.id; c.car.cut = ''; c.photo.x = c.photo.y = 50; c.photo.zoom = 1; if (p.copyrightHolder) c.foot.right = 'PHOTO: ' + p.copyrightHolder.toUpperCase(); else if (c.foot.right.startsWith('PHOTO: ')) c.foot.right = AGS.DEF.foot.right; if (!fillIn) return;
      const m = MAKERS.find(x => plain(x.n) === plain(p.make)), name = `${p.make} ${p.model}`;
      if (c.maker !== (m ? m.n : p.make)) { // another maker: its own home, fact and timeline, or none when the editor doesn't know it
        const d = m ? AGPRE.data(m) : { title: { home: p.countryOfOrigin }, quote: { text: '' }, time: { items: [] } }, cc = m ? m.c : countryCode(p.countryOfOrigin);
        c.maker = m ? m.n : p.make; c.title.home = d.title.home; c.quote.text = d.quote.text; c.time.items = AGS.clone(d.time.items); c.badge.flag = !!cc; if (cc) c.badge.cc = cc; c.foot.no = m ? c.foot.no.replace(/^\d+\/\d+/, d.foot.no) : '';
      }
      kept = c.title.text !== name || c.title.year !== String(p.year); c.name.text = p.make; c.title.text = name; c.title.year = String(p.year);
    });
    say(kept ? 'Photo and car filled in. Check the stats: they’re still the last car’s' : 'Photo added');
  }
  async function fromPhoto() {
    const p = await photoReady(st.c); if (!p) return; const im = await loadImg((p.cut && p.cut.href) || p.href), cv = document.createElement('canvas'); cv.width = 90; cv.height = 50; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 90, 50); const d = g.getImageData(0, 0, 90, 50).data, B = {};
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const [r, gg, b] = [d[i], d[i + 1], d[i + 2]], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), sat = mx ? (mx - mn) / mx : 0; let hu = 0; if (mx > mn) hu = mx === r ? ((gg - b) / (mx - mn) + 6) % 6 : mx === gg ? (b - r) / (mx - mn) + 2 : (r - gg) / (mx - mn) + 4; const k = sat < .22 ? 'g' + Math.floor(mx / 86) : 'h' + Math.floor(hu * 2); const q = B[k] ||= [0, 0, 0, 0, 0]; const w = .25 + sat * 2; q[0] += r * w; q[1] += gg * w; q[2] += b * w; q[3] += w; }
    const L = Object.values(B).sort((a, b) => b[3] - a[3]).map(q => toHex([q[0] / q[3], q[1] / q[3], q[2] / q[3]])); const main = L[0] || '#444444', acc = L.find(z => AGB.cr(z, main) > 1.7) || mix(main, '#ffffff', .6);
    change(c => { c.colors.p = main; c.colors.a = acc; c.colors.s = mix(acc, '#f4efe4', .85); }); say('Colours taken from the photo');
  }

  /* ---------- the frame ---------- */
  const PN = { size: 'Size', inset: 'Distance from edge', gap: 'Spacing', op: 'Opacity', relief: 'Raised look', holo: 'Holo on this piece' }, PMAX = { Bands: [2, 40], 'Lines and inlays': [.4, 20], Corners: [6, 90], 'Side ornaments': [6, 90], Hardware: [.6, 16], 'Photo trims': [.5, 24], Dividers: [1, 16], 'Name backings': [2, 60] };
  function pieceBody(i) {
    const p = st.c.frame[i], a = FP.LIST[p.id], u = FP.uses(p.id), box = h('div', { class: 'pb' }); const put1 = (k, v, fast) => { mark('frame' + i + k); st.c.frame[i][k] = v; draw(fast); remember(); };
    for (const k of ['size', 'inset', 'gap', 'holo', 'relief', 'op']) if (u.has(k)) { const [mn, mx] = k === 'size' ? PMAX[a.cat] : k === 'inset' ? [-15, 60] : k === 'gap' ? [2, 120] : [0, 100]; const z = { min: Math.min(mn, p[k]), max: Math.max(mx, p[k]), step: k === 'size' && mx <= 24 ? .1 : k === 'inset' ? .5 : 1, u: ['holo', 'relief', 'op'].includes(k) ? '%' : 'px' }; box.append(rangeRow(PN[k], p[k], z, (v, fast) => put1(k, v, fast))); }
    if (u.has('c1')) box.append(colorRow(u.has('c2') ? 'Colour 1' : 'Colour', p.c1, {}, (v, fast) => put1('c1', v, fast))); if (u.has('c2')) box.append(colorRow('Colour 2', p.c2, {}, (v, fast) => put1('c2', v, fast)));
    if (u.has('fin')) box.append(pickRow('Finish', p.fin, { o: FP.FIN }, v => put1('fin', v)));
    for (const [k, names] of [['sides', ['Top', 'Right', 'Bottom', 'Left']], ['corners', ['Top left', 'Top right', 'Bottom right', 'Bottom left']]]) if (u.has(k)) box.append(h('div', { class: 'row wide' }, h('span', { class: 'lb' }, k === 'sides' ? 'Which sides' : 'Which corners'), h('div', { class: 'edges ' + k[0] }, names.map((n, j) => h('button', { type: 'button', 'aria-label': n, title: n, 'aria-pressed': p[k][j] ? 'true' : 'false', on: { click: e => { const v = st.c.frame[i][k].slice(); v[j] = v[j] ? 0 : 1; e.currentTarget.setAttribute('aria-pressed', !!v[j]); put1(k, v); } } })))));
    return box;
  }
  function framePanel(box) {
    const F = st.c.frame; box.append(h('p', { class: 'note' }, F.length ? 'Pieces lower in this list sit on top. Tap one to change it.' : 'No frame yet. Add as many pieces as you like: they stack.'));
    F.forEach((p, i) => { const a = FP.LIST[p.id], open = st.open === i; const go = fn => change(c => { fn(c.frame); }); const el = h('div', { class: 'piece' + (p.on ? '' : ' off') }, h('div', { class: 'ph' }, h('button', { class: 'nm', type: 'button', 'aria-expanded': open ? 'true' : 'false', on: { click: () => { st.open = open ? -1 : i; panel(); } } }, h('img', { alt: '', src: piecePic(p) }), h('span', {}, a.n)), ibtn(p.on ? 'eye' : 'off', p.on ? 'Hide' : 'Show', () => go(q => { q[i].on = !q[i].on; })), ibtn('up', 'Move down a layer', () => { if (st.open === i) st.open--; go(q => { [q[i - 1], q[i]] = [q[i], q[i - 1]]; }); }, { disabled: i === 0 }), ibtn('down', 'Move up a layer', () => { if (st.open === i) st.open++; go(q => { [q[i + 1], q[i]] = [q[i], q[i + 1]]; }); }, { disabled: i === F.length - 1 }), ibtn('copy', 'Duplicate', () => go(q => { q.splice(i + 1, 0, AGS.clone(q[i])); })), ibtn('bin', 'Remove', () => { st.open = -1; go(q => { q.splice(i, 1); }); })), open ? pieceBody(i) : null); box.append(el); });
    box.append(h('h3', { class: 'sub' }, `Add a piece (${Object.keys(FP.LIST).length})`)); for (const cat of FP.CATS) box.append(h('p', { class: 'hit' }, cat), library(Object.keys(FP.LIST).filter(k => FP.LIST[k].cat === cat)));
  }
  const library = ids => h('div', { class: 'pics big' }, ids.map(id => h('button', { type: 'button', 'aria-label': 'Add ' + FP.LIST[id].n, on: { click: () => { if (st.c.frame.length >= 40) return say('A frame holds 40 pieces at most.'); const holo = st.c.holo.on && !['Dividers', 'Photo trims', 'Name backings'].includes(FP.LIST[id].cat) ? 45 : 0; st.open = st.c.frame.length; st.sect = 'frame'; change(c => { c.frame.push(AGS.piece({ id, holo })); }); tabs(); scroller().scrollTop = 0; const el = $('body').querySelectorAll('.piece')[st.open]; if (el) el.scrollIntoView({ block: 'nearest' }); say(FP.LIST[id].n + ' added'); } } }, h('span', { class: 'art' }, lazy(() => piecePic({ id }))), FP.LIST[id].n)));

  /* ---------- start: makers, looks, saved ---------- */
  let ed = 'holo', mq = '';
  const ED = { std: 'Standard', holo: 'Holo', sup: 'Super holo', vin: 'Vintage', sec: 'Secret rare' };
  function startPanel(box) {
    box.append(h('h3', { class: 'sub', style: 'border:0;margin-top:4px;padding:0' }, 'Your cards'));
    box.append(saved.length ? h('div', { class: 'pics cards' }, saved.map(s => h('button', { type: 'button', 'aria-pressed': s.id === st.id ? 'true' : 'false', on: { click: () => savedMenu(s) } }, h('span', { class: 'art' }, thumb(s.json, '')), s.name))) : h('p', { class: 'note' }, 'Cards you save show up here.'));
    box.append(h('h3', { class: 'sub' }, 'Ready designs'), h('p', { class: 'note' }, 'These change the design and keep the car and its words.'), h('div', { class: 'pics cards' }, AGPRE.LOOKS.map(L => h('button', { type: 'button', on: { click: () => { whole(AGPRE.look(st.c, L), L.n); st.start = AGS.clone(st.c); } } }, h('span', { class: 'art' }, thumb(AGS.pack(AGPRE.look(st.c, L)), '')), L.n))));
    const grid = h('div', { class: 'pics cards' }), sel = h('div', { class: 'seg', role: 'group', 'aria-label': 'Edition' }, Object.keys(ED).map(k => h('button', { type: 'button', 'aria-pressed': k === ed ? 'true' : 'false', on: { click: e => { ed = k; sel.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === e.currentTarget)); fill(); } } }, ED[k]))), q = h('input', { type: 'search', id: 'makerq', placeholder: 'Find a maker', 'aria-label': 'Find a maker' }); q.value = mq; q.addEventListener('input', () => { mq = q.value; fill(); });
    const fill = () => { const n = mq.trim().toLowerCase(), L = MAKERS.filter(m => (!n || m.n.toLowerCase().includes(n) || FLAGS[m.c].n.toLowerCase().includes(n)) && AGPRE.editions(m).includes(ed)); grid.replaceChildren(...L.map(m => h('button', { type: 'button', on: { click: () => { leaveRev(); const c = makerCard(m, ed); st.name = `${m.n} ${ED[ed].toLowerCase()}`; $('cardname').value = st.name; st.id = null; whole(c, m.n); st.start = AGS.clone(c); } } }, h('span', { class: 'art' }, thumb(AGS.pack(makerCard(m, ed)), '')), m.n)));
      if (!L.length) grid.append(h('p', { class: 'note' }, ed === 'sec' || ed === 'vin' ? 'No maker here has that edition.' : 'No maker by that name.')); };
    box.append(h('h3', { class: 'sub' }, `Start from a maker (${MAKERS.length})`), sel, h('div', { style: 'margin:8px 0' }, q), grid); fill();
  }
  function keepPhoto(c) { c.photo.src = st.c.photo.src; c.car.cut = st.c.car.cut; if (['holo', 'sup', 'sec'].includes(c.edition)) c.car.on = true; c.photo.y = st.c.photo.y; }
  function savedMenu(s) {
    const body = h('div', {}, h('div', { class: 'two', style: 'grid-template-columns:minmax(0,260px);justify-content:center' }, h('figure', {}, thumb(s.json, s.name))), h('div', { class: 'acts' }, h('button', { class: 'main', type: 'button', on: { click: () => { $('dlg').close(); leaveRev(); st.id = s.id; st.name = s.name; $('cardname').value = s.name; whole(AGS.unpack(JSON.parse(s.json)), 'Opened ' + s.name); st.start = AGS.clone(st.c); } } }, 'Open'), h('button', { type: 'button', on: { click: async () => { await keepCard({ name: s.name + ' copy', json: s.json }); $('dlg').close(); panel(); say('Copied'); } } }, 'Duplicate'), h('button', { type: 'button', on: { click: () => { $('dlg').close(); compare(s); } } }, 'Compare with current'), h('button', { type: 'button', on: { click: async e => { if (!e.currentTarget.dataset.sure) { e.currentTarget.dataset.sure = 1; e.currentTarget.textContent = 'Press again to delete'; return; } await dropCard(s.id); if (st.id === s.id) st.id = null; $('dlg').close(); panel(); say('Deleted ' + s.name); } } }, 'Delete'))); dialog(s.name, body);
  }

  /* ---------- reviewing every maker ---------- */
  // One record per maker and edition. The settings are kept as approved, so later design changes never alter an approved card.
  const RV = new Map(Object.entries(store.get('review') || {})), EDS = Object.keys(ED), rkey = (m, e) => m + '|' + e, WORD = { ok: 'Approved', edit: 'Edited', fix: 'Needs changes' };
  let rsync = false, rfilter = 'all', rq = ''; const orig = new Map(), rsend = new Map();
  const first = (m, e) => { const k = rkey(m.n, e); if (!orig.has(k)) orig.set(k, JSON.stringify(AGS.pack(AGPRE.maker(m, e)))); return orig.get(k); };
  const inEd = e => MAKERS.filter(m => AGPRE.editions(m).includes(e)), nowOf = (m, e) => { const r = RV.get(rkey(m.n, e)); return r && r.json || first(m, e); };
  const makerCard = (m, e) => { const r = RV.get(rkey(m.n, e)); if (r && r.json && r.json !== first(m, e)) return AGS.unpack(JSON.parse(r.json)); const c = AGPRE.maker(m, e); keepPhoto(c); return c; };
  // Each record is written on its own, one write at a time, a moment after the last change
  function rput(k, v, wait = 700) {
    if (v) RV.set(k, { ...v, at: Date.now() }); else RV.delete(k); if (!rsync) { store.set('review', Object.fromEntries(RV)); return; }
    const q = rsend.get(k) || { busy: false, t: 0 }; rsend.set(k, q); clearTimeout(q.t); q.t = setTimeout(() => rflush(k), wait);
  }
  async function rflush(k, again) {
    const q = rsend.get(k); if (!q) return; if (q.busy) { q.t = setTimeout(() => rflush(k), 300); return; } q.busy = true; q.t = 0; const v = RV.get(k), [m, e] = k.split('|');
    try { if (v) await AGGAME.saveReview({ m, e, s: v.s, json: v.json, note: v.note || '' }); else await AGGAME.deleteReview({ m, e }); q.busy = false; if (!q.t) rsend.delete(k); }
    catch (x) { q.busy = false; if (!again) { q.t = setTimeout(() => rflush(k, true), 1500 + Math.random() * 1500); return; } rsend.delete(k); store.set('review', Object.fromEntries(RV)); say('Couldn’t save that to the game, so it’s kept in this browser: ' + (x.message || 'try again')); }
  }
  // Leaving the page inside the short wait above would lose the last changes, so they go now, and stay in this browser too in case there are more than a closing page may send
  addEventListener('pagehide', () => { if (rsync && rsend.size) store.set('review', Object.fromEntries([...rsend.keys()].filter(k => RV.has(k)).map(k => [k, RV.get(k)]))); for (const [k, q] of rsend) { if (!q.t) continue; clearTimeout(q.t); const v = RV.get(k), [m, e] = k.split('|'); (v ? AGGAME.saveReview({ m, e, s: v.s, json: v.json, note: v.note || '' }, true) : AGGAME.deleteReview({ m, e }, true)).catch(() => { }); } });
  function leaveRev() { if (!st.rev) return; st.rev = null; revBar(); }
  function openRev(m, e, tab) {
    st.rev = { m: m.n, e }; ed = e; st.id = null; st.name = `${m.n} ${ED[e].toLowerCase()}`; $('cardname').value = st.name; if (tab) st.sect = tab; st.open = -1; if (st.back) { st.back = false; flipLabel(); }
    st.c = AGS.unpack(JSON.parse(nowOf(m, e))); st.start = AGS.unpack(JSON.parse(first(m, e))); past.length = next.length = 0; lastKey = ''; btns(); draw(); remember(); revBar(); tabs(); panel();
  }
  // Called after every change: an edit to the maker being reviewed is kept with that maker
  function revTouch() {
    const r = st.rev; if (!r) return; const m = MAKERS.find(x => x.n === r.m); if (!m || st.c.maker !== r.m) return leaveRev();
    const k = rkey(r.m, r.e), cur = RV.get(k), j = JSON.stringify(AGS.pack(st.c)); if (j === (cur && cur.json || first(m, r.e))) return;
    if (cur && cur.s === 'fix') rput(k, { ...cur, json: j }); else rput(k, j === first(m, r.e) ? null : { s: 'edit', json: j }); revBar();
  }
  function revBar() {
    const r = st.rev; $('rev').hidden = !r; if (!r) return; const L = inEd(r.e), i = L.findIndex(m => m.n === r.m), v = RV.get(rkey(r.m, r.e)), ok = v && v.s === 'ok', fix = v && v.s === 'fix';
    $('revn').textContent = r.m; $('revs').textContent = `${ED[r.e]}, ${i + 1} of ${L.length}. ${v ? WORD[v.s] : 'Not reviewed yet'}`; $('revok').textContent = ok ? 'Approved' : 'Approve'; $('revok').disabled = !!ok; $('revfix').setAttribute('aria-pressed', !!fix); $('revnote').hidden = !fix; if (document.activeElement !== $('revnote')) $('revnote').value = v && v.note || ''; $('revorig').hidden = !v || v.json === first(L[i], r.e);
  }
  const hop = d => { const r = st.rev, L = inEd(r.e), i = L.findIndex(m => m.n === r.m); openRev(L[(i + d + L.length) % L.length], r.e); };
  function approve(m, e, json) { rput(rkey(m.n, e), { s: 'ok', json: json || nowOf(m, e) }, 0); }
  function approveNow() {
    const r = st.rev, L = inEd(r.e), i = L.findIndex(m => m.n === r.m); approve(L[i], r.e, JSON.stringify(AGS.pack(st.c)));
    const left = [...L.slice(i + 1), ...L.slice(0, i)].find(m => { const v = RV.get(rkey(m.n, r.e)); return !v || v.s === 'edit'; }); if (left) { openRev(left, r.e); say(`${r.m} approved. Next: ${left.n}`); } else { revBar(); if (st.sect === 'review') panel(); const f = L.filter(m => RV.get(rkey(m.n, r.e))?.s === 'fix').length; say(f ? `${r.m} approved. ${f} still marked for changes` : `All ${L.length} ${ED[r.e].toLowerCase()} cards approved`); }
  }
  function reviewPanel(box) {
    const L = inEd(ed), stat = m => { const v = RV.get(rkey(m.n, ed)); return v ? v.s : 'new'; }, n = { all: L.length, new: 0, edit: 0, fix: 0, ok: 0 }; for (const m of L) n[stat(m)]++;
    const seg = (o, cur, label, fn) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, Object.entries(o).map(([k, l]) => h('button', { type: 'button', 'aria-pressed': k === cur ? 'true' : 'false', on: { click: () => { fn(k); panel(); } } }, l)));
    box.append(st.rev ? '' : h('p', { class: 'note' }, 'Open a card to see it large, then approve it, change anything in the other tabs, or mark what needs changing. Edits are kept with that maker.'), seg(ED, ed, 'Edition', k => { ed = k; }), h('p', { style: 'margin:12px 0 0' }, h('b', {}, `${n.ok} of ${n.all}`), ` ${ED[ed].toLowerCase()} cards approved`), h('div', { class: 'meter' }, h('i', { style: `width:${n.all ? n.ok / n.all * 100 : 0}%` })),
      seg({ all: `All ${n.all}`, new: `To review ${n.new}`, edit: `Edited ${n.edit}`, fix: `Needs changes ${n.fix}`, ok: `Approved ${n.ok}` }, rfilter, 'Show', k => { rfilter = k; }));
    const q = h('input', { type: 'search', id: 'revq', placeholder: 'Find a maker', 'aria-label': 'Find a maker' }), grid = h('div', { class: 'pics cards mk' }), foot = h('div', { class: 'acts' }); q.value = rq; q.addEventListener('input', () => { rq = q.value; fill(); });
    const fill = () => {
      const z = rq.trim().toLowerCase(), S = L.filter(m => (rfilter === 'all' || stat(m) === rfilter) && (!z || m.n.toLowerCase().includes(z) || FLAGS[m.c].n.toLowerCase().includes(z)));
      grid.replaceChildren(...S.map(m => {
        const s = stat(m), v = RV.get(rkey(m.n, ed)), small = h('small', { 'data-s': s }, s === 'new' ? 'To review' : WORD[s] + (v.note ? ': ' + v.note : ''));
        const b = h('button', { type: 'button', class: s === 'ok' ? 'did' : null, 'aria-label': 'Approve ' + m.n, disabled: s === 'ok', on: { click: () => { approve(m, ed); if (st.rev && st.rev.m === m.n && st.rev.e === ed) revBar(); panel(); say(m.n + ' approved'); } } }, s === 'ok' ? 'Approved' : 'Approve');
        return h('div', { class: st.rev && st.rev.m === m.n && st.rev.e === ed ? 'now' : null }, h('button', { type: 'button', class: 'open', 'aria-label': 'Open ' + m.n, on: { click: () => openRev(m, ed) } }, h('span', { class: 'art' }, thumb(nowOf(m, ed), '')), h('b', {}, m.n)), small, h('div', { class: 'two2' }, h('button', { type: 'button', 'aria-label': 'Edit ' + m.n, on: { click: () => { openRev(m, ed, 'frame'); scroller().scrollTop = 0; } } }, 'Edit'), b));
      }));
      if (!S.length) grid.append(h('p', { class: 'note' }, z ? 'No maker by that name here.' : rfilter === 'new' ? 'Every card in this edition has been looked at.' : 'None yet.'));
      const open = S.filter(m => ['new', 'edit'].includes(stat(m))), oks = L.filter(m => stat(m) === 'ok');
      foot.replaceChildren(...[open.length ? h('button', { type: 'button', on: { click: e => { const t = e.currentTarget; if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = `Press again to approve ${open.length}`; return; } open.forEach((m, i) => { approve(m, ed); const c = rsend.get(rkey(m.n, ed)); if (c) { clearTimeout(c.t); c.t = setTimeout(() => rflush(rkey(m.n, ed)), i * 160); } }); revBar(); panel(); say(`${open.length} approved`); } } }, `Approve all ${open.length} shown`) : null, oks.length ? h('button', { type: 'button', on: { click: async () => { const t = JSON.stringify({ v: 1, edition: ed, cards: oks.map(m => JSON.parse(nowOf(m, ed))) }); saveFile({ filename: `autoguessr-${ed}-approved.json`, data: t }); say('File ready'); } } }, `Export the ${oks.length} approved`) : null].filter(Boolean));
    };
    box.append(h('div', { style: 'margin:9px 0' }, q), grid, foot); fill();
  }

  /* ---------- saving ---------- */
  let saved = store.get('cards') || [], onDb = false;
  const sortS = () => saved.sort((a, b) => b.at - a.at);
  async function keepCard(s) { s = { ...s, name: s.name.slice(0, 60) }; let id = s.id, at = Date.now(); if (onDb) { const r = await AGGAME.saveCard(s); id = r.id; at = Date.parse(r.updatedAt); } else id ||= 'c' + at.toString(36) + Math.floor(Math.random() * 1e4).toString(36); saved = [{ id, name: s.name, json: s.json, at }, ...saved.filter(x => x.id !== s.id || !s.id)]; if (!onDb) store.set('cards', saved); return id; }
  async function dropCard(id) { if (onDb) await AGGAME.deleteCard(id); saved = saved.filter(x => x.id !== id); if (!onDb) store.set('cards', saved); }
  async function save() { const b = $('save'); b.disabled = true; try { const fresh = !st.id; st.id = await keepCard({ id: st.id, name: st.name || st.c.name.text || 'Untitled card', json: JSON.stringify(AGS.pack(st.c)) }); st.start = AGS.clone(st.c); remember(); say((fresh ? 'Saved' : 'Saved again') + (onDb ? '' : ' in this browser')); if (st.sect === 'start') panel(); } catch (e) { say('Couldn’t save: ' + (e.message || 'try again')); } b.disabled = false; }

  /* ---------- random ---------- */
  const PAL = [['#0b3d2e', '#efe6cf', '#e0b040'], ['#1b2a49', '#f4efe4', '#e4572e'], ['#5b1a2e', '#f3e7da', '#d9a93c'], ['#0f4c81', '#eef2f3', '#ffb400'], ['#2b2d42', '#edf2f4', '#ef233c'], ['#3a5a40', '#e9e4d0', '#d4a373'], ['#6a1b9a', '#f1ecf6', '#19e3ff'], ['#c8553d', '#fff3e4', '#28536b'], ['#111318', '#e8e8e4', '#c6f135'], ['#7a4a26', '#f4e6cb', '#2f6f73'], ['#00607a', '#eaf4f4', '#ff7a52'], ['#8a1538', '#f7efe6', '#8fb9aa']];
  function roll() {
    const r = Math.random, one = a => a[Math.floor(r() * a.length)], int = (a, b) => Math.round(a + r() * (b - a)), dec = (a, b) => Math.round((a + r() * (b - a)) * 20) / 20, ok = id => !st.locks.has(id), c = AGS.clone(st.c), pats = Object.keys(AGP.LIST), gen = pats.filter(k => AGP.LIST[k].kind === 'gen'), fac = [...pats.filter(k => AGP.LIST[k].kind === 'facet'), 'cftwill22', 'cftwill44', 'forged', 'forgedbig'], sup = !st.locks.has('holo') && r() < .16;
    const fresh = id => { const o = {}; for (const q of AGS.field_(id)) o[q.k] = q.data ? c[id][q.k] : AGS.clone(q.d); return o; };
    if (ok('colors')) { const m = one(MAKERS), q = r() < .5 ? [m.p, m.s, m.a] : one(PAL); c.colors = { p: q[0], s: q[1], a: q[2], ink: 'auto', ink2: 'auto' }; }
    if (ok('card')) { const s = r() < .5 ? 'round' : one(Object.keys(FP.SHAPES)); c.card = { ...c.card, shape: s, r: s === 'round' ? int(6, 28) : int(12, 20), pad: int(22, 27), gap: int(5, 8) }; }
    if (ok('layout')) c.layout = { ...fresh('layout'), mode: r() < .16 && c.card.h > c.card.w ? 'full' : c.card.w > c.card.h ? 'side' : 'stack', order: r() < .75 ? AGS.clone(AGS.DEF.layout.order) : one([['photo', 'head', 'title', 'sub', 'stats', 'quote', 'time', 'foot'], ['head', 'title', 'photo', 'sub', 'quote', 'stats', 'time', 'foot'], ['head', 'sub', 'photo', 'title', 'time', 'stats', 'quote', 'foot']]) };
    if (ok('bg')) { const dk = r() < .7; c.bg = { ...fresh('bg'), style: one(Object.keys(AGS.field['bg.style'].o)), c1: dk ? one(['$pd', '$pd', '$p', '#121417']) : '$s', c2: dk ? one(['$p', '$p', '$ad', '$pl']) : one(['$p', '$a', '$sd']), c3: one(['$a', '$al', '$s']), at: int(10, 70), mix: int(25, 70), tex: one(pats), texO: int(3, 11), texS: dec(.6, 1.6), texA: one([0, 0, 30, 45, -30]), tex2: r() < .2 ? one(gen) : '', tex2O: int(6, 16), flag: r() < .5 ? int(4, 14) : 0, seed: int(1, 99) }; }
    if (ok('holo')) c.holo = { ...fresh('holo'), on: r() < .92, color: one(Object.keys(AGS.FOILC).filter(k => k !== 'custom')), style: r() < .5 ? 'bands' : one(['prism', 'rings', 'sweep', 'plaid', 'liquid']), scale: dec(.5, 1.7), angle: int(-60, 60), body: int(55, 100), photo: int(25, 80), frame: int(50, 100), panel: int(40, 90), p1: one(pats), p1S: dec(.6, 1.8), p1A: int(-45, 45), p1W: dec(.8, 1.8), p2: r() < .8 ? one(gen) : '', p2S: dec(.7, 1.6), p2A: int(-60, 60), p3: one(fac), p3S: dec(.7, 1.6), bars: int(20, 80), seed: int(1, 99) }; if (sup) { const g = c.holo; c.holo = { ...g, ...AGPRE.SUPER.holo, on: true, color: r() < .5 ? 'prisma' : g.color, style: g.style, c2: one(Object.keys(AGS.field['holo.c2'].o).slice(1)), p1: g.p1, p2: g.p2 || one(gen), et: one(gen), rayN: int(8, 28) }; }
    if (ok('glit')) c.glit = { ...fresh('glit'), amt: r() < .85 ? int(20, 85) : 0, shape: one(['mix', 'mix', 'star', 'dot', 'square', 'hex', 'dia']), area: one(['edge', 'edge', 'all', 'frame']), gl: one(['spot', 'spot', 'sweep', 'window']) }; if (sup && ok('glit')) Object.assign(c.glit, { amt: int(70, 95), area: 'all' });
    if (ok('frame')) { const by = k => Object.keys(FP.LIST).filter(z => FP.LIST[z].cat === k), F = [], add = (cat, x = {}) => { const id = one(by(cat)), d = FP.defaults(id); const free = !['carbonband', 'twillband', 'herringband', 'forgedband', 'woodband', 'leather', 'hazard', 'pcbband', 'tyreband', 'dashroad', 'kerbband', 'checkcorner', 'headlights', 'exhaust', 'film', 'mat', 'regplate'].includes(id); const p = { id, ...x, holo: ['Bands', 'Corners', 'Side ornaments', 'Hardware'].includes(cat) ? one([0, 35, 55, 80]) : 0 }; if (free && r() < .6) p.c1 = one(['$p', '$a', '$gold', '$steel', '$copper', '$pd', '$al']); F.push(p); return d; };
      const b = add('Bands'), e = b.size; if (r() < .75) add('Lines and inlays', { inset: e + int(1, 3) }); if (r() < .3) add('Lines and inlays', { inset: e + int(5, 8), op: 80 }); if (r() < .3) add('Hardware', { inset: e / 2 }); if (r() < .7) { const d = add('Corners'); const z = F[F.length - 1]; if (d.size > 36) z.size = 34; z.corners = r() < .7 ? [1, 1, 1, 1] : one([[1, 0, 1, 0], [0, 1, 0, 1], [1, 1, 0, 0]]); if (ok('card')) c.card.pad = Math.max(c.card.pad, 26); } if (r() < .5) add('Side ornaments'); if (r() < .8 && c.layout.mode !== 'full') add('Photo trims'); if (r() < .35 && c.layout.mode === 'stack') add('Dividers'); if (r() < .22) add('Name backings'); c.frame = F.map(AGS.piece); }
    const DISP = Object.keys(AGFONTS).filter(k => !['inter', 'barlow', 'share-tech-mono', 'caveat'].includes(k));
    if (ok('name')) { const wide = { michroma: 18, orbitron: 21, monoton: 25, bungee: 23, audiowide: 23, 'black-ops-one': 26, 'faster-one': 24, 'bebas-neue': 38, anton: 33 }, n = one(DISP); c.name = { ...fresh('name'), font: n, size: wide[n] || 29, slant: r() < .6 ? 0 : one([8, 10]), case: ['pacifico', 'playfair-display', 'cormorant-garamond', 'fredoka', 'dm-serif-display', 'rozha-one'].includes(n) ? 'as' : 'up', out: r() < .12 ? 2 : 0 }; }
    if (ok('stats')) { const s = one(Object.keys(AGS.field['stats.style'].o)); c.stats = { ...fresh('stats'), style: s, cols: s === 'big' ? 4 : 2, rh: { boxes: 34, rows: 21, blocks: 30, dials: 38, big: 36, table: 21 }[s], gap: s === 'rows' || s === 'table' ? 8 : 5, font: r() < .5 ? 'inter' : one(['oswald', 'saira-condensed', 'space-grotesk', 'share-tech-mono', 'jost']), icons: r() < .4, up: c.stats.up, us: c.stats.us, uw: c.stats.uw }; }
    if (ok('time')) c.time = { ...fresh('time'), on: c.layout.mode !== 'full' && r() < .9, style: one(Object.keys(AGS.field['time.style'].o)) }; if (ok('quote')) c.quote = { ...fresh('quote'), on: c.layout.mode !== 'full', mark: one(['quote', 'quote', 'bar', 'none', 'key']) };
    if (ok('badge')) c.badge = { ...fresh('badge'), text: c.badge.text === 'Super holo' ? 'Holo' : c.badge.text, shape: one(Object.keys(AGS.field['badge.shape'].o)), fs: one(['rect', 'rect', 'round', 'shield']) }; if (ok('rare')) c.rare = { ...c.rare, shape: one(Object.keys(AGS.field['rare.shape'].o)) }; if (sup && ok('rare')) Object.assign(c.rare, AGPRE.SUPER.rare); if (sup && ok('badge')) c.badge.text = 'Super holo';
    if (ok('panel')) c.panel = { ...fresh('panel'), bg: AGB.build(c, {}).ink === '#f6f2ea' ? '$k' : '$w', r: int(2, 14), line: one([0, .5, 1, 1.5]) };
    if (ok('photo')) c.photo = { ...fresh('photo'), shape: r() < .65 ? 'round' : one(Object.keys(FP.WINDOWS)), look: r() < .85 ? 'none' : one(['mono', 'cool', 'warm', 'faded', 'duo']), vig: int(10, 50) };
    if (ok('seal')) c.seal = { ...fresh('seal'), on: r() < .14, mark: one(['wheel', 'steer', 'flag', 'gauge', 'bolt', 'star']) }; if (ok('wear')) { c.wear = fresh('wear'); if (r() < .08) Object.assign(c.wear, { edges: 45, white: 40, scuff: 35, crease: 1, fox: 12, grain: 40, seed: int(1, 999) }); }
    if (ok('back')) c.back = { ...fresh('back'), tex: one(pats), mark: one(['steer', 'wheel', 'flag', 'gauge', 'road', 'q']), font: c.name.font };
    if (!CUTS[c.photo.src] && !c.car.cut) c.car.on = true; c.edition = 'custom'; st.open = -1; return c;
  }
  AGS.field_ = id => AGS.SECT.find(s => s.id === id).f.filter(q => q.k);

  /* ---------- export and compare ---------- */
  function dialog(t, body) { $('dt').textContent = t; $('db').replaceChildren(body); if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0; }
  const nameFile = () => (st.name || 'card').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card';
  function saveFile({ filename, data }) { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), a = h('a', { href: u, download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
  const copyText = async (t, el) => { try { await navigator.clipboard.writeText(t); say('Copied'); return true; } catch (e) { if (el) { el.focus(); el.select(); } return false; } };
  function exportBox() {
    let mode = 'all'; const ta = h('textarea', { rows: 8, readonly: true, id: 'json', 'aria-label': 'Card settings', style: 'font:13px/1.45 ui-monospace,monospace' }), info = h('p', { class: 'note' }), note = h('p', { class: 'note', role: 'status' }); const fill = () => { ta.value = JSON.stringify(AGS.pack(st.c, mode)); info.textContent = `${ta.value.length.toLocaleString()} characters. ${mode === 'all' ? 'The design plus this car’s own words, numbers and photo.' : 'The design alone, to use as a template for any car.'}`; }; fill();
    const seg = h('div', { class: 'seg' }, [['all', 'This card'], ['design', 'Design only']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': k === mode ? 'true' : 'false', on: { click: e => { mode = k; seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === e.currentTarget)); fill(); } } }, l)));
    const inp = h('textarea', { rows: 4, id: 'jsonin', placeholder: 'Paste card settings here', 'aria-label': 'Paste card settings', style: 'font:13px/1.45 ui-monospace,monospace' });
    const load = () => { let j; try { j = JSON.parse(inp.value); } catch (e) { note.textContent = 'That isn’t complete card settings. Copy the whole text, from the first { to the last }.'; return; } if (!j || typeof j !== 'object' || Array.isArray(j) || !(j.v || j.frame)) { note.textContent = 'These settings aren’t from this editor.'; return; } if (!j.maker) { const cur = AGS.pack(st.c), o = { maker: cur.maker }; for (const s of AGS.SECT) for (const q of s.f) if (q.data && cur[s.id] && q.k in cur[s.id]) (o[s.id] ||= {})[q.k] = cur[s.id][q.k]; j = AGPRE.merge(o, j); } else { st.id = null; } $('dlg').close(); whole(AGS.unpack(j), 'Card loaded'); };
    const save2 = (btn, fn) => async () => { btn().disabled = true; note.textContent = 'Getting the file ready'; try { saveFile(await fn()); note.textContent = 'Done.'; } catch (e) { note.textContent = 'The file wasn’t saved' + (e && e.message ? ': ' + e.message : '.'); } btn().disabled = false; };
    const b = (l, fn) => { const e = h('button', { type: 'button' }, l); e.addEventListener('click', save2(() => e, fn)); return e; }; const blobOf = cv => new Promise((ok, no) => cv.toBlob(z => z ? ok(z) : no(new Error('this browser could not draw it'))));
    const pics = h('div', {}); const out = h('div', { class: 'two', hidden: true, style: 'grid-template-columns:minmax(0,1fr)' });
    pics.append(h('div', { class: 'acts' }, b('Picture, 720 px', async () => ({ filename: nameFile() + '.png', data: await blobOf(await shot(st.c, 720)) })), b('Picture, 1440 px', async () => ({ filename: nameFile() + '-large.png', data: await blobOf(await shot(st.c, 1440)) })), b('Back, 1440 px', async () => ({ filename: nameFile() + '-back.png', data: await blobOf(await shot(st.c, 1440, { back: true })) })), b('SVG', async () => ({ filename: nameFile() + '.svg', data: (await fullSVG(st.c)).svg })), b('Settings file', async () => ({ filename: nameFile() + '.json', data: ta.value }))));
    pics.append(h('div', { class: 'acts' }, h('button', { type: 'button', on: { click: async () => { note.textContent = 'Drawing the picture'; try { const cv = await shot(st.c, 1080); out.hidden = false; out.replaceChildren(h('figure', {}, h('img', { alt: 'Picture of the card', src: cv.toDataURL('image/png') }), h('figcaption', {}, 'Press and hold, or right-click, to save or copy this picture.'))); note.textContent = ''; } catch (e) { note.textContent = 'This browser couldn’t draw the picture.'; } } } }, 'Show as a picture')), out);
    dialog('Export and import', h('div', {}, h('h3', { style: 'margin-top:0' }, 'Card settings (JSON)'), seg, info, ta, h('div', { class: 'acts' }, h('button', { class: 'main', type: 'button', on: { click: () => copyText(ta.value, ta) } }, 'Copy settings')), h('h3', {}, 'Pictures and files'), pics, note, h('h3', {}, 'Import settings'), inp, h('div', { class: 'acts' }, h('button', { type: 'button', on: { click: load } }, 'Load these settings'))));
  }
  function compare(s0) {
    const opts = [...(st.start ? [['start', 'Where you started', JSON.stringify(AGS.pack(st.start))]] : []), ...saved.map(s => [s.id, s.name, s.json])], sel = h('select', { 'aria-label': 'Compare with', id: 'cmp' }, opts.map(([v, l]) => h('option', { value: v }, l))), left = h('figure'), right = h('figure', {}, thumbBig(JSON.stringify(AGS.pack(st.c))), h('figcaption', {}, 'Now'));
    if (s0) sel.value = s0.id; const fill = () => { const o = opts.find(x => x[0] === sel.value) || opts[0]; if (o) left.replaceChildren(thumbBig(o[2]), h('figcaption', {}, o[1])); }; sel.addEventListener('change', fill); fill();
    dialog('Compare', h('div', {}, sel, h('div', { class: 'two' }, left, right)));
  }
  function thumbBig(json) { const im = h('img', { alt: '' }); shot(AGS.unpack(JSON.parse(json)), 620).then(cv => { im.src = cv.toDataURL(); }, () => { }); return im; }

  /* ---------- panel and tabs ---------- */
  const TABS = [['start', 'Start'], ['review', 'All makers'], ['frame', 'Frame'], ...['colors', 'holo', 'bg', 'photo', 'car', 'name', 'title', 'stats', 'badge', 'rare', 'quote', 'time', 'panel', 'foot', 'layout', 'card', 'glit', 'seal', 'wear', 'move', 'back'].map(id => [id, AGS.SECT.find(s => s.id === id).n])];
  const LOCKABLE = new Set(['frame', 'colors', 'holo', 'bg', 'photo', 'name', 'stats', 'badge', 'rare', 'quote', 'time', 'panel', 'layout', 'card', 'glit', 'seal', 'wear', 'back']);
  function tabs() { $('find').hidden = st.sect === 'review' && !$('search').value; $('tabs').replaceChildren(...TABS.map(([id, n]) => h('button', { type: 'button', id: 'tab-' + id, 'aria-current': id === st.sect && !$('search').value ? 'true' : 'false', on: { click: () => { $('search').value = ''; st.sect = id; st.open = -1; const b = id === 'back'; if (b !== st.back) { st.back = b; flipLabel(); draw(); } tabs(); panel(); scroller().scrollTop = 0; remember(); } } }, n, st.locks.has(id) ? h('span', { html: `<svg class="lk" viewBox="0 0 24 24"><path d="${ICO.lock}"/></svg>` }).firstChild : null))); const cur = $('tab-' + st.sect); if (cur && cur.scrollIntoView && phone()) $('nav').scrollLeft = cur.offsetLeft - 60; }
  function panel() {
    const box = $('body'), sc = scroller(), top = sc.scrollTop; box.replaceChildren(); if (!R) R = AGB.build(st.c, {}); else if (!st.back) R = AGB.build(st.c, { photo: photoNow(st.c) }); const q = $('search').value.trim().toLowerCase(); if (q) return find(box, q);
    const n = TABS.find(t => t[0] === st.sect)[1], lockb = LOCKABLE.has(st.sect) ? h('button', { type: 'button', 'aria-pressed': st.locks.has(st.sect) ? 'true' : 'false', title: 'Locked parts stay as they are when you press Random', on: { click: () => { st.locks.has(st.sect) ? st.locks.delete(st.sect) : st.locks.add(st.sect); store.set('locks', [...st.locks]); tabs(); panel(); } } }, st.locks.has(st.sect) ? 'Locked' : 'Lock') : null;
    const reset = st.sect === 'start' || st.sect === 'review' ? null : h('button', { type: 'button', on: { click: () => { change(c => { if (st.sect === 'frame') { c.frame = st.start ? AGS.clone(st.start.frame) : []; st.open = -1; } else c[st.sect] = AGS.clone((st.start || AGS.DEF)[st.sect]); }); say(n + ' put back'); } } }, 'Reset');
    box.append(h('div', { class: 'sh' }, h('h2', {}, n), lockb, reset));
    if (st.sect === 'start') startPanel(box); else if (st.sect === 'review') reviewPanel(box); else if (st.sect === 'frame') framePanel(box); else for (const f0 of AGS.SECT.find(s => s.id === st.sect).f) { if (f0.h) box.append(h('h3', { class: 'sub' }, f0.h)); else { const e = field(st.sect, f0); if (e) box.append(e); } }
    if (st.sect === 'move') speedBox(box);
    sc.scrollTop = top;
  }
  // Swings the live card for three seconds and counts the frames this device really showed
  const runs = [];
  function speedBox(box) {
    const out = h('p', { class: 'note', role: 'status' }), show = () => { out.textContent = runs.length ? runs.map(x => `${x[0]}: ${x[1]} frames a second`).join(' · ') : 'Swings the card for three seconds and counts the frames this device shows. 60 or more is perfectly smooth, and under 30 looks jerky.'; }; show();
    const b = h('button', { type: 'button', on: { click: () => { b.disabled = true; out.textContent = 'Measuring'; const t0 = performance.now(); let n = 0; const go = t => { const k = (t - t0) / 1000; if (k < 3) { n++; live.target(Math.sin(k * 4) * .45, Math.cos(k * 3) * .4, 1); requestAnimationFrame(go); return; } live.target(0, 0, 0); runs.unshift([st.name || st.c.name.text || 'This card', Math.round(n / k)]); runs.length = Math.min(4, runs.length); b.disabled = false; show(); }; requestAnimationFrame(go); } } }, 'Measure how smoothly it moves');
    box.append(h('h3', { class: 'sub' }, 'Speed on this device'), h('div', { class: 'acts' }, b), out);
  }
  function find(box, q) {
    const words = q.split(/\s+/); let n = 0; const has = t => words.every(w => t.toLowerCase().includes(w));
    for (const s of AGS.SECT) { let head = '', rows = []; for (const z of s.f) { if (z.h) { head = z.h; continue; } if (has([s.n, head, z.n, ...(z.o && !z.art ? Object.values(z.o) : [])].join(' '))) { const e = field(s.id, z); if (e) rows.push([head, e]); } } if (rows.length) { n += rows.length; box.append(h('p', { class: 'hit' }, s.n)); let last = ''; for (const [hd, e] of rows) { if (hd !== last) { if (hd) box.append(h('p', { class: 'note' }, hd)); last = hd; } box.append(e); } } }
    const ps = Object.keys(FP.LIST).filter(k => has(['frame piece', FP.LIST[k].n, FP.LIST[k].cat].join(' '))); if (ps.length) { n += ps.length; box.append(h('p', { class: 'hit' }, 'Frame pieces to add'), library(ps)); }
    if (!n) box.append(h('p', { class: 'note' }, 'Nothing matches. Try a shorter word, like “gold”, “corner” or “size”.'));
  }
  const flipLabel = () => { $('flip').textContent = st.back ? 'Front' : 'Back'; $('flip').setAttribute('aria-pressed', st.back); };

  /* ---------- wiring ---------- */
  $('undo').innerHTML = ico('undo'); $('redo').innerHTML = ico('redo'); $('dx').innerHTML = ico('x');
  $('undo').onclick = () => step(past, next); $('redo').onclick = () => step(next, past);
  $('random').onclick = () => { whole(roll()); if (st.sect === 'start') scroller().scrollTop = 0; };
  $('export').onclick = exportBox; $('save').onclick = save; $('dx').onclick = () => $('dlg').close(); $('dlg').addEventListener('click', e => { if (e.target === $('dlg')) $('dlg').close(); });
  $('revprev').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5L8 12L15 19"/></svg>`; $('revnext').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5L16 12L9 19"/></svg>`; $('revx').innerHTML = ico('x');
  $('revprev').onclick = () => hop(-1); $('revnext').onclick = () => hop(1); $('revok').onclick = approveNow; $('revx').onclick = () => { leaveRev(); remember(); if (st.sect === 'review') panel(); };
  $('revfix').onclick = () => { const r = st.rev, k = rkey(r.m, r.e), m = MAKERS.find(x => x.n === r.m), v = RV.get(k), on = !(v && v.s === 'fix'), j = JSON.stringify(AGS.pack(st.c)); rput(k, on ? { s: 'fix', json: j, note: '' } : j === first(m, r.e) ? null : { s: 'edit', json: j }); revBar(); if (on) $('revnote').focus(); if (st.sect === 'review') panel(); };
  $('revnote').addEventListener('input', () => { const k = rkey(st.rev.m, st.rev.e), v = RV.get(k); if (v) rput(k, { ...v, note: $('revnote').value }); });
  $('revorig').onclick = () => { const r = st.rev, m = MAKERS.find(x => x.n === r.m); change(c => { const o = AGS.unpack(JSON.parse(first(m, r.e))); for (const k in o) c[k] = o[k]; }); say(`${r.m} is back to its first design`); };
  $('flip').onclick = () => { st.back = !st.back; flipLabel(); draw(); }; $('small').onclick = () => { st.small = !st.small; $('small').setAttribute('aria-pressed', st.small); size(); }; $('compare').onclick = () => compare();
  let big = 0; $('grow').onclick = () => { big = (big + 1) % 3; $('stage').style.setProperty('--sh', ['43dvh', '60dvh', '28dvh'][big]); $('grow').textContent = ['Larger', 'Smaller', 'Normal'][big]; };
  $('grow').hidden = !phone(); mqPhone.addEventListener?.('change', e => { $('grow').hidden = !e.matches; });
  $('views').addEventListener('pointerdown', e => e.stopPropagation()); $('views').addEventListener('pointermove', e => e.stopPropagation());
  $('cardname').addEventListener('input', () => { st.name = $('cardname').value; remember(); });
  let ft; $('search').addEventListener('input', () => { clearTimeout(ft); ft = setTimeout(() => { scroller().scrollTop = 0; tabs(); panel(); }, 140); });
  addEventListener('keydown', e => { if (!(e.metaKey || e.ctrlKey) || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range') return; const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); e.shiftKey ? step(next, past) : step(past, next); } if (k === 'y') { e.preventDefault(); step(next, past); } if (k === 's') { e.preventDefault(); save(); } });

  function motion() { // phone tilt
    const b = $('tiltbtn'); if (!window.DeviceOrientationEvent || !matchMedia('(pointer:coarse)').matches) return; b.hidden = false; let on = null;
    b.onclick = async () => { if (on) { removeEventListener('deviceorientation', on); on = null; b.setAttribute('aria-pressed', false); live.target(0, 0, 0); return; } try { const D = window.DeviceOrientationEvent; if (D.requestPermission && await D.requestPermission() !== 'granted') throw 0; } catch (e) { say('Phone tilt isn’t available here. Drag the card instead.'); b.hidden = true; return; } let base = null, x = 0, y = 0, n = 0; on = e => { if (e.beta == null) return; n++; base ||= [e.beta, e.gamma]; x += (Math.max(-1, Math.min(1, (e.gamma - base[1]) / 25)) - x) * .25; y += (Math.max(-1, Math.min(1, (e.beta - base[0]) / 25)) - y) * .25; live.target(x / 2, y / 2, Math.min(1, Math.hypot(x, y) * 4) || .001); }; addEventListener('deviceorientation', on); b.setAttribute('aria-pressed', true); setTimeout(() => { if (!n && on) { removeEventListener('deviceorientation', on); on = null; b.hidden = true; say('Phone tilt isn’t available here. Drag the card instead.'); } }, 1500); };
  }
  // Saved cards and reviews from the game. Anything this browser kept while the game couldn't be reached goes up first.
  async function loadCards() {
    let got; try { got = await AGGAME.cards(); } catch (e) { say('Couldn’t reach your saved cards, so saving stays in this browser: ' + e.message); return; }
    const kept = saved.filter(o => !got.some(x => x.id === o.id)); saved = got; onDb = true;
    for (const o of kept) try { const id = await keepCard({ name: o.name, json: o.json }); if (st.id === o.id) { st.id = id; remember(); } } catch (e) { onDb = false; saved = [...kept, ...got]; store.set('cards', kept); say('Couldn’t save a card kept in this browser: ' + e.message); return; }
    store.set('cards', []); sortS(); if (st.sect === 'start' && !$('search').value) panel();
  }
  async function loadReviews() {
    let got; try { got = await AGGAME.reviews(); } catch (e) { return; } // loadCards has already said the game can't be reached
    const kept = new Map(RV); RV.clear(); for (const r of got) RV.set(rkey(r.m, r.e), { s: r.s, json: r.json, note: r.note, at: r.at }); rsync = true;
    for (const [k, v] of kept) { const o = RV.get(k); if (!o || o.at < v.at) rput(k, v); } store.set('review', {}); revBar(); if (st.sect === 'review' && !$('search').value && document.activeElement?.id !== 'revq') panel();
  }
  function boot() {
    const d = store.get('draft'); if (d && d.c) { st.c = AGS.unpack(d.c); st.name = d.name || ''; st.id = d.id || null; if (TABS.some(t => t[0] === d.sect)) st.sect = d.sect; if (d.rev && MAKERS.some(m => m.n === d.rev.m) && ED[d.rev.e] && st.c.maker === d.rev.m) { st.rev = d.rev; ed = d.rev.e; } } else { const m = MAKERS.find(x => x.n === 'Abarth'); st.c = AGPRE.maker(m, 'holo'); st.name = 'Abarth holo'; st.sect = 'frame'; }
    st.start = st.rev ? AGS.unpack(JSON.parse(first(MAKERS.find(m => m.n === st.rev.m), st.rev.e))) : AGS.clone(st.c); $('cardname').value = st.name; st.back = st.sect === 'back'; flipLabel(); btns(); draw(); tabs(); panel(); revBar(); motion(); loadCards(); loadReviews();
  }
  boot();
}
