// The Rule Pack popup. This file and rule-pack.css are the design; layout and rules come from generated.js.
const TIMING = {
  packIn: 380,
  packShake: 460,
  packLeave: 420,
  deal: 420,
  dealStep: 70,
  aside: 230,
  tuck: 300,
  stepUp: 320,
  leave: 340,
};
const CALM_SPEED = 0.6;
const EASE_OUT = 'cubic-bezier(.2,.9,.3,1)';
const SWIPE_DISTANCE = 56;
const TAP_DISTANCE = 6;
const ASIDE_LAYER = 20;
const TOP_LAYER = 10;

/** Modes whose foil pack has already opened on this visit. Their cards deal straight away. */
const openedPacks = new Set();

const toTransform = ({ x, y, rotate, scale }) => `translate(${x}px,${y}px) rotate(${rotate}deg) scale(${scale})`;
/** Anton's plus and times signs are too small to read, so they're set in the text face. */
const toValue = (text) => text.replace(/[+×]/g, (sign) => `<s>${sign}</s>`);

function getCards(rules, mode) {
  const { steps, points, tip, reward } = rules;
  return [
    { title: 'How to play', body: `<ol>${steps.map((step, i) => `<li><b>${i + 1}</b><span>${step}</span></li>`).join('')}</ol>` },
    { title: 'Points', body: `<ul>${points.map(({ label, value }) => `<li><span>${label}</span><b>${toValue(value)}</b></li>`).join('')}</ul>` },
    { title: 'Tip', body: `<div class="rule-art"><img src="art/${mode}.webp" alt=""></div><p>${tip}</p>` },
    { title: reward.title, body: `<div class="rule-fan"><img src="cards/abarth.webp" alt=""><img src="cards/twingo.webp" alt=""><img src="cards/puma.webp" alt=""></div><p>${reward.text}</p>` },
  ];
}

/**
 * Opens the popup inside `parent`. `isReplay` is true when the ? opened it during a game.
 * `hasPack` is false where a foil pack is already on screen, as in the Daily.
 */
