// Shared pieces: the cars, the name picker, the end screen and moving between ideas.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const GAMES = {}; // each game file adds GAMES.name = { start(root) { ...; return stop } }
const ORDER = ['barn', 'hammer', 'getaway', 'fork', 'card'];
const NAMES = { barn: 'Barn Find', hammer: 'Going, Going', getaway: 'The Getaway', fork: 'Fork in the Road', card: 'Card of the Day' };

// The photographed cars. year = when that model, in the shape shown, first went on sale.
const CARS = {
  p404: { make: 'Peugeot', model: '404 Pickup', country: 'France', body: 'Pickup', year: 1967, file: 'peugeot-404-pickup' },
  p504: { make: 'Peugeot', model: '504', country: 'France', body: 'Wagon', year: 1971, file: 'peugeot-504-taxi' },
  p505: { make: 'Peugeot', model: '505', country: 'France', body: 'Sedan', year: 1979, file: 'peugeot-505-34' },
  p505s: { make: 'Peugeot', model: '505', country: 'France', body: 'Sedan', year: 1979, file: 'peugeot-505' },
  twingo: { make: 'Renault', model: 'Twingo', country: 'France', body: 'Hatchback', year: 1993, file: 'twingo' },
  a156: { make: 'Alfa Romeo', model: '156', country: 'Italy', body: 'Sedan', year: 1997, file: 'alfa-156' },
  abarth: { make: 'Abarth', model: 'coupé', country: 'Italy', body: 'Coupe', year: 1959, file: 'abarth' },
  ranger: { make: 'Ford', model: 'Ranger', country: 'USA', body: 'Pickup', year: 2011, file: 'ford-ranger' },
  puma: { make: 'Ford', model: 'Puma', country: 'USA', body: 'SUV', year: 2019, file: 'ford-puma' },
  chr: { make: 'Toyota', model: 'C-HR', country: 'Japan', body: 'SUV', year: 2023, file: 'c-hr' }
};
const src = c => 'photos/' + c.file + '.jpg';
const full = c => c.make + ' ' + c.model;

// Names the type-ahead knows: make | model | country | body | first year.
const KNOWN = `Alfa Romeo|147|Italy|Hatchback|2000
Alfa Romeo|156|Italy|Sedan|1997
Alfa Romeo|159|Italy|Sedan|2005
Alfa Romeo|Spider|Italy|Convertible|1966
Audi|A4|Germany|Sedan|1994
Audi|TT|Germany|Coupe|1998
BMW|3 Series|Germany|Sedan|1975
BMW|X5|Germany|SUV|1999
BMW|Z3|Germany|Convertible|1995
Citroën|C3|France|Hatchback|2002
Citroën|DS|France|Sedan|1955
Dacia|Duster|Romania|SUV|2010
Datsun|240Z|Japan|Coupe|1969
Ferrari|F40|Italy|Coupe|1987
Ferrari|Testarossa|Italy|Coupe|1984
Fiat|Panda|Italy|Hatchback|1980
Fiat|Punto|Italy|Hatchback|1993
Ford|Fiesta|USA|Hatchback|1976
Ford|Focus|USA|Hatchback|1998
Ford|Mustang|USA|Coupe|1964
Ford|Puma|USA|SUV|2019
Ford|Ranger|USA|Pickup|2011
Honda|Civic|Japan|Hatchback|1972
Honda|NSX|Japan|Coupe|1990
Honda|S2000|Japan|Convertible|1999
Hyundai|i30|South Korea|Hatchback|2007
Jaguar|E-Type|UK|Coupe|1961
Jaguar|XJ|UK|Sedan|1968
Jeep|Wrangler|USA|SUV|1986
Kia|Sportage|South Korea|SUV|1993
Lamborghini|Countach|Italy|Coupe|1974
Lancia|Delta|Italy|Hatchback|1979
Land Rover|Defender|UK|SUV|1990
Lexus|LFA|Japan|Coupe|2010
Lotus|Elise|UK|Convertible|1996
Mazda|MX-5|Japan|Convertible|1989
Mazda|RX-7|Japan|Coupe|1978
Mercedes-Benz|190E|Germany|Sedan|1982
Mercedes-Benz|G-Class|Germany|SUV|1979
Mitsubishi|Lancer Evolution|Japan|Sedan|1992
Nissan|350Z|Japan|Coupe|2002
Nissan|Micra|Japan|Hatchback|1982
Opel|Corsa|Germany|Hatchback|1982
Peugeot|205|France|Hatchback|1983
Peugeot|206|France|Hatchback|1998
Peugeot|404 Pickup|France|Pickup|1967
Peugeot|405|France|Sedan|1987
Peugeot|504|France|Wagon|1971
Peugeot|505|France|Sedan|1979
Porsche|911|Germany|Coupe|1964
Porsche|944|Germany|Coupe|1982
Renault|5|France|Hatchback|1972
Renault|Clio|France|Hatchback|1990
Renault|Twingo|France|Hatchback|1993
SEAT|Ibiza|Spain|Hatchback|1984
Subaru|Impreza|Japan|Sedan|1992
Tesla|Model 3|USA|Sedan|2017
Toyota|C-HR|Japan|SUV|2023
Toyota|Corolla|Japan|Sedan|1966
Toyota|Land Cruiser|Japan|SUV|1951
Toyota|Supra|Japan|Coupe|1978
Volkswagen|Golf|Germany|Hatchback|1974
Volkswagen|Polo|Germany|Hatchback|1975
Volvo|240|Sweden|Sedan|1974
Volvo|850|Sweden|Sedan|1991`.split('\n').map(l => { const [make, model, country, body, year] = l.split('|'); return { make, model, country, body, year: +year }; });
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const decade = y => Math.floor(y / 10) * 10 + 's';
const WAIT = ms => new Promise(r => setTimeout(r, ms));
// Motion is what this page is for, so it plays even where the phone asks for less. Motion tuning has a calmer version.
const ASKS_LESS = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
let CALM = false; try { CALM = localStorage.getItem('ag-motion') === 'calm'; } catch (_) {} document.documentElement.classList.toggle('calm', CALM);

