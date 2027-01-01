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
