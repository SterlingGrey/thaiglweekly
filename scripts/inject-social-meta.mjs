#!/usr/bin/env node
// Run last: covers generated pages and copied archives, idempotently.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const out=join(root,process.env.SITE_OUT || 'site');
const origin='https://thaiglweekly.com';
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const decode=s=>s.replaceAll('&amp;','&').replaceAll('&quot;','"').replaceAll('&#39;',"'");
const descriptions={
 home:'Your Thai GL week, brought together. Cover stories, essays, video welcomes and a free series Tracker.',
 subscribe:'Get the free Monday newsletter. Cover stories, essays and your viewing guide.',
 tracker:'Search Thai GL series, check episode dates and find official viewing links with country notes. Free, with no signup required.',
 newsletter:'Read a complete Thai GL Weekly issue before you join the free Monday email.',
 essays:'Essays by Sterling Grey on Thai GL, the performances and the stories that stay with us.'};
const bookCovers = {
  "tide-and-shadow.html": "Tide & Shadow by Sterling Grey. An offshore research station glows blue and gold in a storm.",
  "the-ledger-and-the-rose.html": "The Ledger and the Rose by Sterling Grey. A red rose and a fountain pen lie across a dark ledger.",
  "terms-of-surrender.html": "Terms of Surrender by Sterling Grey. A thorny red rose curls over a redacted ledger and a signature.",
  "material-breach.html": "Material Breach by Sterling Grey. A dark red rose crosses a torn ledger revealing Phang Nga Bay.",
};
function walk(dir){for(const f of readdirSync(dir,{withFileTypes:true})){
 if(['assets','brand','launch-source','node_modules','site','tmp'].includes(f.name)||f.name.startsWith('.'))continue;
 const path=join(dir,f.name);
 if(f.isDirectory())walk(path);else if(f.name.endsWith('.html'))patch(path);
}}
function patch(path){
 const file=relative(out,path).replaceAll('\\','/');
 // Fact vs. Fiction pages provide their own canonical and sharing metadata.
 if(file==='access-check.html'||file.startsWith('fact-vs-fiction/'))return;
 let html=readFileSync(path,'utf8');
 if(!/<head[\s>]/i.test(html))return;
 const kind=file==='index.html'?'home':file==='tracker.html'?'tracker':file==='subscribe.html'?'subscribe':file.startsWith('essays/')?'essays':file.startsWith('newsletter/')?'newsletter':file.startsWith('shows/')?'tracker':'home';
 const route=file==='index.html'?'/':'/'+file.replace(/index\.html$/,'');
 const url=origin+route;
 const title=decode(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || 'Thai GL Weekly');
 const desc=decode(html.match(/<meta\b[^>]*name=["']description["'][^>]*content=(["'])([\s\S]*?)\1[^>]*>/i)?.[2] || descriptions[kind]);
 html=html.replace(/\s*<!-- SOCIAL PREVIEW START -->[\s\S]*?<!-- SOCIAL PREVIEW END -->\s*/g,'\n');
 html=html.replace(/<meta\b[^>]*(?:property|name)=["'](?:og:|twitter:)[^"']*["'][^>]*>\s*/gi,'');
 html=html.replace(/<link\b[^>]*rel=["']canonical["'][^>]*>\s*/gi,'');
 const showId=file.match(/^shows\/([^/]+)\/index\.html$/)?.[1];
 const essayId=file.match(/^essays\/(what-a-studio-owes-its-artists|how-to-love-thai-gl-without-overspending|becky-in-command-of-the-frame)\/index\.html$/)?.[1];
 const wallpaper=file==='shop/wallpapers/index.html';
 const bookAlt=bookCovers[file];
 const card = bookAlt ? file.replace(/\.html$/, '') :
   file==='shows/2027/index.html' ? 'tracker' :
   wallpaper ? 'wallpapers' :
   file==='newsletter/issue-013/index.html' ? 'issue-013' : essayId || showId || kind;
 const image=origin+'/assets/social/'+card+'-v1.png'+(kind==='subscribe'?'?v=20261213':'');
 const imageAlt = bookAlt || (wallpaper ?
   'The Ledger and the Rose wallpaper pack. Three phone screens show the rain window, the bay at dusk and a gold-framed rose.' :
   essayId==='becky-in-command-of-the-frame' ? 'Becky Armstrong for Thai GL Weekly: In Command of the Frame.' :
   'Thai GL Weekly: '+descriptions[kind]);
 const article=kind==='essays'&&file!=='essays/index.html';
 const meta=`<!-- SOCIAL PREVIEW START -->
<link rel="canonical" href="${escape(url)}">
<meta property="og:site_name" content="Thai GL Weekly">
<meta property="og:locale" content="en_US">
<meta property="og:type" content="${article?'article':'website'}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(desc)}">
<meta property="og:url" content="${escape(url)}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escape(imageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escape(title)}">
<meta name="twitter:description" content="${escape(desc)}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${escape(imageAlt)}">
<!-- SOCIAL PREVIEW END -->`;
 html=html.replace(/<\/head>/i,meta+'\n</head>');
 writeFileSync(path,html);
}
walk(out);console.log('Applied page-specific canonical and social preview metadata');