const today = new Date();
const DAY = today.toLocaleDateString('en-CA', { day: 'numeric', month: 'short' });
const WD = (today.getDay() + 6) % 7; // Monday first

// Same numbers for everyone: a tiny seeded random source, as a real daily would use the date.
function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// A sheet at the top of the screen, so a phone keyboard never covers the suggestions.
function nameCar(root, used, done) {
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `<div><label for="carname">Which car is it?</label><button class="x" type="button" aria-label="Close">✕</button></div>
    <input id="carname" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Maker or model"><ul></ul>`;
  root.append(sheet);
  const input = $('input', sheet), list = $('ul', sheet);
  const draw = () => {
    const q = plain(input.value).split(/\s+/).filter(Boolean);
    const hits = q.length ? KNOWN.filter(c => { const words = plain(full(c)).split(/[\s-]+/).concat(plain(full(c)).split(/\s+/)); return q.every(p => words.some(w => w.startsWith(p))); }) : [];
    list.innerHTML = '';
    if (!q.length) list.innerHTML = '<li class="tip">Start typing, like “peu” or “golf”. This mock-up knows ' + KNOWN.length + ' cars.</li>';
    else if (!hits.length) list.innerHTML = '<li class="tip">Not one of the ' + KNOWN.length + ' cars in this mock-up.</li>';
    hits.slice(0, 6).forEach(c => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.textContent = full(c); b.disabled = used.includes(full(c));
      b.onclick = () => { sheet.remove(); done(c); };
      li.append(b); list.append(li);
    });
  };
  input.oninput = draw; draw();
  input.onkeydown = e => { if (e.key === 'Enter') { const b = $('ul button:not(:disabled)', list.parentNode); if (b) b.click(); } if (e.key === 'Escape') sheet.remove(); };
  $('.x', sheet).onclick = () => sheet.remove();
  input.focus();
}

// The end of every day: your result, where it sits, a result to share, and why to come back.
function endScreen(root, g, o) {
  const top = Math.max(...o.bars);
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const share = ['AutoGuessr Daily: ' + NAMES[g], DAY + '  ' + o.score, ...o.share, 'autoguessr.vercel.app'].join('\n');
  const next = ORDER[(ORDER.indexOf(g) + 1) % ORDER.length];
  root.className = 'play end ' + g;
  root.innerHTML = `<h2>${o.title}</h2>${o.hero}
    <section class="field"><h3>${o.barsTitle}</h3><div class="bars">${o.bars.map((b, i) => `<i style="height:${Math.round(b / top * 100)}%"${i === o.me ? ' class="me"' : ''}></i>`).join('')}</div>
      <div class="ends"><span>${o.lo}</span><span>${o.hi}</span></div></section>
    <section class="share"><h3>Your result, with no spoilers</h3><pre>${share}</pre><button type="button" class="go copy">Copy result</button></section>
    <section class="week"><h3>${o.weekTitle}</h3><ol>${days.map((d, i) => `<li class="${i === WD ? 'now' : i < WD ? 'past' : 'todo'}"><b>${i === WD ? o.mark : i < WD ? o.past[i] : i === 6 ? '★' : ''}</b>${d}</li>`).join('')}</ol><p>${o.hook}</p></section>
    <p class="note">Other players’ scores and earlier days are made-up samples.</p>
    <nav><button type="button" class="go again">Play it again</button><a class="go" href="#${next}">Next idea: ${NAMES[next]}</a></nav>`;
  $('.again', root).onclick = () => openGame(g);
  $('.copy', root).onclick = e => {
    const b = e.currentTarget, say = t => { b.textContent = t; setTimeout(() => { b.textContent = 'Copy result'; }, 1800); };
    try { navigator.clipboard.writeText(share).then(() => say('Copied'), () => say('Copying is blocked here')); } catch (_) { say('Copying is blocked here'); }
  };
  root.parentNode.scrollTop = 0;
}

let halt = null;
function openGame(g) {
  if (halt) halt(); halt = null;
  const stage = $('#stage'), old = $('#play'), root = document.createElement('main');
  root.id = 'play'; root.className = 'play ' + g;
  old.replaceWith(root);
  document.body.className = 'playing'; stage.dataset.g = g; stage.className = ORDER.includes(g) ? '' : 'decks';
  $('#where').textContent = NAMES[g]; $('#when').textContent = DAY;
  stage.scrollTop = 0;
  halt = GAMES[g].start(root) || null;
}
// Links change the address too, so the phone's back button returns to the five ideas.
let homeScroll = 0, current = null;
function show(g) {
  g = GAMES[g] ? g : ''; if (g === current) return;
  if (!current) homeScroll = window.scrollY;
  current = g;
  if (g) return openGame(g);
  if (halt) halt(); halt = null;
  document.body.className = ''; $('#play').innerHTML = '';
  window.scrollTo(0, homeScroll);
}
const route = () => show(location.hash.slice(1));
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  e.preventDefault(); const g = a.getAttribute('href').slice(1); show(g);
  try { location.hash = g; } catch (_) {}
});
