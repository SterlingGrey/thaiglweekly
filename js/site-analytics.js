// A local build or a file opened for review must never count as a reader.
(() => {
  if (location.origin !== 'https://thaiglweekly.com') return;
  if (location.pathname === '/out-of-office.html' &&
      (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.top !== window.self)) return;
  const token = document.currentScript?.dataset.siteToken;
  if (!/^[a-f0-9]{32}$/i.test(token || '')) return;
  const src = 'https://static.cloudflareinsights.com/beacon.min.js';
  if (document.querySelector('script[src="' + src + '"]')) return;
  const beacon = document.createElement('script');
  beacon.src = src;
  beacon.dataset.cfBeacon = JSON.stringify({ token });
  document.head.appendChild(beacon);
})();

// Limited to public essays and profiles. The trial ends at midnight Eastern on Dec 20.
(() => {
  if (location.origin !== 'https://thaiglweekly.com' ||
      !/^\/(essays|fact-vs-fiction)\/[a-z0-9-]+\/(?:index\.html)?$/.test(location.pathname) ||
      Date.now() >= Date.parse('2026-12-20T05:00:00Z') ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1' ||
      window.top !== window.self || document.querySelector('script[src="/js/reading-pilot.js"]')) return;
  const pilot = document.createElement('script');
  pilot.src = '/js/reading-pilot.js';
  document.head.appendChild(pilot);
})();
