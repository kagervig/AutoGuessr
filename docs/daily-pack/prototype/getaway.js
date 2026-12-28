// The Getaway: nine unnamed suspects. Buy clues, rule cars out, accuse one before the border.
{
  const LINE = ['chr', 'p504', 'a156', 'twingo', 'p505', 'ranger', 'abarth', 'p404', 'puma'].map(k => CARS[k]), THIEF = 4, ROAD = 6;
  const era = y => y < 1970 ? 'Pre-1970' : y < 2000 ? '1970–99' : '2000 on';
  const CLUES = [['country', 'Maker from', c => c.country], ['body', 'Shape', c => c.body], ['era', 'Came out', c => era(c.year)], ['cam', 'Camera', null]];
  GAMES.getaway = { start(root) {
    let left = ROAD, sel = 0, over = false; const out = new Set(), asked = [], wrong = [];
    root.innerHTML = `<div class="chase"><p class="say cap" role="status">One of these nine did it. A clue costs one stretch of road, a wrong accusation costs two.</p><div class="road"><i class="car"><svg viewBox="0 0 60 30" aria-hidden="true"><path d="M2 20c0-6 6-8 12-9l9-8h17l9 8c6 0 9 3 9 9v3H2z" fill="#17120f"/><path d="m18 11 7-6h6v6zM34 5h5l6 6H34z" fill="#ffd9a8"/><circle cx="15" cy="23" r="6" fill="#17120f" stroke="#ff5a1f" stroke-width="2.4"/><circle cx="45" cy="23" r="6" fill="#17120f" stroke="#ff5a1f" stroke-width="2.4"/></svg></i><b class="line">Border</b></div></div>
      <div class="clues">${CLUES.map(c => `<button type="button" data-c="${c[0]}"><span>${c[1]}</span><b>?</b></button>`).join('')}</div>
      <div class="look"><img alt=""><canvas width="360" height="200" role="img" aria-label="Blurry camera picture of the getaway car, side on" hidden></canvas><p class="stamp" hidden></p></div>
      <div class="acts"><button type="button" class="soft rule">Rule it out</button><button type="button" class="go acc">Accuse this car</button></div>
      <div class="line-up">${LINE.map((c, i) => `<button type="button" aria-label="Suspect ${i + 1}"><img alt="" src="${src(c)}"><b>${i + 1}</b></button>`).join('')}</div>`;
    const say = $('.say', root), look = $('.look img', root), cam = $('.look canvas', root), tiles = $$('.line-up button', root);
    function draw() {
      look.src = src(LINE[sel]); look.alt = 'Suspect ' + (sel + 1); $('.look', root).classList.toggle('gone', out.has(sel));
      tiles.forEach((t, i) => { t.className = (i === sel ? 'sel ' : '') + (out.has(i) ? 'out' : ''); t.setAttribute('aria-pressed', i === sel); });
      $('.car', root).style.left = (ROAD - left) / ROAD * 100 + '%';
      if (!over) { const r = $('.rule', root); r.textContent = out.has(sel) ? 'Bring it back' : 'Rule it out'; r.disabled = wrong.includes(sel); $('.acc', root).disabled = out.has(sel); }
    }
    const film = on => { cam.hidden = !on; if (on) $$('.acts button', root).forEach(b => { b.disabled = true; }); };
    tiles.forEach((t, i) => { t.onclick = () => { film(false); sel = i; draw(); }; });
    $('.rule', root).onclick = () => { if (out.has(sel)) out.delete(sel); else { out.add(sel); for (let k = 1; k < 9; k++) { const j = (sel + k) % 9; if (!out.has(j)) { sel = j; break; } } } draw(); };
    $$('.clues button', root).forEach((b, i) => { b.onclick = () => {
      if (over) return; const c = CLUES[i];
      if (asked.includes(i)) { if (!c[2]) film(true); return; } // the footage can be watched again
      asked.push(i); left--; b.className = 'open';
      if (c[2]) { $('b', b).textContent = c[2](LINE[THIEF]); say.textContent = `${c[1]}: ${c[2](LINE[THIEF])}. Rule out the cars that don’t fit.`; }
      else { $('b', b).textContent = 'Replay'; say.textContent = 'A traffic camera caught it side on. Tap a suspect to compare.'; footage(); }
      draw(); if (left <= 0) end(false); else if (!c[2]) film(true);
    }; });
    function footage() { const im = new Image(); im.onload = () => { const s = document.createElement('canvas'); s.width = 27; s.height = 15; s.getContext('2d').drawImage(im, 0, 0, 27, 15); const c = cam.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(s, 0, 0, 360, 200); }; im.src = src(CARS.p505s); }
    $('.acc', root).onclick = () => {
      if (sel === THIEF) return end(true);
      wrong.push(sel); out.add(sel); left = Math.max(0, left - 2); const was = sel + 1;
      say.textContent = `Suspect ${was} has an alibi. The real one just gained two stretches.`;
      if (left <= 0) end(false); draw();
    };
    function end(won) {
      over = true; film(false); sel = THIEF; out.clear(); LINE.forEach((_, i) => { if (i !== THIEF) out.add(i); }); draw(); $('.look', root).classList.remove('gone');
      const st = $('.stamp', root), T = LINE[THIEF]; st.hidden = false; st.textContent = won ? 'Got it' : 'Got away';
      say.textContent = won ? `It was the ${full(T)}. ${left} ${left === 1 ? 'stretch' : 'stretches'} of road to spare.` : `It was the ${full(T)}, and it’s over the border.`;
      tiles.forEach((t, i) => { t.insertAdjacentHTML('beforeend', `<em>${full(LINE[i])}</em>`); });
      $('.acts', root).innerHTML = '<button type="button" class="go res">Close the case</button>'; $('.clues', root).hidden = true;
      $('.res', root).onclick = () => endScreen(root, 'getaway', {
        title: won ? `Caught, with ${left} of ${ROAD} stretches left` : 'It crossed the border', score: won ? left + (left === 1 ? ' stretch to spare' : ' stretches to spare') : 'got away',
        hero: `<div class="wanted"><img alt="${full(T)}" src="${src(T)}"><p><b>${full(T)}</b>${T.country}, ${T.body.toLowerCase()}, ${T.year}</p></div>`,
        barsTitle: 'How far everyone let it get', bars: [6, 14, 27, 24, 13, 9, 7], me: won ? ROAD - left : 6, lo: 'caught at once', hi: 'got away',
        share: ['🟧'.repeat(ROAD - left) + '🚗' + '⬛'.repeat(left) + '🚧', `${asked.length} 🔎  ${wrong.length} ❌`], weekTitle: 'This week’s case file', past: ['K', '7', '✕', 'R', '2', 'M'], mark: won ? 'K' : '✕',
        hook: 'Each car you catch gives you one character of a number plate. You need all six to crack Sunday’s case.'
      });
    }
    draw();
  } };
}
