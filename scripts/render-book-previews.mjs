// Rebuild the committed PNGs from the same covers as the book landing pages.
// From the repo root, run CHROME=/path/to/chrome node scripts/render-book-previews.mjs
// The deployment build only needs the resulting files.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';

if (!process.env.CHROME) throw new Error('Set CHROME to the Chromium executable path');
const covers = [
  ['tide-and-shadow', 'assets/originals/tide-and-shadow-cover.jpg', '40%'],
  ['the-ledger-and-the-rose', 'assets/originals/ledger-and-the-rose/cover.webp', '67%'],
  ['terms-of-surrender', 'assets/originals/december-2026/terms-cover.png', '67%'],
  ['material-breach', 'assets/homepage/material-breach.webp', '63%'],
];
const temp = mkdtempSync(join(tmpdir(), 'book-cover-cards-'));
const dest = 'assets/social';
try {
 for (const [slug,art,align] of covers) {
  const src=pathToFileURL(resolve(art)).href;
  const html=join(temp,slug+'.html');
  writeFileSync(html,`<!doctype html><html><meta charset="utf-8"><style>
    body{margin:0;background:#07080a;display:grid;place-items:center;height:100vh;overflow:hidden}
    .scene{position:absolute;inset:-12px;background:center ${align}/cover url("${src}");filter:blur(4px)}
    .shade{position:absolute;inset:0;background:linear-gradient(0deg,rgba(4,4,7,.55),transparent 46%,rgba(3,3,5,.3)),linear-gradient(90deg,#08070a33,#05040955 17%,#05060a 48%,#05060a 52%,#05040955 83%,#08070a33)}
    img{position:relative;display:block;height:570px;width:auto;box-shadow:0 0 0 1px #e3cab45c,0 2px 6px #000b,0 10px 42px 8px #000d}
    </style><body><div class="scene"></div><div class="shade"></div><img src="${src}"></body></html>`);
  const target=resolve(dest,slug+'-v1.png');
  execFileSync(process.env.CHROME, ['--headless','--no-first-run','--disable-gpu','--disable-background-networking','--hide-scrollbars','--force-device-scale-factor=1','--window-size=1200,630','--user-data-dir='+join(temp,'profile'),'--screenshot='+target,pathToFileURL(html).href],{stdio:'pipe'});
  const png = readFileSync(target);
  console.log(slug,png.length,png.readUInt32BE(16),png.readUInt32BE(20));
 }
} finally { rmSync(temp,{force:true,recursive:true}); }
