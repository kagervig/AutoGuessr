// Fork in the Road: a short rally. At each fork, steer towards the right car.
{
  const FORKS = [
    ['Turn to the older car', CARS.twingo, CARS.p504, 1], ['Turn to the newer car', CARS.ranger, CARS.a156, -1], ['Turn to the French car', CARS.puma, CARS.twingo, 1],
    ['Turn to the older car', CARS.p404, CARS.p505, -1], ['Turn to the Italian car', CARS.a156, CARS.p505s, -1], ['Turn to the newer car', CARS.puma, CARS.chr, 1]
  ];
  const D = 7, GHOST = 21, END = D * FORKS.length;
  GAMES.fork = { start(root) {
    root.innerHTML = `<div class="hud"><p><b id="clock">0.0</b>seconds</p><p id="gap"><b>level</b>with the ghost</p><p><b id="leg">1/6</b>forks</p></div>
      <canvas aria-label="The road ahead"></canvas><p class="rule" role="status"></p>
      <div class="bill l"><img alt="Left car"></div><div class="bill r"><img alt="Right car"></div><p class="tell" hidden></p>
      <div class="start"><p>Two cars at every fork. Tap the side you want. Once you pick, you floor it. A wrong turn costs 5 seconds.</p><button type="button" class="go">Start the stage</button></div>
      <div class="steer"><button type="button" aria-label="Turn left"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M20 8 6 22l14 14v-9h8c6 0 9 3 9 13h6c0-14-5-23-15-23h-8z" fill="currentColor"/></svg>Left</button><button type="button" aria-label="Turn right">Right<svg viewBox="0 0 48 48" aria-hidden="true"><path d="m28 8 14 14-14 14v-9h-8c-6 0-9 3-9 13H5c0-14 5-23 15-23h8z" fill="currentColor"/></svg></button></div>`;
    const cv = $('canvas', root), c = cv.getContext('2d'), rule = $('.rule', root), bills = $$('.bill', root), tell = $('.tell', root), steer = $$('.steer button', root);
    let W = 390, H = 560, raf = 0, on = false, dead = false, prev = 0, t = 0, pen = 0, pos = 0, v = 0, leg = 0, pick = 0, lane = 0, bend = 0, rough = 0, hits = [], tellT = 0;
    const rnd = seeded(77), shrubs = Array.from({ length: 70 }, (_, i) => ({ z: i * .85 + rnd() * .5, x: (rnd() > .5 ? 1 : -1) * (1 + rnd() * 1.6), k: rnd() > .55 }));
    function size() { const r = root.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); W = r.width || 390; H = r.height || 620; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); if (!on) paint(); }
    function signs() { const f = FORKS[leg]; rule.textContent = f[0]; $('img', bills[0]).src = src(f[1]); $('img', bills[1]).src = src(f[2]); bills.forEach(b => { b.className = 'bill ' + (b === bills[0] ? 'l' : 'r'); }); $('#leg', root).textContent = leg + 1 + '/6'; steer.forEach(b => b.classList.remove('on')); }
    function turn(s) { if (!on || pick === s) return; if (pick) v *= .35; pick = s; steer[0].classList.toggle('on', s < 0); steer[1].classList.toggle('on', s > 0); bills[0].classList.toggle('on', s < 0); bills[1].classList.toggle('on', s > 0); }
    function pass() {
      const f = FORKS[leg], ok = pick === f[3]; hits.push(ok); bend = pick * .8; if (!ok) { pen += 5; rough = 1.1; }
      tell.hidden = false; tell.className = 'tell' + (ok ? '' : ' bad'); tell.textContent = (ok ? 'Correct. ' : pick ? 'Wrong turn, +5s. ' : 'No turn, +5s. ') + (/older|newer/.test(f[0]) ? `${full(f[1])} ${f[1].year}, ${full(f[2])} ${f[2].year}` : `${full(f[1])} and ${full(f[2])}`); tellT = 2.2;
      pick = 0; leg++; if (leg < FORKS.length) signs(); else finish();
    }
    function step(ms) {
      if (dead) return; const dt = Math.min(.05, (ms - prev) / 1000 || 0); prev = ms;
      t += dt; const want = rough > 0 ? .7 : pick ? 2.9 : 1.2; v += (want - v) * Math.min(1, dt * 3.4); pos += v * dt; rough -= dt; tellT -= dt; if (tellT < 0) tell.hidden = true;
      lane += (pick * .34 - lane) * Math.min(1, dt * 4); bend *= Math.exp(-dt * 2.4);
      if (pos >= D * (leg + 1)) pass(); if (!on) return;
      const near = 1 - (D * (leg + 1) - pos) / D, w = Math.min(.47, .4 + near * .08) * W; bills.forEach(b => { b.style.width = w + 'px'; });
      $('#clock', root).textContent = (t + pen).toFixed(1); const g = t + pen - pos / END * GHOST; $('#gap', root).innerHTML = `<b>${Math.abs(g) < .15 ? 'level' : (g > 0 ? '+' : '−') + Math.abs(g).toFixed(1)}</b>${g > 0 ? 'behind the ghost' : 'ahead of the ghost'}`;
      paint(); raf = requestAnimationFrame(step);
    }
    const hill = (y, col, seed, amp) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= W + 20; x += 20) { const a = Math.sin((x + bend * 60 + pos * seed) / 47 + seed) + Math.sin((x + pos * seed) / 23 + seed * 3) * .5; c.lineTo(x, y - amp * (a > .3 ? 1 : a > -.4 ? .62 : .25)); } c.lineTo(W, y); c.fill(); };
    function paint() {
      const hy = H * .44, gh = H - hy, zf = D * (leg + 1) - pos, forked = leg < FORKS.length, K = .9;
      let g = c.createLinearGradient(0, 0, 0, hy); g.addColorStop(0, '#0f6a73'); g.addColorStop(.6, '#5fb0a5'); g.addColorStop(1, '#ffdca0'); c.fillStyle = g; c.fillRect(0, 0, W, hy + 2);
      c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(W * .5, hy - 26, 30, 0, 7); c.fill();
      hill(hy, '#c98a72', 2.1, 44); hill(hy, '#a4553f', 3.7, 24);
      const road = (y, p, x, hw, odd) => { c.fillStyle = odd ? '#fff1d6' : '#d8432b'; c.fillRect(x - hw * 1.1, y, hw * 2.2, 3); c.fillStyle = odd ? '#40343a' : '#3a2f35'; c.fillRect(x - hw, y, hw * 2, 3); if (odd) { c.fillStyle = '#ffe3a6'; c.fillRect(x - hw * .035, y, hw * .07, 3); } };
      for (let y = Math.floor(hy) + 1; y < H; y += 2) {
        const p = (y - hy) / gh, z = (1 / p - 1) * K, odd = Math.floor((pos + z) * 2.2) % 2 === 0, hw = W * .6 * p, mid = W / 2 + (bend * z - lane) * W * p;
        c.fillStyle = odd ? '#e39a4e' : '#db8e42'; c.fillRect(0, y, W, 3);
        if (forked && z > zf) { const o = (z - zf) * .8 * W * p; road(y, p, mid - o, hw, odd); road(y, p, mid + o, hw, odd); } else road(y, p, mid, hw, odd);
      }
      for (let i = shrubs.length - 1; i >= 0; i--) { const s = shrubs[i], z = ((s.z - pos) % 60 + 60) % 60; if (z > 9) continue; const p = 1 / (z / K + 1); if (forked && z > zf && Math.abs(s.x) < 2.4) continue; const x = W / 2 + (bend * z - lane + s.x * .95) * W * p, y = hy + gh * p, k = p * W * .16; c.fillStyle = s.k ? '#2f6f5a' : '#8a4a30'; if (s.k) { c.fillRect(x - k * .13, y - k * 1.5, k * .26, k * 1.5); c.fillRect(x - k * .5, y - k * 1.05, k * .18, k * .5); c.fillRect(x - k * .5, y - k * .68, k * .5, k * .16); c.fillRect(x + k * .3, y - k * 1.25, k * .18, k * .6); c.fillRect(x, y - k * .8, k * .45, k * .16); } else { c.beginPath(); c.moveTo(x - k * .6, y); c.lineTo(x - k * .3, y - k * .5); c.lineTo(x + k * .2, y - k * .62); c.lineTo(x + k * .6, y); c.fill(); } }
      const gz = (t + pen) / GHOST * END - pos; if (on && gz > .25 && gz < 7) { const p = 1 / (gz / K + 1), o = forked && gz > zf ? (gz - zf) * .8 * FORKS[leg][3] : 0; c.globalAlpha = .55; rally(W / 2 + (bend * gz - lane + o) * W * p, hy + gh * p, W * .3 * p, '#ffffff', '#cfe9e4'); c.globalAlpha = 1; }
      const sh = rough > 0 && !CALM ? Math.sin(t * 70) * 3 : 0; rally(W / 2 + pick * W * .05 + sh, H - 104 + sh, W * .3, '#e8472c', '#ffe3a6');
      if (rough > 0) { c.fillStyle = 'rgba(240,196,130,.6)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(W / 2 + Math.sin(i * 2.4 + t * 9) * W * .2, H - 104 - i * 5, 10 + i * 2, 0, 7); c.fill(); } }
    }
    function rally(x, y, w, body, trim) { // our own little car, from behind
      const h = w * .62, r = (a, b, cw, ch, col, q) => { c.fillStyle = col; c.beginPath(); if (c.roundRect) c.roundRect(x + a * w, y - h + b * h, cw * w, ch * h, q * w); else c.rect(x + a * w, y - h + b * h, cw * w, ch * h); c.fill(); };
      r(-.52, .93, 1.04, .12, 'rgba(40,16,8,.3)', .05); r(-.46, .72, .2, .28, '#1c1619', .03); r(.26, .72, .2, .28, '#1c1619', .03);
      r(-.36, 0, .72, .5, body, .1); r(-.29, .08, .58, .3, '#243238', .05); r(-.5, .36, 1, .48, body, .08); r(-.5, .56, 1, .07, trim, 0); r(-.46, .42, .16, .12, '#ffb03a', .03); r(.3, .42, .16, .12, '#ffb03a', .03); r(-.14, .66, .28, .13, '#fff8e6', .02); r(-.28, -.08, .56, .07, '#1c1619', .02);
    }
    function finish() {
      on = false; cancelAnimationFrame(raf); paint(); const T = t + pen, ok = hits.filter(Boolean).length;
      bills.forEach(b => { b.hidden = true; }); tell.hidden = true; rule.textContent = 'Stage finished'; $('.steer', root).hidden = true; $('#clock', root).textContent = T.toFixed(1);
      const s = $('.start', root); s.hidden = false; s.innerHTML = `<p><b>${T.toFixed(1)} seconds</b>${ok} of 6 turns right${pen ? ', with ' + pen + ' seconds of penalties' : ''}.</p><button type="button" class="go res">See your result</button>`;
      $('.res', s).onclick = () => { stopAll(); endScreen(root, 'fork', {
        title: `${T.toFixed(1)} seconds, ${T < GHOST ? 'ahead of' : 'behind'} the ghost`, score: T.toFixed(1) + 's',
        hero: `<ol class="route">${FORKS.map((f, i) => { const y = f[f[3] < 0 ? 1 : 2], o = f[f[3] < 0 ? 2 : 1]; return `<li class="${hits[i] ? 'ok' : 'bad'}"><b>${hits[i] ? 'Got it' : '+5s'}</b><span>${f[0].replace('Turn to the ', '').replace(/^./, m => m.toUpperCase())}: ${full(y)}${/older|newer/.test(f[0]) ? ', ' + y.year : ''}<small>not the ${full(o)}${/older|newer/.test(f[0]) ? ', ' + o.year : ''}</small></span></li>`; }).join('')}</ol>`,
        barsTitle: 'Everyone’s stage times', bars: [2, 8, 17, 22, 18, 13, 8, 6, 4, 2], me: Math.max(0, Math.min(9, Math.floor((T - 17) / 4))), lo: '17s', hi: '55s and up',
        share: ['🏁 ' + hits.map(h => h ? '🟩' : '🟥').join(''), (T < GHOST ? '−' : '+') + Math.abs(T - GHOST).toFixed(1) + 's to the ghost'], weekTitle: 'This week’s rally', past: ['24.1', '31.0', '27.5', '22.8', '29.9', '25.2'], mark: T.toFixed(1),
        hook: 'Seven stages make a rally, and your times add up. The ghost you race tomorrow is whoever leads the week.'
      }); };
    }
    const key = e => { if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); };
    steer[0].onclick = () => turn(-1); steer[1].onclick = () => turn(1); bills[0].onclick = () => turn(-1); bills[1].onclick = () => turn(1);
    cv.onpointerdown = e => { const b = cv.getBoundingClientRect(); turn(e.clientX - b.left < b.width / 2 ? -1 : 1); };
    addEventListener('keydown', key); addEventListener('resize', size);
    function stopAll() { dead = true; on = false; cancelAnimationFrame(raf); removeEventListener('keydown', key); removeEventListener('resize', size); }
    signs(); size();
    $('.start button', root).onclick = () => { $('.start', root).hidden = true; on = true; prev = performance.now(); raf = requestAnimationFrame(step); };
    return stopAll;
  } };
}
