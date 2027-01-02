// Card of the Day: six guesses. Each one opens more of the photo and stamps every detail you got right.
{
  const CAR = CARS.a156, OPEN = [14, 9, 17, 2, 20, 7, 11, 22, 4, 13, 0, 18, 8, 5, 16, 21, 10, 3, 15, 23, 1, 12, 6, 19];
  const FIELDS = [['country', 'From', c => c.country], ['body', 'Shape', c => c.body], ['dec', 'Decade', c => decade(c.year)], ['make', 'Maker', c => c.make], ['model', 'Model', c => c.model]];
  GAMES.card = { start(root) {
    root.innerHTML = `<div class="holder"><article class="tcg"><header><b data-f="make">?</b><span>${DAY}</span></header>
        <div class="art"><img alt="Today’s car, mostly covered" src="${src(CAR)}"><div class="tiles">${OPEN.map(() => '<i></i>').join('')}</div></div>
        <h3 data-f="model">?</h3><dl><div><dt>From</dt><dd data-f="country">?</dd></div><div><dt>Shape</dt><dd data-f="body">?</dd></div><div><dt>Decade</dt><dd data-f="dec">?</dd></div></dl><i class="foil"></i></article></div>
      <div class="acts"><button type="button" class="go name">Guess 1 of 6</button></div><p class="say" role="status">Three squares to start. Each guess opens three more.</p><ol class="tries"></ol>`;
    const card = $('.tcg', root), tiles = $$('.tiles i', root), say = $('.say', root), list = $('.tries', root); const used = [], marks = [], have = new Set(); let open = 0;
    const show = n => { while (open < n && open < 24) tiles[OPEN[open++]].className = 'open'; }; show(3);
    function stamp(f) { if (have.has(f[0])) return; have.add(f[0]); const e = $(`[data-f="${f[0]}"]`, card); e.textContent = f[2](CAR); e.classList.add('hit'); }
    function guess(c) {
      used.push(full(c)); const y = +decade(c.year).slice(0, 4), z = +decade(CAR.year).slice(0, 4);
      const row = FIELDS.map(f => f[2](c) === f[2](CAR)); marks.push(row);
      const li = document.createElement('li');
      li.innerHTML = `<b>${full(c)}</b>` + FIELDS.slice(0, 4).map((f, i) => `<span class="${row[i] ? 'hit' : ''}">${f[2](c)}${f[0] === 'dec' && !row[i] ? (y < z ? ' ↑' : ' ↓') : ''}</span>`).join(''); list.prepend(li);
      FIELDS.forEach((f, i) => { if (row[i]) stamp(f); });
      if (row[4] && row[3]) return finish(true);
      if (used.length === 6) return finish(false);
      show(3 + used.length * 3); $('.name', root).textContent = `Guess ${used.length + 1} of 6`;
      const k = row.filter(Boolean).length; say.textContent = (k ? `${k} ${k > 1 ? 'details' : 'detail'} right.` : 'Nothing right yet.') + (row[2] ? '' : y < z ? ' It’s from a later decade.' : ' It’s from an earlier decade.');
    }
    function finish(won) {
      show(24); FIELDS.forEach(stamp); const n = used.length, foil = !won ? 'plain' : n <= 2 ? 'gold' : n <= 4 ? 'rainbow' : 'silver'; card.classList.add('done', foil);
      say.textContent = won ? `Got it in ${n}. That makes your copy a ${foil} foil. Drag the card to catch the light.` : `It’s the ${full(CAR)}. Your copy has no foil today.`;
      const move = e => { const b = card.getBoundingClientRect(); card.style.setProperty('--mx', Math.round((e.clientX - b.left) / b.width * 100) + '%'); card.style.setProperty('--my', Math.round((e.clientY - b.top) / b.height * 100) + '%'); }; card.onpointermove = move; card.onpointerdown = move;
      $('.acts', root).innerHTML = '<button type="button" class="go res">See your result</button>';
      $('.res', root).onclick = () => { const copy = card.outerHTML; endScreen(root, 'card', {
        title: won ? `Solved in ${n}, ${foil} foil` : 'No foil today', score: won ? n + '/6 ' + foil + ' foil' : 'X/6',
        hero: `<div class="holder small">${copy}</div>`,
        barsTitle: 'Guesses everyone needed', bars: [4, 13, 26, 29, 16, 8, 4], me: won ? n - 1 : 6, lo: '1 guess', hi: 'missed it',
        share: marks.map(r => r.map(x => x ? '🟨' : '🟦').join('')), weekTitle: 'This week’s set', past: ['3', '2', '5', '4', '3', '✕'], mark: won ? n : '✕',
        hook: 'The card is dated and stays in your collection. Seven in a row completes the week’s set.'
      }); $('.tcg', root).onpointermove = e => { const k = $('.tcg', root), b = k.getBoundingClientRect(); k.style.setProperty('--mx', Math.round((e.clientX - b.left) / b.width * 100) + '%'); }; };
    }
    $('.name', root).onclick = () => nameCar(root, used, guess);
  } };
}
