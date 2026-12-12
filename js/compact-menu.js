// One copy of the section links for both layouts. Without JS the full menu still works.
(() => {
  const nav = document.querySelector('nav[data-site-navigation]');
  if (!nav) return;

  const narrow = matchMedia('screen and (max-width: 960px)');
  const original = [...nav.childNodes];
  const links = [...nav.querySelectorAll('a')];
  const row = document.createElement('div');
  row.className = 'tgw-bar';
  row.innerHTML = `<a class="tgw-title notranslate" translate="no" href="/" aria-label="Thai GL Weekly home">Thai<span>GL</span>Weekly</a>
    <button type="button" aria-expanded="false" aria-controls="weekly-sections">
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" aria-hidden="true">
        <path d="M2 4h16M2 10h16M2 16h16"/><path d="M3 3l14 14M3 17L17 3"/>
      </svg>
      <span>Menu</span><span>Close</span>
    </button>`;
  const button = row.querySelector('button');
  // Keep the existing translation controls, handlers and consent on the same row.
  const language = document.querySelector('body > details.editorial-language, .utility aside.translate');
  const origin = document.createComment('reading language');
  const languageToggle = language?.querySelector('summary, #language-menu');
  if (languageToggle) {
    language.before(origin);
    languageToggle.setAttribute('aria-label', 'Read in your language');
    languageToggle.insertAdjacentHTML('afterbegin', `<svg class="weekly-globe" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18"/></svg>`);
  }
  const panel = document.createElement('div');
  panel.id = 'weekly-sections';
  function show(open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }
  function layout() {
    const active = document.activeElement;
    show(false);
    if (narrow.matches) {
      // Preserve the original navigation nodes and exact destinations on resize.
      if (languageToggle) button.before(language);
      panel.replaceChildren(...original);
      nav.replaceChildren(row, panel);
      nav.setAttribute('data-compact', '');
      if (links.includes(active)) button.focus({preventScroll: true});
    } else if (nav.hasAttribute('data-compact')) {
      if (languageToggle) origin.after(language);
      nav.removeAttribute('data-compact');
      nav.replaceChildren(...original);
      if (active === button || active === row.firstElementChild) links[0]?.focus({preventScroll: true});
      else if (links.includes(active)) active.focus({preventScroll: true});
    }
  }
  layout();
  narrow.addEventListener('change', layout);
  button.addEventListener('click', () => show(panel.hidden));
  function closeLanguage(e) {
    if (language?.open && !language.contains(e.target)) language.open = false;
  }
  document.addEventListener('keydown', e => {
    if (!narrow.matches) return;
    if (e.key === 'Escape' && language?.open) {
      language.open = false;
      languageToggle.focus();
    }
    if (e.key === 'Escape' && !panel.hidden) {
      show(false);
      button.focus();
    }
  });
  document.addEventListener('click', e => {
    if (!narrow.matches) return;
    closeLanguage(e);
    if (!panel.hidden && !button.contains(e.target)) show(false);
  });
  document.addEventListener('focusin', e => {
    if (!narrow.matches) return;
    closeLanguage(e);
    if (!panel.hidden && !panel.contains(e.target) && !button.contains(e.target)) show(false);
  });
  // A reader may already have opened the menu while a slow video loads.
  window.addEventListener('pageshow', e => { if (e.persisted) show(false); });
})();
