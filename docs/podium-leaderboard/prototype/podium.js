// Podium cards: the leaderboard Kristian picked. Everything on screen comes from getBoard(), which answers in the shape the new API should.

/* ---- what the API sends ---- */
const boardModes = () => MODES.filter(m => (m.id !== 'battle' || S.st.battle) && (m.id !== 'higher_lower' || !S.st.hlOff));
/** GET /api/leaderboard?board=&period= */
function getBoard(id, period) {
  const { rows, total } = board(id, period, S.blind), st = S.st;
  const toEntry = x => ({ place: x.rank, isTied: x.tie, name: x.p.name, isYou: x.p.you, isGuest: x.p.guest, level: x.p.level, avatarId: x.p.av, hasRing: st.ring && x.p.id % 3 === 0 || st.ring && x.p.you, score: x.v, detail: x.sub, places: placesOf(x.p, period) });
  let list = rows.filter(x => !(x.p.you && (st.unranked || id === 'daily' && period === 'day' && st.daily === 'open'))).map(toEntry);
  if (st.first && list.some(e => e.isYou)) { const me = list.find(e => e.isYou), top = list[0]; list = [{ ...me, place: 1, isTied: false, score: top.score + (top.score < 100 ? 1 : 340) }, ...list.filter(e => e !== me).map((e, i) => ({ ...e, place: i + 2, isTied: false }))]; }
  if (st.few) list = list.filter(e => e.isYou).concat(list.filter(e => !e.isYou)).slice(0, 2).map((e, i) => ({ ...e, place: i + 1, isTied: false, score: list[i].score }));
  if (st.empty) list = [];
  const i = list.findIndex(e => e.isYou), you = i < 0 ? null : { ...list[i], toPass: null };
  if (you) { const up = list.slice(0, i).reverse().find(e => e.score > you.score); if (up) you.toPass = { name: up.name, gap: up.score - you.score }; }
  return { total: st.few || st.empty ? list.length : total, entries: list.slice(0, 20), you };
}
function placesOf(p, period) { return Object.fromEntries(LIVE.map(id => { const r = board(id, period).rows.find(x => x.p === p); return [id, r ? r.rank : null]; })); }

/* ---- small parts ---- */
/** An avatar with room around it for a member's ring, so the ring never moves anything. */
const avatar = (e, cls = '') => `<span class="av ${e.hasRing ? 'member' : ''} ${cls}">${pin({ av: e.avatarId, name: e.name })}</span>`;
const placeText = e => (e.isTied ? '=' : '') + e.place;
const units = { all: 'season points', time_attack: 'cars', higher_lower: 'in a row', battle: 'wins in a row' }, unitOf = id => units[id] || 'points';
const amount = (n, id) => id === 'time_attack' ? `${n} car${n === 1 ? '' : 's'}` : id === 'higher_lower' || id === 'battle' ? `${n}` : `${num(n)} point${n === 1 ? '' : 's'}`;
/** A player as a trading card, sized by --cw. */
function playerCard(e, id, cls = '') {
  const tier = ['', 'holo', 'silver', 'bronze'][e.place] || '', m = modeOf(id);
  return `<span class="pc ${tier} ${cls} ${e.isYou ? 'me' : ''}"><span class="in" style="--c:${id === 'all' ? '#24242a' : m.c};--k:${id === 'all' ? '#fff' : m.ink}"><span class="pt"><b>${placeText(e)}</b><em>${e.isGuest ? 'Guest' : `Level ${e.level}`}</em></span><span class="ph"><img src="art/${id === 'all' ? 'overall' : id}.webp" alt=""><span class="veil"></span>${avatar(e)}</span><b class="pn" style="font-size:${fit(e.name, 8.3, 1.75, .5)}em">${e.name}</b><span class="pf"><b>${num(e.score)}</b><small>${id === 'all' ? 'points' : unitOf(id)}</small></span></span></span>`;
}
const cardBack = e => `<span class="pc back"><b>${e.name}</b>${LIVE.filter(id => boardModes().some(m => m.id === id)).map(id => `<span style="--c:${modeOf(id).c}"><i></i><em>${modeOf(id).short}</em><b>${e.places[id] ? nth(e.places[id]) : '–'}</b></span>`).join('')}</span>`;
const sixPlaces = e => `<span class="six">${LIVE.filter(id => boardModes().some(m => m.id === id)).map(id => { const n = e.places[id]; return `<i style="--c:${modeOf(id).c};--k:${modeOf(id).ink}" class="${n && n < 11 ? 'on' : ''}">${n || '–'}</i>`; }).join('')}</span>`;
const entryRow = (e, id) => `<li class="${e.isYou ? 'you' : ''}"><b class="no">${placeText(e)}</b>${avatar(e)}<span class="who"><b>${e.name}</b>${id === 'all' ? sixPlaces(e) : `<small>${e.isGuest ? 'Guest' : `Level ${e.level}`}</small>`}</span><span class="pts"><b>${num(e.score)}</b><small>${id === 'all' ? 'points' : e.detail}</small></span></li>`;

