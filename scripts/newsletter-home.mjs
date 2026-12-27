import { existsSync, readFileSync } from "node:fs";

const homepage = JSON.parse(readFileSync(new URL("../data/homepage.json", import.meta.url), "utf8"));
export const latestIssueHref = homepage.issue.href;
const escapeHtml = text => String(text).replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);

// Use the same dated web issue and feature as the links below. Never select a
// different story from the wall clock while a Monday edition is being prepared.
function localPage(href) {
  if (!/^\/?(?:essays|newsletter|fact-vs-fiction)\/[a-z0-9-]+\/$/.test(href)) return "";
  const path = new URL("../" + href.replace(/^\//, "") + "index.html", import.meta.url);
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

export function coverDetails(story, issue) {
  const edition = localPage(issue.href);
  const date = story.date ?? edition.match(/<meta name="newsletter-archive-date" content="(\d{4}-\d{2}-\d{2})"/)?.[1];
  const day = date && Number.isFinite(Date.parse(date))
    ? `<time datetime="${escapeHtml(date)}">${new Date(date).toLocaleDateString("en-GB", {
        day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
      })}</time>`
    : `<span>Issue ${escapeHtml(issue.number)}</span>`;

  const main = localPage(story.href).match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || "";
  const words = main.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>|&nbsp;/g, " ").match(/\S+/g)?.length || 0;
  const minutes = Math.ceil(words / 225);
  const split = story.title.indexOf(", ");
  const tail = split > 0 ? story.title.slice(split + 2) : "";
  const title = tail
    ? `${escapeHtml(story.title.slice(0, split + 1))} <span class="subline">${escapeHtml(tail)}</span>`
    : escapeHtml(story.title);
  const styles = [];
  if (Number.isFinite(story.mobileFocusY)) {
    styles.push(`--focus:${Math.max(0, Math.min(100, story.mobileFocusY))}%`);
  }
  if (tail.length > 19) styles.push("--second:.74em");
  return { day, title, minutes, style: styles.length ? ` style="${styles.join(";")}"` : "" };
}

function coverIcon(path) {
  return `<svg class="phone-only" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
}

// Entries pin the reviewed Tracker ID, pairing and official video. A recast
// or replacement trailer needs a fresh editorial check before it can appear.
const rotation = JSON.parse(readFileSync(new URL("../data/recognize-her.json", import.meta.url), "utf8"));
const firstMonday = Date.parse("2026-12-21T00:00:00+07:00");
const weekMs = 7 * 86400000;

export function recognizeHer(catalog, now = process.env.BUILD_NOW || Date.now()) {
  const time = new Date(now).getTime();
  const week = Math.floor((time - firstMonday) / weekMs);
  if (!Number.isFinite(week) || week < 0) return "";
  const month = new Date(time + 7 * 3600000).toISOString().slice(0, 7);
  const start = week % rotation.weeks.length;
  const cards = [];
  const needsReview = [];
  const byId = new Map(catalog.series.map(show => [show.id, show]));
  // Fill missing slots from later weeks without blocking the daily Tracker build.
  for (let offset = 0; offset < rotation.weeks.length; offset++) {
    for (const [id, pair, video] of rotation.weeks[(start + offset) % rotation.weeks.length]) {
      const show = byId.get(id);
      if (!show || show.format === "gl_related" || !/^[a-z0-9-]+$/.test(id) || !/^[\w-]{11}$/.test(video) ||
          show.trailer_youtube_id !== video || show.pairing?.split(" (")[0] !== pair ||
          !["announced", "confirmed", "aired", "released"].includes(show.confidence)) {
        needsReview.push(id);
        continue;
      }
      if (cards.length === 3) continue;
      cards.push(`<li><a href="tracker.html#card-${id}">
          <img loading="lazy" width="480" height="360" alt="" src="https://img.youtube.com/vi/${video}/hqdefault.jpg">
          <span translate="no" class="notranslate"><strong>${escapeHtml(pair)}</strong>${escapeHtml(show.title)}</span>
          <span aria-hidden="true">→</span>
        </a></li>`);
    }
  }
  if (needsReview.length || month > rotation.reviewed.slice(0, 7)) {
    const reason = needsReview.length ? "Check changed credits or trailers for " + needsReview.join(", ") : "Monthly review due";
    console.warn(`::warning file=data/recognize-her.json::Recognize Her? — ${reason}. Review all 12 weeks, confirm thumbnails and Tracker links, then update reviewed.`);
  }
  if (cards.length !== 3) return "";
  return `<section class="recognize" id="recognize-her" aria-labelledby="recognize-title">
  <div class="wrap">
    <div class="section-head">
      <h2 class="serif" id="recognize-title">Recognize Her?</h2>
      <p>Three pairings every Monday. Pick one to open the show in the Tracker.</p>
    </div>
    <ul role="list">
      ${cards.join("\n      ")}
    </ul>
  </div>
</section>`;
}

export function newsletterHome(beacon = "", catalog) {
  const { featuredStory, issue, verifiedAirings } = homepage;
  const cover = coverDetails(featuredStory, issue);
  const airings = verifiedAirings.flatMap(({ seriesId, number, airsAt, source, edition }) => {
    const series = catalog.series.find(entry => entry.id === seriesId);
    const episode = series?.episodes?.find(entry => entry.number === number);
    if (episode?.airs_at !== airsAt || episode.time_unverified ||
        !series.verified_updates?.some(update => update.source === source)) return [];
    return [{ title: series.title, number, airsAt, source, edition }];
  });
  const airingsJson = JSON.stringify(airings).replaceAll("<", "\\u003c");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="color-scheme" content="light dark" />
<link rel="icon" href="assets/favicon.png">
<title>Thai GL Weekly · Your Thai GL week, brought together</title>
<meta name="description" content="Thai GL series, essays and original fiction. Find your next watch and get the free Monday newsletter.">
<link rel="canonical" href="https://thaiglweekly.com/">
<link rel="stylesheet" href="css/newsletter-confirmation.css">
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Public+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap" rel="stylesheet" />
<style>
  :root{
    --bg:#FAF4E8;
    --surface:#FFFDF7;
    --surface-2:#F3EAD8;
    --ink:#2B1B1B;
    --ink-soft:#5D4A42;
    --maroon:#5E1F24;
    --maroon-deep:#43151A;
    --maroon-ink:#F7EBD9;
    --gold:#795818;
    --gold-bright:#C9A227;
    --line:#E3D5BC;
    --line-strong:#C9B489;
    --shadow:0 18px 40px rgba(67,21,26,.14);
    --radius:14px;
  }
  @media (prefers-color-scheme: dark){
    :root{
      --bg:#161010;
      --surface:#211719;
      --surface-2:#2A1D1F;
      --ink:#F2E7D3;
      --ink-soft:#C9B6A4;
      --maroon:#7E2B32;
      --maroon-deep:#33161A;
      --maroon-ink:#F7EBD9;
      --gold:#D3A94F;
      --gold-bright:#E3BC5E;
      --line:#3A2A2C;
      --line-strong:#57403F;
      --shadow:0 18px 40px rgba(0,0,0,.45);
    }
  }
  *{box-sizing:border-box}
  html{scroll-behavior:smooth}
  body{
    margin:0;
    background:var(--bg);
    color:var(--ink);
    font-family:"Public Sans",system-ui,-apple-system,"Segoe UI",sans-serif;
    font-size:17px;
    line-height:1.6;
    -webkit-font-smoothing:antialiased;
  }
  img{display:block;max-width:100%}
  a{color:var(--maroon)}
  @media (prefers-color-scheme: dark){ a{color:var(--gold-bright)} }
  .wrap{max-width:1280px;margin:0 auto;padding:0 clamp(18px,4vw,48px)}
  .serif{font-family:"Cormorant Garamond",Georgia,serif}

  /* ---------- Slim utility bar: date + translate ---------- */
  .utility{
    background:var(--maroon-deep);
    color:var(--maroon-ink);
    font-size:13.5px;
  }
  .utility .wrap{
    display:flex;align-items:center;justify-content:space-between;gap:16px;
    min-height:40px;padding-top:2px;padding-bottom:2px;
  }
  .utility .date{letter-spacing:.02em;opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .translate{position:relative;flex:none}
  .translate-btn{
    display:inline-flex;align-items:center;gap:8px;
    min-height:36px;padding:6px 14px;
    background:transparent;color:var(--maroon-ink);
    border:1px solid rgba(247,235,217,.45);border-radius:999px;
    font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;
  }
  .translate-btn:hover,.translate-btn:focus-visible{border-color:var(--gold-bright);color:#fff;outline:none}
  .translate-btn svg{flex:none}
  .translate-btn .lbl-short{display:none}
  .translate-panel{
    position:absolute;right:0;top:calc(100% + 10px);z-index:60;
    width:min(320px,86vw);
    background:var(--surface);color:var(--ink);
    border:1px solid var(--line-strong);border-radius:var(--radius);
    box-shadow:var(--shadow);padding:18px;
  }
  .translate-panel[hidden]{display:none}
  .translate-panel h3{margin:0 0 4px;font-size:19px;font-weight:600}
  .translate-panel p{margin:0 0 12px;font-size:13.5px;color:var(--ink-soft);line-height:1.5}
  .lang-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .lang-grid button{
    min-height:44px;padding:8px 10px;text-align:left;
    background:var(--surface-2);color:var(--ink);
    border:1px solid var(--line);border-radius:9px;
    font:inherit;font-size:15px;cursor:pointer;
  }
  .lang-grid button:hover,.lang-grid button:focus-visible{border-color:var(--gold);outline:none}
  .lang-grid button[aria-pressed="true"]{border-color:var(--maroon);font-weight:700}
  .translate-note{margin-top:12px;font-size:13px;color:var(--ink-soft)}
  .translate-note strong{color:var(--ink)}

  /* ---------- Masthead ---------- */
  .masthead{border-bottom:1px solid var(--line-strong);background:var(--bg)}
  .masthead > .wrap{
    display:flex;align-items:flex-end;justify-content:space-between;gap:24px;
    padding-top:26px;padding-bottom:18px;flex-wrap:wrap;
  }
  .wordmark{font-family:"Cormorant Garamond",Georgia,serif;font-weight:700;
    font-size:clamp(38px,4.6vw,54px);line-height:1;letter-spacing:.01em;color:var(--ink);text-decoration:none}
  .wordmark .gl{color:var(--maroon)}
  @media (prefers-color-scheme: dark){ .wordmark .gl{color:var(--gold-bright)} }
  .tagline{margin:6px 0 0;font-size:14px;color:var(--ink-soft);letter-spacing:.14em;text-transform:uppercase}
  .mast-actions{display:flex;align-items:center;gap:12px;padding-bottom:6px}
  .btn{
    display:inline-flex;align-items:center;justify-content:center;gap:8px;
    min-height:48px;padding:12px 24px;border-radius:999px;
    font:inherit;font-size:16px;font-weight:700;text-decoration:none;cursor:pointer;
    border:1px solid transparent;
  }
  .btn-maroon{background:var(--maroon);color:#FBF3E2}
  .btn-maroon:hover{background:var(--maroon-deep)}
  .btn-gold{background:var(--gold-bright);color:#2B1B1B}
  .btn-gold:hover{background:var(--gold);color:#fff}
  .btn-ghost{background:transparent;color:var(--ink);border-color:var(--line-strong)}
  .btn-ghost:hover{border-color:var(--gold)}
  nav.primary{border-top:1px solid var(--line)}
  nav.primary .wrap{display:flex;gap:6px;flex-wrap:wrap;padding-top:0;padding-bottom:0}
  nav.primary a{
    display:inline-flex;align-items:center;min-height:48px;padding:10px 14px;
    color:var(--ink);text-decoration:none;font-size:15.5px;font-weight:600;
    border-bottom:3px solid transparent;
  }
  nav.primary a:hover,nav.primary a:focus-visible{color:var(--maroon);border-bottom-color:var(--gold-bright);outline:none}
  @media (prefers-color-scheme: dark){ nav.primary a:hover{color:var(--gold-bright)} }

  /* ---------- Hero ---------- */
  .hero{background:var(--maroon-deep);color:var(--maroon-ink)}
  .hero .wrap{
    display:grid;grid-template-columns:1.02fr .98fr;gap:clamp(28px,4.5vw,64px);
    align-items:center;padding-top:clamp(36px,5vw,64px);padding-bottom:clamp(36px,5vw,64px);
  }
  .hero .kicker{font-size:13.5px;font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:var(--gold-bright);margin:0 0 16px}
  .hero h1{font-family:"Cormorant Garamond",Georgia,serif;font-weight:600;
    font-size:clamp(42px,4.8vw,64px);line-height:1.04;margin:0 0 18px;color:#FBF3E2}
  .hero h1 em{font-style:italic;color:var(--gold-bright)}
  .hero .lede{font-size:19px;line-height:1.55;color:#EAD9BE;margin:0 0 28px;max-width:34em}
  .signup{display:flex;gap:10px;flex-wrap:wrap;max-width:560px}
  .signup label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
  .signup input{
    flex:1 1 260px;min-height:54px;padding:14px 18px;
    font:inherit;font-size:16px;color:#2B1B1B;
    background:#FFFDF7;border:1px solid #FFFDF7;border-radius:999px;
  }
  .signup input:focus-visible{outline:3px solid var(--gold-bright);outline-offset:2px}
  .signup .btn{min-height:54px}
  .signup-note{margin:14px 0 0;font-size:14px;color:#D8C6A4;max-width:36em}
  .signup-msg{margin:14px 0 0;font-size:15px;font-weight:600;color:var(--gold-bright)}
  .hero-points{display:flex;gap:22px;flex-wrap:wrap;margin:26px 0 0;padding:20px 0 0;border-top:1px solid rgba(247,235,217,.22);list-style:none}
  .hero-points li{font-size:14.5px;color:#EAD9BE}
  .hero-points strong{display:block;font-family:"Cormorant Garamond",Georgia,serif;font-size:26px;color:#FBF3E2;line-height:1.1}
  .hero-actions{display:flex;align-items:center;flex-wrap:wrap;gap:16px;margin-bottom:28px}
  .hero-issue{display:inline-flex;align-items:center;min-height:44px;color:var(--maroon-ink);font-weight:700;text-underline-offset:.22em}
  .hero-figure{margin:0;width:min(100%,430px);justify-self:center}
  .hero-figure .frame{
    border-radius:18px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.4);
    border:1px solid rgba(247,235,217,.25);
    aspect-ratio:${featuredStory.width}/${featuredStory.height};background:#101418;
  }
  .hero-figure .frame a{display:block;width:100%;height:100%;outline-offset:-5px}
  .hero-figure img{width:100%;height:100%;object-fit:cover}
  .hero-figure figcaption{margin-top:12px;font-size:13px;color:#C9B48C;text-align:right}

  /* ---------- Sections ---------- */
  section.band{padding:clamp(44px,6vw,76px) 0}
  .section-head{display:flex;align-items:baseline;justify-content:space-between;gap:20px;flex-wrap:wrap;margin-bottom:30px}
  .section-head h2{font-family:"Cormorant Garamond",Georgia,serif;font-weight:600;font-size:clamp(32px,3.4vw,44px);line-height:1.1;margin:0}
  .section-head .kicker{font-size:13px;font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:var(--gold);margin:0 0 8px}
  .section-head a.more{font-weight:700;font-size:15.5px;text-decoration:none;white-space:nowrap}
  .section-head a.more:hover{text-decoration:underline}

  .story-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:26px}
  .week-links{display:flex;flex-wrap:wrap;gap:0 24px;margin-top:16px}
  .week-links a{display:inline-flex;align-items:center;min-height:44px;font-weight:600;text-underline-offset:.2em}
  .story{
    background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);
    padding:26px;display:flex;flex-direction:column;gap:10px;
  }
  .story .meta{font-size:13px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--gold)}
  .story h3{font-family:"Cormorant Garamond",Georgia,serif;font-weight:600;font-size:27px;line-height:1.15;margin:0}
  .story p{margin:0;color:var(--ink-soft);font-size:16px}
  .story a.read{margin-top:auto;padding-top:8px;font-weight:700;font-size:15.5px;text-decoration:none}
  .story a.read:hover{text-decoration:underline}
  .story .film-link{display:block;text-decoration:none;color:inherit}
  .film-still{display:block;position:relative;margin:-26px -26px 16px}
  .film-still img{width:100%;display:block;border-radius:var(--radius) var(--radius) 0 0;aspect-ratio:16/9;height:auto}
  .film-still::after{content:"";position:absolute;inset:auto auto 10px 12px;width:36px;height:36px;border-radius:50%;background:#43151aed;border:1px solid #f8e2ad}
  .film-still::before{content:"";position:absolute;bottom:22px;left:27px;border:7px solid transparent;border-left:11px solid #fff4df;z-index:1}
  .story .film-link:hover .film-label{text-decoration:underline}
  .issue-player{width:min(900px,96vw);box-sizing:border-box;border:1px solid #ac845c;border-radius:14px;color:#fff4df;background:#351016;padding:0}
  .issue-player::backdrop{background:rgb(18 7 10 / .8)}
  .issue-player .player-top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 16px}
  .issue-player button{font:inherit;border:1px solid #b68963;border-radius:26px;min-height:44px;padding:0 16px;color:#fff4df;cursor:pointer;background:transparent}
  .issue-player video{display:block;width:100%;aspect-ratio:16/9;max-height:68dvh;background:#100a0b}
  .issue-player a{display:inline-flex;align-items:center;color:#f9d688;min-height:48px;margin:0 16px}
  .story.lead{grid-column:span 2;background:var(--maroon);color:var(--maroon-ink);border-color:var(--maroon)}
  .story.lead .meta{color:var(--gold-bright)}
  .story.lead h3{font-size:clamp(30px,3vw,40px)}
  .story.lead p{color:#EAD9BE}
  .story.lead a.read{color:var(--gold-bright)}

  /* ---------- Books ---------- */
  .paper-pack{margin-top:24px;display:flex;align-items:center;gap:24px;padding:18px clamp(18px,3vw,36px);background:#38151e;color:#fff3db;text-decoration:none;border-radius:var(--radius)}
  .paper-pack img{width:58px;height:96px;object-fit:cover;border:1px solid #d3ad76;border-radius:6px}
  .paper-pack strong{display:block;font:normal clamp(23px,2.4vw,35px)/1.16 Georgia,serif;letter-spacing:-.035em;color:#fff3db}
  .paper-pack span{color:#f4d3a0;font-size:15px}
  .paper-pack b{margin-left:auto;color:#ffdfa5;white-space:nowrap}
  .paper-pack:hover b{text-decoration:underline}
  @media(max-width:720px){.paper-pack{display:grid;grid-template-columns:auto 1fr;gap:6px 15px}.paper-pack img{grid-row:span 2}.paper-pack b{margin:0;font-size:14px}.paper-pack span{font-size:13px}}
  .book-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:26px}
  .book{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;display:flex;flex-direction:column}
  .book .cover{background:#191013;display:flex;justify-content:center;padding:28px 28px 0}
  .book .cover img{width:min(210px,72%);height:auto;border-radius:4px;box-shadow:0 14px 30px rgba(0,0,0,.45)}
  .book .body{padding:22px 26px 26px;display:flex;flex-direction:column;gap:8px;flex:1}
  .book .status{font-size:13px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--gold)}
  .book h3{font-family:"Cormorant Garamond",Georgia,serif;font-weight:600;font-size:29px;line-height:1.12;margin:0}
  .book p{margin:0;color:var(--ink-soft);font-size:15.5px}
  .book .price{font-weight:700;color:var(--ink)}
  .book .links{margin-top:auto;padding-top:14px;display:flex;gap:10px;flex-wrap:wrap}
  .book .links a{
    display:inline-flex;align-items:center;min-height:44px;padding:9px 16px;
    border:1px solid var(--line-strong);border-radius:999px;
    font-size:14.5px;font-weight:700;text-decoration:none;color:var(--ink);
  }
  .book .links a:hover{border-color:var(--gold);color:var(--maroon)}
  @media (prefers-color-scheme: dark){ .book .links a:hover{color:var(--gold-bright)} }

  /* ---------- Tracker band ---------- */
  .tracker{background:var(--maroon-deep);color:var(--maroon-ink)}
  .tracker .wrap{display:grid;grid-template-columns:1.2fr .8fr;gap:clamp(24px,4vw,56px);align-items:center;
    padding-top:clamp(40px,5vw,60px);padding-bottom:clamp(40px,5vw,60px)}
  .tracker h2{font-family:"Cormorant Garamond",Georgia,serif;font-weight:600;font-size:clamp(32px,3.6vw,46px);line-height:1.1;margin:0 0 12px;color:#FBF3E2}
  .tracker p{margin:0;color:#EAD9BE;font-size:17.5px;max-width:38em}
  .tracker .cta{display:flex;flex-direction:column;gap:12px;align-items:flex-start}
  .tracker .fine{font-size:13.5px;color:#C9B48C}

  /* ---------- Hosts ---------- */
  .host-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:26px}
  .host{border-top:3px solid var(--gold-bright);padding-top:18px}
  .host h3{font-family:"Cormorant Garamond",Georgia,serif;font-weight:600;font-size:28px;margin:0 0 6px}
  .host .role{font-size:13px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--gold);margin:0 0 10px}
  .host p{margin:0 0 12px;color:var(--ink-soft);font-size:16px}
  .host a{font-weight:700;font-size:15.5px;text-decoration:none}
  .host a:hover{text-decoration:underline}

  /* ---------- Footer ---------- */
  footer{background:var(--maroon-deep);color:var(--maroon-ink);margin-top:0}
  footer .wrap{padding-top:44px;padding-bottom:36px}
  .foot-grid{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:32px}
  footer h3{font-family:"Cormorant Garamond",Georgia,serif;font-size:26px;margin:0 0 10px;color:#FBF3E2}
  footer p,footer a{font-size:15px;color:#EAD9BE}
  footer ul{list-style:none;margin:0;padding:0;display:grid;gap:4px}
  footer ul a{display:inline-flex;align-items:center;min-height:40px;text-decoration:none}
  footer ul a:hover{text-decoration:underline;color:#fff}
  .foot-base{border-top:1px solid rgba(247,235,217,.22);margin-top:32px;padding-top:18px;font-size:13.5px;color:#C9B48C;
    display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}

  /* ---------- Design notes (part of the mockup deliverable) ---------- */
  .notes{background:var(--surface-2);border-top:1px solid var(--line)}
  .notes .wrap{padding-top:36px;padding-bottom:40px}
  .notes h2{font-family:"Cormorant Garamond",Georgia,serif;font-size:28px;margin:0 0 6px}
  .notes .sub{color:var(--ink-soft);margin:0 0 20px;font-size:15.5px}
  .notes-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:14px 34px;margin:0;padding:0;list-style:none}
  .notes-grid li{font-size:15.5px;color:var(--ink-soft);padding-left:22px;position:relative}
  .notes-grid li::before{content:"";position:absolute;left:0;top:.55em;width:9px;height:9px;border-radius:50%;background:var(--gold-bright)}
  .notes-grid strong{color:var(--ink)}

  /* ---------- Responsive: stack, never squeeze ---------- */
  @media (max-width:960px){
    .hero .wrap{grid-template-columns:1fr}
    .hero-figure{max-width:520px}
    .story-grid{grid-template-columns:1fr 1fr}
    .story.lead{grid-column:span 2}
    .book-grid{grid-template-columns:1fr 1fr}
    .tracker .wrap{grid-template-columns:1fr}
    .host-grid{grid-template-columns:1fr}
    .foot-grid{grid-template-columns:1fr 1fr}
  }
  @media (max-width:620px){
    body{font-size:16.5px}
    .story-grid,.book-grid,.foot-grid{grid-template-columns:1fr}
    .story.lead{grid-column:span 1}
    /* Compact phone header: slim bar, one-line masthead, one-row nav —
       so the promise and email field reach the first screen. */
    .utility .date{font-size:12.5px}
    .utility .date .loc{display:none}
    .translate-btn{padding:5px 11px;font-size:13px}
    .translate-btn .lbl-full{display:none}
    .translate-btn .lbl-short{display:inline}
    .masthead > .wrap{flex-direction:row;align-items:center;flex-wrap:nowrap;gap:12px;padding-top:14px;padding-bottom:12px}
    .wordmark{font-size:31px}
    .tagline{display:none}
    .mast-actions{padding-bottom:0}
    .mast-actions .btn-ghost{display:none}
    .mast-actions .btn{min-height:42px;padding:9px 15px;font-size:14.5px}
    nav.primary .wrap{flex-wrap:wrap;gap:0 2px}
    nav.primary a{min-height:42px;padding:8px 6px;font-size:13.5px}
    .hero .wrap{padding-top:24px;padding-bottom:34px}
    .hero .kicker{letter-spacing:.15em;margin-bottom:12px}
    .hero h1{font-size:39px;margin-bottom:14px}
    .hero .lede{font-size:17px;margin-bottom:22px}
    .signup{flex-direction:column}
    .signup input{flex:none;width:100%}
    .signup .btn{width:100%}
  }
  @media (prefers-reduced-motion: reduce){
    html{scroll-behavior:auto}
  }

  .skip-link{position:fixed;top:8px;left:8px;z-index:100;padding:12px;background:#fffdf7;color:#43151a;transform:translateY(-150%)}
  .skip-link:focus{transform:none}
  .translate-btn, nav.primary a, .mast-actions .btn{min-height:44px;min-width:44px}
  a:focus-visible,button:focus-visible,input:focus-visible{outline:2px solid #fffdf7!important;outline-offset:2px;box-shadow:0 0 0 5px #482126}
  .btn-gold:hover{background:#E3BC5E;color:#2B1B1B}
  .book .links a{display:inline-flex;align-items:center;min-height:44px}
  .sample-links{display:flex;flex-wrap:wrap;gap:0 14px;margin:8px 0 0;font-size:14px}
  .sample-links a{display:inline-flex;align-items:center;min-height:44px}
  @media(prefers-color-scheme:dark){
    nav.primary a:focus-visible,.book .links a:focus-visible {color:var(--gold-bright)}
  }

  .translation-controls{display:flex;position:relative;justify-content:flex-end;margin:0;padding:0}
  .translate-panel #translation-selector{min-height:0}
  .translate-panel #translation-selector:empty{display:none}
  .translate-panel a{display:inline-block;padding:6px 0}
  .translate-panel h2{font-size:21px;margin:0 0 8px}
  .translate-panel .translate-action{width:100%;margin:0 0 8px}
  .hero .home-confirm{font-size:14px;color:#ead9be;margin:8px 0 0}
  .hero .home-confirm a,.hero .signup-note a{color:#f3ce79}
  .hero .signup-note{margin-top:10px}
  .home-signup .ml-embedded{width:min(100%,560px)}
  .home-signup .ml-embedded .ml-form-embedContainer{margin:0!important;width:100%!important}
  .home-signup .ml-embedded .ml-form-embedWrapper{max-width:none!important;background:transparent!important}
  .home-signup .ml-embedded .ml-form-embedBody,.home-signup .ml-embedded .ml-form-successBody{padding:0!important}
  .home-signup .ml-embedded .ml-form-embedContent:not(.ml-form-successContent){display:none!important}
  #newsletter .ml-embedded .ml-form-embedContainer .ml-form-embedWrapper .ml-form-embedBody .ml-form-embedSubmit button{min-height:54px;background:#c9a227!important;color:#2b1b1b!important;border-radius:999px!important;font-size:16px!important}
  #newsletter .ml-embedded .ml-form-embedContainer .ml-form-embedWrapper .ml-form-embedBody input[type=email]{min-height:54px;border-radius:999px!important;font-size:16px!important}
  .home-signup .ml-embedded .ml-error .label-description{color:#fff1df!important}
  .home-signup .ml-embedded .ml-form-embedSubmit{margin-bottom:0!important}
  .home-signup .ml-embedded .ml-form-successBody{margin-block:12px}
  .home-signup [hidden]{display:none!important}
  .recognize{padding:clamp(22px,3vw,36px) 0;background:var(--surface-2);border-bottom:1px solid var(--line)}
  .recognize .section-head{justify-content:start;gap:6px 22px;margin-bottom:16px}
  .recognize p{font-size:15px;line-height:1.45;color:var(--ink-soft);margin:0}
  .recognize ul{list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:0;padding:0}
  .recognize a{display:grid;height:100%;grid-template-columns:38% minmax(0,1fr) auto;align-items:center;gap:12px;
    padding:10px 14px 10px 10px;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);
    text-decoration:none;color:var(--gold);font-size:20px}
  .recognize a:is(:hover,:focus-visible){border-color:var(--gold)}
  .recognize a:is(:hover,:focus-visible) strong{text-decoration:underline;text-underline-offset:4px}
  .recognize img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:7px;background:var(--surface-2)}
  .recognize .notranslate{font-size:14px;line-height:1.35;color:var(--ink-soft);overflow-wrap:anywhere}
  .recognize strong{display:block;color:var(--ink);font-size:17px;margin-bottom:3px}
  @media(max-width:1030px){
    .recognize ul{grid-template-columns:1fr;gap:9px}
    .recognize a{grid-template-columns:min(37%,148px) minmax(0,1fr) auto;gap:10px;padding:8px 12px 8px 8px}
  }

  .tonight{padding:clamp(30px,4vw,50px) 0;border-bottom:1px solid var(--line)}
  .tonight .section-head{margin-bottom:12px}
  .tonight h2{margin:0}
  .tonight-cards{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:12px;margin:16px 0 0;padding:0}
  .tonight-cards:empty{display:none}
  .tonight-cards li{border:1px solid var(--line);border-radius:10px;padding:14px;background:var(--surface)}
  .tonight-cards li p{margin:4px 0;font-size:15px}
  .tonight-cards li a{display:inline-flex;align-items:center;min-height:44px;font-size:14px}
  .mobile-subscribe{display:none}
  @keyframes cover-in{from{opacity:.35}to{opacity:1}}
  @media(prefers-reduced-motion:reduce){.hero-figure img{animation:none}}
  @media(min-width:961px){.hero .wrap > div{margin-bottom:54px}}
  @media(min-width:621px){
    .home-signup .ml-embedded form.ml-block-form:has(.ml-form-formContent):not(:has(.ml-form-recaptcha)){
      display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:start
    }
    #newsletter .ml-embedded .ml-form-embedContainer .ml-form-embedWrapper .ml-form-embedBody .ml-form-embedSubmit button{padding-inline:22px!important}
  }
  @media(max-width:620px){
    body{font-size:18px}
    .hero .lede{font-size:18px}
    .mobile-subscribe:not([hidden]){display:flex;gap:8px;align-items:center;justify-content:center;
      position:fixed;inset:auto 0 0;z-index:25;background:var(--maroon-deep);
      padding:5px 16px max(5px,env(safe-area-inset-bottom));box-shadow:0 -3px 14px #0003}
    .mobile-subscribe button{color:#f7ebd9;border:1px solid #e2c898;background:transparent;
      min-width:44px;min-height:44px;border-radius:999px;font:inherit;cursor:pointer}
    html.has-mobile-subscribe{scroll-padding-bottom:85px}
    html.has-mobile-subscribe body{padding-bottom:65px}
  }
</style>
<link rel="stylesheet" href="/css/mobile-cover.css">
<link rel="stylesheet" href="/css/home-books.css">
<script>
(function(w,d,e,u,f,l,n){w[f]=w[f]||function(){(w[f].q=w[f].q||[]).push(arguments);},l=d.createElement(e),l.async=1,l.src=u,n=d.getElementsByTagName(e)[0],n.parentNode.insertBefore(l,n);})(window,document,'script','https://assets.mailerlite.com/js/universal.js','ml');ml('account','2598833');
if (location.hash && !['#top','#main-content','#subscribe','#newsletter','#this-week','#runaway','#books','#tracker','#hosts','#footer','#tonight','#recognize-her'].includes(location.hash)) {
  location.replace('tracker.html' + location.search + location.hash);
}
</script>
</head>
<body id="top">
<a class="skip-link" href="#main-content">Skip to content</a>

<div class="utility">
  <div class="wrap">
    <span class="date">Thai GL Weekly</span>
    <aside class="translate translation-controls notranslate" translate="no" aria-label="Reading language">
      <button type="button" class="translate-btn" id="language-menu" aria-expanded="false" aria-controls="translatePanel">
        <span class="lbl-full">Read in your language</span><span class="lbl-short">Language</span>
      </button>
      <div class="translate-panel" id="translatePanel" hidden>
        <h2 class="serif">Read in your language</h2>
        <p>Automatic translation. Forms and newsletter emails stay in English.</p>
        <button type="button" class="btn btn-maroon translate-action" id="enable-translation">Load translation options</button>
        <div id="translation-selector"></div>
        <p id="translation-status" role="status"></p>
        <a href="?original=1">Return to original English</a><br>
        <a href="privacy.html#translation">Translation privacy</a>
      </div>
    </aside>
  </div>
</div>

<!-- Masthead -->
<header class="masthead">
  <div class="wrap">
    <div>
      <a class="wordmark notranslate" translate="no" href="#top">Thai<span class="gl">GL</span>Weekly</a>
      <p class="tagline">The weekly reader for Thai GL</p>
    </div>
    <div class="mast-actions">
      <a class="btn btn-ghost" href="#this-week">Latest issue</a>
      <a class="btn btn-maroon" href="#newsletter">Subscribe free</a>
    </div>
  </div>
  <nav class="primary" aria-label="Sections">
    <div class="wrap">
      <a href="#this-week">This Week</a>
      <a href="/unspoken/">UNSPOKEN Tour</a>
      <a href="#books">Books</a>
      <a href="/shop/">Shop</a>
      <a href="/tracker.html">The Tracker</a>
      <a href="/essays/">Essays</a>
      <a href="#hosts">Your Hosts</a>
      <a href="#footer">About</a>
    </div>
  </nav>
</header>

<main id="main-content" tabindex="-1">
<!-- Weekly editorial lead and newsletter signup -->
<section class="hero" id="subscribe" aria-labelledby="home-title"${cover.style}>
  <div class="wrap">
    <div>
      <p class="kicker">
        <span class="wide-only">${escapeHtml(featuredStory.label)}</span>
        <span class="phone-only">${escapeHtml(featuredStory.mobileLabel ?? "The Monday feature")} ${cover.day}</span>
      </p>
      <h1 id="home-title">${cover.title}</h1>
      <p class="lede">${escapeHtml(featuredStory.description)}</p>
      <div class="hero-actions">
        <a class="btn btn-gold" href="${escapeHtml(featuredStory.href)}">
          <span class="wide-only">${escapeHtml(featuredStory.linkLabel)}</span>
          <span class="phone-only">Read the feature</span>
          ${coverIcon("M3 12h17m-6-6 6 6-6 6")}
        </a>
        ${cover.minutes ? `<span class="phone-only read-time">${coverIcon("M22 12a10 10 0 11-20 0 10 10 0 0120 0M12 6v6l4 2")}${cover.minutes} min read</span>` : ""}
        <div class="issue-row">
          <a class="hero-issue" href="${escapeHtml(issue.href)}">
            <span class="wide-only">Read Issue ${escapeHtml(issue.number)}</span>
            ${coverIcon("M3 4.5c3-1.5 6-1.5 9 0 3-1.5 6-1.5 9 0v15c-3-1.5-6-1.5-9 0-3-1.5-6-1.5-9 0zM12 4.5v15")}
            <span class="phone-only">Issue ${escapeHtml(issue.number)}</span>
          </a>
          <a class="hero-issue" href="/tracker.html">
            <span class="wide-only">Open the free Tracker</span>
            ${coverIcon("M5 4h14a2 2 0 012 2v14l-9-5-9 5V6a2 2 0 012-2zM9 9l2 2 4-4")}
            <span class="phone-only">Free Tracker</span>
          </a>
          <a class="hero-issue" href="/tracker.html#this-week-section">
            <span class="wide-only">See what’s airing</span>
            ${coverIcon("M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2M7 3v4M17 3v4M3 10h18M9 15h6")}
            <span class="phone-only">What’s airing</span>
          </a>
        </div>
      </div>
      <div class="home-signup" id="newsletter">
        <h2 class="phone-only">Get Thai GL Weekly free</h2>
        <div class="ml-embedded" data-form="mO4Dhh"></div>
        <p class="signup-note">Free every Monday. Unsubscribe any time. <a href="privacy.html">Privacy</a></p>
        <details class="home-confirm" id="home-confirmation"><summary>How email confirmation works</summary>
          <p>Check your inbox and click the confirmation link to subscribe. Look in Spam or Promotions if the email doesn’t arrive.</p>
          <p><a href="mailto:hello@thaiglweekly.com?subject=Newsletter%20confirmation%20help">Get confirmation help</a></p>
        </details>
        <noscript><p><a href="subscribe.html">Open the newsletter signup page</a></p></noscript>
      </div>
    </div>
    <figure class="hero-figure${featuredStory.uncropped ? ' uncropped' : ''}">
      <div class="frame">
        <a href="${escapeHtml(featuredStory.href)}"><img src="${escapeHtml(featuredStory.src)}" alt="${escapeHtml(featuredStory.alt)}" width="${featuredStory.width}" height="${featuredStory.height}" fetchpriority="high"></a>
      </div>
      <figcaption>${escapeHtml(featuredStory.caption)}</figcaption>
    </figure>
  </div>
</section>

<section class="band" id="this-week" aria-labelledby="issue-title">
  <div class="wrap">
    <div class="section-head">
      <div>
        <p class="kicker">This week</p>
        <h2 class="serif" id="issue-title">${escapeHtml(issue.heading ?? `Issue ${issue.number} · ${issue.dateLabel}`)}</h2>
      </div>
      <a class="more" href="newsletter/">Browse all issues →</a>
    </div>
    <div class="story-grid">
      ${issue.stories.map((story, index) => `<article class="story${index === 0 ? ' lead' : ''}">
        ${story.film ? `<a class="film-link" data-welcome href="${escapeHtml(story.href)}" aria-label="${escapeHtml(story.linkLabel)}">
          <span class="film-still"><img loading="lazy" src="${escapeHtml(story.film.poster)}" width="1200" height="675" alt=""></span>
          <span class="meta film-label">${escapeHtml(story.label)}</span>
        </a>` : `<p class="meta">${escapeHtml(story.label)}</p>`}
        <h3 class="serif">${escapeHtml(story.title)}</h3>
        <p>${escapeHtml(story.description)}</p>
        <a class="read"${story.film ? " data-welcome" : ""} href="${escapeHtml(story.href ?? issue.href)}">${escapeHtml(story.linkLabel)} →</a>${story.film ? `
        <dialog class="issue-player" aria-label="${escapeHtml(story.title)}">
          <form class="player-top" method="dialog"><strong>${escapeHtml(story.title)}</strong><button autofocus>Close</button></form>
          <video controls playsinline preload="none" poster="${escapeHtml(story.film.poster)}" aria-label="${escapeHtml(story.title)}">
            <source src="${escapeHtml(story.film.src)}" type="video/mp4">
            <track kind="captions" srclang="en" label="English" src="${escapeHtml(story.film.captions)}">
          </video>
          <a href="${escapeHtml(story.href)}">Full player and transcript →</a>
        </dialog>` : ""}
      </article>`).join('')}
    </div>
    <nav class="week-links" aria-label="This week’s schedule and events">
      <a href="/tracker.html#this-week-section">What’s airing this week</a>
      ${issue.eventLink ? `<a href="${escapeHtml(issue.eventLink.href)}">${escapeHtml(issue.eventLink.label)}</a>` : ""}
    </nav>
  </div>
</section>

<section class="tonight" id="tonight" aria-labelledby="tonight-title">
  <div class="wrap">
    <div class="section-head">
      <h2 class="serif" id="tonight-title">On tonight in Bangkok</h2>
      <a class="more" href="tracker.html">Open the full Tracker →</a>
    </div>
    <p id="tonight-status">See the Tracker for the latest dated episodes.</p>
    <ul class="tonight-cards" id="tonight-cards"></ul>
  </div>
</section>

${recognizeHer(catalog)}

<!-- Books -->
<section class="band" id="books">
  <div class="wrap">
    <div class="section-head">
      <div>
        <p class="kicker">Sterling Grey · Books</p>
        <h2 class="serif">Thai GL Weekly Originals</h2><p style="margin:0 0 24px"><a href="/listen/" style="color:inherit;font-weight:600">Listen to Steph read the openings →</a></p>
      </div>
      <a class="more" href="originals.html">All books &amp; free chapters →</a>
    </div>
    <div class="book-grid series-row">
      <article class="book">
        <div class="cover"><img src="assets/homepage/ledger-and-the-rose.webp" alt="Cover of The Ledger and the Rose by Sterling Grey" width="640" height="947" loading="lazy" /></div>
        <div class="body">
          <p class="status">Book One · Out now</p>
          <h3 class="serif"><a href="the-ledger-and-the-rose.html">The Ledger and the Rose</a></h3>
          <p>Two rival lawyers. One case. An attraction neither can afford.</p>
          <p class="price">Ebook $2.99 · Paperback $9.99</p>
          <div class="links"><a href="https://www.amazon.com/dp/B0HR9TVZK7">Kindle</a><a href="https://books.apple.com/us/book/the-ledger-and-the-rose/id6833503045">Apple Books</a><a href="https://www.amazon.com/dp/B0HRB4PT9Q">Paperback</a></div>
        </div>
      </article>
      <article class="book">
        <div class="cover"><img src="assets/homepage/terms-of-surrender.webp" alt="Cover of Terms of Surrender by Sterling Grey" width="640" height="947" loading="lazy" /></div>
        <div class="body">
          <p class="status">Book Two · Out now</p>
          <h3 class="serif"><a href="terms-of-surrender.html">Terms of Surrender</a></h3>
          <p>Anin and Lin return to court, and to each other.</p>
          <p class="price">Ebook $2.99 · Paperback $9.99</p>
          <div class="links"><a href="https://www.amazon.com/dp/B0HSSKMZW4">Kindle</a><a href="https://books.apple.com/us/book/terms-of-surrender/id6838766002">Apple Books</a><a href="https://www.amazon.com/dp/B0HSSDR36W">Paperback</a></div>
        </div>
      </article>
      <article class="book">
        <div class="cover"><img src="assets/homepage/material-breach.webp" alt="Cover of Material Breach by Sterling Grey" width="1000" height="1480" loading="lazy" /></div>
        <div class="body">
          <p class="status">Book Three · Jan 26, 2027</p>
          <h3 class="serif"><a href="material-breach.html">Material Breach</a></h3>
          <p>Twenty-four villas. One forged signature. Twelve days.</p>
          <p class="price">First full-length novel · Pre-order $4.99</p>
          <div class="links"><a href="https://www.amazon.com/dp/B0H7LGF3H9">Kindle</a><a href="https://books.apple.com/us/book/material-breach/id6841059778">Apple Books</a></div>
        </div>
      </article>
    </div>
    <div class="sample-links series-samples">
      <a href="https://thaiglweekly.com/one-in-a-hundred.html">Read the Christmas chapter</a>
      <a href="https://thaiglweekly.com/terms-of-surrender-opening.html">Read the prologue to Book Two</a>
      <span>US prices. Other countries may differ.</span>
    </div>
    <article class="book-strip">
      <img src="assets/homepage/tide-and-shadow.webp" alt="Cover of Tide &amp; Shadow by Sterling Grey" width="720" height="900" loading="lazy" />
      <div>
        <h3 class="serif"><a href="tide-and-shadow.html">Tide &amp; Shadow</a></h3>
        <p>A stand-alone Thai GL romantic thriller. Kindle $2.99 · Paperback $7.99</p>
        <div class="links"><a href="https://www.amazon.com/dp/B0HR9MV7MT">Kindle</a><a href="https://www.amazon.com/dp/B0HR7C648P">Paperback</a><a href="https://thaiglweekly.com/originals/tide-and-shadow-ch1.html">Read Chapter 1 free</a></div>
      </div>
    </article>
    <a class="paper-pack" href="/shop/wallpapers/">
      <img src="/shop/wallpapers/art/03.webp" alt="" loading="lazy" width="58" height="96">
      <span><strong>The Ledger and the Rose wallpapers</strong>Ten designs for your phone and tablet · $5 USD</span>
      <b>Preview the pack →</b>
    </a>
  </div>
</section>

<!-- Tracker -->
<section class="tracker" id="tracker">
  <div class="wrap">
    <div>
      <h2 class="serif">Find a show in the free Tracker</h2>
      <p>Browse Thai GL shows, check their premiere dates and find official viewing links.</p>
    </div>
    <div class="cta">
      <a class="btn btn-gold" href="tracker.html">Open the Tracker</a>
      <a class="fine" href="next-watch.html">Find your next watch</a>
    </div>
  </div>
</section>

<!-- Hosts -->
<section class="band" id="hosts">
  <div class="wrap">
    <div class="section-head">
      <div>
        <p class="kicker">Your hosts</p>
        <h2 class="serif">The voices of the Weekly</h2>
      </div>
    </div>
    <div class="host-grid">
      <div class="host">
        <h3 class="serif">Stephanie Grey</h3>
        <p class="role">Host &amp; Contributing Editor</p>
        <p>Stephanie Grey is a host and contributing editor of Thai GL Weekly.</p>
      </div>
      <div class="host">
        <h3 class="serif">Dao</h3>
        <p class="role">Video Host</p>
        <p>Dao joins Steph at the kitchen table to introduce the week’s stories and help readers find their next show.</p>
      </div>
      <div class="host">
        <h3 class="serif">Anna</h3>
        <p class="role">Contributing Voice</p>
        <p>Anna joins Dao for conversations and specials.</p>
      </div>
    </div>
  </div>
</section>

</main>
<!-- Footer -->
<footer id="footer">
  <div class="wrap">
    <div class="foot-grid">
      <div>
        <h3 class="serif">ThaiGLWeekly</h3>
        <p>Your Thai GL week, brought together — a free weekly newsletter and Tracker from Sterling Grey, with Stephanie, Dao, and Anna.</p>
      </div>
      <div>
        <h3 class="serif">Read</h3>
        <ul>
          <li><a href="#this-week">This week's issue</a></li>
          <li><a href="newsletter/issue-012/">23 November edition</a></li>
          <li><a href="/tracker.html">The Tracker</a></li>
          <li><a id="runaway" href="/unspoken/#runaway">Runaway special issue</a></li>
          <li><a href="#books">Books &amp; free chapters</a></li>
          <li><a href="/shop/">Shop</a></li>
          <li><a href="essays/">Essays</a></li>
          <li><a href="tide-and-shadow-echoes.html">Echoes</a></li>
        </ul>
      </div>
      <div>
        <h3 class="serif">About</h3>
        <ul>
          <li><a href="https://thaiglweekly.com/privacy.html">Privacy</a></li>
          <li><a href="https://thaiglweekly.com/terms.html">Terms</a></li>
          <li><a href="https://thaiglweekly.com/corrections.html">Corrections</a></li>
          <li><a href="https://thaiglweekly.com/refund.html">Refunds</a></li>
          <li><a href="mailto:hello@thaiglweekly.com">Contact</a></li>
        </ul>
      </div>
    </div>
    <div class="foot-base">
      <span>© 2026 Thai GL Weekly · thaiglweekly.com</span>
      <span>Published from New York · Read in Bangkok, Manila, London &amp; everywhere the Angels are</span>
    </div>
  </div>
</footer>

<div class="mobile-subscribe" id="mobile-subscribe" hidden>
  <a class="btn btn-gold" href="#newsletter">Subscribe free</a>
  <button type="button" aria-label="Dismiss subscribe bar">×</button>
</div>
<script type="application/json" id="homepage-airings">${airingsJson}</script>
<script src="js/editorial-home.js" defer></script>
${beacon}</body></html>`;
}
