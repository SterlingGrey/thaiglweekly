// Use Eastern calendar days, including on weeks when the clocks change.
export function nextIssueDate(now = new Date()) {
  const et = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  });
  const parts = Object.fromEntries(et.formatToParts(now).map(p => [p.type, Number(p.value)]));
  const day = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  let offset = (8 - day.getUTCDay()) % 7;
  if (offset === 0 && parts.hour * 60 + parts.minute >= 390) offset = 7;
  day.setUTCDate(day.getUTCDate() + offset);
  return day;
}

function showDate() {
  const label = document.querySelector('[data-next-issue]');
  if (!label) return;
  const date = nextIssueDate();
  label.dateTime = date.toISOString().slice(0, 10);
  label.textContent = date.toLocaleDateString('en-US', {
    timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric',
  }).replace(/ (\d+)$/, '\u00a0$1');
}

// Only point to an edition listed in the public archive. Leave the archive
// link intact if the lookup fails, including when an edition is delayed.
export function publishedIssue(archive) {
  const list = archive.split('<ul class="newsletter-archive-list"')[1]?.split('</ul>')[0];
  return list?.match(/<a href="(\/newsletter\/issue-\d{3}\/)"/)?.[1];
}

async function linkCurrentIssue() {
  const link = document.querySelector('[data-current-issue], .gets a[href*="newsletter/issue-"]');
  if (!link) return;
  try {
    const response = await fetch('/newsletter/', { cache: 'no-cache' });
    if (!response.ok) return;
    const path = publishedIssue(await response.text());
    if (path) link.href = path;
  } catch { /* The default link also works offline with a cached archive. */ }
}

function watchForm(embed) {
  const panel = embed.closest('.home-signup, .signup, .signup-box');
  if (!panel) return;
  function update() {
    // MailerLite renders both rows before submission. Only its success callback
    // shows the second row and hides the form, even after a validation error.
    const form = embed.querySelector('.ml-form-embedBody');
    const success = embed.querySelector('.ml-form-successBody');
    if (!form || !success || getComputedStyle(form).display !== 'none' ||
        success.hidden || getComputedStyle(success).display === 'none') return;
    observer.disconnect();
    const status = document.createElement('div');
    status.className = 'newsletter-status';
    status.tabIndex = -1;
    status.setAttribute('role', 'group');
    status.setAttribute('aria-labelledby', 'inbox-title');
    status.setAttribute('aria-describedby', 'inbox-instructions');
    status.innerHTML = `<div class="inbox-step">
      <svg width="24" height="20" viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="1" y="2" width="22" height="16" rx="3"/><path d="m2 4 10 7L22 4"/></svg>
      One more step</div>
      <h2 id="inbox-title">Check your inbox</h2>
      <p id="inbox-instructions">Open the email from Thai GL Weekly and tap <strong>Confirm your email</strong>.</p>
      <video width="1280" height="720" controls muted playsinline preload="none"
        poster="/assets/signup/dao-confirm.jpg" aria-label="A thank-you from Dao, 17 seconds, captioned"></video>
      <details><summary>No confirmation email?</summary>
        <p>Give it a few minutes, then check Promotions, Spam or Junk. Still missing? <a href="mailto:hello@thaiglweekly.com?subject=Newsletter%20confirmation%20help">Ask us for help</a>.</p>
      </details>`;
    // No video download, poster request or playback before the provider accepts the form.
    const video = status.querySelector('video');
    video.muted = true;
    video.autoplay = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    video.addEventListener('error', () => video.remove(), { once: true });
    video.src = '/assets/signup/dao-confirm.mp4';
    (embed.closest('.embed') || embed).after(status);
    panel.setAttribute('data-check-inbox', '');
    if (panel.hasAttribute('aria-labelledby')) panel.setAttribute('aria-labelledby', 'inbox-title');
    if (panel.matches('.signup-box')) {
      const heading = document.getElementById('steps-title');
      if (heading) heading.textContent = 'Keep exploring';
    }
    status.focus({ preventScroll: true });
    status.scrollIntoView({ block: 'nearest' });
  }
  const observer = new MutationObserver(update);
  observer.observe(embed, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
  update();
}

if (typeof document !== 'undefined') {
  document.querySelectorAll('.ml-embedded[data-form]').forEach(watchForm);
  showDate();
  linkCurrentIssue();
  window.addEventListener('pageshow', event => {
    if (event.persisted) { showDate(); linkCurrentIssue(); }
  });
}
