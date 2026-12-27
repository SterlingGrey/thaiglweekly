// Filter the static archive in place. The full index and links work without JS.
(() => {
  const controls = document.getElementById('issue-search');
  if (!controls) return;
  const input = controls.querySelector('input');
  const output = controls.querySelector('output');
  const issues = Array.from(document.querySelectorAll('.newsletter-archive-list li'));
  const clean = value => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const titles = issues.map(row => clean(Array.from(row.querySelectorAll('.issue-number,.issue-title,time'),
    node => node.textContent).join(' ') + ' ' + row.querySelector('time').dateTime));
  function filter() {
    const query = clean(input.value).split(' ').filter(Boolean);
    let matches = 0;
    issues.forEach((row,i) => {
      row.hidden = !query.every(part => titles[i].includes(part));
      if (!row.hidden) matches++;
    });
    output.textContent = matches === 0 ? 'No matches' : matches + (matches === 1 ? ' issue' : ' issues');
  }
  controls.hidden = false;
  input.addEventListener('input',filter);
  window.addEventListener('pageshow',filter);
  filter();
})();
