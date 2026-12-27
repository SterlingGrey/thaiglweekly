// Collect the editions that have a public web copy and archive metadata.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const directory = join(root, process.env.SITE_OUT || 'site', 'newsletter');
const archive = join(directory, 'index.html');
const formatter = new Intl.DateTimeFormat('en-GB', {
  year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
});
const editions = [];
for (const name of readdirSync(directory).sort().reverse()) {
  if (!/^issue-\d{3}$/.test(name)) continue;
  const file = join(directory, name, 'index.html');
  if (!existsSync(file)) continue;
  const html = readFileSync(file, 'utf8');
  const date = html.match(/<meta name="newsletter-archive-date" content="(\d{4}-\d{2}-\d{2})">/)?.[1];
  const title = html.match(/<meta name="newsletter-archive-title" content="([^"]+)">/)?.[1];
  if (!date && !title) continue;
  if (!date || !title || !Number.isFinite(Date.parse(date))) {
    throw new Error(`Invalid newsletter archive metadata in ${name}`);
  }
  editions.push(`    <li>
      <h2><a href="/newsletter/${name}/"><span class="issue-number">Issue ${name.slice(6)}</span><span class="issue-title">${title}</span></a></h2>
      <time datetime="${date}">${formatter.format(new Date(date))}</time>
    </li>`);
}

const html = readFileSync(archive, 'utf8');
const archiveMain = /<main class="prose(?: newsletter-archive)?">[\s\S]*?<\/main>/;
if (!archiveMain.test(html) || !editions.length) throw new Error('Missing newsletter archive content');
const page = html.replace(archiveMain, `<main class="prose newsletter-archive">
  <div class="library-heading">
    <div><p class="folio">From the Weekly</p>
      <h1>Newsletter archive</h1>
      <p>Read the free web editions, or join us on Mondays for the full letter.</p>
    </div>
    <a class="library-button" href="/subscribe.html">Subscribe free →</a>
  </div>
  <a href="/newsletter/2026-year-in-review/" class="special-issue">
    <div><span>Special edition &nbsp; / &nbsp; 2026</span>
      <h2>The Year in Thai GL</h2>
      <p>Thirty-nine titles, a tie for tenth and one yellow umbrella.</p>
      <strong>Read the feature →</strong>
    </div>
  </a>
  <div class="issue-tools">
    <h2>Past issues</h2>
    <div hidden id="issue-search">
      <input type="search" placeholder="Search by title, number or date" aria-label="Search issues by title, number or date" autocomplete="off">
      <output aria-live="polite"></output>
    </div>
  </div>
  <script src="/newsletter/find-issue.js" defer></script>
  <ul class="newsletter-archive-list" aria-label="Past issues, newest first">
${editions.join('\n')}
  </ul>
</main>`);
if (page !== html) writeFileSync(archive, page);
console.log(`Newsletter archive lists ${editions.length} web editions`);
