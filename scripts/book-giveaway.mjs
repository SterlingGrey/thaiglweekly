// Sunday, December 20 includes the whole 11:59 PM minute in New York.
export const giveawayEnd = '2026-12-21T00:00:00-05:00';

const notice = `<!-- BOOK GIVEAWAY -->
<aside id="book-giveaway" aria-label="Book giveaway" hidden data-end="${giveawayEnd}" style="background:#10392f;color:#fff6e7;border-block:1px solid #c8a361;padding:11px 18px;text-align:center;text-wrap:pretty;font:15px/1.5 system-ui,sans-serif">
  <strong>Win signed paperbacks (US) or both ebooks (worldwide).</strong> Our free giveaway closes Sunday, December 20. 18+. <a href="https://gleam.io/VWBAk/terms-of-surrender-release-giveaway" style="color:#ffdc89;font-weight:700;white-space:nowrap;text-decoration:underline;text-underline-offset:3px;padding-block:10px">Enter here.</a>
</aside>
<script>
(() => {
  const banner = document.getElementById('book-giveaway');
  const end = Date.parse(banner.dataset.end);
  let timer;
  function sync() {
    clearTimeout(timer);
    const left = end - Date.now();
    if (left > 0) {
      banner.hidden = false;
      timer = setTimeout(sync, Math.min(left, 2147483647));
    } else {
      banner.remove();
      window.removeEventListener('pageshow', sync);
      document.removeEventListener('visibilitychange', sync);
    }
  }
  window.addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
})();
</script>
<!-- END BOOK GIVEAWAY -->`;

// Run after both the generated homepage and the standalone book page are assembled.
// The browser also enforces the deadline on cached pages and tabs left open.
export function withBookGiveaway(html, now = Date.now()) {
  const clean = html.replace(/\n?<!-- BOOK GIVEAWAY -->[\s\S]*?<!-- END BOOK GIVEAWAY -->\n?/g, '');
  if (now >= Date.parse(giveawayEnd)) return clean;
  const main = /<main\b[^>]*>/;
  if (!main.test(clean)) throw new Error('Book giveaway requires a main landmark');
  return clean.replace(main, tag => tag + '\n' + notice + '\n');
}
