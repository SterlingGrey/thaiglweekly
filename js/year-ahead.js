// Match the free Tracker's local list. Never replace progress, a reader's
// existing status, or an unreadable list. No save happens just by visiting.
(() => {
  const key = 'tgw-my-tracker';
  const buttons = document.querySelectorAll('[data-save]');
  const status = document.getElementById('save-status');
  let timeout;
  function announce(message) {
    status.textContent = message;
    clearTimeout(timeout);
    timeout = setTimeout(() => { status.textContent = ''; }, 4000);
  }
  function read() {
    const list = JSON.parse(localStorage.getItem(key) ?? '{}');
    if (!list || typeof list !== 'object' || Array.isArray(list)) throw Error('Invalid list');
    return list;
  }
  function refresh() {
    let list;
    try { list = read(); } catch { list = null; }
    for (const button of buttons) {
      const saved = list && Object.hasOwn(list, button.dataset.save);
      button.hidden = !list || saved;
      button.nextElementSibling.hidden = !saved;
    }
    if (!list) announce('My Tracker storage is unavailable in this browser. Open any title for details.');
  }
  for (const button of buttons) {
    button.addEventListener('click', () => {
      try {
        const list = read();
        const id = button.dataset.save;
        if (!Object.hasOwn(list, id)) {
          list[id] = 'Want to watch';
          localStorage.setItem(key, JSON.stringify(list));
        }
        refresh();
        button.nextElementSibling.focus({preventScroll:true});
        announce('Saved to My Tracker in this browser.');
      } catch { announce('Could not save in this browser. Please check site storage.'); }
    });
  }
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', refresh);
  refresh();
})();

// Render times only for events with an announced instant. Bangkok stays visible.
(() => {
  const format = new Intl.DateTimeFormat(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
  });
  for (const el of document.querySelectorAll('[data-instant]')) {
    const time = Date.parse(el.dataset.instant);
    if (Number.isFinite(time)) el.textContent = 'Your time · ' + format.format(time);
  }
  const form = document.querySelector('.finder');
  if (!form) return;
  const query = form.querySelector('#find');
  const filter = form.querySelector('#feature');
  const genre = form.querySelector('#genre');
  const count = document.querySelector('#results');
  const normalize = s => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu,'');
  const entries = [...document.querySelectorAll('.review')].map(el => ({
    el, text: normalize(['h3','.credits','.summary','.stage'].map(k=>el.querySelector(k).textContent).join(' ')),
  }));
  function update() {
    const terms = query.value.trim().split(/\s+/).map(normalize);
    let total = 0;
    for (const {el,text} of entries) {
      el.hidden = !terms.every(t => text.includes(t)) ||
        (filter.value && !el.dataset.features.split(' ').includes(filter.value)) ||
        (genre.value && el.dataset.kind !== genre.value);
      if (!el.hidden) total++;
    }
    for (const group of document.querySelectorAll('.shelf')) {
      group.hidden = !group.querySelector('.review:not([hidden])');
    }
    count.textContent = total ? total + ' of ' + entries.length + ' entries' : 'No matches. Try a shorter name or reset the filters.';
  }
  function reset() {
    query.value = filter.value = genre.value = '';
    update();
  }
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.querySelector('button').addEventListener('click', () => { reset(); query.focus(); });
  for (const link of document.querySelectorAll('.routes a,.jumps a,.discover a[href^="#"]')) {
    link.addEventListener('click', reset);
  }
  const index = document.getElementById('az');
  document.querySelector('a[href="#az"]').addEventListener('click', () => { index.open = true; });
  index.addEventListener('click', event => {
    if (event.target.closest('a')) { reset(); index.open = false; }
  });
  function reveal() {
    if (location.hash === '#az') index.open = true;
    const target = document.getElementById(location.hash.slice(1));
    if (target?.closest('[hidden]') && target.closest('.shelf')) {
      reset();
      target.scrollIntoView();
    }
  }
  window.addEventListener('hashchange', reveal);
  window.addEventListener('pageshow', () => { update(); reveal(); });
  form.hidden = false;
  update();
})();
