// Barn Find: wipe dust off one photo, using as little as you can, then name the car.
{
  const CAR = CARS.p404, W = 900, H = 500, GX = 54, GY = 30, R = 40, LIMIT = .5;
  GAMES.barn = { start(root) {
    root.innerHTML = `<div class="scene"><svg class="loft" viewBox="0 0 400 96" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <path d="M0 96V0h400v96z" fill="#2a1a12"/><path d="M118 0h66l150 96H40z" fill="#f2c879" opacity=".2"/><path d="M136 0h28l92 96h-96z" fill="#ffe2a4" opacity=".22"/>
        <path d="M0 18h400v13H0z" fill="#5b3722"/><path d="M0 18h400v3H0z" fill="#8a5a38"/><path d="M62 31 20 74H4L50 31zM338 31l42 43h16l-46-43z" fill="#4a2c1b"/>
        <path d="M316 31v14" stroke="#1a100a" stroke-width="2"/><path d="M306 47h20l3 24h-26z" fill="#e9a43a"/><path d="M303 45h26v4h-26zM301 70h30v5h-30z" fill="#1a100a"/></svg>
        <p class="sign">Barn Find</p></div>
      <div class="find"><img alt="Today’s car, under dust" src="${src(CAR)}"><canvas width="${W}" height="${H}" aria-label="Dust. Drag to wipe it off."></canvas><p class="stamp" hidden></p></div>
      <div class="cloth"><div class="meter"><i></i><u style="left:22%"></u></div><p><b id="pct">0%</b> wiped<span>Today’s best is 9% (sample)</span></p></div>
      <p class="say" role="status">Rub the dust with your finger. Stop as soon as you know it.</p>
      <div class="acts"><button type="button" class="go name">Name this car</button><button type="button" class="soft quit">Give up</button></div>
      <svg class="hay" viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 34c60-24 96-6 150-14s96-22 150-8 70 8 100 0v78H0z" fill="#a8742c"/><path d="M0 52c70-18 120 0 190-8s130-16 210 2v44H0z" fill="#c9923b"/><path d="m20 60 40-14M80 74l44-10M150 56l38 10M230 70l50-16M310 58l40 12M340 80l44-12M40 84l30-8M190 84l36-6" stroke="#edc26a" stroke-width="2.5"/></svg>`;
    const cv = $('canvas', root), c = cv.getContext('2d'), say = $('.say', root), pct = $('#pct', root), bar = $('.meter i', root);
    const cell = new Uint8Array(GX * GY); let n = 0, wrong = 0, over = false, last = null; const used = [];

    // dust
    const rnd = seeded(404);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#a48c6a'); g.addColorStop(.6, '#8f7554'); g.addColorStop(1, '#6d5538');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { const x = rnd() * W, y = rnd() * H, r = 40 + rnd() * 120, q = c.createRadialGradient(x, y, 0, x, y, r), l = rnd() > .5; q.addColorStop(0, l ? 'rgba(206,184,146,.28)' : 'rgba(70,50,28,.22)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 3400; i++) { c.fillStyle = rnd() > .5 ? 'rgba(232,214,180,.35)' : 'rgba(52,36,20,.32)'; const s = .8 + rnd() * 2.6; c.fillRect(rnd() * W, rnd() * H, s, s); }
    c.strokeStyle = 'rgba(240,228,204,.4)'; c.lineWidth = 1.2; // a cobweb in the corner
    for (let i = 0; i < 6; i++) { const a = i / 5 * Math.PI / 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 170, Math.sin(a) * 170); c.stroke(); }
    for (let r = 34; r < 170; r += 27) { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 5 * Math.PI / 2, x = Math.cos(a) * r, y = Math.sin(a) * r; if (!i) c.moveTo(x, y); else { const b = (i - .5) / 5 * Math.PI / 2; c.quadraticCurveTo(Math.cos(b) * r * .84, Math.sin(b) * r * .84, x, y); } } c.stroke(); }
    // someone got here first: a finger-written joke that lets a little of the photo through
    const write = () => { c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.8)'; c.font = '64px "Permanent Marker", "Marker Felt", cursive'; c.translate(560, 452); c.rotate(-.05); c.fillText('wash me', 0, 0); c.restore(); };
    if (document.fonts && document.fonts.load) document.fonts.load('64px "Permanent Marker"').then(write, write); else write();

    const share = () => n / (GX * GY);
    function mark(x, y, r) { for (let j = Math.max(0, Math.floor((y - r) / H * GY)); j < Math.min(GY, (y + r) / H * GY); j++) for (let i = Math.max(0, Math.floor((x - r) / W * GX)); i < Math.min(GX, (x + r) / W * GX); i++) { const cx = (i + .5) * W / GX, cy = (j + .5) * H / GY; if ((cx - x) ** 2 + (cy - y) ** 2 < r * r && !cell[j * GX + i]) { cell[j * GX + i] = 1; n++; } } }
    function show() { const p = share(); pct.textContent = Math.round(p * 100) + '%'; bar.style.width = Math.min(100, p * 100) + '%'; if (p >= LIMIT && !over) say.textContent = 'Your cloth is worn out. Time to name it.'; }
    function wipe(x, y) {
      const a = last || [x, y], d = Math.hypot(x - a[0], y - a[1]), k = Math.max(1, Math.ceil(d / 14));
      c.save(); c.globalCompositeOperation = 'destination-out';
      for (let i = 1; i <= k; i++) { const px = a[0] + (x - a[0]) * i / k, py = a[1] + (y - a[1]) * i / k; if (share() >= LIMIT) break; const q = c.createRadialGradient(px, py, R * .62, px, py, R * 1.08); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(px - R * 1.1, py - R * 1.1, R * 2.2, R * 2.2); mark(px, py, R); }
      c.restore(); last = [x, y]; show();
    }
    let puff = 0;
    function drop(e, box) { if (CALM || ++puff % 3 || !cv.animate) return; const b = document.createElement('i'); b.className = 'mote'; b.style.left = e.clientX - box.left + 'px'; b.style.top = e.clientY - box.top + 'px'; cv.parentNode.append(b); b.animate([{ transform: 'translate(0,0)', opacity: .9 }, { transform: `translate(${(Math.random() - .5) * 40}px,${50 + Math.random() * 50}px)`, opacity: 0 }], { duration: 650, easing: 'ease-in' }).onfinish = () => b.remove(); }
    const at = e => { const b = cv.getBoundingClientRect(); wipe((e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H); drop(e, b); };
    let down = false;
    cv.onpointerdown = e => { if (over) return; down = true; last = null; try { cv.setPointerCapture(e.pointerId); } catch (_) {} at(e); };
    cv.onpointermove = e => { if (down && !over) (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(at); };
    cv.onpointerup = cv.onpointercancel = () => { down = false; last = null; };

    function gust() { // a wrong guess: wind clears the dustiest column, and it counts against you
      let best = 0, least = 1e9; for (let i = 1; i < 8; i++) { let s = 0; for (let y = 0; y < GY; y++) for (let x = i * 6; x < i * 6 + 6; x++) s += cell[y * GX + x]; if (s < least) { least = s; best = i; } }
      c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fillRect(best * 100, 0, 100, H); c.restore();
      for (let y = 0; y < GY; y++) for (let x = best * 6; x < best * 6 + 6; x++) if (!cell[y * GX + x]) { cell[y * GX + x] = 1; n++; }
      show();
    }
    function finish(won) {
      over = true; const p = Math.round(share() * 100);
      cv.style.transition = CALM ? 'none' : 'opacity 1.1s'; cv.style.opacity = 0;
      const st = $('.stamp', root); st.hidden = false; st.textContent = won ? 'Found' : 'Lost to the barn';
      say.textContent = `It’s a ${full(CAR)}, from ${CAR.country}. This one arrived in ${CAR.year}.`;
      const acts = $('.acts', root); acts.innerHTML = '<button type="button" class="go res">See your result</button>';
      $('.res', acts).onclick = () => {
        const rows = [], wall = []; for (let j = 0; j < 5; j++) { let r = ''; for (let i = 0; i < 9; i++) { let s = 0; for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) s += cell[(j * 6 + y) * GX + i * 6 + x]; const on = s >= 11; r += on ? '🟨' : '🟫'; wall.push(on); } rows.push(r); }
        endScreen(root, 'barn', {
          title: won ? `You wiped ${p}% and knew it` : 'This one stays in the barn', score: won ? p + '% wiped' : 'not found',
          hero: `<div class="wall"><div class="map">${wall.map(on => `<i${on ? ' class="on"' : ''}></i>`).join('')}</div><p>${full(CAR)}, ${CAR.year}<br>${wrong ? wrong + (wrong > 1 ? ' wrong guesses' : ' wrong guess') : 'First guess'}</p></div>`,
          barsTitle: 'How much everyone wiped', bars: [3, 9, 17, 21, 16, 12, 8, 6, 4, 3], me: Math.min(9, Math.floor(p / 5)), lo: '0%', hi: 'half the photo',
          share: rows, weekTitle: 'This week on the barn wall', past: ['24%', '31%', '12%', '38%', '19%', '27%'], mark: won ? p + '%' : '✕',
          hook: 'Every wipe pattern gets nailed to your barn wall. Sunday’s car is always a rare one.'
        });
      };
    }
    $('.name', root).onclick = () => nameCar(root, used, car => {
      if (full(car) === full(CAR)) return finish(true);
      used.push(full(car)); wrong++; gust();
      if (wrong >= 3) return finish(false);
      say.textContent = `Not a ${full(car)}. A gust blew more dust off, and it counts. ${3 - wrong} ${wrong === 2 ? 'guess' : 'guesses'} left.`;
    });
    $('.quit', root).onclick = () => finish(false);
    show();
  } };
}
