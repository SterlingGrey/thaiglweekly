// Normalize the final HTML after the separate Tracker, newsletter, feature and book builds.
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBeaconToken } from './beacon-token.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const loader = 'js/site-analytics.js';
const script = /<script\b[^>]*\bsrc\s*=\s*["'](?:https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js|\/js\/site-analytics\.js)(?:\?[^"']*)?["'][^>]*>\s*<\/script>/gi;
const directories = ['essays', 'fact-vs-fiction', 'newsletter', 'originals', 'listen', 'shop', 'shows', 'unspoken'];
const rootPages = /^(?:index|audience|corrections|echoes|next-watch|material-breach|one-in-a-hundred|originals|out-of-office|privacy|refund|subscribe|terms(?:-of-surrender(?:-opening)?)?|the-ledger-and-the-rose|tide-and-shadow(?:-echoes)?|tracker(?:-classic|2)?|welcome)\.html$/;

export function normalize(html, path, token) {
  const clean = html.replace(script, '');
  // Public welcome films can be noindex. Exclude proofs and subscriber reading pages.
  const welcome = /^newsletter\/issue-\d+\/welcome\/index\.html$/.test(path);
  const noindex = /<meta\b(?=[^>]*name=["']robots["'])(?=[^>]*content=["'][^"']*\bnoindex\b)/i.test(clean);
  if (!token || (!welcome && noindex) || /(?:^|[\/-])(?:draft|private|preview|review|proof)(?:[.\/-]|$)/i.test(path)) return clean;
  const tag = '<script defer src="/' + loader + '" data-site-token="' + token + '"></script>';
  // Several early newsletter films omit the closing body or both closing tags.
  const end = clean.search(/<\/body\s*>/i);
  const index = end >= 0 ? end : clean.search(/<\/html\s*>/i);
  return index < 0 ? clean + tag : clean.slice(0, index) + tag + clean.slice(index);
}

function* paths(base) {
  for (const name of readdirSync(base)) if (rootPages.test(name)) yield name;
  for (const dir of directories) {
    if (!existsSync(join(base, dir))) continue;
    for (const rel of readdirSync(join(base, dir), { recursive: true })) {
      if (rel.endsWith('.html')) yield dir + '/' + rel;
    }
  }
}

export function updateAnalytics(base, check = false) {
  const token = readBeaconToken(join(root, 'data/cloudflare-beacon.txt'));
  const dest = join(base, loader);
  if (resolve(base) !== resolve(root) && !check) copyFileSync(join(root, loader), dest);
  if (!existsSync(dest)) throw Error('Missing ' + loader);
  const drift = [];
  let measured = 0;
  for (const path of paths(base)) {
    const file = join(base, path);
    const before = readFileSync(file, 'utf8');
    const after = normalize(before, path, token);
    if (after.includes('src="/' + loader + '"')) measured++;
    if (before !== after) {
      if (check) drift.push(path);
      else writeFileSync(file, after);
    }
  }
  if (drift.length) throw Error('Analytics markup differs on ' + drift.join(', '));
  return measured;
}

if (resolve(process.argv[1] || '.') === fileURLToPath(import.meta.url)) {
  console.log('Public pages with cookieless analytics:', updateAnalytics(
    join(root, process.env.SITE_OUT || 'site'), process.argv.includes('--check')));
}
