// Free Tracker help. No new storage or subscriptions. Each shortcut goes to a
// live control and leaves the decision to save, follow or change progress to the reader.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const opener = byId('tracker-guide-open');
  if (!opener || !window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;

  const drawings = {
    find: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10a3 3 0 0 1 3-3"/>',
    list: '<path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.5zM9 9h6m-3-3v6"/>',
    pair: '<path d="M12 20C8 17 2 13 2 8a5.3 5.3 0 0 1 10-2 5.3 5.3 0 0 1 10 2c0 5-6 9-10 12Z"/>',
    watch: '<rect x="2" y="4" width="20" height="14" rx="3"/><path d="m10 8 5 3-5 3zM8 21h8"/>',
    progress: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"/>',
    premium: '<path d="m2 6 5 4 5-7 5 7 5-4-3 11H5zM6 21h12"/>',
    arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
    back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  };
  const icon = name => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none">${drawings[name]}</svg>`;
  const topics = [
    {
      id: 'find', title: 'Find a show', hint: 'Search by title, actor or studio',
      example: '<span translate="no">LingOrm</span>' + icon('arrow') + '<span translate="no">The Secret of Us<br>Only You</span>',
      steps: [
        'Type a name in the search box. Try <b translate="no">LingOrm</b> to find shows starring the pair.',
        'Choose <b>See search results</b> to jump to matching shows across all years.',
        'Too many matches? Pick a studio. Too few? Use <b>Reset filters</b> to start fresh.',
      ],
      actions: [['search', 'Take me to search']],
    },
    {
      id: 'list', title: 'Make my watchlist', hint: 'Save shows and name your list',
      example: 'My Tracker' + icon('arrow') + 'Friday favorites',
      steps: [
        'Find a show in the catalog. Tap <b>Save to My Tracker</b> on its card. Your list opens automatically.',
        'Tap <b>Rename</b>, enter a name and tap <b>Save name</b>. Or keep “My Tracker”.',
        'Choose <b>Watching</b> when you start. Open <b>My Tracker</b> in this browser for upcoming episodes and updates to saved shows.',
      ],
      actions: [['save', 'Show me the save button'], ['list', 'Open My Tracker']],
    },
    {
      id: 'pair', title: 'Follow a pairing', hint: 'Find their other shows and new projects',
      example: icon('pair') + '<span translate="no">MilkLove</span>' + icon('arrow') + '<span translate="no">23.5<br>Whale Store XOXO</span>',
      steps: [
        'In <b>My Tracker</b>, open <b>Follow a pairing</b>. If you already follow someone, look for <b>Following</b>.',
        'Tap the heart beside a pairing. Their titles appear below. Open a title for dates and viewing links.',
        'New projects appear here as we add them. You choose which shows to save. Tap the heart again to unfollow.',
      ],
      actions: [['pairs', 'Show me the pairings']],
    },
    {
      id: 'watch', title: 'Find where to watch', hint: 'Platforms, uncut editions and access',
      example: icon('watch') + 'This Week' + icon('arrow') + 'Uncut only',
      steps: [
        'Open <b>Streaming platforms &amp; Thai broadcasters</b>. Tap a service name to filter the catalog. The arrow opens its website.',
        'In <b>This Week</b>, tap <b>Uncut only</b> for confirmed uncut links. Tap again for the full schedule.',
        'Check the access note before you watch. Availability varies by country, and some episodes require VIP access.',
      ],
      actions: [['platforms', 'Choose a platform'], ['uncut', 'Show me Uncut only']],
    },
    {
      id: 'progress', title: 'Track my episodes', hint: 'Mark progress and see local air times',
      example: '<span>Watched &nbsp; 3 / 8</span><span class="tg-meter"><i></i></span>',
      steps: [
        'Use <b>+</b> on a show’s card to count the next episode you’ve watched. Tap <b>−</b> to undo one.',
        'Watching again? Choose <b>Rewatching</b> in My Tracker to keep a separate count.',
        'Tap <b>ICT Time</b> to see your local time alongside Bangkok time in <b>This Week</b>. My Tracker also lists upcoming times for saved shows.',
      ],
      actions: [['progress', 'Find the episode buttons'], ['time', 'Show me the time switch']],
    },
    {
      id: 'premium', title: 'Free or Premium?', hint: 'What you can take across devices',
      example: '<span class="tg-devices"><svg width="82" height="35" viewBox="0 0 82 35" stroke="currentColor" fill="none" stroke-width="1.7" aria-hidden="true"><rect x="1" y="9" width="13" height="24" rx="2"/><rect x="20" y="2" width="23" height="31" rx="2"/><rect x="49" y="9" width="31" height="20" rx="2"/><path d="M46 33h36M6 29h3M30 29h3"/></svg></span>One watchlist',
      steps: [
        '<b>Free</b> lets you search, save shows, follow pairings and count episodes. Your choices stay in this browser.',
        '<b>Premium</b> keeps shows and episode progress in your account across devices. You also get a private calendar for Apple or Google Calendar.',
        'You can review which shows to copy. Your free list stays here.',
      ],
      actions: [['premium', 'See Premium details'], ['list', 'Open My Tracker']],
    },
  ];

  const dialog = document.createElement('dialog');
  dialog.id = 'tracker-guide';
  dialog.setAttribute('aria-labelledby', 'tg-title');
  // All markup is constant guide copy. Reader names and search terms are never inserted.
  dialog.innerHTML = `
    <div class="tg-top">
      <span class="tg-label">${opener.querySelector('svg').outerHTML} Tracker guide</span>
      <button type="button" class="tg-back" hidden>${icon('back')} All topics</button>
      <button type="button" class="tg-close" aria-label="Close guide">${icon('close')}</button>
    </div>
    <section id="tg-home">
      <h2 id="tg-title" tabindex="-1" autofocus>What would you like to do?</h2>
      <div class="tg-topics">${topics.map(t => `
        <button type="button" data-topic="${t.id}" aria-controls="tg-${t.id}">
          <span class="tg-symbol">${icon(t.id)}</span>
          <span><strong>${t.title}</strong><small>${t.hint}</small></span>
          ${icon('chevron')}
        </button>`).join('')}
      </div>
      <button type="button" class="tg-language" data-jump="language">${icon('globe')} Read in your language</button>
    </section>
    ${topics.map(t => `
      <section id="tg-${t.id}" hidden>
        <h2 tabindex="-1" id="tg-${t.id}-title">${t.title}</h2>
        <div class="tg-example" aria-hidden="true">${t.example}</div>
        <ol>${t.steps.map(step => `<li>${step}</li>`).join('')}</ol>
        <div class="tg-actions">${t.actions.map(([jump, label]) => jump === 'premium'
          ? `<a href="/join/">${label} ${icon('arrow')}</a>`
          : `<button type="button" data-jump="${jump}">${label} ${icon('arrow')}</button>`).join('')}
        </div>
      </section>`).join('')}
    <div class="tg-status" hidden>
      <p role="status"></p>
      <button type="button" data-jump="search" hidden>Go to search ${icon('arrow')}</button>
    </div>`;
  document.body.append(dialog);

  const home = byId('tg-home');
  const back = dialog.querySelector('.tg-back');
  const label = dialog.querySelector('.tg-label');
  const status = dialog.querySelector('.tg-status');
  const header = document.querySelector('#viewport-wrapper > header');
  const resume = document.createElement('button');
  resume.type = 'button';
  resume.id = 'tracker-guide-resume';
  resume.setAttribute('aria-haspopup', 'dialog');
  resume.setAttribute('aria-label', 'Back to Tracker guide');
  resume.innerHTML = icon('back') + ' Guide';
  let topicButton;

  function view(button) {
    const section = button ? byId(button.getAttribute('aria-controls')) : home;
    for (const panel of dialog.querySelectorAll('section')) panel.hidden = panel !== section;
    const heading = section.querySelector('h2');
    dialog.setAttribute('aria-labelledby', heading.id);
    back.hidden = !button;
    label.hidden = !!button;
    status.hidden = true;
    dialog.scrollTop = 0;
    if (dialog.open) {
      const next = button ? heading : topicButton || heading;
      next.focus({preventScroll:true});
      next.scrollIntoView({block:'nearest', behavior:'instant'});
    }
    topicButton = button;
  }

  function openGuide() {
    if (dialog.open) return;
    view(null);
    dialog.showModal();
    document.documentElement.classList.add('tg-open');
  }
  function dismiss() {
    dialog.close();
    document.documentElement.classList.remove('tg-open');
    if (location.hash === '#guide') history.replaceState(history.state, '', location.pathname + location.search);
  }
  function closeGuide() {
    dismiss();
    if (resume.isConnected) {
      opener.focus({preventScroll:true});
      resume.remove();
      reveal(opener);
    } else if (document.activeElement === document.body) {
      opener.focus({preventScroll:true});
    }
  }

  // Keep keyboard focus and the target clear of the sticky header on small screens.
  function reveal(target) {
    // Show the title or section heading with the control when there is room.
    const context = target.closest('article, #tracker-pairs, #this-week-section, .utility-drawer') || target;
    const above = target.getBoundingClientRect().top - context.getBoundingClientRect().top;
    const room = window.innerHeight - header.offsetHeight - target.offsetHeight - (window.innerWidth < 768 ? 106 : 48);
    const margin = target.style.scrollMarginTop;
    target.style.scrollMarginTop = (header.offsetHeight + 16 + Math.max(0, Math.min(above, room))) + 'px';
    target.focus({preventScroll:true});
    target.scrollIntoView({behavior:'instant', block:'start'});
    target.style.scrollMarginTop = margin;
    target.classList.add('tg-highlight');
    target.addEventListener('blur', () => target.classList.remove('tg-highlight'), {once:true});
  }
  function drawer(key) {
    if (byId('drawer-' + key).classList.contains('hidden')) toggleDrawer(key);
  }
  function explain(message, offerSearch = false) {
    status.hidden = false;
    status.querySelector('button').hidden = !offerSearch;
    status.querySelector('p').textContent = message;
    status.scrollIntoView({block:'nearest', behavior:'instant'});
  }
  function jump(key) {
    if (byId('uncut-only').disabled) {
      explain(byId('live-sync-text').querySelector('a')
        ? 'The catalog could not load. Close the guide for the classic Tracker link.'
        : 'The Tracker is still loading. Try again in a moment.');
      return;
    }
    let target;
    switch (key) {
      case 'search': target = byId('global-search'); break;
      case 'save': target = document.querySelector('[data-guide-save]'); break;
      case 'progress': target = document.querySelector('[data-guide-progress]'); break;
      case 'time': target = byId('toggle-tz-btn'); break;
      case 'uncut': target = byId('uncut-only'); break;
      case 'language':
        drawer('language');
        target = byId('translation-selector').querySelector('select') || byId('enable-translation');
        break;
      case 'platforms':
        drawer('platforms');
        target = document.querySelector('#streaming-platforms-list button');
        break;
      case 'list':
        drawer('tools-scope');
        target = document.querySelector('#my-tracker-panel [aria-label="Rename My Tracker"]');
        break;
      case 'pairs':
        drawer('tools-scope');
        if (byId('tracker-pairs')) {
          byId('tracker-pairs').open = true;
          target = byId('tracker-pairs').querySelector('[data-follow-pair]');
        }
        break;
    }
    if (!target || target.disabled) {
      explain(key === 'save' ? 'No unsaved shows in this view. Try another search or open My Tracker.'
        : key === 'progress' ? 'No released episodes in this view. Try a different show or reset your filters.'
        : 'This tool is unavailable. Try reloading the Tracker.', key === 'save' || key === 'progress');
      return;
    }
    dismiss();
    header.querySelector('nav').parentElement.append(resume);
    reveal(target);
  }

  dialog.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (control === back) view(null);
    else if (control?.hasAttribute('data-topic')) view(control);
    else if (control?.hasAttribute('data-jump')) jump(control.dataset.jump);
    else if (control?.classList.contains('tg-close')) closeGuide();
    else if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeGuide();
    }
  });
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeGuide(); });
  dialog.addEventListener('keydown', event => { if (event.key === '/') event.stopPropagation(); });
  opener.addEventListener('click', openGuide);
  resume.addEventListener('click', openGuide);
  opener.hidden = false;
  const linkedGuide = () => { if (location.hash === '#guide') openGuide(); };
  window.addEventListener('hashchange', linkedGuide);
  linkedGuide();
})();