/* ---- the play button: what it says, and which game it starts ---- */
const SPAN = { day: 'today', week: 'this week', all: 'yet' };
/** Returns { title, text, label, mode, isQuiet, countdown }. mode is the game to start, or 'cards' to choose cards. */
function getChallenge(id, period, { entries, you }) {
  const top = entries[0], name = modeOf(id).name, holder = top && `${top.name} ${id === 'all' ? 'leads' : 'holds the high score'}.`;
  const behind = you && you.toPass ? `You’re ${nth(you.place)}, ${amount(you.toPass.gap, id)} behind ${you.toPass.name}.` : '';
  if (id === 'all') return overallChallenge(top, you, behind);
  if (id === 'daily') return dailyChallenge(period, top, you, behind);
  if (!top) return { title: 'Set the high score', text: `Nobody has a ${name} score ${SPAN[period]}.`, label: `Play ${name}`, mode: id };
  const target = `Beat ${num(top.score)}${{ time_attack: ' cars', higher_lower: ' in a row', battle: ' wins' }[id] || ''}`;
  if (!you) return { title: target, text: `${holder} You’re not on the board ${SPAN[period]}.`, label: `Play ${name}`, mode: id };
  if (you.place === 1 && you.isTied) return { title: 'You share the high score', text: `One more ${{ time_attack: 'car', higher_lower: 'right answer', battle: 'win' }[id] || 'point'} makes it yours alone.`, label: 'Play again', mode: id };
  if (you.place === 1) return { title: 'You hold the high score', text: `${num(you.score)} ${unitOf(id)}. The only one left to beat is you.`, label: 'Beat your own score', mode: id };
  return { title: target, text: `${holder} ${behind}`, label: 'Play again', mode: id };
}
/** The bar at the bottom is narrow, so its button says it in two or three words. */
const shortLabel = (c, you, id) => c.mode === 'cards' ? 'Choose cards' : c.isQuiet ? 'Warm up' : id !== 'all' && id !== 'daily' && you ? 'Play again' : `Play ${c.mode === 'daily' ? 'daily' : modeOf(c.mode).short}`;
/** The daily gives one try a day, so once it's played there is nothing to play again until tomorrow. */
function dailyChallenge(period, top, you, behind) {
  if (S.st.daily === 'waiting') return { title: 'Your cards are waiting', text: `You’ve had today’s try. ${behind}`, label: 'Choose your cards', mode: 'cards' };
  if (S.st.daily === 'done') { const warm = ['easy', 'time_attack'].find(m => boardModes().some(x => x.id === m)); return { title: you && you.place === 1 ? 'You hold the high score' : 'You’ve had today’s try', text: behind || (you ? 'Come back tomorrow to defend it.' : 'Today’s try is over. Tomorrow has ten new cars.'), countdown: true, label: `Warm up in ${modeOf(warm).name}`, mode: warm, isQuiet: true }; }
  if (!top) return { title: 'Set the high score', text: `Nobody has played the daily ${SPAN[period]}. You get one try.`, label: 'Play today’s daily', mode: 'daily' };
  if (period === 'week') return { title: 'Add today’s score', text: `${top.isYou ? 'You lead' : `${top.name} leads`} with ${num(top.score)}. Each daily you play adds to your week.`, label: 'Play today’s daily', mode: 'daily' };
  return { title: `Beat ${num(top.score)}`, text: `${top.isYou ? 'That’s your own high score.' : `${top.name} holds the high score.`} You get one try, so make it count.`, label: 'Play today’s daily', mode: 'daily' };
}
/** Overall has no game of its own, so the button starts the mode where the player has the most to gain. */
function overallChallenge(top, you, behind) {
  const modes = boardModes().map(m => m.id).filter(id => LIVE.includes(id) && !(id === 'daily' && S.st.daily !== 'open'));
  if (!you) return { title: top ? `Beat ${top.score} points` : 'Start the season', text: 'A top ten place in any mode scores season points.', label: `Play ${modeOf(modes.includes('easy') ? 'easy' : modes[0]).name}`, mode: modes.includes('easy') ? 'easy' : modes[0] };
  const pick = modes.find(id => !you.places[id]) || [...modes].sort((a, b) => you.places[b] - you.places[a])[0], at = you.places[pick], name = modeOf(pick).name;
  const label = pick === 'daily' ? 'Play today’s daily' : `Play ${name}`;
  return { title: you.place === 1 ? 'You lead the season' : `Beat ${top.score} points`, text: `${behind} ${at ? `${name} is your lowest place, at ${nth(at)}.` : `You have no ${name} score.`}`.trim(), label, mode: pick };
}

