// The free guide is rebuilt with the Tracker. Only the studio diary is curated here.
import { ymdInZone, formatIct } from '../src/lib/schedule.ts';

const studioDates = [
  { day: '2027-01-18', title: 'CHANGE2561 · Loveverse', note: '2027 lineup reveal in Bangkok. Check back for Thai GL announcements.',
    source: 'https://x.com/change2561/status/2130603365633847493' },
];
const pairings = [
  ['MilkLove', 'Milk Pansa & Love Pattranite', 'twenty-three-five'],
  ['NamtanFilm', 'Namtan Tipnaree & Film Rachanun', 'pluto'],
  ['LingOrm', 'Lingling Kwong & Orm Kornnaphat', 'in-love-forever', 'the-secret-of-us'],
];
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const date = day => new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', {day:'numeric', month:'short', timeZone:'UTC'});
const stamp = day => `<time datetime="${day}">${date(day)}</time>`;
const tracker = '/tracker.html?from=2027';
const card = s => tracker + '#card-' + s.id;
const label = s => `<a class="title" translate="no" href="${card(s)}">${esc(s.title)} <span aria-hidden="true">→</span></a>`;
const source = href => `<a class="source" href="${esc(href)}" target="_blank" rel="noopener noreferrer">Source <span aria-hidden="true">↗︎</span></a>`;
const premiere = s => s.confidence === 'confirmed' && s.episodes.find(e => e.number === 1);
const dated = ep => date(ymdInZone(Date.parse(ep.airs_at))) + (ep.time_unverified ? '' : ' · ' + formatIct(ep.airs_at).time + ' ICT');

