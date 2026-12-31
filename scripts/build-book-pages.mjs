// Standalone Originals pages must travel with normal builds as well as Pages root builds.
// These are checked-in, source-reviewed reading pages; never load a manuscript from outside the repo.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { withBookGiveaway } from './book-giveaway.mjs';

const root = process.cwd();
const out = resolve(root, process.env.SITE_OUT || 'site');
const files = ['out-of-office.html', 'originals.html', 'the-ledger-and-the-rose.html', 'tide-and-shadow.html',
  'tide-and-shadow-echoes.html', 'echoes.html', 'terms-of-surrender.html', 'material-breach.html',
  'terms-of-surrender-opening.html', 'one-in-a-hundred.html',
  'book-pages.css', 'book-pages.js', 'css/originals.css', 'css/book-purchases.css',
  'css/newsletter-confirmation.css',
  'css/art-blocks.css', 'js/free-tracker-access.js'];
for (const file of [...files, 'originals', 'downloads', 'listen']) {
  const source = join(root, file), target = join(out, file);
  if (!existsSync(source)) throw new Error(`Missing book-page source: ${file}`);
  if (source === target) continue;
  mkdirSync(dirname(target), { recursive: true });
  cpSync(source, target, { recursive: true });
}
const builtAt = process.env.BUILD_NOW ? Date.parse(process.env.BUILD_NOW) : Date.now();
for (const name of ['index.html', 'terms-of-surrender.html']) {
  const file = join(out, name);
  const html = readFileSync(file, 'utf8');
  const updated = withBookGiveaway(html, builtAt);
  if (updated !== html) writeFileSync(file, updated);
}
// Publication checks catch preview banners and broken release-relative paths before a deploy.
for (const file of ['terms-of-surrender.html', 'terms-of-surrender-opening.html', 'one-in-a-hundred.html']) {
  const html = readFileSync(join(out, file), 'utf8');
  if (/PRIVATE DESIGN REVIEW|noindex,nofollow|127\.0\.0\.1|localhost/.test(html)) {
    throw new Error(`Private review marker in release candidate: ${file}`);
  }
  if (!html.includes('https://www.amazon.com/dp/B0HSSKMZW4') ||
      !html.includes('https://books.apple.com/us/book/terms-of-surrender/id6838766002')) {
    throw new Error(`Book Two buyer route missing: ${file}`);
  }
}
console.log('Originals pages, Book Two samples and downloads assembled');