/* ---- the screen ---- */
{
  const STORM = 'twingo-sup p504-holo chr-std a156-vin p404-sup ranger-holo p505-std puma-vin p505s-sup p504b-holo twingo-std p504-vin chr-sup a156-holo p404-std ranger-vin p505-sup puma-holo'.split(' ');
  const storm = (lanes, per) => `<div class="storm" aria-hidden="true"><div class="lanes">${Array.from({ length: lanes }, (_, i) => { const set = Array.from({ length: per }, (_, k) => `<i style="background-image:url(cards/${STORM[(i * 5 + k) % STORM.length]}.webp)"></i>`).join(''); return `<div class="lane"><div class="belt">${set}${set}</div></div>`; }).join('')}</div><div class="dusk"></div></div>`;
  const clock = () => { const s = Math.max(0, Math.floor((new Date(new Date().setUTCHours(24, 0, 0, 0)) - Date.now()) / 1000)); return [s / 3600, s / 60 % 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':'); };
  DESIGNS.push({ no: 2, name: 'Podium cards', cls: 'podium', start: 'hardcore', isPick: true,
    idea: 'The card storm from the homepage, with the top three as player trading cards. Pick a mode by its foil pack. Tap a card to turn it over and see that player’s place in every mode. The button dares you to beat the high score.',
    needs: 'Your own place, one row per player, season points and each podium player’s place in every mode. All of it comes from saved games, so there is no database change.',
    states: [['first', 'You hold the high score'], ['unranked', 'You have no score yet'], ['few', 'Only two players so far'], ['empty', 'Nobody has played'], ['loading', 'Still loading'], ['error', 'The board can’t load'], ['ring', 'Member rings (stand-in look)'], ['hlOff', 'Higher or Lower switched off'], ['battle', 'Card Battle in the game']],
    draw({ m, wide, W, why }) {
      const st = S.st, blank = st.loading || st.error, b = blank ? { entries: [], you: null, total: 0 } : getBoard(m.id, S.period), top = b.entries.slice(0, 3), you = b.you, c = blank ? null : getChallenge(m.id, S.period, b);
      const slot = i => { const e = top[i], n = `flip f${i + 1}`; if (blank) return `<span class="${n}"><span class="pc wait"></span></span>`; if (!e) return `<span class="${n}"><span class="pc open"><b>${nth(i + 1)}</b><small>Up for grabs</small></span></span>`;
        return `<button type="button" class="${n}" aria-label="${nth(e.place)}, ${e.name}, ${num(e.score)} ${unitOf(m.id)}. Show places in every mode" aria-pressed="false"><span class="both"><span class="fa">${playerCard(e, m.id)}</span><span class="fb">${cardBack(e)}</span></span></button>`; };
      const g = c && modeOf(c.mode), tint = m.id === 'all' && g ? ` style="--c:${g.c};--k:${g.ink};--d:${g.d}"` : ''; // on Overall the button takes the colour of the mode it starts
      const button = (cls, text) => `<button type="button" class="go ${cls} ${c.isQuiet ? 'quiet' : ''}" data-go="${c.mode}"${tint}>${text}</button>`;
      stage.innerHTML = `<section class="hero">${storm(wide ? 4 : 6, 6)}<div class="front"><div class="bar2">${home()}${periodBtns()}</div><h1 style="font-size:${fit(m.name, wide ? 900 : W - 32, wide ? 96 : 66, .47)}px">${m.name}</h1><p class="cap">${counts(m.id, S.period)}</p>${kindBtns()}
        <div class="fan">${[1, 0, 2].map(slot).join('')}</div>
        ${st.error ? '<div class="dare" role="alert"><h2>The board didn’t load</h2><p>Your scores are safe.</p><button type="button" class="go quiet" data-retry>Try again</button></div>' : c ? `<div class="dare"><h2>${c.title}</h2><p>${c.text}</p>${c.countdown ? `<p class="left">Next pack in <span role="timer">${clock()}</span></p>` : ''}${button('big', c.label)}</div>` : '<div class="dare" aria-busy="true"><p>Loading the board</p></div>'}</div></section>
        ${modeBtns('packs', x => `<img src="packs/${x.id === 'all' ? 'overall' : x.id}.webp" alt="" width="264" height="384"><span>${x.short}</span>`, boardModes())}
        ${st.loading ? `<ol class="rows">${'<li class="ghost"></li>'.repeat(5)}</ol>` : b.entries.length > 3 ? `<ol class="rows" start="4">${b.entries.slice(3).map(e => entryRow(e, m.id)).join('')}</ol>` : ''}${b.total ? `<p class="many">${num(b.total)} player${b.total === 1 ? '' : 's'} ${S.period === 'all' ? 'so far' : SPAN[S.period]}</p>` : ''}
        ${c && b.entries.length ? `<div class="stick off">${you ? `<b class="no">${placeText(you)}</b>${avatar(you)}<span class="who"><b>${you.name}</b><small>${num(you.score)} ${m.id === 'all' ? 'points' : unitOf(m.id)}</small></span>` : `<span class="who"><b>${c.title}</b></span>`}${button('', shortLabel(c, you, m.id))}</div>` : ''}`;
      $$('.flip', stage).forEach(f => { if (f.tagName === 'BUTTON') f.onclick = () => f.setAttribute('aria-pressed', f.classList.toggle('over')); });
      $$('[data-go]', stage).forEach(g => g.onclick = () => launch(g.dataset.go)); const r = $('[data-retry]', stage); if (r) r.onclick = () => { S.st.error = false; draw('change'); };
      if ((why === 'open' || why === 'change') && !blank) enter([$('.f1', stage), $('.f2', stage), $('.f3', stage)], [{ opacity: 0, transform: 'translateY(90px) scale(.7)' }, { opacity: 1 }], { duration: 520, step: 90 });
      // The bar with your place and the button comes in once the big button has scrolled away.
      const bar = $('.stick', stage), big = $('.go.big', stage), io = bar && big && window.IntersectionObserver && new IntersectionObserver(([x]) => bar.classList.toggle('off', x.isIntersecting || x.boundingClientRect.top > 0), { root: stage }); if (io) io.observe(big);
      const tick = c && c.countdown ? setInterval(() => { const t = $('.left span', stage); if (t) t.textContent = clock(); }, 1000) : 0;
      return { end() { if (io) io.disconnect(); clearInterval(tick); } };
    } });
  /** The game would start here. The mock-up floods the screen in the mode's colour, says which game, and comes back. */
  function launch(id) {
    const m = modeOf(id) || modeOf('daily'), e = document.createElement('div'); e.className = 'launch'; e.style.cssText = `--c:${m.c};--k:${m.ink}`; e.setAttribute('role', 'status');
    e.innerHTML = `<i></i><div><img src="packs/${m.id}.webp" alt=""><b>${id === 'cards' ? 'Choose your cards' : m.name}</b><p>${id === 'cards' ? 'The choosing screen opens here.' : 'The game starts here.'}</p><button type="button">Back to the leaderboard</button></div>`;
    $('#frame').append(e); const back = $('button', e); back.focus({ preventScroll: true }); back.onclick = () => { e.remove(); stage.focus({ preventScroll: true }); };
  }
}
