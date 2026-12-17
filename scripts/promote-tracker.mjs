// Run after canonical rendering and validation. Keep the classic DOM as the data
// source and accessible fallback, then install the responsive workspace.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import '../js/next-watch-engine.js';
import {trackerExtrasData} from './tracker-extras-data.mjs';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const out=join(root,process.env.SITE_OUT||'site');mkdirSync(out,{recursive:true});
const canonical=readFileSync(join(out,'tracker.html'),'utf8');
if(!canonical.includes('data-series-id='))throw new Error('Canonical Tracker must be generated before promotion');
writeFileSync(join(out,'tracker-classic.html'),canonical);
let shell=readFileSync(join(root,'src/tracker-workspace.html'),'utf8');
// Seed both layouts from the generated source so the first paint is current too.
const stamps=[...canonical.matchAll(/<span class="(?:ok|hint)">([^<]+)<\/span>/g)].map(match=>match[1]);
if(stamps.length<2)throw new Error('Tracker update and schedule stamps missing');
shell=shell.replace(/(<span id="status-review-date">)[^<]+/, '$1'+stamps[0]);
shell=shell.replace(/(<span id="status-schedule-date"[^>]*>)[^<]+/, '$1'+stamps[1]);
shell=shell.replace(/(<span id="mobile-status-summary">)[^<]+/, '$1'+stamps.join(' · '));
for (const [id, expected] of [['status-review-date',stamps[0]],['status-schedule-date',stamps[1]],['mobile-status-summary',stamps.join(' · ')]]) {
  if (shell.match(new RegExp('<span id="' + id + '"[^>]*>([^<]+)'))?.[1] !== expected) {
    throw new Error('Missing or stale Tracker date on ' + id);
  }
}
const social=canonical.match(/<!-- SOCIAL PREVIEW START -->[\s\S]*?<!-- SOCIAL PREVIEW END -->/)?.[0];
if(social){
  shell=shell.replace(/<!-- SOCIAL PREVIEW START -->[\s\S]*?<!-- SOCIAL PREVIEW END -->/g,'').replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi,'');
  shell=shell.replace('</head>',social+'\n</head>');
}
const beacon=canonical.match(/<script defer src="https:\/\/static\.cloudflareinsights\.com[\s\S]*?<\/script>/)?.[0];
if(beacon&&!shell.includes('static.cloudflareinsights.com'))shell=shell.replace('</head>',beacon+'\n</head>');
// The responsive shell replaces the classic page; retain its opt-in translator.
const translationHead=canonical.match(/<!-- TRANSLATION HEAD START -->[\s\S]*?<!-- TRANSLATION HEAD END -->/)?.[0];
const translationScript=canonical.match(/<!-- TRANSLATION SCRIPT START -->[\s\S]*?<!-- TRANSLATION SCRIPT END -->/)?.[0];
if(!translationHead||!translationScript)throw new Error('Missing canonical translation integration');
shell=shell.replace(/<!-- TRANSLATION (?:HEAD|SCRIPT) START -->[\s\S]*?<!-- TRANSLATION (?:HEAD|SCRIPT) END -->/g,'');
shell=shell.replace('</head>',translationHead+'\n</head>').replace('</body>',translationScript+'\n</body>');
for(const id of ['enable-translation','translation-selector','translation-status','translation-names']) {
  if((shell.match(new RegExp('id="'+id+'"','g'))||[]).length!==1)throw new Error('Responsive Tracker translation control missing or duplicated: '+id);
}
// Build a small lookup from public catalog data. Reader choices stay in the browser.
const profiles = JSON.parse(readFileSync(join(root, 'data/next-watch-profiles.json'), 'utf8')).profiles;
const catalog = JSON.parse(readFileSync(join(root, 'data/series.json'), 'utf8'));
const series = catalog.series.map(show => ({ ...show, matchProfile: profiles[show.id] }));
const now = Date.parse(process.env.BUILD_NOW || new Date().toISOString());
const recap = {};
for (const show of series) {
  if (show.year !== 2026) continue;
  recap[show.id] = globalThis.NextWatch.rank(show, series, { now, withLinks: true })
    .slice(0, 12).map(match => [match.s.id, match.reasons[0]]);
}
const trendingClient = readFileSync(join(root, '_trending/client.js'), 'utf8');
const recapData = JSON.stringify(recap).replace(/</g, '\\u003c');
shell = shell.replace('</body>', () => trackerExtrasData(catalog) +
  '\n<script>window.tgwRecap2026=' + recapData + ';</script>' +
  '\n<script src="js/tracker-extras.js?v=recap-20261217"></script>\n' +
  '<script>' + trendingClient + '</script>\n</body>');
shell=shell.replace(/[ \t]+$/gm,'');
writeFileSync(join(out,'tracker.html'),shell);
writeFileSync(join(out,'tracker2.html'),shell);
const rollback=join(root,'tracker-rollback-20261104.html');
if(out!==root&&existsSync(rollback))writeFileSync(join(out,'tracker-rollback-20261104.html'),readFileSync(rollback));
console.log('Responsive Tracker installed; current canonical DOM at tracker-classic.html');
