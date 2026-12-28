(() => {
  // The link remains a complete viewing page without dialog support.
  for (const panel of document.querySelectorAll('.issue-player')) {
    if (typeof panel.showModal !== 'function') continue;
    const player = panel.querySelector('video');
    let opener;
    for (const link of panel.closest('article').querySelectorAll('a[data-welcome]')) {
      link.addEventListener('click', event => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        opener = link;
        panel.showModal();
        event.preventDefault();
        player.play().catch(() => { /* Native controls remain available. */ });
      });
    }
    panel.addEventListener('close', () => {
      player.pause();
      opener?.focus({ preventScroll: true });
    });
  }

  const language = document.getElementById('language-menu');
  const languagePanel = document.getElementById('translatePanel');

  function closeLanguage(restoreFocus) {
    languagePanel.hidden = true;
    language.setAttribute('aria-expanded', 'false');
    if (restoreFocus) language.focus();
  }

  language.addEventListener('click', () => {
    if (!languagePanel.hidden) {
      closeLanguage(false);
      return;
    }
    languagePanel.hidden = false;
    language.setAttribute('aria-expanded', 'true');
    languagePanel.querySelector('button:not(:disabled), select, a')?.focus();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !languagePanel.hidden) closeLanguage(true);
  });
  document.addEventListener('click', event => {
    if (!languagePanel.hidden && !language.closest('aside').contains(event.target)) closeLanguage(false);
  });

  const embed = document.querySelector('.home-signup .ml-embedded');
  if (embed) import('./newsletter-confirmation.js?v=20261213b');
  const help = document.getElementById('home-confirmation');
  if (help && embed) {
    const note = document.createElement('p');
    note.className = 'signup-note';
    note.id = 'confirm-next-step';
    note.textContent = 'After signup, click the link in your confirmation email to start your subscription.';
    embed.after(note);
    help.querySelector('summary').textContent = 'No confirmation email?';
    help.querySelector('p').textContent = 'Look for Thai GL Weekly in Spam, Junk or Promotions. Still missing? Enter the same address above and submit the form again for a fresh link.';
  }

  function labelSignup() {
    const button = embed.querySelector('button[type="submit"].primary');
    const email = embed.querySelector('input[type="email"]');
    if (!button || !email) return false;
    if (button.textContent.trim() !== 'Join free') button.textContent = 'Join free';
    email.setAttribute('aria-label', 'Email address');
    if (help) {
      const again = document.createElement('button');
      again.type = 'button';
      again.textContent = 'Back to the email field';
      again.className = 'confirmation-retry';
      again.addEventListener('click', () => email.focus());
      help.querySelector('p').after(again);
      button.setAttribute('aria-describedby', 'confirm-next-step');
    }
    return true;
  }
  if (!labelSignup()) {
    const formObserver = new MutationObserver(() => {
      if (labelSignup()) formObserver.disconnect();
    });
    formObserver.observe(embed, { childList: true, subtree: true });
  }

  const mobileBar = document.getElementById('mobile-subscribe');
  const phone = matchMedia('(max-width: 620px)');
  const hero = document.getElementById('subscribe');
  let barDismissed = false;
  try { barDismissed = sessionStorage.getItem('tgw-home-subscribe-dismissed') === 'true'; } catch {}

  function syncSubscribeBar() {
    const pastHero = hero.getBoundingClientRect().bottom <= 0;
    const show = phone.matches && pastHero && !barDismissed && !hero.contains(document.activeElement);
    mobileBar.hidden = !show;
    document.documentElement.classList.toggle('has-mobile-subscribe', show);
  }

  mobileBar.querySelector('button').addEventListener('click', () => {
    barDismissed = true;
    try { sessionStorage.setItem('tgw-home-subscribe-dismissed', 'true'); } catch {}
    syncSubscribeBar();
    const visibleLink = [...document.querySelectorAll('main a, footer a')].find(link => {
      const rect = link.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight && rect.height > 0;
    });
    visibleLink?.focus({ preventScroll: true });
  });
  mobileBar.querySelector('a').addEventListener('click', () => {
    requestAnimationFrame(() => embed.querySelector('input[type="email"]')?.focus({ preventScroll: true }));
  });
  new IntersectionObserver(syncSubscribeBar).observe(hero);
  phone.addEventListener('change', syncSubscribeBar);
  hero.addEventListener('focusin', syncSubscribeBar);
  hero.addEventListener('focusout', () => requestAnimationFrame(syncSubscribeBar));
  syncSubscribeBar();

  const bangkokDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const bangkokTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const airings = JSON.parse(document.getElementById('homepage-airings').textContent);
  const cards = document.getElementById('tonight-cards');
  const status = document.getElementById('tonight-status');
  let shownDate;
  function renderTonight() {
    const now = new Date();
    const clock = document.getElementById('bangkok-clock');
    if (clock) {
      clock.dateTime = now.toISOString();
      clock.textContent = bangkokTime.format(now) + ' ICT';
    }
    const date = bangkokDay.format(now);
    if (shownDate === date) return;
    shownDate = date;
    const tonight = airings.filter(episode => bangkokDay.format(new Date(episode.airsAt)) === date)
      .sort((left, right) => Date.parse(left.airsAt) - Date.parse(right.airsAt)).slice(0, 3);
    cards.replaceChildren();
    status.textContent = tonight.length
      ? 'Source-confirmed airings in Bangkok time.'
      : 'No airings confirmed for tonight.';
    for (const episode of tonight) {
      const card = document.createElement('li');
      const title = document.createElement('strong');
      const detail = document.createElement('p');
      const source = document.createElement('a');
      title.textContent = episode.title;
      detail.textContent = `Episode ${episode.number} · ${bangkokTime.format(new Date(episode.airsAt))} ICT · ${episode.edition}`;
      source.href = episode.source;
      source.textContent = 'Official schedule source';
      card.append(title, detail, source);
      cards.append(card);
    }
  }
  renderTonight();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) renderTonight();
  });
  setInterval(renderTonight, 60_000);
})();
