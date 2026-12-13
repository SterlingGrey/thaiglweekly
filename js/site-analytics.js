// A local build or a file opened for review must never count as a reader.
(() => {
  if (location.origin !== 'https://thaiglweekly.com') return;
  const token = document.currentScript?.dataset.siteToken;
  if (!/^[a-f0-9]{32}$/i.test(token || '')) return;
  const src = 'https://static.cloudflareinsights.com/beacon.min.js';
  if (document.querySelector('script[src="' + src + '"]')) return;
  const beacon = document.createElement('script');
  beacon.src = src;
  beacon.dataset.cfBeacon = JSON.stringify({ token });
  document.head.appendChild(beacon);
})();
