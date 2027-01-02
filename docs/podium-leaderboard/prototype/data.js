// Sample players and scores. Mode names, colours and rules are the game's own (app/lib/constants.ts and mode-theme.ts).
const MODES = [
  { id: 'all', name: 'Overall', short: 'Overall', c: '#fafafa', l: '#ffffff', d: '#85858f', ink: '#0a0a0b', unit: 'season points' },
  { id: 'daily', name: 'Daily Challenge', short: 'Daily', py: 52, c: '#e5163a', l: '#ff8a5c', d: '#8d0620', ink: '#ffffff', unit: 'points' },
  { id: 'easy', name: 'Rookie', short: 'Rookie', py: 84, c: '#2fd05a', l: '#c8ff4a', d: '#0a5a2a', ink: '#04210d', unit: 'points' },
  { id: 'standard', name: 'Standard', short: 'Standard', py: 42, c: '#2b62ff', l: '#5fe0ff', d: '#0b1f7a', ink: '#ffffff', unit: 'points' },
  { id: 'hardcore', name: 'Hardcore', short: 'Hardcore', py: 72, c: '#8b3dff', l: '#ff5af1', d: '#1c0647', ink: '#ffffff', unit: 'points' },
  { id: 'time_attack', name: 'Time Attack', short: 'Time', py: 55, c: '#ffc400', l: '#fff27a', d: '#7a4a00', ink: '#1c1200', unit: 'cars' },
  { id: 'higher_lower', name: 'Higher or Lower', short: 'Hi or Lo', py: 62, c: '#00d0c0', l: '#c8ff4a', d: '#004a50', ink: '#00282b', unit: 'in a row' },
  { id: 'battle', name: 'Card Battle', short: 'Battle', py: 50, c: '#ff6b1a', l: '#ffd21f', d: '#6b1f00', ink: '#1a0800', unit: 'wins in a row' }
];
const LIVE = ['daily', 'easy', 'standard', 'hardcore', 'time_attack', 'higher_lower'];
const PERIODS = [['day', 'Today'], ['week', 'This week'], ['all', 'All time']];
// Position points, as in a racing season: tenth place or better in a mode scores.
const SEASON = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const PLAYERS = [
  ['tailfin', 34, 'grand-prix-helmet', '#ff3d5a', 'coupe'], ['PopupLights', 41, 'mesh-rim', '#ffc400', 'coupe'], ['BrakeLate', 28, 'turbofan-rim', '#2b8cff', 'hatch'],
  ['nightgarage', 52, 'champion-helmet', '#9b5cff', 'sedan'], ['SundayDriver', 19, 'seventies-helmet', '#ff8a3d', 'classic'], ['hubcap_hank', 23, 'whitewall-rim', '#7fd6ff', 'pickup'],
  ['ThirdGear', 16, 'sport-wheel', '#2fd05a', 'hatch'], ['DieselDana', 25, 'truck-wheel', '#e8edf3', 'pickup'], ['oversteer', 31, 'rally-wheel', '#00d0c0', 'coupe'],
  ['RustBucket', 11, 'steel-rim', '#c96a3a', 'pickup'], ['choke_point', 14, 'deep-dish-rim', '#ff5cab', 'sedan'], ['Handbrake', 21, 'drag-helmet', '#c8ff4a', 'hatch'],
  ['gravelrat', 18, 'off-road-rim', '#ffd9a0', 'classic'], ['WagonWheel', 9, 'wire-rim', '#5f7dff', 'sedan'], ['lowbeam', 13, 'folding-key', '#ffe25c', 'hatch'],
  ['DoubleClutch', 20, 'eighties-wheel', '#ff6b5e', 'sedan'], ['TollRoad', 7, 'remote-key', '#b7c3d0', 'sedan'], ['ParcelShelf', 10, 'dice-key', '#62e0a1', 'hatch'],
  ['MJK', 0, null, '#a9a9b4', 'sedan'], ['ZED', 0, null, '#a9a9b4', 'hatch'], ['fluffydice', 12, 'classic-key', '#ff8fc7', 'classic'], ['You', 12, 'rally-helmet', '#ffffff', 'coupe']
].map(([name, level, av, col, car], i) => ({ id: i, name, level, av, col, car, you: name === 'You', guest: !level }));
const YOU = PLAYERS[PLAYERS.length - 1];
const rnd = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Best score, typical gap between places, and how many people played, for today, this week and all time.
const SHAPE = {
  daily: [[13180, 330, 412], [38460, 900, 1130], [13600, 150, 5240]], easy: [[7420, 190, 236], [7760, 120, 802], [7980, 60, 3910]],
  standard: [[14260, 480, 188], [15740, 390, 640], [16830, 260, 3105]], hardcore: [[17900, 900, 74], [22350, 850, 255], [29640, 1050, 1260]],
  time_attack: [[17, .55, 301], [20, .6, 950], [24, .6, 4480]], higher_lower: [[13, .6, 164], [19, .85, 590], [31, 1.35, 2870]], battle: [[5, .24, 96], [9, .45, 340], [16, .8, 1475]]
};
const WHEN = { day: ['Today'], week: ['Today', 'Tuesday', 'Monday'], all: ['Dec 29', 'Nov 21', 'Dec 6', 'Oct 17', 'Dec 18', 'Nov 3', 'Dec 27', 'Oct 30'] };
const num = n => n.toLocaleString('en-CA');
const cache = {};
/** The top players of a mode: rank (equal scores share one), score, and the words that go with it. */
function board(mode, period, blind) {
  const key = mode + period + (mode === 'battle' && blind ? 'b' : ''); if (cache[key]) return cache[key];
  const pi = PERIODS.findIndex(p => p[0] === period); let rows;
  if (mode === 'all') {
    rows = PLAYERS.map(p => { const at = {}; let v = 0; LIVE.forEach(m => { const r = board(m, period).rows.find(x => x.p === p); at[m] = r ? r.rank : 0; if (r) v += SEASON[r.rank - 1] || 0; }); return { p, v, at }; });
    rows.sort((a, b) => b.v - a.v || Math.min(...LIVE.map(m => a.at[m] || 99)) - Math.min(...LIVE.map(m => b.at[m] || 99))); rows = rows.filter(r => r.v || r.p.you);
  } else {
    const mi = MODES.findIndex(m => m.id === mode), r = rnd(mi * 97 + pi * 13 + (blind ? 5 : 0) + 4), [top, gap] = SHAPE[mode][pi], small = top < 100;
    const order = PLAYERS.map((p, i) => ({ p, k: i * .62 + r() * 15 + (p.guest ? 5 : 0) })); const mine = order.find(o => o.p.you); order.splice(order.indexOf(mine), 1); order.sort((a, b) => a.k - b.k);
    order.splice([6, 10, 8, 12, 7, 11, 5][(mi + pi * 2) % 7], 0, mine); let v = top - (blind ? 1 : 0);
    rows = order.map(({ p }, i) => { if (i) v -= small ? (r() < gap ? 1 : 0) + (i === 1 ? 1 : 0) : Math.round(gap * (.15 + r() * 1.5) / 10) * 10; return { p, v: Math.max(v, 1) }; });
    rows.forEach(x => { x.when = WHEN[period][Math.floor(r() * WHEN[period].length)]; x.right = Math.max(5, 10 - Math.floor((top - x.v) / (gap * 5.5))); });
  }
  rows.forEach((x, i) => { const same = i && rows[i - 1].v === x.v && mode !== 'all'; x.rank = same ? rows[i - 1].rank : i + 1; x.i = i; });
  rows.forEach((x, i) => { x.tie = rows.some((y, j) => j !== i && y.rank === x.rank); x.gap = rows[0].v - x.v; x.main = num(x.v); x.sub = sub(mode, period, x, blind); });
  const total = mode === 'all' ? [690, 2140, 7320][pi] : SHAPE[mode][pi][2];
  return cache[key] = { rows, total, you: rows.find(x => x.p.you) };
}
function sub(mode, period, x, blind) {
  if (mode === 'all') { const best = LIVE.filter(m => x.at[m]).sort((a, b) => x.at[a] - x.at[b])[0]; return `${nth(x.at[best])} in ${MODES.find(m => m.id === best).name}`; }
  if (mode === 'daily') return period === 'week' ? '3 dailies' : period === 'day' ? `${x.right} of 10 right` : x.when;
  if (mode === 'higher_lower') return num(50 * x.v * (x.v + 1)) + ' points';
  if (mode === 'battle') return blind ? 'Blind' : 'Easy';
  return x.when;
}
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
/** One line on what the mode's ranking counts. */
function counts(mode, period) {
  return { all: 'Top ten in a mode scores 25, 18, 15, 12, 10, 8, 6, 4, 2, 1.', daily: period === 'day' ? 'Same ten cars for everyone. Ties go to the faster player.' : period === 'week' ? 'Your dailies this week, added up.' : 'Your best single day.',
    easy: 'Your best game counts.', standard: 'Your best game counts.', hardcore: 'Your best game counts.', time_attack: 'Cars named in 30 seconds. Equal scores share a place.', higher_lower: 'Your longest run of right answers.', battle: 'Not in the game yet. Wins in a row is a suggestion.' }[mode];
}
