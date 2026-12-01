// Apply the shared reading-page style after the page generators have emitted their content.
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const out = join(root, process.env.SITE_OUT || 'site');
const paths = new Map([
  ['subscribe.html', 'subscribe'],
  ['originals.html', 'originals'],
  ['next-watch.html', 'next-watch'],
  ['audience.html', 'info'],
  ['privacy.html', 'info'],
  ['terms.html', 'info'],
  ['corrections.html', 'info'],
  ['refund.html', 'info'],
  ['essays/index.html', 'essays'],
  ['newsletter/index.html', 'newsletter'],
]);

for (const [directory, kind] of [['essays', 'essay'], ['newsletter', 'issue'], ['shows', 'guide']]) {
  for (const entry of readdirSync(join(out, directory), { withFileTypes: true })) {
    if (!entry.isDirectory() || (kind === 'issue' && !/^issue-\d+$/.test(entry.name))) continue;
    const path = `${directory}/${entry.name}/index.html`;
    if (existsSync(join(out, path))) paths.set(path, kind);
  }
}

const navigation = [
  ['/', 'Home', 'home'],
  ['/tracker.html', 'Tracker', 'tracker'],
  ['/next-watch.html', 'Next Watch', 'next-watch'],
  ['/essays/', 'Essays', 'essays'],
  ['/newsletter/', 'Issues', 'newsletter'],
  ['/originals.html', 'Originals', 'originals'],
  ['/subscribe.html', 'Subscribe free', 'subscribe'],
];
function masthead(kind) {
  const current = { essay: 'essays', issue: 'newsletter' }[kind] || kind;
  const links = navigation.map(([href, label, section]) =>
    `<a href="${href}"${section === current ? ' aria-current="' + (kind === section ? 'page' : 'true') + '"' : ''}>${label}</a>`
  ).join('');
  return `<header class="editorial-masthead"><div class="editorial-masthead-inner">
    <a class="editorial-wordmark notranslate" translate="no" href="/" aria-label="Thai GL Weekly home">Thai<span>GL</span>Weekly</a>
    <nav aria-label="Explore Thai GL Weekly">${links}</nav>
  </div></header>`;
}

const legacyHeaders = {
  essays: /<header>\s*<a class="brand"[^>]*>[\s\S]*?<\/header>/i,
  essay: /<header>\s*<a class="brand"[^>]*>[\s\S]*?<\/header>/i,
  subscribe: /<header class="subscribe-header"[^>]*>[\s\S]*?<\/header>/i,
  originals: /<header>\s*<div class="shell">[\s\S]*?<\/header>/i,
  guide: /<header class="guide-nav"[^>]*>[\s\S]*?<\/header>/i,
};
const css = '<link rel="stylesheet" href="/css/editorial-pages.css?v=20261201">';
for (const [path, kind] of paths) {
  const name = join(out, path);
  let html = readFileSync(name, 'utf8');
  html = html.replaceAll(css + '\n', '');
  html = html.replace(/\n?<!-- EDITORIAL MASTHEAD START -->[\s\S]*?<!-- EDITORIAL MASTHEAD END -->\n?/g, '');
  html = html.replace(/<body\b[^>]*>/i, tag => {
    let clean = tag.replace(/\sdata-editorial="[^"]*"/, '');
    return clean.replace(/>$/, ` data-editorial="${kind}">`);
  });
  // These headers are navigation-only. Next Watch and information pages have
  // their own content headers, which remain inside the shared masthead.
  if (legacyHeaders[kind]) html = html.replace(legacyHeaders[kind], '').replace(/\n[ \t]+(?=\n\s*<main\b)/g, '\n');
  if (kind === 'info') {
    html = html.replace(/<nav class="header-nav">[\s\S]*?<\/nav>/, '');
    html = html.replace(/<h1>(<span class="tgw-wordmark">[\s\S]*?<\/span>)<\/h1>/, '<div>$1</div>');
  }
  html = html.replace('</head>', css + '\n</head>');
  const shell = '<!-- EDITORIAL MASTHEAD START -->\n' + masthead(kind) + '\n<!-- EDITORIAL MASTHEAD END -->\n';
  if (kind === 'guide' && html.includes('<!-- TRANSLATION BAR END -->')) {
    html = html.replace(/<!-- TRANSLATION BAR START -->([\s\S]*?)<!-- TRANSLATION BAR END -->/, (_, bar) =>
      '<!-- TRANSLATION BAR START --><details class="editorial-language"><summary>Read in your language</summary>' +
      bar.replace(/^<details class="editorial-language"><summary>Read in your language<\/summary>([\s\S]*)<\/details>$/, '$1')
        .replace('<strong>Read in your language</strong>', '') + '</details><!-- TRANSLATION BAR END -->\n' + shell);
  } else if (kind === 'next-watch') {
    html = html.replace(/(<a class="skip"[^>]*>[^<]*<\/a>)/, skip => skip + '\n' + shell);
  } else {
    html = html.replace(/<body\b[^>]*>/i, body => body + '\n' + shell);
  }
  writeFileSync(name, html);
}

if (out !== root) copyFileSync(join(root, 'css/editorial-pages.css'), join(out, 'css/editorial-pages.css'));
console.log(`Shared editorial navigation and typography applied to ${paths.size} pages`);
