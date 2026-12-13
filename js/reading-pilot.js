// Story-level counters only. No persistent state, identifiers, URL parameters or free text.
(() => {
  const end = Date.parse('2026-12-20T05:00:00Z');
  const enabled = () => Date.now() < end && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1';
  if (!enabled() || location.origin !== 'https://thaiglweekly.com' || window.top !== window.self ||
      document.querySelector('meta[name="robots"][content*="noindex" i]')) return;
  const articles = new Map([
    ['/essays/freen-on-her-own-terms/', 'freen'],
    ['/essays/becky-in-command-of-the-frame/', 'becky'],
    ['/essays/what-a-studio-owes-its-artists/', 'studio'],
    ['/essays/building-their-own-house/', 'house'],
    ['/essays/selling-the-ship/', 'ship'],
    ['/essays/when-the-love-is-real/', 'love'],
    ['/essays/how-to-love-thai-gl-without-overspending/', 'budget'],
    ['/essays/five-thai-gl-shows-to-start-with/', 'starter'],
    ['/fact-vs-fiction/lena-and-miu/', 'lena'],
    ['/fact-vs-fiction/lingorm/', 'lingorm'],
    ['/fact-vs-fiction/lookmhee-and-sonya/', 'lmsy'],
  ]);
  const code = articles.get(location.pathname.replace(/index\.html$/, ''));
  const article = document.querySelector('main article');
  if (!code || !article) return;
  const body = article.querySelector('.feature-body, .guide-body') || article;
  const paragraphs = [...body.querySelectorAll(':scope > p')];
  const notes = paragraphs.findIndex(p => /^(?:We asked (?:IDOL|Motio)|Dollar figures|Sources[: (])/.test(p.textContent.trim()));
  if (notes >= 0) paragraphs.length = notes;
  if (paragraphs.length < 3) return;

  // Observe positions in the prose, excluding headings, related links, credits and year lists.
  const n = paragraphs.length;
  const points = [0, 1, Math.ceil(n / 2) - 1, Math.ceil(3 * n / 4) - 1, n - 1];
  const visible = new Set();
  const seen = Array(10).fill(false);
  const pending = Array(10).fill(0);
  let total = 0, sent = 0, previous = performance.now(), suspended = false;
  const active = () => !suspended && document.visibilityState === 'visible';
  function mark(i) {
    if (!seen[i]) { seen[i] = true; pending[i] = 1; }
  }
  function flush() {
    const seconds = Math.floor(total / 1000) - sent;
    if (!enabled() || (!seconds && !pending.includes(1))) return;
    // Only one story code, an increment of foreground seconds and newly crossed thresholds.
    // No cookies, referrer, individual timestamps or raw scrolling coordinates.
    const message = [code, seconds, pending.join('')].join(':');
    sent += seconds;
    pending.fill(0);
    fetch('https://thaiglweekly-reading-counts.se-1a1.workers.dev/count', {
      method: 'POST', body: message, mode: 'cors', credentials: 'omit',
      referrerPolicy: 'no-referrer', redirect: 'error', keepalive: true,
    }).catch(() => {}); // Dropped reports are never queued or replayed.
  }
  function sample() {
    const now = performance.now();
    const delta = now - previous;
    previous = now;
    if (!enabled()) { stop(); return; }
    if (!active()) return;
    const start = !seen[0];
    mark(0);
    if (visible.size && delta > 0 && delta < 2500) total = Math.min(1800000, total + delta);
    points.forEach((i, j) => { if (visible.has(paragraphs[i])) mark(j + 1); });
    if (total >= 60000) { mark(6); if (seen[4]) mark(7); }
    if (total >= 120000) mark(8);
    if (total >= 300000) mark(9);
    if (start || total / 1000 - sent >= 30 || total >= 1800000) flush();
    if (total >= 1800000) stop();
  }
  const observer = new IntersectionObserver(entries => {
    sample();
    for (const e of entries) {
      if (e.isIntersecting && e.intersectionRatio >= .05) visible.add(e.target);
      else visible.delete(e.target);
    }
    sample();
  }, {threshold: [0, .05], rootMargin: '-5% 0px -5% 0px'});
  function pause() {
    suspended = true;
    previous = performance.now();
    flush();
  }
  function resume() { previous = performance.now(); suspended = false; sample(); }
  function change() { if (document.visibilityState === 'visible') resume(); else pause(); }
  function stop() {
    clearInterval(timer);
    observer.disconnect();
    document.removeEventListener('visibilitychange', change);
    window.removeEventListener('pagehide', pause);
    window.removeEventListener('pageshow', resume);
  }
  const timer = setInterval(sample, 1000);
  document.addEventListener('visibilitychange', change);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', resume);
  paragraphs.forEach(p => observer.observe(p));
  sample();
})();
