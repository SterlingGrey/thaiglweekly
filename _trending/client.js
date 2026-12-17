// Count deliberate opens of a show's sourced note once per page load.
(() => {
  const service = 'https://thaiglweekly-trending.se-1a1.workers.dev';
  const section = document.getElementById('this-week-section');
  if (!section || location.origin !== 'https://thaiglweekly.com' || window.top !== window.self) return;
  const options = { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' };
  const opened = new Set();
  document.addEventListener('click', event => {
    if (!event.isTrusted || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
    const button = event.target.closest('button');
    const card = button?.closest('article.tracker-card[id^="card-"]');
    if (!card || !button.getAttribute('onclick')?.startsWith('toggleSingleCardNote(')) return;
    const id = card.id.slice(5);
    if (state.expandAllNotes || state.openCardNotes[id] || opened.has(id)) return;
    if (!CATALOG_SERIES.some(show => show.id === id)) return;
    opened.add(id);
    fetch(service + '/open', { ...options, method: 'POST', body: id, keepalive: true }).catch(() => {});
  }, true);

  async function displayTrending() {
    if (Date.now() < Date.parse('2027-01-01T00:00:00+07:00')) return;
    const response = await fetch(service + '/top', options);
    if (!response.ok) return;
    const ids = await response.json();
    if (!Array.isArray(ids) || ids.length !== 5 || new Set(ids).size !== 5) return;
    const shows = ids.map(id => CATALOG_SERIES.find(item => item.id === id));
    if (!shows.every(Boolean)) return;
    const block = document.createElement('details');
    block.className = 'mt-3 rounded-xl border border-white/15 p-3 text-sm';
    block.innerHTML = '<summary class="cursor-pointer font-semibold text-gold-400">Trending this week</summary>' +
      '<p class="mt-2 text-purple-200">Most opened show notes over the last seven full days, Bangkok time.</p>';
    const list = document.createElement('ol');
    list.className = 'list-decimal pl-5';
    for (const show of shows) {
      const row = document.createElement('li');
      const link = document.createElement('button');
      link.className = 'py-3 text-left text-gold-400 underline';
      link.innerHTML = show.title; // The catalog parser already applies escapeHTML to titles.
      link.onclick = () => viewMyTrackerShow(show.id);
      row.append(link);
      list.append(row);
    }
    block.append(list);
    section.append(block);
  }
  // The workspace loads its catalog asynchronously after the load event.
  const catalog = document.getElementById('catalog-shelves-container');
  if (!catalog) return;
  const ready = new MutationObserver(() => {
    if (!CATALOG_SERIES.length) return;
    ready.disconnect();
    displayTrending().catch(() => {});
  });
  if (CATALOG_SERIES.length) displayTrending().catch(() => {});
  else ready.observe(catalog, { childList: true });
})();
