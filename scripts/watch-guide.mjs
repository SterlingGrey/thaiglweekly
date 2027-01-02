// Scout (Codex), 1 Jan 2027. Editorial notes stay separate from the episode catalog.
import {readFileSync} from 'node:fs';
import {formatIct,ymdInZone} from '../src/lib/schedule.ts';
export const stories = JSON.parse(readFileSync(new URL('./watch-2027.json',import.meta.url),'utf8'));
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const readable = iso => new Date(iso+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const out = (text,url) => '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(text)+' ↗</a>';
const cinema = 'https://www.instagram.com/shadesofficial.frt/p/Dhc_HnfILgX/';
const last = 'https://x.com/KongthupsPdc/status/2136446870063022546';
function eventList(dates, today, catalog) {
  const events = dates.map(d=>{
    if (!d.show) return {...d,type:'Studio event'};
    const ep=d.show.episodes.find(e=>e.number===1);
    const echo=d.show.id==='loves-echoes';
    return {...d, title:d.show.title, type:'Premiere', at:ep.time_unverified ? null : ep.airs_at,
      note:d.note+(echo?' · GMM25 and GMMTV OFFICIAL on YouTube, simultaneously.':''),
      source:echo?'https://www.youtube.com/watch?v=5ZxEKVDFuV8':d.show.sources?.find(s=>s.url?.startsWith('https://'))?.url};
  });
  events.push(
    {day:'2027-01-06',at:'2027-01-06T19:00:00+07:00',type:'Ticket sale',title:'Shades special',note:'7 pm ICT · All Ticket and 7-Eleven. Seats cost 700, 1,200 or 2,500 baht for the January 16 screening.',source:cinema},
    {day:'2027-01-16',type:'In person',title:'Shades special',note:'World Max Cinema at SF World Cinema, CentralWorld, Bangkok. This cast screening has no home streaming time in the event notice.',source:cinema}
  );
  if (!catalog.series.some(s=>s.id==='last-call' && s.confidence==='confirmed' && s.episodes.some(e=>e.number===1))) {
    events.push({day:'2027-01-28',type:'Date announced',title:'Last Call',note:'Kongthup has given the date. We’re waiting for the hour and episode link.',source:last});
  }
  return events.filter(d=>d.day>=today).sort((a,b)=>a.day.localeCompare(b.day));
}
export function renderDiary(dates,today,catalog) {
  const events=eventList(dates,today,catalog);
  if (!events.length) return '<p>No upcoming dates confirmed here yet.</p>';
  return '<ul class="calendar">'+events.map(d=>{
    const title=d.show?'<a href="/tracker.html?from=2027#card-'+d.show.id+'">'+esc(d.title)+'</a>':esc(d.title);
    const local=d.at?'<span class="local" data-instant="'+esc(d.at)+'"></span>':'';
    return `<li><time datetime="${d.day}">${readable(d.day)}</time><span class="event-kind">${esc(d.type)}</span>
      <h3>${title}</h3><p>${esc(d.note)}</p>${local}${d.source?out('Source',d.source):''}</li>`;
  }).join('')+'</ul>';
}
function timing(s,show,today) {
  if (s.diary==='screening') return '16 Jan 2027 · Bangkok screening';
  const first = show?.confidence==='confirmed' && show.episodes.find(e=>e.number===1);
  if (first && !s.tracker.startsWith('shades-')) {
    const day=ymdInZone(Date.parse(first.airs_at));
    return [readable(day)+' '+day.slice(0,4),first.time_unverified?'':formatIct(first.airs_at).time+' ICT'].filter(Boolean).join(' · ');
  }
  if (s.diary==='last-call') return '28 Jan 2027 · Producer’s date';
  if (s.diary==='pilot' && today<'2027-02-01') return 'Jan 2027 · Pilot only';
  return s.stage;
}
function review(s,catalog,today) {
  const show=s.tracker?catalog.series.find(x=>x.id===s.tracker):null;
  const image=show?.image;
  const poster=s.pick && image?.kind==='poster' && image.url.startsWith('assets/series/')?
    `<img loading="lazy" class="pick-art" src="/${esc(image.url)}" alt="">`:'';
  const save=show?`<div class="actions"><a href="/tracker.html?from=2027#card-${s.tracker}">Tracker details</a>
    <button hidden type="button" data-save="${s.tracker}" aria-label="Save ${esc(show.title)} to My Tracker">Save to My Tracker</button><a class="saved" hidden href="/tracker.html?from=2027#my-tracker">Saved · My Tracker →</a></div>`:'';
  const clip=s.links.some(([,url])=>url.startsWith('https://www.youtube.com/watch') && s.slug!=='shades-ii');
  const key='story-'+s.slug;
  return `<article class="review${s.pick?' pick':''}" id="${key}" tabindex="-1" data-kind="${esc(s.kind)}" data-features="${[s.pick?'editors':'',show?'saveable':'',clip?'footage':'',s.diary?'diary':''].join(' ')}">
    ${poster}<p class="eyebrow">${s.pick?'Pick '+String(s.pick).padStart(2,'0')+' · ':''}${esc(s.kind)}</p>
    <h3><a href="#${key}" translate="no">${esc(s.title)}</a></h3>
    <p class="credits" translate="no">${esc(s.cast)} · ${esc(s.studio)}</p>
    <p class="stage">${esc(timing(s,show,today))}</p><p class="summary">${esc(s.text)}</p>
${s.pick?`<p class="opinion"><strong>Why we picked it</strong> ${esc(s.why)}</p>`:''}
    <div class="references">${s.links.map(([label,url])=>out(label,url)).join(' ')}
    <small>Reviewed ${readable(s.checked)} ${s.checked.slice(0,4)}</small></div>${save}</article>`;
}
export function collection(catalog,today) {
  const picks=stories.filter(s=>s.pick).sort((a,b)=>a.pick-b.pick);
  const rest=stories.filter(s=>!s.pick);
  const kinds=[...new Set(stories.map(s=>s.kind))].sort();
  const list=items=>items.map(s=>review(s,catalog,today)).join('\n');
  return `<section id="stories" aria-labelledby="find-show" tabindex="-1">
    <p class="eyebrow">Thai GL Weekly · The viewing guide</p><h2 id="find-show">Find your next series</h2>
    <p class="explainer">Our ${stories.length} entries include the four stories of <em>Be Mine</em>, specials, adaptations and projects still taking shape. Many have no release date. A pilot is a preview. Save titles with a Tracker card in this browser.</p>
    <details id="az"><summary>All titles, A to Z</summary><ul>${stories.map(s=>'<li><a translate="no" href="#story-'+s.slug+'">'+esc(s.title)+'</a></li>').join('')}</ul></details>
    <div class="finder" hidden>
      <label>Search<input id="find" type="search" placeholder="Title, pairing, actor or studio"></label>
      <label>Browse<select id="feature"><option value="">All entries</option><option value="editors">Our ten picks</option><option value="footage">With previews</option><option value="diary">January notes</option><option value="saveable">On the Tracker</option></select></label>
      <label>Story<select id="genre"><option value="">All stories</option>${kinds.map(k=>'<option value="'+esc(k)+'">'+esc(k)+'</option>').join('')}</select></label>
      <button type="button" id="clear-search">Reset</button>
    </div><output id="results" aria-live="polite"></output>
    <div class="shelf" id="picks"><h2>The ten we wouldn’t miss</h2><p>Our editors’ choices, based on the stories, early footage and casts.</p><div class="reviews">${list(picks)}</div></div>
    <div class="shelf" id="more-titles"><h2>More to watch, A to Z</h2><div class="reviews">${list(rest)}</div></div>
    <a class="more" href="#stories">Back to search ↑</a>
  </section>`;
}
