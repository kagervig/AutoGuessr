// Prototype plumbing: the game screen behind the popup, a pretend clock and the bar on top. Don't port this.
const THEMES = {
  daily: ['Daily Challenge', '#e5163a', '#8d0620', '#ffffff', 30], easy: ['Rookie', '#2fd05a', '#0a5a2a', '#04210d', 15], standard: ['Standard', '#2b62ff', '#0b1f7a', '#ffffff', 30],
  hardcore: ['Hardcore', '#8b3dff', '#1c0647', '#ffffff', 45], time_attack: ['Time Attack', '#ffc400', '#7a4a00', '#1c1200', 30], higher_lower: ['Higher or Lower', '#00d0c0', '#004a50', '#00282b', 15], battle: ['Card Battle (not in the game yet)', '#ff6b1a', '#6b1f00', '#1a0800', 0],
};
// Card Battle isn't built, so its rules are only here and in HANDOFF.md, not in mode-rules.ts.
MODE_RULES.battle = {
  steps: ['Pick a stat, then call higher or lower', 'Each stat works once a match', 'Win four of the five rounds'],
  points: [{ label: 'Win 4 of 5 rounds', value: 'you win' }, { label: 'First win of the day', value: '+1 card' }, { label: 'Lose', value: 'costs nothing' }],
  tip: 'Bring cards that are good at different things. You can’t play a stat twice.',
  reward: { title: 'Easy or Blind', text: 'Easy shows the rival’s photo. Blind hides it, but can win you a rare card.' },
};
const STATES = { first: 'Before a game, first time', again: 'Before a game, pack already opened', help: 'Opened with ? during a game', timeout: '? open when time runs out', hidden: 'Ticked “Don’t show this again”', slow: 'First car still loading' };
const SHOWN = { daily: ['twingo', ['Abarth 750 Zagato', 'Renault Twingo', 'Alfa Romeo 156', 'Ford Puma']], easy: ['a156', ['Alfa Romeo 156', 'Peugeot 505', 'Ford Puma', 'Toyota C-HR']], standard: ['p505'], hardcore: ['ranger'], time_attack: ['puma', ['Toyota C-HR', 'Ford Ranger', 'Ford Puma', 'Renault Twingo']], higher_lower: ['p404', ['Older', 'Older']], battle: ['ranger', ['Power', 'Top speed', '0 to 100', 'Weight']] };
const $ = (selector) => document.querySelector(selector);
const stage = $('#stage'), app = { mode: 'daily', state: 'first', isCalm: false, hidden: {}, popup: null, clock: null, left: 0 };
const pause = { timers: [], after(work, ms) { this.timers.push(setTimeout(work, ms)); }, clear() { this.timers.forEach(clearTimeout); this.timers = []; clearInterval(app.clock); app.clock = null; } };

function drawGame(isSealed) {
  const [name, color, deep, ink, seconds] = THEMES[app.mode], [photo, answers] = SHOWN[app.mode];
  stage.style.cssText = `--mode-color:${color};--mode-deep:${deep};--mode-ink:${ink}`;
  const body = isSealed
    ? '<div class="sealed"><img src="packs/daily.webp" alt=""><b>Tap to open today’s pack</b></div>'
    : `<div class="photo"><img src="photos/${photo}.webp" alt=""></div>${seconds ? `<div class="clock"><span><i></i></span><b>${app.left = seconds}</b></div>` : ''}<div class="answers">${(answers ?? ['Make', 'Model', 'Year', 'Lock it in']).map((answer) => `<span>${answer}</span>`).join('')}</div>`;
  stage.innerHTML = `<div class="game"><header><span>Home</span><b>${name.split(' (')[0]}</b><button type="button" class="help" aria-label="How ${name.split(' (')[0]} works">?</button></header>${body}</div>`;
  $('.help').onclick = () => openPopup(true);
  const sealed = $('.sealed');
  if (sealed) sealed.onclick = () => { drawGame(false); startClock(); };
}
function showClock() { const bar = $('.clock i'); if (!bar) return; $('.clock b').textContent = app.left; bar.style.transform = `scaleX(${app.left / THEMES[app.mode][4]})`; }
function startClock() {
  if (app.clock || !$('.clock')) return;
  app.clock = setInterval(() => { app.left--; showClock(); if (app.left > 0) return; clearInterval(app.clock); app.popup?.close(); say('Time’s up. The popup closed by itself, so the result shows.'); }, 1000);
}
function say(text) { $('.note')?.remove(); const note = document.createElement('p'); note.className = 'note'; note.setAttribute('role', 'status'); note.textContent = text; stage.append(note); pause.after(() => note.remove(), 5000); }
function openPopup(isReplay) {
  if (app.popup) return;
  const { mode } = app, game = $('.game');
  game.inert = true; game.classList.add('is-covered');
  app.popup = openRulePack({
    parent: stage, mode, name: THEMES[mode][0].split(' (')[0], rules: MODE_RULES[mode], isReplay, hasPack: mode !== 'daily', isCalm: app.isCalm, isHidden: !!app.hidden[mode],
    onHiddenChange: (isHidden) => { app.hidden[mode] = isHidden; },
    onClose: () => { app.popup = null; game.inert = false; game.classList.remove('is-covered'); $('.help').focus({ preventScroll: true }); if (!isReplay) { startClock(); say($('.sealed') ? 'Now the player opens today’s pack. No clock is running.' : 'The clock starts here. Tap ? to read the rules again.'); } },
  });
}
function drawState() {
  pause.clear(); app.popup = null;
  const { state, mode } = app, isBefore = state === 'first' || state === 'again' || state === 'slow';
  app.hidden[mode] = state === 'hidden';
  if (state === 'again') openedPacks.add(mode); else openedPacks.delete(mode);
  drawGame(mode === 'daily' && state !== 'help' && state !== 'timeout');
  if (state === 'slow') { const cover = document.createElement('div'); cover.className = 'cover'; cover.textContent = 'Starting…'; stage.append(cover); pause.after(() => { cover.remove(); openPopup(false); }, 1600); return; }
  if (isBefore) { if (mode === 'daily') pause.after(() => openPopup(false), 520); else openPopup(false); return; }
  startClock();
  if (state === 'timeout' && app.left) { app.left = 5; showClock(); }
  if (state === 'hidden') say('No popup, the game just starts. Tap ? and untick the box to bring it back.');
  else openPopup(true);
}
$('#mode').innerHTML = Object.entries(THEMES).map(([id, [name]]) => `<option value="${id}">${name}</option>`).join('');
$('#state').innerHTML = Object.entries(STATES).map(([id, text]) => `<option value="${id}">${text}</option>`).join('');
$('#mode').onchange = (event) => { app.mode = event.target.value; drawState(); };
$('#state').onchange = (event) => { app.state = event.target.value; drawState(); };
$('#calm').onclick = () => { app.isCalm = !app.isCalm; $('#calm').setAttribute('aria-pressed', app.isCalm); drawState(); };
$('#phone').onclick = () => { const isPhone = $('#frame').classList.toggle('phone'); $('#phone').setAttribute('aria-pressed', isPhone); };
