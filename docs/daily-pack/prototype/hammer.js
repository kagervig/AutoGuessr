// Going, Going: a falling-price auction. The photo sharpens as the price drops.
{
  const LOTS = [
    [CARS.twingo, ['Fiat', 'Renault', 'Peugeot', 'SEAT']], [CARS.a156, ['Lancia', 'Volvo', 'Alfa Romeo', 'Rover']],
    [CARS.abarth, ['Abarth', 'Porsche', 'Alpine', 'Lotus']], [CARS.ranger, ['Toyota', 'Nissan', 'Mitsubishi', 'Ford']], [CARS.p505s, ['BMW', 'Peugeot', 'Volvo', 'Datsun']]
  ];
  const STEPS = [6, 8, 10, 13, 17, 23, 32, 46, 70, 900], TIME = 15000;
  GAMES.hammer = { start(root) {
    root.innerHTML = `<ol class="lots" aria-label="Lots">${LOTS.map((_, i) => `<li>Lot ${i + 1}</li>`).join('')}</ol>
      <div class="easel"><div class="lamp"></div><div class="frame"><canvas width="720" height="400" role="img" aria-label="The lot, blurred into squares"></canvas><p class="stamp" hidden></p></div></div>
      <p class="price" aria-live="off">1,000</p><p class="say" role="status">Everyone starts with the same five lots.</p>
      <div class="floor"></div><p class="bank">In the bank <b>0</b></p>`;
    const cv = $('canvas', root), c = cv.getContext('2d'), price = $('.price', root), say = $('.say', root), floor = $('.floor', root), small = document.createElement('canvas');
    const pics = LOTS.map(l => { const i = new Image(); i.src = src(l[0]); return i; });
    let lot = 0, raf = 0, t0 = 0, now = 1000, bank = 0, shown = 0, dead = false; const got = [];
    const fmt = n => n.toLocaleString('en-CA');
    function draw(n) {
      const im = pics[lot]; if (!im.complete || !im.naturalWidth) { im.onload = () => draw(n); return; }
      shown = n;
      if (n >= 900) { c.imageSmoothingEnabled = true; c.drawImage(im, 0, 0, 720, 400); return; }
      const w = n, h = Math.max(3, Math.round(n * 5 / 9)); small.width = w; small.height = h;
      const s = small.getContext('2d'); s.imageSmoothingEnabled = true; s.imageSmoothingQuality = 'high'; s.drawImage(im, 0, 0, w, h);
      c.imageSmoothingEnabled = false; c.drawImage(small, 0, 0, 720, 400);
    }
    function ready() {
      $$('.lots li', root).forEach((l, i) => { l.className = i === lot ? 'now' : i < lot ? 'done' : ''; });
      $('.stamp', root).hidden = true; price.textContent = '1,000'; now = 1000; price.className = 'price'; draw(STEPS[0]);
      if (lot === 0) { say.textContent = 'The price falls while the photo sharpens. Bid as soon as you know the maker.'; floor.innerHTML = '<button type="button" class="go first">Open the bidding</button>'; $('.first', floor).onclick = run; }
      else run();
    }
    function run() {
      say.textContent = 'Going…';
      floor.innerHTML = '<button type="button" class="paddle"><b>Bid</b><span>stops the clock</span></button>';
      $('.paddle', floor).onclick = bid; t0 = performance.now(); raf = requestAnimationFrame(tick);
    }
    function tick() {
      if (dead) return; const p = Math.min(1, (performance.now() - t0) / TIME);
      now = Math.round((1000 - 900 * p) / 10) * 10; price.textContent = fmt(now);
      const n = STEPS[Math.min(STEPS.length - 1, Math.floor(p * STEPS.length))]; if (n !== shown) draw(n);
      if (p > .72) { price.classList.add('late'); say.textContent = 'Going, going…'; }
      if (p >= 1) { bid(); return; } raf = requestAnimationFrame(tick);
    }
    function bid() {
      cancelAnimationFrame(raf); price.classList.add('held'); say.textContent = `Held at ${fmt(now)}. Who made it?`;
      floor.innerHTML = '<div class="four">' + LOTS[lot][1].map(m => `<button type="button">${m}</button>`).join('') + '</div>';
      $$('button', floor).forEach(b => { b.onclick = () => judge(b.textContent, b); });
    }
    function judge(m, b) {
      const car = LOTS[lot][0], ok = m === car.make, st = $('.stamp', root);
      $$('button', floor).forEach(x => { x.disabled = true; if (x.textContent === car.make) x.className = 'yes'; }); if (!ok) b.className = 'no';
      got.push(ok ? now : -200); bank += ok ? now : -200; $('.bank b', root).textContent = fmt(bank).replace('-', '−'); draw(900);
      st.hidden = false; st.textContent = ok ? 'Sold' : 'Passed in'; st.className = 'stamp' + (ok ? '' : ' bad');
      say.textContent = ok ? `${car.make} ${car.model}. ${fmt(now)} is yours.` : `It’s ${/^[AEIOU]/.test(car.make) ? 'an' : 'a'} ${car.make} ${car.model}. A wrong bid costs 200.`;
      const nx = document.createElement('button'); nx.type = 'button'; nx.className = 'go nx'; nx.textContent = lot < 4 ? 'Bring out lot ' + (lot + 2) : 'Settle up'; floor.append(nx);
      nx.onclick = () => { if (lot < 4) { lot++; ready(); } else end(); };
    }
    function end() {
      const sq = v => v < 0 ? '🟥' : v >= 700 ? '🟩' : v >= 400 ? '🟨' : '🟧', good = got.filter(v => v > 0).length;
      endScreen(root, 'hammer', {
        title: `You banked ${fmt(bank).replace('-', '−')}`, score: fmt(bank).replace('-', '−') + ' of 5,000',
        hero: `<ul class="ledger">${LOTS.map((l, i) => `<li><img alt="" src="${src(l[0])}"><span>${full(l[0])}</span><b class="${got[i] < 0 ? 'neg' : ''}">${fmt(got[i]).replace('-', '−')}</b></li>`).join('')}</ul>`,
        barsTitle: 'What everyone banked', bars: [2, 5, 9, 14, 19, 20, 14, 9, 5, 2], me: Math.max(0, Math.min(9, Math.floor(bank / 500))), lo: '0', hi: '5,000',
        share: ['🔨 ' + got.map(sq).join(''), good + ' of 5 makers right'], weekTitle: 'This week’s sale', past: ['2.4k', '3.1k', '1.9k', '2.8k', '3.3k', '2.2k'], mark: (bank / 1000).toFixed(1).replace('-', '−') + 'k',
        hook: 'Your seven sales add up to a weekly total. Sunday is the star sale, where every lot counts double.'
      });
    }
    ready();
    return () => { dead = true; cancelAnimationFrame(raf); };
  } };
}