export function guideData(catalog, now) {
  const today = ymdInZone(now);
  const first = ymdInZone(now - 6 * 86400000);
  const series = catalog.series.filter(s => s.format !== 'gl_related' && /^[a-z0-9-]+$/.test(s.id) &&
    ['announced','confirmed','aired'].includes(s.confidence));
  const groups = pairings.map(([pair, names, ...picks]) => {
    const matches = series.filter(s => s.pairing.split('·').some(p => p.trim() === pair)
      && !s.conflicts.some(c => !c.resolved && /pairing|cast/i.test(c.topic)));
    const projects = matches.filter(s => ['airing','upcoming'].includes(s.derivedStatus))
      .sort((a,b) => b.year - a.year || a.title.localeCompare(b.title));
    const earlier = picks.map(id => matches.find(s => s.id === id && ['wrapped','library'].includes(s.derivedStatus)))
      .filter(Boolean).slice(0, Math.max(0, 2 - projects.length));
    return {pair, names, projects, earlier};
  });
  // One latest, sourced change per title. A rebuild or a repeat check alone isn't news.
  const changes = series.flatMap(show => {
    const update = (show.verified_updates || []).filter(u => u.checked >= first && u.checked <= today &&
      u.note && /^https:\/\//.test(u.source)).sort((a,b) => a.checked.localeCompare(b.checked)).at(-1);
    return update ? [{show, ...update}] : [];
  }).sort((a,b) => b.checked.localeCompare(a.checked) || a.show.title.localeCompare(b.show.title));
  const dates = [...studioDates];
  for (const show of series) {
    const ep = premiere(show);
    if (ep && show.derivedStatus === 'upcoming') {
      dates.push({day: ymdInZone(Date.parse(ep.airs_at)), show, note: ep.time_unverified ? 'Time pending' : formatIct(ep.airs_at).time + ' ICT'});
    }
  }
  return {groups, changes, dates:dates.filter(e => e.day >= today && e.day.startsWith('2027-')).sort((a,b) => a.day.localeCompare(b.day)), first, today};
}

function project(s) {
  const ep = premiere(s);
  const status = s.derivedStatus === 'upcoming' ? (ep ? 'Premieres ' + dated(ep) : 'Announced · Date pending')
    : s.derivedStatus === 'airing' ? 'Now airing' : 'From the archive · ' + s.year;
  const pilot = s.derivedStatus === 'upcoming' && s.trailer_kind === 'pilot' && /^[A-Za-z0-9_-]{11}$/.test(s.trailer_youtube_id)
    ? ` · <a class="source" aria-label="Watch the official ${esc(s.title)} pilot on YouTube" href="https://www.youtube.com/watch?v=${s.trailer_youtube_id}" target="_blank" rel="noopener noreferrer">Pilot ↗︎</a>` : '';
  return `<li>${label(s)}<p>${status}${pilot}</p>
    <button type="button" hidden data-save="${s.id}" aria-label="Save ${esc(s.title)} to My Tracker">Save to My Tracker</button>
    <a class="saved" href="${tracker}#my-tracker" hidden>Saved · View My Tracker →</a></li>`;
}

export function yearAhead(catalog, now) {
  const {groups, changes, dates, first, today} = guideData(catalog, now);
  const art = ['ditto','loves-echoes','in-love-forever'].map(id => catalog.series.find(s => s.id === id))
    .filter(s => s?.image?.kind === 'poster' && s.image.url?.startsWith('assets/series/'))
    .map(s => `<a href="${card(s)}"><img src="/${esc(s.image.url)}" alt="${esc(s.title)} in the Tracker"></a>`).join('');
  const news = changes.map(u => `<li><div class="line">${label(u.show)} ${stamp(u.checked)}</div><p>${esc(u.note)} ${source(u.source)}</p></li>`);
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Looking Ahead to 2027 · Thai GL Weekly</title>
<meta name="description" content="Discover projects by pairing, check Thai GL premiere dates and studio announcements, and save titles to My Tracker.">
<link rel="canonical" href="https://thaiglweekly.com/shows/2027/">
<link rel="icon" href="/assets/favicon.png"><link rel="stylesheet" href="/css/year-ahead.css">
<script defer src="/js/year-ahead.js"></script></head>
<body><a class="skip" href="#main-content">Skip to guide</a>
<main id="main-content">
<header><a href="/tracker.html">← Free Tracker</a><a href="${tracker}#my-tracker">My Tracker →</a></header>
<div class="hero">
  <div><p class="eyebrow">The year in Thai GL</p>
    <h1>Looking Ahead to <em>2027</em></h1>
    <p>Choose a pairing or open a title for viewing links and updates. Save shows to My Tracker in this browser.</p>
  </div><div class="art">${art}</div>
</div>
<nav class="jumps" aria-label="Jump to a pairing or section">
  ${groups.map(g => `<a translate="no" href="#${g.pair}">${g.pair}</a>`).join('')}
  <a href="#changes">What changed</a><a href="#dates">Dates to watch</a>
</nav>
<section aria-labelledby="pairs">
  <div class="line"><h2 id="pairs">Find your pairing</h2><a href="${tracker}#tracker-pairs">Follow a pairing →</a></div>
  <div class="pairs">${groups.map(g => `<article id="${g.pair}" tabindex="-1">
    <h3 translate="no">${g.pair}</h3><p translate="no">${esc(g.names)}</p>
${g.projects.length ? '' : '<p class="waiting">While we wait for news, revisit two favorites.</p>'}
    <ul>${[...g.projects,...g.earlier].map(project).join('')}</ul></article>`).join('')}
  </div>
  <p class="note">Some projects were announced in earlier years. We list premiere dates only when confirmed.</p>
</section>
<div class="columns">
  <section id="changes" tabindex="-1" aria-labelledby="updates"><p class="eyebrow">${date(first)} – ${date(today)} · Bangkok</p><h2 id="updates">What changed this week</h2>
    <p>The latest note for each title, dated when we checked it.</p>
    ${news.length ? '<ul>'+news.slice(0,3).join('')+'</ul>' : '<p>No new verified updates this week.</p>'}
    ${news.length > 3 ? `<details><summary>Show ${news.length-3} more</summary><ul>${news.slice(3).join('')}</ul></details>` : ''}
  </section>
  <section id="dates" tabindex="-1" aria-labelledby="diary"><p class="eyebrow">2027 · Bangkok time</p><h2 id="diary">Dates to watch</h2>
    <p>Premieres and studio lineup events. Streaming availability varies by country.</p>
    ${dates.length ? `<ul>${dates.map(d => `<li>${stamp(d.day)} · ${d.show ? 'Premiere' : 'Studio event'}
      <div>${d.show ? label(d.show) : `<strong>${esc(d.title)}</strong>`}</div><p>${esc(d.note)} ${d.source ? source(d.source) : ''}</p></li>`).join('')}</ul>`
      : '<p>No upcoming dates confirmed here yet.</p>'}
    <a class="more" href="/tracker.html#this-week-section">What’s airing this week →</a>
  </section>
</div>
<footer><a href="/tracker.html">Explore the full Tracker →</a><a href="/corrections.html">Corrections</a></footer>
</main><p id="save-status" role="status"></p></body></html>`;
}