function openRulePack({ parent, mode, name, rules, isReplay, hasPack, isCalm, isHidden, onHiddenChange, onClose }) {
  const cards = getCards(rules, mode);
  const showsPack = hasPack && !isReplay && !openedPacks.has(mode);
  const root = document.createElement('div');
  root.className = 'rule-pack';
  root.dataset.mode = mode;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'rule-title');
  root.tabIndex = -1;
  root.innerHTML = `<h2 id="rule-title">${name}</h2>
    <div class="rule-table">${showsPack ? `<img class="rule-foil" src="packs/${mode}.webp" alt="">` : ''}
      ${cards.map(({ title, body }) => `<section class="rule-card" aria-label="${title}"><div><h3>${title}</h3>${body}</div></section>`).join('')}</div>
    <div class="rule-foot">
      <div class="rule-pager"><span class="rule-dots" aria-hidden="true">${cards.map(() => '<i></i>').join('')}</span><button type="button" class="rule-next">Next card <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7"/></svg></button></div>
      <button type="button" class="rule-play">${isReplay ? 'Back to the game' : 'Play'}</button>
      <button type="button" class="rule-hide" role="checkbox" aria-checked="${isHidden}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5 5L20 6"/></svg></i>Don’t show this again</button>
    </div>
    <p class="rule-live" aria-live="polite"></p>`;
  parent.append(root);

  const find = (selector) => root.querySelector(selector);
  const table = find('.rule-table');
  const foil = find('.rule-foil');
  const live = find('.rule-live');
  const elements = [...root.querySelectorAll('.rule-card')];
  const dots = [...root.querySelectorAll('.rule-dots i')];
  const timers = [];
  let order = elements.map((_, i) => i);
  let layout;
  let measured = '';
  let isDealt = false;
  let isClosing = false;
  let drag = null;

  const toMs = (name) => TIMING[name] * (isCalm ? CALM_SPEED : 1);
  const later = (work, ms) => timers.push(setTimeout(work, ms));

  /** Plays from wherever the element is now, so a quick second tap never makes a card jump. */
  function play(element, frames, ms, { delay = 0, easing = EASE_OUT } = {}) {
    const now = getComputedStyle(element).transform;
    element.getAnimations?.().forEach((animation) => animation.cancel());
    element.style.transform = frames[frames.length - 1].transform;
    return element.animate?.([{ transform: now }, ...frames], { duration: ms, delay, easing, fill: 'backwards' });
  }

  const getPose = (card) => layout.poses[layout.isSpread ? card : order.indexOf(card)];

  /** Returns false when nothing changed. The observer also calls once at the start, which mustn't cut the deal short. */
  function measure() {
    const size = `${table.clientWidth}x${table.clientHeight}`;
    if (size === measured) return false;
    measured = size;
    layout = getRuleCardLayout(table.clientWidth, table.clientHeight);
    root.style.setProperty('--card-width', `${layout.cardWidth}px`);
    root.style.setProperty('--card-height', `${layout.cardHeight}px`);
    root.classList.toggle('is-spread', layout.isSpread);
    return true;
  }

  function place() {
    elements.forEach((element, card) => {
      element.getAnimations?.().forEach((animation) => animation.cancel());
      element.style.transform = toTransform(getPose(card));
      setLayer(card);
    });
    showFront();
  }

  function setLayer(card) {
    elements[card].style.zIndex = TOP_LAYER - order.indexOf(card);
  }

  function showFront() {
    elements.forEach((element, card) => { element.inert = !layout.isSpread && card !== order[0]; });
    dots.forEach((dot, i) => dot.classList.toggle('is-on', i === order[0]));
  }

  function deal() {
    if (isDealt || isClosing) return;
    isDealt = true;
    root.classList.add('is-dealt');
    place();
    elements.forEach((element, card) => {
      const end = element.style.transform;
      const place = order.indexOf(card);
      element.style.transform = 'translate(0,24px) scale(.6)';
      play(element, [{ transform: end }], toMs('deal'), { delay: (elements.length - 1 - place) * toMs('dealStep') });
    });
  }

  function openFoil() {
    const shake = isCalm
      ? [{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }]
      : [0, -4, 4, -3, 0].map((turn, i) => ({ transform: `rotate(${turn}deg) scale(${1 + i * 0.015})` }));
    foil.animate?.([{ transform: 'scale(.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: toMs('packIn'), easing: EASE_OUT });
    foil.animate?.(shake, { duration: toMs('packShake'), delay: toMs('packIn') });
    later(() => {
      openedPacks.add(mode);
      // It shrinks away where it is, because nothing is allowed to leave the screen.
      foil.animate?.([{ transform: 'scale(1.06)', opacity: 1 }, { transform: 'scale(1.12)', opacity: 0 }], { duration: toMs('packLeave'), fill: 'forwards' });
      deal();
      later(() => foil.remove(), toMs('packLeave'));
    }, toMs('packIn') + toMs('packShake'));
  }

  function next(direction = -1) {
    if (!isDealt || layout.isSpread) return;
    const card = order[0];
    order = [...order.slice(1), card];
    const aside = toTransform(getAsidePose(layout, table.clientWidth, direction));
    elements[card].style.zIndex = ASIDE_LAYER;
    play(elements[card], [{ transform: aside, offset: 0.45 }, { transform: toTransform(getPose(card)) }], toMs('aside') + toMs('tuck'), { easing: 'ease-in-out' });
    later(() => setLayer(card), toMs('aside'));
    order.slice(0, -1).forEach((other) => {
      setLayer(other);
      play(elements[other], [{ transform: toTransform(getPose(other)) }], toMs('stepUp'), { delay: toMs('aside') / 2 });
    });
    showFront();
    live.textContent = `Card ${order[0] + 1} of ${cards.length}: ${cards[order[0]].title}`;
  }

  function endDrag() {
    if (!drag) return;
    const { distance } = drag;
    drag = null;
    if (Math.abs(distance) >= SWIPE_DISTANCE) next(Math.sign(distance));
    else if (Math.abs(distance) < TAP_DISTANCE) next();
    else play(elements[order[0]], [{ transform: toTransform(getPose(order[0])) }], toMs('stepUp'));
  }

  function close() {
    if (isClosing) return;
    isClosing = true;
    timers.forEach(clearTimeout);
    observer.disconnect();
    const target = parent.querySelector('.help')?.getBoundingClientRect();
    const box = root.getBoundingClientRect();
    if (target) root.style.transformOrigin = `${target.left + target.width / 2 - box.left}px ${target.top + target.height / 2 - box.top}px`;
    const animation = root.animate?.([{ transform: 'none', opacity: 1 }, { transform: isCalm ? 'none' : 'scale(.04)', opacity: 0 }], { duration: toMs('leave'), easing: 'ease-in', fill: 'forwards' });
    const finish = () => { root.remove(); onClose(); };
    if (animation) animation.onfinish = finish;
    else finish();
  }

  table.addEventListener('pointerdown', (event) => {
    if (!isDealt || layout.isSpread) return;
    drag = { startX: event.clientX, distance: 0 };
    table.setPointerCapture?.(event.pointerId);
  });
  table.addEventListener('pointermove', (event) => {
    if (!drag) return;
    drag.distance = event.clientX - drag.startX;
    const front = elements[order[0]];
    front.getAnimations?.().forEach((animation) => animation.cancel());
    front.style.transform = toTransform(getDragPose(layout, table.clientWidth, drag.distance));
  });
  table.addEventListener('pointerup', endDrag);
  table.addEventListener('pointercancel', endDrag);
  find('.rule-next').addEventListener('click', () => next());
  find('.rule-play').addEventListener('click', close);
  find('.rule-hide').addEventListener('click', (event) => {
    const isOn = event.currentTarget.getAttribute('aria-checked') !== 'true';
    event.currentTarget.setAttribute('aria-checked', isOn);
    onHiddenChange(isOn);
  });
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
    if (event.key === 'ArrowRight') next(1);
    if (event.key === 'ArrowLeft') next(-1);
  });

  const observer = new ResizeObserver(() => { if (measure() && isDealt) place(); });
  measure();
  observer.observe(table);
  root.focus({ preventScroll: true });
  if (showsPack) openFoil();
  else deal();
  return { close };
}
drawState();
