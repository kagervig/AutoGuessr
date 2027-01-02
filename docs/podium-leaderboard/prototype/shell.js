// The bar above the prototype: phone size and the states to try. Not part of the design.
{
  const frame = $('#frame'), about = $('#about'), D = DESIGNS[0]; S.mode = MODES.some(m => m.id === location.hash.slice(1)) ? location.hash.slice(1) : 'hardcore';
  const DAILY = [['open', 'Not played'], ['waiting', 'Cards to choose'], ['done', 'Played']], STATES = [...D.states, ['calm', 'Calmer motion (Reduce Motion)']];
  const close = () => { const p = $('.aboutp'); if (p) p.remove(); about.setAttribute('aria-expanded', false); };
  about.onclick = () => { if ($('.aboutp')) return close(); const e = document.createElement('div'); e.className = 'aboutp'; e.innerHTML = `<fieldset><legend>Today’s daily</legend><p class="seg">${DAILY.map(([k, t]) => `<label><input type="radio" name="daily" id="daily-${k}" value="${k}" ${S.st.daily === k ? 'checked' : ''}><b>${t}</b></label>`).join('')}</p></fieldset><fieldset><legend>The board</legend>${STATES.map(([k, t]) => `<label><input type="checkbox" id="st-${k}" ${S.st[k] ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>`;
    e.onchange = v => { const t = v.target; if (t.type === 'radio') S.st.daily = t.value; else S.st[t.id.slice(3)] = t.checked; if (!boardModes().some(x => x.id === S.mode)) S.mode = 'all'; document.body.classList.toggle('calm', !!S.st.calm); draw('change'); }; $('.bar').append(e); about.setAttribute('aria-expanded', true); };
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.aboutp,#about')) close(); });
  $('#phone').onclick = e => e.currentTarget.setAttribute('aria-pressed', frame.classList.toggle('phone'));
  let w = 0, t; new ResizeObserver(() => { const n = stage.clientWidth; if (Math.abs(n - w) < 2) return; const first = !w; w = n; if (first) return; clearTimeout(t); t = setTimeout(() => draw('size'), 120); }).observe(stage);
  draw('open');
}
