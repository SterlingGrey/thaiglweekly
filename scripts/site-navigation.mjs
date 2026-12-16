// Synchronize the public site menu after the individual pages have been built.
import { existsSync, readFileSync, readdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const out = join(root, process.env.SITE_OUT || 'site');
const links = [
  ['/', 'Home'],
  ['/#this-week', 'This Week'],
  ['/unspoken/#runaway', 'Runaway'],
  ['/unspoken/', 'UNSPOKEN Tour'],
  ['/#books', 'Books'],
  ['/shop/', 'Shop'],
  ['/tracker.html', 'The Tracker'],
  ['/next-watch.html', 'Next Watch'],
  ['/essays/', 'Essays'],
  ['/fact-vs-fiction/', 'Fact vs. Fiction'],
  ['/newsletter/', 'Issues'],
  ['/#hosts', 'Your Hosts'],
  ['/#footer', 'About'],
  ['/subscribe.html', 'Subscribe free'],
];

// These are reading and editorial routes. Tracker versions have their own
// navigation, with links and controls specific to browsing the catalog.
const rootPages = [
  'index.html', 'material-breach.html', 'audience.html', 'corrections.html', 'next-watch.html',
  'next-watch-join.html', 'one-in-a-hundred.html', 'originals.html',
  'privacy.html', 'refund.html', 'subscribe.html', 'terms-of-surrender-opening.html',
  'terms-of-surrender.html', 'terms.html', 'the-ledger-and-the-rose.html',
  'tide-and-shadow-echoes.html', 'tide-and-shadow.html', 'welcome.html',
];
const publicDirectories = [
  'essays', 'fact-vs-fiction', 'newsletter', 'originals', 'listen', 'shop', 'shows', 'unspoken',
];
const stylesheet = 'css/site-navigation.css';
const mobileAssets = '<link rel="stylesheet" href="/css/compact-menu.css">\n<script defer src="/js/compact-menu.js"></script>';
const styleTag = `<link rel="stylesheet" href="/${stylesheet}">`;
const sharedNav = /<nav\b[^>]* data-site-navigation(?:\s|>)[\s\S]*?<\/nav>/;
const originalNav = /<nav\b[^>]* (?:aria-label="Explore Thai GL Weekly"|aria-label="Thai GL Weekly"|aria-label="Preview navigation"|class="header-nav"|class="primary")[^>]*>[\s\S]*?<\/nav>/;
const bodyStart = /<body\b[^>]*>(?:\s*<a\b[^>]*(?:class="[^"]*\bskip(?:-link)?\b[^"]*"|href="#main-content")[^>]*>[\s\S]*?<\/a>)?/i;

function* htmlFiles(directory) {
  if (!existsSync(join(out, directory))) return;
  for (const entry of readdirSync(join(out, directory), { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) yield* htmlFiles(path);
    if (entry.isFile() && entry.name.endsWith('.html')) yield path;
  }
}

function renderNav(path, kind) {
  const route = '/' + path.replace(/(^|\/)index\.html$/, '$1');
  const anchors = links.map(([href, label]) => {
    const current = href === route ? ' aria-current="page"' : '';
    return `<a href="${href}"${current}>${label}</a>`;
  }).join('\n      ');
  const start = kind === 'home' ? '<nav class="primary"' :
    kind === 'editorial' ? '<nav' : '<nav class="site-navigation"';
  const items = kind === 'editorial' ? anchors : `<div class="${kind === 'home' ? 'wrap' : 'site-navigation-inner'}">
      ${anchors}
    </div>`;
  return `${start} aria-label="Site sections" data-site-navigation>
    ${items}
  </nav>`;
}

let count = 0;
for (const path of [...rootPages, ...publicDirectories.flatMap(directory => [...htmlFiles(directory)])]) {
  const filename = join(out, path);
  if (!existsSync(filename)) continue;
  const html = readFileSync(filename, 'utf8');
  const newsletterWelcome = /^newsletter\/issue-\d+\/welcome\/index\.html$/.test(path);
  if (!newsletterWelcome && /<meta\b[^>]*name="robots"[^>]*content="[^"]*\bnoindex\b/i.test(html)) continue;

  const kind = path === 'index.html' ? 'home' :
    html.includes('class="editorial-masthead"') ? 'editorial' : 'standalone';
  const nav = renderNav(path, kind);
  const existing = sharedNav.test(html) ? sharedNav : originalNav;
  let result;
  if (existing.test(html)) {
    result = html.replace(existing, nav);
  } else if (kind === 'standalone' && bodyStart.test(html)) {
    result = html.replace(bodyStart, start => start + '\n' + nav);
  } else if (kind === 'standalone' && newsletterWelcome && html.includes('</style>')) {
    // Some older welcome pages use HTML's optional head and body tags.
    result = html.replace('</style>', '</style>\n' + styleTag + '\n' + nav);
  } else {
    throw new Error(`Missing site navigation location in ${path}`);
  }

  if (kind === 'standalone' && !result.includes(styleTag)) {
    result = result.replace('</head>', styleTag + '\n</head>');
  }
  // Keep the web menu separate from the editorial styles and the release-specific
  // head/body boundary. Some older welcome pages omit head tags entirely.
  const anchor = ['<!-- EDITORIAL TRANSLATION START -->', '</head>', styleTag]
    .find(candidate => result.includes(candidate));
  if (anchor) {
    result = result.replace(mobileAssets + '\n', '');
    result = result.replace(anchor, mobileAssets + '\n' + anchor);
  }
  if (!result.includes(mobileAssets)) throw new Error('Missing menu assets in ' + path);
  if (result !== html) writeFileSync(filename, result);
  count += 1;
}

if (out !== root) {
  for (const asset of [stylesheet, 'css/compact-menu.css', 'js/compact-menu.js']) {
    copyFileSync(join(root, asset), join(out, asset));
  }
}
console.log(`Synchronized site navigation on ${count} pages`);
