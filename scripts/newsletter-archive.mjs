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
      <p class="newsletter-archive-date">Issue ${name.slice(6)} · <time datetime="${date}">${formatter.format(new Date(date))}</time></p>
      <h2><a href="/newsletter/${name}/">${title}</a></h2>
    </li>`);
}

const html = readFileSync(archive, 'utf8');
const archiveMain = /<main class="prose(?: newsletter-archive)?">[\s\S]*?<\/main>/;
if (!archiveMain.test(html) || !editions.length) throw new Error('Missing newsletter archive content');
const page = html.replace(archiveMain, `<main class="prose newsletter-archive">
  <h1>Newsletter Archive</h1>
  <p>Read past editions of Thai GL Weekly, free. Get the next Monday edition in your inbox.</p>
  <p><a href="/subscribe.html">Subscribe free</a></p>
  <ul class="newsletter-archive-list" aria-label="Past issues, newest first">
${editions.join('\n')}
  </ul>
</main>`);
if (page !== html) writeFileSync(archive, page);
console.log(`Newsletter archive lists ${editions.length} web editions`);
