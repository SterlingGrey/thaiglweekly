(() => {
  const modal = document.querySelector('dialog');
  if (!modal?.showModal) return;
  const entries = [...document.querySelectorAll('.preview')];
  const title = modal.querySelector('#detail-name');
  const image = modal.querySelector('.large');
  const video = modal.querySelector('video');
  const pager = modal.querySelector('.pager');
  const info = modal.querySelector('#movie-info');
  let current = 0;

  function show(index) {
    current = (index + entries.length) % entries.length;
    const link = entries[current];
    title.textContent = link.querySelector('strong').textContent;
    image.src = link.href;
    image.alt = link.querySelector('img').alt;
    modal.querySelector('.counter').textContent = (current + 1) + ' / ' + entries.length;
  }

  function toggleMovie(on) {
    video.hidden = info.hidden = !on;
    pager.hidden = image.hidden = on;
  }
  function openHere(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    event.preventDefault();
    return true;
  }

  entries.forEach((entry, i) => entry.addEventListener('click', event => {
    if (!openHere(event)) return;
    toggleMovie(false);
    show(i);
    modal.showModal();
  }));
  const film = document.querySelector('.film');
  film.addEventListener('click', event => {
    if (!openHere(event)) return;
    toggleMovie(true);
    title.textContent = 'The Wallpaper Pack';
    modal.showModal();
    if (!video.src) video.src = film.href;
    video.play().catch(() => { /* Native controls remain available. */ });
  });
  modal.querySelector('.close').onclick = () => modal.close();
  modal.querySelector('.next').onclick = () => show(current + 1);
  modal.querySelector('.prev').onclick = () => show(current - 1);
  modal.addEventListener('keydown', event => {
    if (!video.hidden) return;
    if (event.key === 'ArrowRight') show(current + 1);
    if (event.key === 'ArrowLeft') show(current - 1);
  });
  let start;
  image.addEventListener('touchstart', e => { start = e.touches.length === 1 ? e.touches[0].clientX : null; }, {passive:true});
  image.addEventListener('touchend', e => {
    if (start == null) return;
    const dx = e.changedTouches[0].clientX - start;
    if (Math.abs(dx) > 48) show(current + (dx < 0 ? 1 : -1));
    start = null;
  });
  modal.addEventListener('click', event => {
    if (event.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) modal.close();
  });
  modal.addEventListener('close', () => {
    video.pause();
    if (video.src) video.currentTime = 0;
  });
})();
