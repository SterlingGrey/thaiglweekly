#!/usr/bin/env node
import { contentStyle, heatTag } from "./content-style.mjs";
import { readBeaconToken } from './beacon-token.mjs';
import { trackerExtrasData } from './tracker-extras-data.mjs';
import { latestIssueHref } from './newsletter-home.mjs';
/**
 * Emit static HTML from data/series.json.
 * All date-dependent state is computed here via src/lib/schedule.ts.
 * Do not type "this week" as prose.
 *
 *   SITE_OUT=site node --experimental-strip-types scripts/build-site.mjs
 */
import { mkdirSync, writeFileSync, readFileSync, cpSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  computeCatalog,
  formatIct,
  formatStamp,
  groupByDay,
} from "../src/lib/schedule.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.env.SITE_OUT || "site";
const fullAccessReview = false;
const outDir = join(ROOT, OUT);

const catalog = JSON.parse(readFileSync(join(ROOT, "data/series.json"), "utf8"));
const CF_TOKEN = readBeaconToken(join(ROOT, 'data/cloudflare-beacon.txt'));

/** Placeholder field colour per studio. Hand-editable; see the _note in the file. */
const STUDIO_COLOURS = existsSync(join(ROOT, "data/studio-colours.json"))
  ? JSON.parse(readFileSync(join(ROOT, "data/studio-colours.json"), "utf8"))
  : {};
function studioColour(studio) {
  const hex = studio ? STUDIO_COLOURS[studio] : "";
  return typeof hex === "string" && /^#[0-9a-f]{6}$/i.test(hex) ? hex : "";
}

const now = process.env.BUILD_NOW ? Date.parse(process.env.BUILD_NOW) : Date.now();
// Validate every decision before rendering any badges, including the classic fallback.
for (const show of catalog.series) contentStyle(show);
const view = computeCatalog(catalog, now);
// Track published source changes, including artwork, separately from research acceptance.
// Rebuilding the same revision alone does not advance this date.
const trackerUpdatedAt = execFileSync("git", ["log", "-1", "--format=%cI", "--",
  "data", "assets", "src", "scripts", "tracker2.html", "css", "js"],
  {cwd: ROOT, encoding: "utf8"}).trim();
if (!trackerUpdatedAt || !Number.isFinite(Date.parse(trackerUpdatedAt))) throw new Error("Missing Tracker revision date");

function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&" + "amp;")
    .replaceAll("<", "&" + "lt;")
    .replaceAll(">", "&" + "gt;")
    .replaceAll('"', "&" + "quot;");
}

function wordmark(extra = "") {
  return `<span class="tgw-wordmark${extra ? " " + extra : ""}"><span class="r1"><span class="a">THAI</span><span class="b">GL</span></span><span class="bar"></span><span class="r2">Weekly</span></span>`;
}

function verifiedUpdates(series) {
  return (series.verified_updates || []).map(u => `<p class="avail-line"><strong>Fact checked ${esc(u.checked)}:</strong> ${esc(u.note)} <a href="${esc(u.source)}" target="_blank" rel="noreferrer">Source</a></p>`).join("");
}

function reviewNotice() {
 const review = catalog.review_status;
 if (!review) return "";
 return `<details class="tgw-key"><summary>Recent updates and outstanding checks</summary><p>${esc(review.note)}</p><ul>${review.unresolved.map(x => `<li>${esc(catalog.series.find(s => s.id === x.id)?.title || x.id)}: ${esc(x.note)}</li>`).join("")}</ul><p>Existing uncertainty labels and unresolved source conflicts remain in place.</p></details>`;
}

function stamp() {
  return `<div class="stamp" role="status"><span class="ok">Last updated ${esc(formatStamp(trackerUpdatedAt))}</span><span class="hint">Schedule recalculated ${esc(formatStamp(view.generatedAt))} · air dates use Asia/Bangkok</span></div><details class="tgw-key"><summary>Verification details</summary><p>Last full catalog review ${esc(formatStamp(view.verifiedAt))}. Updates can include artwork, features and individual corrections; they do not mean every title was rechecked.</p></details>${reviewNotice()}`;
}

function nav(current) {
  const items = [
    ["index.html", "This week", current === "index"],
    ["tracker.html", "Tracker", current === "tracker"],
    ["essays/", "Essays", false],
    ["subscribe.html", "Monday email", current === "subscribe"],
  ];
  return `<nav class="header-nav">${items
    .map(
      ([href, label, on]) =>
        `<a href="${href}"${on ? ' aria-current="page"' : ""}>${esc(label)}</a>`,
    )
    .join("")}</nav>`;
}

function header(current, subtitle) {
  return `<div class="header">
  <div class="header-title">
    <h1>${wordmark()}</h1>
    <div class="subtitle">${esc(subtitle)}</div>
  </div>
  <div class="header-meta">
    <div>A free companion to the Thai GL Weekly newsletter</div>
    <div class="updated">Last updated ${esc(formatStamp(trackerUpdatedAt))}</div>
  </div>
</div>
${nav(current)}`;
}

function footer() {
  return `<footer class="tgw-foot">
  <div class="tgw-foot-mark">Thai <span>GL</span> Weekly</div>
  <p>Compiled from studio statements, official channels, and established GL outlets.<br>
  We label what we cannot confirm. Corrections run in full. No dating rumours. Ever.</p>
  <div class="tgw-foot-links">
    <a href="index.html">This week</a>
    <a href="tracker.html">Tracker</a>
    <a href="subscribe.html">Subscribe</a>
    <a href="corrections.html">Corrections</a>
    <a href="privacy.html">Privacy</a>
    <a href="terms.html">Terms</a>
    <a href="refund.html">Refunds</a>
    <a href="audience.html">Audience</a>
    <a href="mailto:hello@thaiglweekly.com">hello@thaiglweekly.com</a>
  </div>
</footer>`;
}

function modal() {
  return `<div class="modal" id="yt-modal" role="dialog" aria-modal="true" aria-labelledby="yt-modal-title">
  <div class="modal-card">
    <div class="modal-head">
      <div>
        <p id="yt-modal-title" data-yt-title>Video</p>
        <span>official YouTube player</span>
      </div>
      <button type="button" class="modal-x" data-yt-close aria-label="Close video">×</button>
    </div>
    <div class="modal-frame">
      <iframe title="YouTube player" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
      <div class="modal-fallback">
        <p>This uploader has disabled embedding. The official video is still on YouTube.</p>
        <a class="tgw-cta" data-yt-watch href="#" target="_blank" rel="noreferrer">Open on YouTube</a>
      </div>
    </div>
    <p class="modal-foot">Prefer the official studio or network channel. If the player is blank after a few seconds, <a data-yt-watch href="#" target="_blank" rel="noreferrer">open the video on YouTube</a>.</p>
  </div>
</div>`;
}

function shell({ title, desc, current, extraHead = "", body, showStamp = true, showVideoModal = true }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="icon" type="image/png" href="assets/favicon.png">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<link rel="preload" href="assets/fonts/chakrapetch-600-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/ibmplexsansthai-400-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="css/site.css">
${extraHead}
</head>
<body data-page="${esc(current)}">
${showStamp ? stamp() : ""}
${body}
${showVideoModal ? modal() : ""}
${current === "tracker" ? trackerExtrasData(catalog) + '\n<script src="js/tracker-extras.js?v=rewatch-20261106"></script>' : ""}
<script src="js/site.js"></script>
${cfBeacon()}
</body>
</html>
`;
}

function cfBeacon() {
  if (!CF_TOKEN) {
    return `<!-- Cloudflare Web Analytics: add the token to data/cloudflare-beacon.txt to activate. Cookieless. No personal data. No Google Analytics. -->\n`;
  }
  const payload = JSON.stringify({ token: CF_TOKEN });
  return `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${payload}'></script>\n`;
}

function platClass(name) {
  const n = String(name).toLowerCase();
  if (n.includes("iqiyi")) return "p-iqiyi";
  if (n.includes("wetv")) return "p-wetv";
  if (n.includes("youtube") || n === "yt") return "p-yt";
  if (n.includes("gmm")) return "p-gmm";
  if (n.includes("netflix")) return "p-netflix";
  if (n.includes("ch3") || n.includes("channel 3") || n.includes("3plus") || n.includes("ch3plus")) return "p-ch3";
  if (n.includes("ch7") || n.includes("channel 7") || n.includes("ch7hd")) return "p-ch7";
  if (n.includes("oned") || n.includes("one31") || n.includes("one 31")) return "p-oned";
  if (n.includes("fabel")) return "p-fabel";
  if (n.includes("gaga")) return "p-gaga";
  if (n.includes("monomax")) return "p-monomax";
  return "p-generic";
}

const PLATFORM_DIRECTORY = [
  { name: "GagaOOLala", short: "Gaga", url: "https://www.gagaoolala.com/", group: "international" },
  { name: "YouTube", short: "YouTube", url: "https://www.youtube.com/", group: "international" },
  { name: "WeTV", short: "WeTV", url: "https://wetv.vip/", group: "international" },
  { name: "iQIYI", short: "iQIYI", url: "https://www.iq.com/", group: "international" },
  { name: "Netflix", short: "Netflix", url: "https://www.netflix.com/", group: "international" },
  { name: "Apple TV", short: "Apple TV", url: "https://tv.apple.com/", group: "international" },
  { name: "Monomax", short: "Monomax", url: "https://www.monomax.me/", group: "international" },
  { name: "3Plus", short: "3Plus", url: "https://ch3plus.com/", group: "international" },
  { name: "oneD", short: "oneD", url: "https://www.oned.net/", group: "international" },
  { name: "Viu", short: "Viu", url: "https://www.viu.com/", group: "international" },
  { name: "TrueVisions NOW", short: "True", url: "https://truevisions.co.th/", group: "international" },
  { name: "VIPA", short: "VIPA", url: "https://vipa.me/", group: "international" },
  { name: "onegrand.vip", short: "1G", url: "https://onegrand.vip/", group: "international" },
  { name: "GMMTV", short: "GMMTV", url: "https://www.gmm-tv.com/", group: "thai" },
  { name: "GMM25", short: "GMM25", url: "https://www.gmm25.com/", group: "thai" },
  { name: "one31", short: "one31", url: "https://www.one31.net/", group: "thai" },
  { name: "Channel 3", short: "Ch3", url: "https://www.becworld.com/en/home", group: "thai" },
  { name: "Ch7HD", short: "Ch7HD", url: "https://www.ch7.com/", group: "thai" },
  { name: "Channel 9 MCOT", short: "MCOT", url: "https://www.mcot.net/", group: "thai" },
  { name: "Amarin TV", short: "Amarin", url: "https://www.amarintv.com/", group: "thai" },
  { name: "Thai PBS", short: "PBS", url: "https://www.thaipbs.or.th/", group: "thai" },
  { name: "Workpoint", short: "WP", url: "https://www.workpointtv.com/", group: "thai" },
];

function platformRecord(name) {
  const n = String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return PLATFORM_DIRECTORY.find((p) => {
    const key = p.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (key === n) return true;
    if (key === "youtube" && (n === "yt" || n.includes("youtube"))) return true;
    if (key === "3plus" && (n === "ch3plus" || n === "3plus")) return true;
    if (key === "channel3" && (n === "ch3" || n === "channel3" || n === "channel3hd")) return true;
    if (key === "ch7hd" && (n.includes("ch7") || n.includes("channel7"))) return true;
    if (key === "oned" && n.includes("oned")) return true;
    if (key === "one31" && (n === "one31" || n === "one31hd")) return true;
    return n.includes(key) || key.includes(n);
  });
}

function platformDirectory() {
  const group = (label, key) => `<div class="platform-group"><span class="platform-group-label">${esc(label)}</span><div class="platform-links">${PLATFORM_DIRECTORY
    .filter((p) => p.group === key)
    .map((p) => {
      const cls = platClass(p.name);
      const mark = cls === "p-yt" ? YT_MARK : `<span class="platform-wordmark" aria-hidden="true">${esc(p.short.slice(0, 2))}</span>`;
      return `<a class="platform-link ${cls}" href="${esc(p.url)}" target="_blank" rel="noreferrer" aria-label="Open ${esc(p.name)} homepage">${mark}<span>${esc(p.name)}</span></a>`;
    })
    .join("")}</div></div>`;
  return `<aside class="platform-directory" aria-label="Streaming platforms and Thai broadcasters">
    ${group("Streaming apps and services", "international")}
    ${group("Thai broadcasters and studios", "thai")}
    <p>Availability varies by country. Each title card gives the most specific verified link and territory note we have.</p>
  </aside>`;
}

const YT_MARK = `<span class="yt-mark" aria-hidden="true"></span>`;

function platPills(platforms, series) {
  if (!platforms?.length) return "";
  return `<div class="platform-row">${[...platforms].sort((a, b) => Number(Boolean(b.preferred)) - Number(Boolean(a.preferred)))
    .map((p) => {
      const cls = platClass(p.name);
      const label = p.uncut ? `${p.name} (uncut)` : p.name;
      const mark = cls === "p-yt" ? YT_MARK : "";
      const href = p.url || platformRecord(p.name)?.url;
      const isHome = Boolean(href) && (!p.url || /^https?:\/\/[^/]+\/?(?:[a-z]{2}(?:_[a-z]{2})?|home)?\/?(?:\?.*)?$/i.test(href));
      const actionLabel = isHome ? `${label} · platform homepage ↗` : p.url && p.link_label ? `${label} · ${p.link_label} ↗` : p.preferred ? `${series?.derivedStatus === "upcoming" ? "Show page on" : "Watch on"} ${label} ↗` : label;
      const inner = `${mark}${esc(actionLabel)}`;
      return href
        ? `<a href="${esc(href)}" target="_blank" rel="noreferrer" class="plat ${cls}${p.preferred ? " is-direct-watch" : ""}" aria-label="${esc(actionLabel)} (opens in a new tab)" title="${esc(p.note || (isHome ? "Platform homepage; title-specific viewing link not yet verified" : "Official viewing destination"))}">${inner}</a>`
        : `<span class="plat ${cls}">${inner}</span>`;
    })
    .join("")}</div>`;
}

function confBadge(c) {
  const map = {
    aired: ["conf-aired", "Aired"],
    confirmed: ["conf-confirmed", "Confirmed"],
    announced: ["conf-announced", "Announced"],
    fan_sourced: ["conf-fan", "Fan-sourced"],
    unverified: ["conf-unverified", "Unverified"],
  };
  const [cls, label] = map[c] || map.unverified;
  return `<span class="conf ${cls}">${label}</span>`;
}

function tagRow(series) {
  const bits = [heatTag(series)].filter(Boolean);
  if (series.platforms.some((p) => p.uncut)) bits.push(`<span class="tag tag-uncut">UNCUT</span>`);
  for (const t of series.tags || []) bits.push(`<span class="tag">${esc(t)}</span>`);
  return bits.length ? `<div class="tag-row">${bits.join("")}</div>` : "";
}

function videoBtn(series) {
  const id = series.trailer_youtube_id || series.pilot_youtube_id;
  if (!id) return "";
  const kind = series.trailer_kind || (series.pilot_youtube_id && !series.trailer_youtube_id ? "pilot" : "trailer");
  const label = kind === "pilot" ? "Official pilot" : kind === "teaser" ? "Official teaser" : "Trailer";
  return `<button type="button" class="yt-btn" data-yt="${esc(id)}" data-yt-name="${esc(series.title)}" data-yt-kind="${esc(kind)}">${YT_MARK}${esc(label)}</button>`;
}

const YT_THUMB_PERM =
  "Official-channel YouTube thumbnail, hotlinked from img.youtube.com, for a video already embedded on this page. Not a studio poster.";

/* hqdefault (480x360, letterboxed) exists for every video; maxresdefault does not. */
function youtubeThumb(id, size = "hqdefault") {
  return `https://img.youtube.com/vi/${id}/${size}.jpg`;
}

function imageOf(series) {
  const img = series.image;
  if (img && img.kind === "poster" && img.url) return img;
  const id = series.trailer_youtube_id;
  if (id) {
    return {
      url: youtubeThumb(id),
      kind: "thumbnail",
      source: id,
      permission: YT_THUMB_PERM,
    };
  }
  return { url: null, kind: "none", source: null, permission: null };
}

function artImg(url, alt, kind, eager, videoId) {
  const wh = kind === "poster" ? "" : ` width="480" height="360"`;
  const load = eager ? "eager" : "lazy";
  return `<img class="art-img" src="${esc(url)}" alt="${esc(alt)}"${wh} loading="${load}" decoding="async" referrerpolicy="no-referrer">`;
}

function placeholder(series) {
  const note = series.image_note || "Official artwork not released";
  return `<span class="art-ph-kicker">Thai <span>GL</span> Weekly</span><span class="art-ph-title">${esc(series.title)}</span><span class="art-ph-studio">${esc(series.studio || "")}</span><span class="art-ph-note">${esc(note)}</span>`;
}

/**
 * One slot, 16:9, in every layout. A YouTube thumbnail fills it. A poster
 * (none yet) sits inside it letterboxed, never cropped. Kind none shows a
 * designed placeholder (wordmark, title, studio) on the studio's field colour
 * from data/studio-colours.json. The heat marker lives
 * outside the image, in the card or row body.
 */
function artSlot(series, { layout = "card", eager = false } = {}) {
  const img = imageOf(series);
  const kind = img.kind || "none";
  const playable = Boolean(series.trailer_youtube_id) && kind === "thumbnail";
  const alt = img.alt || `${series.title} · ${kind === "poster" ? "official poster" : "official YouTube thumbnail"}`;

  const wideInner =
    kind === "poster" && img.url
      ? artImg(img.url, alt, "poster", eager)
      : kind === "thumbnail" && img.url
        ? `${artImg(img.url, alt, "thumbnail", eager, series.trailer_youtube_id)}${playable ? `<span class="art-play">${YT_MARK}</span>` : ""}`
        : placeholder(series);

  const field = kind === "none" ? studioColour(series.studio) : "";
  const inner = `<figure class="art-wide${kind === "none" ? " art-ph" : ""}"${field ? ` style="--studio:${field}"` : ""}>${wideInner}</figure>`;
  const cls = `card-media layout-${layout}${playable ? " is-playable" : ""}`;
  if (playable) {
    const vkind = series.trailer_kind || "trailer";
    return `<button type="button" class="${cls}" data-kind="${esc(kind)}" data-yt="${esc(series.trailer_youtube_id)}" data-yt-name="${esc(series.title)}" data-yt-kind="${esc(vkind)}" aria-label="Play ${esc(series.title)} ${esc(vkind)}">${inner}</button>`;
  }
  return `<div class="${cls}" data-kind="${esc(kind)}">${inner}</div>`;
}

function factsLine(series) {
  const bits = [];
  if (series.novel) bits.push(`Source novel: ${esc(series.novel)}`);
  if (series.runtime) bits.push(`Runtime: ${esc(series.runtime)}`);
  return bits.length ? `<p class="show-facts">${bits.join(" · ")}</p>` : "";
}

function sourceLine(series) {
  if (!series.sources?.length) return "";
  const parts = series.sources.map((s) => {
    const checked = s.checked ? ` (checked ${esc(s.checked)})` : "";
    if (s.url) return `<a href="${esc(s.url)}" target="_blank" rel="noreferrer">${esc(s.label)}</a>${checked}`;
    return `${esc(s.label)}${checked}`;
  });
  return `<p class="src-line">Sources: ${parts.join("; ")}</p>`;
}

function conflictBox(series) {
  if (!series.conflicts?.length) return "";
  return series.conflicts
    .map((c) => {
      const claims = (c.claims || [])
        .map(
          (cl) =>
            `<li>${esc(cl.claim)} <span style="color:var(--text-dim)">· ${esc(cl.source)}</span></li>`,
        )
        .join("");
      return `<div class="conflict"><h4>⚠ Conflict: ${esc(c.topic)}</h4><ul>${claims}</ul><p style="margin-top:6px">Weight: ${esc(c.weight)}</p></div>`;
    })
    .join("");
}

function availabilitySummary(series) {
  if (series.availability_summary) return series.availability_summary;
  const note = String(series.availability_note || "").trim();
  if (!note) return "";
  const first = note.match(/^.*?[.!?](?:\s|$)/)?.[0]?.trim() || note;
  return first.length > 190 ? `${first.slice(0, 187).trim()}…` : first;
}

function versionHistory(series) {
  if (!series.version_history?.length) return "";
  const items = series.version_history
    .map((version) => {
      const date = version.date ? `<span class="version-date">${esc(version.date)}</span>` : "";
      const runtime = version.runtime ? `<span class="version-runtime">${esc(version.runtime)}</span>` : "";
      const note = version.note ? `<p>${esc(version.note)}</p>` : "";
      return `<li><div class="version-heading"><strong>${esc(version.label)}</strong>${date}${runtime}</div>${note}</li>`;
    })
    .join("");
  return `<div class="version-history"><h4>Version history</h4><ol>${items}</ol></div>`;
}

function evidencePanel(series) {
  const fullAvailability = String(series.availability_note || "").trim();
  const summary = String(availabilitySummary(series) || "").trim();
  const availabilityDetail = fullAvailability && fullAvailability !== summary
    ? `<p class="evidence-availability"><strong>Availability:</strong> ${esc(fullAvailability)}</p>`
    : "";
  const versions = versionHistory(series);
  const conflicts = conflictBox(series);
  const sources = sourceLine(series);
  const review = series.heat_review;
  const styleNote = review ? `<p class="style-review"><strong>On-screen intimacy</strong> · ${esc(review.basis)} Reviewed ${esc(review.checked)}. ${review.evidence.map(({episode,url,kind}) => `<a href="${esc(url)}" target="_blank" rel="noreferrer">${episode === 'film' ? 'Film' : 'Episode ' + episode} ${kind === 'clip' ? 'clip' : 'review'}</a>`).join(' · ')}</p>` : "";
  if (!availabilityDetail && !versions && !conflicts && !sources && !styleNote) return "";
  const summaryLabel = versions ? "Version history, sources, and notes" : "Sources and detailed notes";
  return `<details class="card-evidence"><summary>${summaryLabel}</summary><div class="card-evidence-body">${styleNote}${versions}${availabilityDetail}${conflicts}${sources}</div></details>`;
}

/**
 * Episode pins. Dated series compute each pin from airs_at. A finished series
 * with no dated episodes (wrapped or library) shows every pin as aired, so
 * the watched marks the old tracker offered on wrapped cards still work.
 */
function epTrack(series, { hint = true, compact = false, current = 0 } = {}) {
  const total = series.total_episodes;
  if (!total) return "";
  const dated = Boolean(series.episodes?.length);
  const finished = !dated && (series.derivedStatus === "wrapped" || series.derivedStatus === "library");
  if (!dated && !finished) return "";
  // A released stream can be confirmed before its original air date is known.
  const proof = series.streaming_verified;
  const through = proof && Date.parse(proof.checked) <= view.now ? proof.through : 0;
  const nextN = series.nextEpisode?.number ?? 0;
  const pills = [];
  for (let i = 1; i <= total; i++) {
    const ep = series.episodes.find((e) => e.number === i);
    const streamingOnly = !ep && i <= through;
    const aired = ep ? Date.parse(ep.airs_at) <= view.now : streamingOnly || finished || i <= series.airedCount;
    const isNext = nextN === i;
    const isFinale = series.total_episodes != null && i === series.total_episodes && isNext;
    let cls = "ep-future";
    if (isFinale) cls = "ep-finale-pin";
    else if (isNext) cls = "ep-next";
    else if (aired) cls = "ep-aired";
    const title = isFinale
      ? `EP ${i} — series finale`
      : isNext
        ? `EP ${i} — next up`
        : aired
          ? `EP ${i} ${streamingOnly ? "listed for streaming" : "aired"}. Click to mark watched.`
          : `EP ${i} — upcoming`;
    pills.push(
      `<button type="button" class="ep-pill ${cls}${i === current ? " ep-this" : ""}" data-ep="${i}" title="${esc(title)}" ${cls === "ep-future" ? "disabled" : ""}><span>${i}</span></button>`,
    );
  }
  const hintLine = hint ? `<p class="ep-hint">Click an aired or next pill to mark it watched (pink ✓). Progress stays in this browser.</p>` : "";
  return `<div class="ep-track${compact ? " ep-track-compact" : ""}" data-show="${esc(series.id)}" data-total="${total}">${pills.join("")}</div>${hintLine}`;
}

function ictLine(iso, unverified) {
  if (unverified) return "time not confirmed";
  const t = formatIct(iso);
  return `<span data-air-at="${esc(iso)}">${t.day} ${t.date} · ${t.time} ICT</span>`;
}

function seriesCard(series, { compact = false } = {}) {
  const isFilm = series.format === "film";
  const isSpecial = series.format === "anthology_segment";
  const isGlRelated = series.format === "gl_related";
  const isReleasedLibrary = isFilm || isSpecial || isGlRelated;
  const confidenceMark = isReleasedLibrary
    ? `<span class="conf conf-aired">Released</span>`
    : confBadge(series.confidence);
  const next = series.nextEpisode;
  const isFinaleNext = next?.state === "finale";
  const isPenultNext = next?.state === "penultimate";
  const cardClass = [
    compact ? "compact-card" : "show-card",
    !compact && isFinaleNext ? "is-finale" : "",
    !compact && isPenultNext ? "is-penult" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const filter = esc(
    `${series.title} ${series.title_th} ${series.pairing} ${series.pairing_actors || ""} ${series.studio} ${(series.platforms || []).map((p) => p.name).join(" ")} ${(series.tags || []).join(" ")} ${(series.version_history || []).map((v) => `${v.label || ""} ${v.date || ""} ${v.runtime || ""} ${v.note || ""}`).join(" ")}`,
  );
  const banner = isFinaleNext
    ? `<p class="card-banner finale">🏁 Series Finale</p>`
    : isPenultNext
      ? `<p class="card-banner penult">Penultimate episode</p>`
      : "";
  const statusCls =
    isFinaleNext
      ? "status-finale"
      : series.derivedStatus === "upcoming"
        ? "status-soon"
        : series.derivedStatus === "airing"
          ? "status-airing"
          : "status-wrapped";
  const statusLabel = isFinaleNext
    ? "Finale"
    : series.derivedStatus === "upcoming"
      ? "Soon"
      : series.derivedStatus === "airing"
        ? "Airing"
        : "Wrapped";

  if (compact) {
    return `<div class="${cardClass}" data-filter="${filter}" data-confidence="${esc(series.confidence)}" data-series-id="${esc(series.id)}" data-studio="${esc(series.studio || "")}" id="card-${esc(series.id)}">
      ${artSlot(series, { layout: "compact" })}
      <div class="cc-title">${esc(series.title)} ${confidenceMark}</div>
      <div class="cc-pairing">${esc(series.pairing)}</div>
      <div class="cc-meta"><span>${esc(series.studio)}${series.year ? ` · ${series.year}` : ""}</span>${heatTag(series)}<span class="cc-done">${isFilm ? esc(series.runtime || "Film") : isSpecial ? "1 special" : series.total_episodes ? series.total_episodes + " eps" : ""}</span></div>
      ${epTrack(series, { hint: false })}
      ${factsLine(series)}
      ${platPills(series.platforms, series)}
      ${videoBtn(series)}
    ${verifiedUpdates(series)}
      ${isReleasedLibrary && availabilitySummary(series) ? `<p class="avail-line">${esc(availabilitySummary(series))}</p>` : ""}
      ${isReleasedLibrary || series.heat_review ? evidencePanel(series) : ""}
    </div>`;
  }

  const schedule = next
    ? `<div class="schedule-box${isFinaleNext ? " is-finale" : isPenultNext ? " is-penult" : ""}">
        <div class="sch-row"><span><span class="sch-label">Airs:</span> <span class="sch-val">${esc(series.day_of_week || "")} ${esc(series.air_time_ict ? series.air_time_ict + " ICT" : "")}</span></span></div>
        <div class="sch-row" style="margin-top:4px"><span><span class="sch-label">Latest:</span> <span class="sch-val">${series.latestAired ? "EP " + series.latestAired.number + " (" + formatIct(series.latestAired.airs_at).date + ")" : "none yet"}</span></span><time class="sch-next" datetime="${esc(next.airs_at)}">EP ${next.number} — ${ictLine(next.airs_at, next.time_unverified)}</time></div>
      </div>`
    : series.finaleAired
      ? `<div class="schedule-box"><span class="sch-val">Finale aired.</span></div>`
      : series.wrap_note
        ? `<div class="schedule-box">${esc(series.wrap_note)}</div>`
        : "";

  const availSummary = availabilitySummary(series);
  return `<article class="${cardClass}" data-filter="${filter}" data-confidence="${esc(series.confidence)}" data-series-id="${esc(series.id)}" data-studio="${esc(series.studio || "")}" id="card-${esc(series.id)}">
    ${banner}
    ${artSlot(series, { layout: "card" })}
    <div class="card-top">
      <div>
        <div class="show-title">${esc(series.title)}${series.title_th ? ` <span class="th">${esc(series.title_th)}</span>` : ""} ${confidenceMark}</div>
        <div class="show-pairing">${esc(series.pairing)}${series.pairing_actors ? ` (${esc(series.pairing_actors)})` : ""}</div>
        <div class="show-studio">${esc(series.studio)}${series.director ? " · " + esc(series.director) : ""}${series.logline ? " · " + esc(series.logline) : ""}</div>
      </div>
      <div class="status-chip ${statusCls}">${statusLabel}</div>
    </div>
    ${factsLine(series)}
    ${epTrack(series)}
    ${schedule}
    ${platPills(series.platforms, series)}
    ${tagRow(series)}
    ${videoBtn(series)}
    ${verifiedUpdates(series)}
    ${availSummary ? `<p class="avail-line">${esc(availSummary)}</p>` : ""}
    ${evidencePanel(series)}
  </article>`;
}

function episodeRow(ep) {
  const t = formatIct(ep.airs_at);
  /* ep.series is the raw record; the computed one carries nextEpisode and derivedStatus. */
  const computed = view.series.find((s) => s.id === ep.series.id) || ep.series;
  const isFinale = ep.state === "finale";
  const isPenult = ep.state === "penultimate";
  const isPremiere = ep.number === 1 && !ep.isPast;
  const cls = [
    "schedule-box",
    "week-row",
    isFinale ? "is-finale" : "",
    isPenult ? "is-penult" : "",
    isPremiere ? "is-premiere" : "",
    ep.isTonight ? "is-tonight" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const flag = isFinale
    ? `<strong style="color:var(--red)">🏁 ${esc(t.day)} ${esc(t.date)} — ${esc(ep.series.title)} FINALE</strong>`
    : isPremiere
      ? `<strong style="color:var(--green)">${esc(t.day)} ${esc(t.date)} — ${esc(ep.series.title)} PREMIERE</strong>`
      : isPenult
        ? `<strong style="color:var(--amber)">${esc(t.day)} ${esc(t.date)} — ${esc(ep.series.title)} · penultimate</strong>`
        : `<strong style="color:var(--text)">${esc(t.day)} ${esc(t.date)} — ${esc(ep.series.title)}</strong>`;
  const time = ep.time_unverified ? "time not confirmed" : `${t.time} ICT`;
  const state = ep.isPast ? "Aired" : ep.isTonight ? "Tonight" : "";
  return `<div class="${cls}" style="padding:12px 14px">
    ${artSlot(ep.series, { layout: "row" })}
    <div class="week-row-body">
    <div class="sch-row"><span>${flag} <span style="color:var(--text-dim)">EP ${ep.number}${ep.series.total_episodes ? "/" + ep.series.total_episodes : ""} · ${esc(ep.series.pairing)} · ${esc(time)}${state ? " · " + state : ""}</span></span><span class="sch-val">${esc((ep.series.platforms || []).map((p) => (p.uncut ? p.name + " uncut" : p.name)).join(" / "))}</span></div>
    ${isFinale ? `<p class="card-banner finale" style="margin-top:6px">Series Finale</p>` : ""}
    ${isPenult ? `<p class="card-banner penult" style="margin-top:6px">Penultimate episode</p>` : ""}
    <div class="platform-row" style="margin-top:8px">${(ep.series.platforms || []).map((p) => {
      const cls = platClass(p.name);
      const mark = cls === "p-yt" ? YT_MARK : "";
      return `<span class="plat ${cls}">${mark}${esc(p.uncut ? p.name + " (uncut)" : p.name)}</span>`;
    }).join("")}${heatTag(ep.series)}${videoBtn(ep.series)}</div>
    <div class="row-foot">${confBadge(ep.series.confidence)}${epTrack(computed, { hint: false, compact: true, current: ep.number })}</div>
    </div>
  </div>`;
}

/** A section with nothing in it is not rendered. `always` keeps it (Tonight). */
function section({ title, labelClass, count, peek, note, inner, open = false, id, always = false, cls = "" }) {
  if (count === 0 && !always) return "";
  return `<div class="section${cls ? " " + cls : ""}" data-open="${open ? "1" : "0"}" data-title="${esc(title)}"${always ? ` data-always-open="1"` : ""}${id ? ` id="${id}"` : ""}>
    <div class="section-header" role="button" tabindex="0" aria-expanded="${open ? "true" : "false"}">
      <h2 class="${labelClass}">${esc(title)}</h2>
      <span class="badge">${count}</span>
      <span class="acc-chevron" aria-hidden="true">▶</span>
    </div>
    <span class="acc-peek">${esc(peek)}</span>
    <div class="acc-body"><div class="acc-inner"><div class="acc-pad">
      ${note ? `<p class="section-note">${note}</p>` : ""}
      ${inner}
    </div></div></div>
  </div>`;
}

function hotCards(takes) {
  if (!takes.length) {
    return `<p class="section-note">Public activity from the last seven days only. Older items roll off. Nothing confirmed in that window.</p>`;
  }
  return `<div class="hot-grid">${takes
    .map((h) => {
      const kind = String(h.kind || "note").toLowerCase();
      const ht = "ht-" + kind.replace(/\s+/g, "");
      return `<article class="hot-card">
        <div class="hot-couple">${esc(h.couple)} <span class="hot-tag ${ht}">${esc(h.kind)}</span></div>
        <div class="hot-actors">${esc(h.actors)}</div>
        <div class="hot-item"><span class="hot-date">${esc(h.date)}</span> ${esc(h.text)}${h.source_label ? ` <span style="color:var(--text-dim)">· ${esc(h.source_label)}</span>` : ""}</div>
      </article>`;
    })
    .join("")}</div>`;
}

function legend() {
  return `<details class="tgw-key" id="verification-key"><summary>What the verification labels mean</summary><div class="keybody"><div class="legend-bar">
  <span class="legend-title">Confidence</span>
  <span class="conf conf-aired">Aired / released</span> <span>episodes or film have been publicly released</span>
  <span class="conf conf-confirmed">Confirmed</span> <span>studio or platform has given a date</span>
  <span class="conf conf-announced">Announced</span> <span>studio named it, no date yet</span>
  <span class="conf conf-fan">Fan-sourced</span> <span>fan accounts only, no studio statement</span>
  <span class="conf conf-unverified">Unverified</span> <span>contradictory or unsourced, do not rely on</span>
  <span style="width:100%"></span>
  <span class="legend-title">On-screen intimacy</span>
  <span class="tag tag-heat">🔥 Bold</span> <span>Extended or more explicit intimate scenes are shown on screen.</span>
  <span class="tag tag-tame">❄ Mainstream</span> <span>Affection and kissing, with further intimacy brief or implied.</span>
  <span>These labels describe intimacy in the episodes reviewed. A missing badge means we haven’t rated the title. Check the platform for age guidance and other content warnings.</span>
</div></div></details>`;
}

function subStrip() {
  // The dated ranking prompt ends with the signup experiment, Friday 5 PM ET.
  if (now < Date.parse("2026-10-16T21:00:00Z")) return `<aside class="tgw-sub" aria-label="Free Monday newsletter">
  <div class="tgw-sub-copy"><b>What’s on this week?</b> Get the viewing guide, our cover story and essays in one free Monday email.</div>
  <a class="tgw-cta" href="subscribe.html">Get the free Monday email</a>
</aside>`;
  return `<div class="tgw-sub">
  <div class="tgw-sub-copy"><b>This tracker is free.</b> The other half is a Monday email: the week ahead, every claim sourced, and the disagreements shown instead of quietly settled. Free to join.</div>
  <a class="tgw-cta" href="subscribe.html">Get the Monday email</a>
</div>`;
}

function notesPanel() {
  const upcoming = view.upcomingWeek.slice(0, 5);
  if (!upcoming.length) return "";
  const items = upcoming
    .map((ep) => {
      const t = formatIct(ep.airs_at);
      const extra =
        ep.state === "finale" ? " finale" : ep.number === 1 ? " premieres" : "";
      return `<span class="note-item"><span class="note-show">${esc(ep.series.title)}</span> EP ${ep.number}${extra} → ${esc(t.date)} (${esc(t.day)})</span>`;
    })
    .join("");
  return `<div id="notes-panel"><span class="note-label">📺 UP NEXT:</span>${items}</div>`;
}

function buildIndex() {
  const upcoming = view.upcomingWeek;
  const tonightUpcoming = upcoming.filter((e) => e.isTonight);
  const tonightAired = view.tonight.filter((e) => e.isPast);
  const rest = upcoming.filter((e) => !e.isTonight);
  const days = groupByDay(rest);
  const ictDay = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", weekday: "long" }).format(new Date(view.now));

  const tonightInner =
    tonightUpcoming.length === 0 && tonightAired.length === 0
      ? `<p class="section-note">Nothing airs in Thailand tonight.</p>`
      : `<div class="week-list">${[...tonightUpcoming, ...tonightAired].map(episodeRow).join("")}</div>`;

  const weekInner =
    days.length === 0
      ? `<p class="section-note">No dated episodes in this window.</p>`
      : days
          .map(([day, eps]) => {
            const label = formatIct(eps[0].airs_at);
            return `<div class="day-group"><h3>${esc(label.day)} ${esc(label.date)}</h3><div class="week-list">${eps.map(episodeRow).join("")}</div></div>`;
          })
          .join("");

  const airedInner = view.airedThisWeek.length
    ? `<ul class="aired-list">${view.airedThisWeek
        .map((ep) => {
          const t = formatIct(ep.airs_at);
          return `<li><span>${esc(ep.series.title)} · EP ${ep.number}${ep.state === "finale" ? ' <span class="card-banner finale">Series Finale</span>' : ""}</span><span style="color:var(--text-dim)">${esc(t.day)} ${esc(t.date)} · aired</span></li>`;
        })
        .join("")}</ul>`
    : `<p class="section-note">Nothing in the last seven days sits in this catch-up list.</p>`;

  const body = `${header("index", "What's on Thai GL this week · times in GMT+7")}
  <div class="stats-bar">
    <div class="stat-pill"><span class="dot dot-airing"></span> ${view.airing.length} Currently airing</div>
    <div class="stat-pill"><span class="dot dot-soon"></span> ${view.upcoming.length} Coming soon</div>
    <div class="stat-pill"><span class="dot dot-wrapped"></span> ${view.wrapped.length} Wrapped</div>
  </div>
  <div class="page">
    ${subStrip()}
    <section class="week-hero">
      <p class="week-kicker">One screen. This week only.</p>
      <h1>What is on Thai GL this week</h1>
      <p>Times are Bangkok time (GMT+7). It is ${esc(ictDay)} in Bangkok.</p>
    </section>
    ${legend()}
    ${section({
      title: "Tonight",
      labelClass: "hot-label",
      count: tonightUpcoming.length + tonightAired.length,
      peek: "What airs in Thailand tonight.",
      inner: tonightInner,
      open: true,
      always: true,
      cls: "section-tonight",
    })}
    ${section({
      title: "Next seven days",
      labelClass: "airing-label",
      count: rest.length,
      peek: `${view.weekStart} through ${view.weekEnd} (Asia/Bangkok).`,
      note: `${view.weekStart} through ${view.weekEnd} (Asia/Bangkok).`,
      inner: weekInner,
      open: true,
    })}
    ${section({
      title: "Already aired, last seven days",
      labelClass: "wrapped-label",
      count: view.airedThisWeek.length,
      peek: "Aired in the last seven days.",
      inner: airedInner,
      open: true,
    })}
    ${footer()}
  </div>`;

  return shell({
    title: "Thai GL Weekly — What is on this week",
    desc: "Tonight and the next seven days of Thai GL, computed from air dates in Asia/Bangkok.",
    current: "index",
    body,
  });
}

function buildTracker() {
  const airing = view.airing;
  const upcoming = view.upcoming;
  const wrapped = view.wrapped;
  const library = view.library;
  const movies = library.filter((s) => s.format === "film");
  const specials = library.filter((s) => s.format === "anthology_segment");
  const glRelated = library.filter((s) => s.format === "gl_related");
  const completed = [
    ...wrapped,
    ...library.filter((s) => s.format !== "film" && s.format !== "anthology_segment" && s.format !== "gl_related"),
  ];
  const completed2026 = completed.filter((s) => s.year === 2026);
  const completed2025 = completed.filter((s) => s.year === 2025);
  const completed2024 = completed.filter((s) => s.year === 2024);
  const completed2023 = completed.filter((s) => s.year === 2023);
  const completed2022 = completed.filter((s) => s.year === 2022);

  const stat = ({ href, dot, count, label }) => `<a class="stat-pill" href="#${esc(href)}"><span class="dot ${dot}"></span><span><strong>${count}</strong> ${esc(label)}</span></a>`;

  const body = `${header("tracker", "The sourced Thai GL series tracker")}
  ${subStrip()}
  ${platformDirectory()}
  <div class="stats-bar">
    ${stat({ href: "currently-airing", dot: "dot-airing", count: airing.length, label: "Currently Airing" })}
    ${stat({ href: "coming-soon", dot: "dot-soon", count: upcoming.length, label: "Coming Soon" })}
    ${stat({ href: "completed-2026", dot: "dot-wrapped", count: completed2026.length, label: "Concluded in 2026" })}
    ${stat({ href: "completed-2025", dot: "dot-archive", count: completed2025.length, label: "2025 Series Archive" })}
    ${stat({ href: "completed-2024", dot: "dot-archive", count: completed2024.length, label: "Complete 2024 Archive" })}
    ${stat({ href: "completed-2023", dot: "dot-archive", count: completed2023.length, label: "Complete 2023 Archive" })}
    ${stat({ href: "completed-2022", dot: "dot-archive", count: completed2022.length, label: "2022 Archive" })}
    ${stat({ href: "thai-gl-related", dot: "dot-archive", count: glRelated.length, label: "GL-Related Stories" })}
    ${stat({ href: "thai-gl-specials", dot: "dot-archive", count: specials.length, label: "Specials & Anthology" })}
    ${stat({ href: "thai-gl-movies", dot: "dot-archive", count: movies.length, label: "Thai GL Movies" })}
  </div>
  <div class="page">
    <section class="search-panel" aria-labelledby="tracker-search-title">
      <p class="search-kicker">Search the whole tracker</p>
      <h2 id="tracker-search-title">Find a series, movie, special, or pair</h2>
      <p class="search-intro">Type a title, pair, actor, studio, or platform. Matching shelves open automatically.</p>
      <div class="filter-row">
        <label class="filter-field filter-main"><span>Search</span><input id="filter-q" type="search" placeholder="Try “Ginny”, “Chasing Love”, or “GagaOOLala”" autocomplete="off"></label>
        <label class="filter-field"><span>Verification status <span class="optional">(optional)</span></span><select id="filter-conf">
          <option value="all">Any verification status</option>
          <option value="aired">Released or episodes aired</option>
          <option value="confirmed">Official date confirmed</option>
          <option value="announced">Announced, no date</option>
          <option value="fan_sourced">Fan report only</option>
          <option value="unverified">Conflicting or unverified</option>
        </select></label>
        <button class="tgw-btn filter-clear" id="filter-clear" type="button" hidden>Clear search</button>
      </div>
      <div class="search-feedback" aria-live="polite"><span id="filter-results">Showing all tracker entries.</span><a href="#verification-key">What do the verification labels mean?</a></div>
      <div class="search-empty" id="filter-empty" hidden><strong>No matches.</strong> Try a shorter title, one actor’s name, or reset the verification status.</div>
    </section>
    ${legend()}
    <div class="archive-scope"><strong>Archive scope:</strong> Thai productions only. Released scripted series and miniseries are counted in the yearly archives when a women-loving-women romance is central. A continuing series stays under the year it first premiered. Feature films, one-off anthology segments, and substantial sapphic stories inside broader ensemble dramas have their own shelves and do not inflate the standalone-series totals. Small independent web shorts, microdramas, pilots, and incidental moments remain outside this tracker unless reader demand makes one worth adding.</div>
    ${section({
      title: "Currently Airing",
      labelClass: "airing-label",
      count: airing.length,
      peek: "Full cards, platforms, episode progress.",
      note: "Tip: click an aired or next episode pill to mark it watched (pink ✓). Your progress saves in this browser.",
      inner: `<div class="airing-grid">${airing.map((s) => seriesCard(s)).join("") || "<p class='section-note'>None.</p>"}</div>`,
      open: true,
      id: "currently-airing",
    })}
    ${section({
      title: "Coming Soon",
      labelClass: "soon-label",
      count: upcoming.length,
      peek: "Dated premieres and announced projects.",
      inner: `<div class="soon-grid">${upcoming.map((s) => seriesCard(s)).join("")}</div>`,
      open: true,
      id: "coming-soon",
    })}
    ${section({
      title: "Concluded in 2026",
      labelClass: "wrapped-label",
      count: completed2026.length,
      peek: "Series whose finales have aired.",
      inner: `<div class="wrapped-grid">${completed2026.map((s) => seriesCard(s, { compact: true })).join("")}</div>`,
      open: false,
      id: "completed-2026",
    })}
    ${section({
      title: "2025 Series Archive",
      labelClass: "wrapped-label",
      count: completed2025.length,
      peek: "24 qualifying full-length series and anthology arcs, audited to the published scope; films and short-form productions are categorized separately.",
      inner: `<div class="wrapped-grid">${completed2025.map((s) => seriesCard(s, { compact: true })).join("")}</div>`,
      open: false,
      id: "completed-2025",
    })}
    ${section({
      title: "Complete 2024 Archive",
      labelClass: "wrapped-label",
      count: completed2024.length,
      peek: "17 released series and qualifying spin-offs, audited to the published scope.",
      inner: `<div class="wrapped-grid">${completed2024.map((s) => seriesCard(s, { compact: true })).join("")}</div>`,
      open: false,
      id: "completed-2024",
    })}
    ${section({
      title: "Complete 2023 Archive",
      labelClass: "wrapped-label",
      count: completed2023.length,
      peek: "Three released series, audited to the published scope. Films appear below.",
      inner: `<div class="wrapped-grid">${completed2023.map((s) => seriesCard(s, { compact: true })).join("")}</div>`,
      open: false,
      id: "completed-2023",
      always: true,
    })}
    ${section({
      title: "2022 Archive",
      labelClass: "wrapped-label",
      count: completed2022.length,
      peek: "GAP remains the sole standalone GL romance; substantial 2022 sapphic stories in broader dramas are separated below.",
      inner: `<div class="wrapped-grid">${completed2022.map((s) => seriesCard(s, { compact: true })).join("")}</div>`,
      open: false,
      id: "completed-2022",
    })}
    ${section({
      title: "Thai GL-Related Dramas",
      labelClass: "wrapped-label",
      count: glRelated.length,
      peek: "Substantial sapphic stories inside broader dramas, counted separately from standalone GL series.",
      note: "These entries are searchable and historically relevant, but the women-loving-women relationship is not a mutual central lead romance. They do not inflate the yearly standalone-series totals.",
      inner: `<div class="wrapped-grid">${glRelated.map((s) => seriesCard(s, { compact: true })).join("")}</div>`,
      open: false,
      id: "thai-gl-related",
      always: true,
    })}
    ${section({
      title: "Thai GL Specials & Anthology Segments",
      labelClass: "wrapped-label",
      count: specials.length,
      peek: "One-off specials and named GL segments, counted separately from standalone series.",
      note: "These entries are searchable but do not inflate the yearly standalone-series totals.",
      inner: `<div class="wrapped-grid">${specials.map((s) => seriesCard(s, { compact: true })).join("")}</div>`,
      open: false,
      id: "thai-gl-specials",
      always: true,
    })}
    ${section({
      title: "Thai GL Movies",
      labelClass: "wrapped-label",
      count: movies.length,
      peek: "Feature-length Thai films with central women-loving-women stories.",
      note: "Movies are searchable but counted separately from television and web series.",
      inner: `<div class="wrapped-grid">${movies.map((s) => seriesCard(s, { compact: true })).join("")}</div>`,
      open: false,
      id: "thai-gl-movies",
      always: true,
    })}
    <section class="tracker-help" aria-labelledby="tracker-help-title">
      <h2 id="tracker-help-title">Reading the Tracker</h2>
      <details class="card-evidence"><summary>Why do episode counts sometimes disagree?</summary><div class="card-evidence-body"><p>Studios, streaming platforms and databases sometimes list different totals. Specials, bonus episodes and separate TV or uncut editions can explain a difference; sometimes the count is simply unconfirmed.</p><p>Open a title’s “Sources and detailed notes” to see the evidence and unresolved disagreement. We give official studio and platform information priority and keep uncertain totals labeled. An expected finale date follows the recorded schedule and episode count; it can change when new evidence arrives.</p></div></details>
      <details class="card-evidence"><summary>Can I watch every listed show in my country?</summary><div class="card-evidence-body"><p>Availability and subtitles vary by country and can change. Use the official viewing links on each title card and check its territory notes. A series being listed here does not guarantee that every platform will play it where you live.</p></div></details>
    </section>
    ${subStrip()}
    ${footer()}
  </div>
  ${notesPanel()}`;

  return shell({
    title: "Thai GL Weekly — The Series Tracker",
    desc: "Full verified Thai GL series and movie tracker. Every fact sourced. Every rumor labeled.",
    current: "tracker",
    body,
  });
}

const confirmationAssets = `<link rel="stylesheet" href="/css/newsletter-confirmation.css?v=20261213c">
<script type="module" src="/js/newsletter-confirmation.js?v=20261213b"></script>`;

function buildSubscribe() {
  if (fullAccessReview) return buildFullAccessReview("subscribe", { header, footer, shell });
  const extraHead = `${confirmationAssets}
<script>
(function(w,d,e,u,f,l,n){w[f]=w[f]||function(){(w[f].q=w[f].q||[]).push(arguments);},l=d.createElement(e),l.async=1,l.src=u,n=d.getElementsByTagName(e)[0],n.parentNode.insertBefore(l,n);})
(window,document,'script','https://assets.mailerlite.com/js/universal.js','ml');
ml('account', '2598833');
</script>`;
  const body = `<header class="subscribe-header" style="max-width:680px;margin:0 auto;padding:20px 24px 0;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">
    <a href="tracker.html" aria-label="Thai GL Weekly Tracker">${wordmark()}</a>
    <a href="tracker.html" style="font-size:.9rem">Browse the free Tracker</a>
  </header>
  <main class="prose" style="padding-top:24px">
    <h1>The Monday brief</h1>
    <p>Every Monday, get our Thai GL cover story, essays and a guide to what’s airing. It’s free, and the Tracker is open to everyone.</p>
    <div class="signup">
      <h2>Subscribe free</h2>
      <p class="sub">No cost, no app, no spam. Unsubscribe in one click.</p>
      <div class="embed"><div class="ml-embedded" data-form="mO4Dhh"></div></div>
      <p id="signup-confirmation-note" class="confirmation-note" style="margin:14px 0;text-align:center;font-size:1rem;line-height:1.6;color:var(--text)"><strong>Then check your inbox and click the confirmation link.</strong><br>That’s when your subscription to Thai GL Weekly starts.</p>
      <details class="signup-rescue" style="margin:16px auto;padding:14px 18px;border:1px solid #b89c67;border-radius:12px;text-align:left;line-height:1.55">
        <summary style="cursor:pointer;font-weight:700">No confirmation email?</summary>
        <p>Look in Spam, Junk or Promotions for Thai GL Weekly. If you still can’t find it, enter the same email address above and submit the form again for a fresh link.</p>
        <a style="color:inherit;text-decoration:underline" href="mailto:hello@thaiglweekly.com?subject=Newsletter%20confirmation%20help">Ask us for help</a>
      </details>
      <p class="fineprint">One free newsletter a week. We never sell your email address or add you to unrelated mailing lists. Unsubscribe whenever you like.</p>
    </div>
    <section class="gets" aria-labelledby="inbox-heading">
      <h2 id="inbox-heading">What lands in your inbox</h2>
      <p><a href="${esc(latestIssueHref)}">Read the latest web edition <span aria-hidden="true">→</span></a></p>
      <ul>
        <li><b>The cover story</b> <span>Get to know the actresses behind your favorite roles, on set and on tour.</span></li>
        <li><b>A video welcome</b> <span>Steph introduces the issue, often with Dao at the kitchen table.</span></li>
        <li><b>Essays for subscribers</b> <span>Some of our essays on life on set and in the fandom appear only in your inbox.</span></li>
        <li><b>Your viewing guide</b> <span>Find episode dates and official links to watch. Availability varies by country.</span></li>
        <li><b>More from Anin and Lin</b> <span>Follow our two Bangkok lawyers through free chapters, short films and book news.</span></li>
      </ul>
    </section>
    <div class="law">
      <h3>The rules this newsletter runs on</h3>
      <p><b>Everything carries a confidence label.</b> Aired, confirmed, announced, fan-sourced, unverified. If we cannot confirm it, we say so instead of guessing.</p>
      <p><b>No dating rumors. No relationship speculation. Ever.</b> Not once, not as a joke, not because it is trending.</p>
      <p><b>When sources conflict, you see all of them.</b> We show which way the weight leans and never quietly pick a side.</p>
      <p><b>Corrections run prominently.</b> They are the product, not an embarrassment.</p>
    </div>
    <p style="text-align:center;margin-top:28px"><a href="tracker.html">Open the free Tracker.</a></p>
  </main>
  ${footer()}
<script>
// Keep this page's call to action consistent while MailerLite's embed cache refreshes.
const signupEmbed = document.querySelector('.signup .ml-embedded');
if (signupEmbed) {
  const updateSignupButton = () => {
    const button = signupEmbed.querySelector('button[type="submit"].primary');
    if (!button) return false;
    button.textContent = 'Get the free Monday newsletter';
    button.setAttribute('aria-describedby', 'signup-confirmation-note');
    return true;
  };
  if (!updateSignupButton()) {
    const observer = new MutationObserver(() => {
      if (updateSignupButton()) observer.disconnect();
    });
    observer.observe(signupEmbed, { childList: true, subtree: true });
  }
}
</script>`;
  return shell({
    title: "Subscribe — Thai GL Weekly",
    desc: "Get Thai GL Weekly free every Monday. Read the cover story, find essays written for subscribers and plan your week with official viewing links.",
    current: "subscribe",
    showStamp: false,
    showVideoModal: false,
    extraHead,
    body,
  });
}

function buildCorrections() {
  return shell({ title: "Corrections — Thai GL Weekly", desc: "What changed, what we previously said, and the evidence behind our corrections.", current: "corrections", showStamp: false,
    body: `${header("corrections", "Corrections and important changes")}<main class="prose"><h1>Corrections</h1><p>When our advice changes, you should be able to see what changed and why. These notes distinguish corrected facts from unresolved questions and do not imply country playback has been tested.</p>
    <article id="essay-closing-2026-10-19"><h2>19 October 2026 · When the Love Is Real: revised closing</h2><p>The original ending expressed hope for a romantic reunion and then predicted that outcome. With Sterling’s approval, the closing now respects both women’s choices without predicting their private lives. The <a href="essays/when-the-love-is-real/">web essay</a> and its downloadable PDF have been updated together, with a dated editorial note. The original publication date remains 10 October. This is an editorial revision, not new reporting.</p></article>
    <article id="fairway-edition-2026-10-19"><h2>19 October 2026 · Fairway of Love viewing edition</h2><p><strong>Previously:</strong> our preferred WeTV link carried an uncut label.</p><p><strong>Now:</strong> the linked <a href="https://wetv.vip/en/play/ry6xp1egi7y2f8m-Fairway_of_Love">official WeTV page</a> identifies this edition as “Original Ver.” We have removed the uncut label. Its ten-item total still does not establish ten regular weekly episodes: the Tracker’s eight dated regular episodes plus two specials remain an unresolved edition breakdown. We have not changed those dates or tested country playback.</p></article>
    <article id="pls-2026-10-19"><h2>19 October 2026 · PLS Love synopsis and episode-count evidence</h2><p><strong>Previously:</strong> the short Tracker summary described a lounge-club owner, and the episode-count note still relied on a database.</p><p><strong>Now:</strong> the <a href="https://www.iq.com/album/pls-love-2026-wopu9fjxm5?lang=en_us">official iQIYI synopsis and series listing</a> describe a business heiress falling for a young woman she meets at the seaside and list six of eight episodes. We have replaced the unsupported ownership description and marked the eight-episode count as platform-supported. The recorded episode dates are unchanged; country playback and subtitles have not been tested.</p></article>
    <article id="juliet-2026-10-19"><h2>19 October 2026 · Juliet &amp; Juliet episode count</h2><p><strong>Previously:</strong> our Tracker projected ten episodes, including 31 October and 7 November, from a database count that was not studio-confirmed.</p><p><strong>Now:</strong> the official <a href="https://www.gagaoolala.com/en/videos/8942/juliet-and-juliet-2026-e08?noresume=1">GagaOOLala episode 8 page</a> labels it “Finale” and lists 24 October (based on the viewer’s device time). We have changed the Tracker to eight episodes and removed the two unsupported future dates.</p><p><strong>Limit:</strong> <a href="https://www.youtube.com/watch?v=4QdLbMbFuHY">one31’s preview</a> also dates episode 8 to 24 October, but does not explicitly resolve any differences between editions. We have not tested playback or confirmed worldwide access.</p></article>
    <p><a href="tracker.html#card-juliet-and-juliet">See the updated Tracker entry →</a></p><p><a href="newsletter/issue-007/">Read the 19 October issue</a>. Its original viewing guide is retained with a correction notice.</p></main>${footer()}` });
}

function buildPrivacy() {
  if (fullAccessReview) return buildFullAccessReview("privacy", { header, footer, shell });
  const body = `${header("privacy", "Privacy")}
  <article class="prose">
    <h1>Privacy</h1>
    <p>We collect your email address if you subscribe or become a member, and what you choose to save in your member account. If you leave a reader echo, we also receive your note and any public name you choose to give. We do not sell it, rent it, or share it beyond the services named below that run the site.</p>
    <h2>What we collect</h2>
    <ul>
      <li><strong style="color:var(--text)">Your email address</strong> given by you when you subscribe, confirmed by you before we send anything.</li>
      <li><strong style="color:var(--text)">Whether an issue was opened, and which links were clicked</strong>, standard newsletter analytics used to judge whether an issue was useful. Not sold, not shared.</li>
      <li><strong style="color:var(--text)">The web tracker</strong> is free to use without signing in or subscribing. Your saved list and episode progress stay in your own browser; they are not synced to an account.</li>
    </ul>
    <h2 id="reader-echoes">Reader echoes</h2>
    <p>If you use the Tide &amp; Shadow Echoes form or the fallback form on a Features article, Formspree processes the note and any public name you choose to give and forwards them to Thai GL Weekly for moderation. The form does not ask for your email address. If we approve a note, we may publish it with the name you supplied or attribute it to “Reader” if you left the name blank. Please leave out private details. See <a href="https://formspree.io/legal/privacy-policy/">Formspree’s privacy policy</a>.</p>
    <h3 id="feature-echoes-privacy">Echoes on Features articles</h3>
    <p>Comments and replies on Features are held for moderation. If approved, they appear with the name you enter, the submission time and your note. Please keep personal information out of your public name and note. An email address is optional and is never displayed. We may use it privately if we need to follow up about your submission.</p>
    <h3 id="weekly-echoes-privacy">The weekly Echoes question</h3>
    <p>The Echoes page asks one question a week. You can answer without a name, and the form does not ask for your email address. We read each answer before it appears. If approved, it shows on the page with the first name you gave, or as “A reader”, and we may print it in our newsletter the same way. Your browser remembers your own answer so it can show it to you while it waits. It uses the comment service described below.</p>
    <p>Cloudflare hosts this comment service and stores submissions in a database controlled by Thai GL Weekly. Cloudflare processes request information to operate the service. To limit repeated submissions, we store a short-lived, keyed identifier derived from the connection’s IP address. The comment database does not keep the raw address. We remove optional contact emails after 90 days and rejected submissions after 30 days. To ask about or remove your submission, email <a href="mailto:hello@thaiglweekly.com">hello@thaiglweekly.com</a>. Read <a href="https://www.cloudflare.com/privacypolicy/">Cloudflare’s privacy policy</a>.</p>
    <h2>Website analytics</h2>
    <p>Trending This Week counts the first time you open each title’s sourced notes per Tracker page load. A separate Cloudflare counter receives the title code without cookies, referrer, saved list or reader ID. Browsers signaling Global Privacy Control or Do Not Track skip counting. Cloudflare handles ordinary network information to deliver requests. The counter stores daily totals for the current Bangkok day and seven previous days. Only the five qualifying title names appear publicly, once enough activity is available.</p>
    <p>We use Cloudflare Web Analytics to estimate visits and page views and measure page performance. We do not use Google Analytics. We do not set tracking cookies.</p>
    <p>Our readership reports are private. They show totals by page, referring site and device type. See <a href="/audience.html">how we measure readership</a>. Optional translation has its own language setting, described below.</p>
    <p>Our test of how much of selected articles came into view ended on December 19, 2026, Eastern time. During the test, your browser sent an article code, increments of time when the text is visible and indicators for reading milestones to a separate counter hosted by Cloudflare. The timer paused in hidden tabs. The test skipped browsers that signal Global Privacy Control or Do Not Track.</p>
    <p>The counter keeps daily article totals for up to four weeks. It does not store IP addresses, create reader identifiers, set cookies or link activity to subscriptions. Cloudflare handles ordinary network information to deliver requests. We do not publish the figures.</p>
    <h2 id="translation">Optional page translation</h2>
    <p>The homepage, editorial pages, viewing guides and Tracker offer an optional automatic reading translation. The external translator loads only when you choose to enable it. Choosing it connects your browser to GTranslate and Google Translate: public page text is processed for translation, and those services receive normal connection information such as your IP address. Their own privacy policies apply.</p>
    <p>The translator uses a <code>googtrans</code> cookie to remember the selected language. This is separate from our cookieless site measurement. Signup forms and newsletter emails remain in English. Automatic translations can contain mistakes; original English is the reference. A translated page does not change a show's viewing rights in your country.</p>
    <p>Use “Return to original English” to reload without the translator and clear this site's language-preference cookie. This does not erase information already received by an external service. See <a href="https://gtranslate.io/privacy-policy" target="_blank" rel="noreferrer">GTranslate privacy</a> and <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google privacy</a>.</p>
    <h2>Who processes email</h2>
    <p>MailerLite stores the list and sends the issues.</p>
    <p>We never sell your email address or add you to unrelated mailing lists. The free newsletter is one issue a week. Signup confirmation, welcome and necessary account messages are separate from that weekly edition. You can unsubscribe using the link in any newsletter.</p>
    <h2>If you become a member</h2>
    <p>If you choose to copy your free Tracker list, this browser holds a temporary copy for up to 20 minutes. Premium reads the selection once after sign-in and payment. The original stays on your device. A local preference changes the menu label for returning readers.</p>
    <p>A member account adds the following to what we hold:</p>
    <ul>
      <li>Your email address, used to sign you in and to check that your membership is current.</li>
      <li>What you save: the shows you follow, watched episodes, favorite people and pairings, saved articles, time zone and guide preferences.</li>
      <li>A private calendar link. We store a scrambled form of it, not the link itself.</li>
    </ul>
    <p>We never see or store your card number. Payment is taken by Stripe.</p>
    <p>These services run the membership, and each holds only what it needs:</p>
    <ul>
      <li>Clerk signs you in.</li>
      <li>Stripe takes payment and runs your billing page.</li>
      <li>MailerLite sends the free Monday newsletter if you subscribe separately. Buying Premium leaves that choice alone.</li>
      <li>Cloudflare hosts the members' room and stores what you save.</li>
    </ul>
    <p>The free Tracker is unchanged. Without an account, your list stays in your own browser.</p>
    <h2>Your calendar link</h2>
    <p>Replacing or removing your private calendar link stops it working from then on. A calendar app may keep events it already downloaded; we cannot remove those from your device.</p>
    <h2>Seeing, correcting or deleting your data</h2>
    <p>Write to hello@thaiglweekly.com from the address on your account. We will send you what we hold, correct it, or delete it, by hand, and tell you when it is done. Stripe keeps payment records for as long as the law requires it to.</p>
    <h2>Your choices</h2>
    <p>Unsubscribe using the link at the foot of any issue. Ask what we hold, or ask us to delete it, at hello@thaiglweekly.com. If you are in the UK or EU those rights are yours under GDPR. We would honour them regardless.</p>
  </article>
  ${footer()}`;
  return shell({
    title: "Privacy — Thai GL Weekly",
    desc: "How Thai GL Weekly handles newsletter and member information and reader echoes.",
    current: "privacy",
    showStamp: false,
    body,
  });
}

function buildTerms() {
  if (fullAccessReview) return buildFullAccessReview("terms", { header, footer, shell });
  const body = `${header("terms", "Terms")}
  <article class="prose">
    <h1>Terms</h1>
    <p>Thai GL Weekly is free to read. The Tracker works without an account or a subscription. The Monday newsletter is optional and free. Trailers and pilots play free in the official player.</p>
    <h2>Premium</h2>
    <p>Premium is an optional paid membership. It costs $4 a month in US dollars. That is the whole price. It renews each month until you cancel.</p>
    <p>Premium adds a members' room to the free site:</p>
    <ul>
      <li>Your shows, saved to your account: the shows you follow and the episodes you have watched, on any device you sign in from.</li>
      <li>A private calendar of the shows you follow, in your own time zone, for Apple or Google Calendar.</li>
      <li>The week ahead in your own time zone.</li>
      <li>Tonight in Bangkok, an on-site viewing guide, plus a reading list and a collection of captioned outtakes.</li>
    </ul>
    <p>More is on the way, and we will name each thing here when it is working, not before.</p>
    <p>The Monday newsletter, free Tracker and public stories stay free. Buying Premium does not subscribe you to any newsletter. Optional member email delivery is not part of this launch.</p>
    <h2>Reader echoes</h2>
    <p>You can submit a note and an optional public name through <a href="tide-and-shadow-echoes.html">Echoes</a>. We review submissions before public display. If approved, your note may appear with the supplied name or as “Reader” if you leave it blank. Please leave out private details.</p>
    <h2>What we promise</h2>
    <p>Every public claim carries a confidence label or a source. When sources disagree we show the conflict instead of quietly picking a side. Corrections run in full.</p>
    <h2>What we cannot promise</h2>
    <p>Studios change dates. Platforms geo-restrict. Uploaders disable embedding. A show listed here may not play in your country, may not have subtitles in your language, and may need its own paid subscription on the platform that carries it. A calendar entry with a date and no time means the time has not been confirmed. We will be wrong sometimes. When we are, we say so.</p>
    <h2>Video</h2>
    <p>Trailers and pilots play in an on-site YouTube iframe, unmodified, with YouTube branding intact. They are not gated. If embedding is disabled, we fall back to a plain YouTube link.</p>
    <h2>Cancelling</h2>
    <p>You can cancel at any time from the billing page linked in your settings. Cancelling stops the next renewal. Your membership runs to the end of the month you have paid for, then ends. See <a href="refund.html">Refunds</a>.</p>
    <h2>Your account</h2>
    <p>One membership per person. Please do not share your sign-in. We may limit how many devices can be signed in to one membership at the same time. Keep your private calendar link to yourself; anyone who has it can see the shows you follow. You can replace it in your settings at any time.</p>
    <p>Questions: hello@thaiglweekly.com</p>
  </article>
  ${footer()}`;
  return shell({
    title: "Terms — Thai GL Weekly",
    desc: "Terms for the free Thai GL Weekly site and optional Premium membership.",
    current: "terms",
    showStamp: false,
    body,
  });
}

function buildRefund() {
  if (fullAccessReview) return buildFullAccessReview("refund", { header, footer, shell });
  const body = `${header("refund", "Refunds")}
  <article class="prose">
    <h1>Refunds</h1>
    <p>The free site and the Monday email cost nothing, so there is nothing to refund there.</p>
    <p>Premium is $4 a month. You can cancel at any time, and your membership runs to the end of the month you paid for. We do not refund part of a month.</p>
    <p>If you were charged in error, or charged after you cancelled, write to hello@thaiglweekly.com and we will put it right.</p>
    <p>Nothing here limits any right you have under the consumer law of the country you live in.</p>
    <p style="margin-top:24px"><a href="tracker.html">Back to the tracker</a></p>
  </article>
  ${footer()}`;
  return shell({
    title: "Refunds — Thai GL Weekly",
    desc: "Cancellation and refund information for Thai GL Weekly Premium.",
    current: "refund",
    showStamp: false,
    body,
  });
}

function buildAudience() {
  const body = `${header("audience", "Audience")}
  <article class="prose">
    <h1>How we measure readership</h1>
    <p>We use Cloudflare Web Analytics to see which stories, show guides and Tracker pages people open. This helps us decide where to spend our reporting time.</p>
    <h2>What the numbers mean</h2>
    <p>A page view counts a page load. A visit starts when someone arrives directly or follows a link from another site. One person can visit more than once, and one visit can include several page views.</p>
    <p>Counts are estimates. A repeat visit can raise them, and a browser that blocks analytics can leave a page view out. A quiet page in a report may also reflect a gap in coverage.</p>
    <h2>What stays private</h2>
    <p>We keep our reports private. We use no tracking cookies.</p>
    <p>Our article counter test ended on December 19, 2026, Eastern time. It measured how long an article was visible in the active tab and how often readers reached parts of the story, including the last paragraph. These totals cannot tell us who visited or whether someone read every word.</p>
    <p>Read our <a href="/privacy.html">privacy notice</a> for details about newsletter links, comments and optional translation.</p>
  </article>
  ${footer()}`;
  return shell({
    title: "Audience — Thai GL Weekly",
    desc: "How Thai GL Weekly measures visits and page views without tracking cookies.",
    current: "audience",
    showVideoModal: false,
    body,
  });
}

function buildWelcome() {
  if (fullAccessReview) return buildFullAccessReview("welcome", { header, footer, shell });
  const body = `<main class="reader-welcome">
    <p class="welcome-kicker">Welcome to Thai GL Weekly</p>
    <h1>You’re subscribed.</h1>
    <p>Thank you for confirming your email. Your free newsletter arrives every Monday morning.</p>
    <section class="welcome-edition" aria-labelledby="next-edition">
      <h2 id="next-edition">Next issue</h2>
      <p><time data-next-issue>This coming Monday</time> <span>at 6:30 a.m. Eastern</span></p>
      <a class="read-edition" data-current-issue href="/newsletter/">Read the current issue <span aria-hidden="true">→</span></a>
    </section>
    <p class="welcome-tip">Add <a href="mailto:hello@thaiglweekly.com">hello@thaiglweekly.com</a> to your contacts. If you don’t see the newsletter, check Promotions, Spam or Junk.</p>
    <a class="welcome-tracker" href="/tracker.html">Explore the free Tracker <span aria-hidden="true">→</span></a>
  </main>
  ${footer()}`;
  return shell({
    title: "You’re subscribed · Thai GL Weekly",
    desc: "Welcome to Thai GL Weekly. Read the current issue and see when your next Monday edition arrives.",
    current: "subscribe",
    extraHead: confirmationAssets,
    showStamp: false,
    showVideoModal: false,
    body,
  });
}

function write(name, html) {
  writeFileSync(join(outDir, name), html);
  console.log("wrote", join(OUT, name));
}

function firstExisting(paths) {
  return paths.find((p) => existsSync(p));
}

mkdirSync(outDir, { recursive: true });
mkdirSync(join(outDir, "css"), { recursive: true });
mkdirSync(join(outDir, "js"), { recursive: true });
mkdirSync(join(outDir, "assets"), { recursive: true });
mkdirSync(join(outDir, "data"), { recursive: true });
mkdirSync(join(outDir, "brand"), { recursive: true });

function copyIfDifferent(src, dest) {
  if (!src || !existsSync(src)) return;
  if (src === dest) return;
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(src, dest, { recursive: true });
}

const cssSrc = firstExisting([join(ROOT, "css/site.css"), join(ROOT, "site/css/site.css")]);
const jsSrc = firstExisting([join(ROOT, "js/site.js"), join(ROOT, "site/js/site.js")]);
copyIfDifferent(cssSrc, join(outDir, "css/site.css"));
copyIfDifferent(jsSrc, join(outDir, "js/site.js"));
copyIfDifferent(join(ROOT, "js/newsletter-confirmation.js"), join(outDir, "js/newsletter-confirmation.js"));
copyIfDifferent(join(ROOT, "welcome"), join(outDir, "welcome"));
copyIfDifferent(join(ROOT, "js/tracker-extras.js"), join(outDir, "js/tracker-extras.js"));
copyIfDifferent(join(ROOT, "js/tracker-guide.js"), join(outDir, "js/tracker-guide.js"));
copyIfDifferent(join(ROOT, "css/tracker-guide.css"), join(outDir, "css/tracker-guide.css"));
copyIfDifferent(join(ROOT, "js/reading-pilot.js"), join(outDir, "js/reading-pilot.js"));
copyIfDifferent(join(ROOT, "css/feature-echoes.css"), join(outDir, "css/feature-echoes.css"));
copyIfDifferent(join(ROOT, "js/feature-echoes.js"), join(outDir, "js/feature-echoes.js"));
copyIfDifferent(join(ROOT, "css/echoes.css"), join(outDir, "css/echoes.css"));
copyIfDifferent(join(ROOT, "js/echoes.js"), join(outDir, "js/echoes.js"));

const assetDir = existsSync(join(ROOT, "public/assets"))
  ? join(ROOT, "public/assets")
  : join(ROOT, "assets");
copyIfDifferent(assetDir, join(outDir, "assets"));
copyIfDifferent(join(ROOT, "shop"), join(outDir, "shop"));
copyIfDifferent(join(ROOT, "unspoken"), join(outDir, "unspoken"));

copyIfDifferent(join(ROOT, "data/series.json"), join(outDir, "data/series.json"));
if (existsSync(join(ROOT, "data/analytics.txt"))) {
  copyIfDifferent(join(ROOT, "data/analytics.txt"), join(outDir, "data/analytics.txt"));
}
if (existsSync(join(ROOT, "data/missing-trailers.txt"))) {
  copyIfDifferent(join(ROOT, "data/missing-trailers.txt"), join(outDir, "data/missing-trailers.txt"));
}

write("index.html", buildIndex());
write("tracker.html", buildTracker());
write("subscribe.html", buildSubscribe());
write("corrections.html", buildCorrections());
write("welcome.html", buildWelcome());
write("privacy.html", buildPrivacy());
write("terms.html", buildTerms());
write("refund.html", buildRefund());
write("audience.html", buildAudience());

const wm = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Thai GL Weekly — wordmark</title>
<link rel="stylesheet" href="../css/site.css">
<style>body{padding:48px;background:#1a0a2e}</style>
</head>
<body>
<p style="color:#9184ad;font-size:12px;letter-spacing:.2em;text-transform:uppercase;margin-bottom:24px">Do not redraw. This is the wordmark.</p>
${wordmark("hero")}
<p style="margin-top:32px;color:#9184ad;font-size:13px;max-width:40rem">
THAI in paper #efe9f6. GL in gold #d4a15a. A gold rule. Weekly in muted #9184ad, letter-spaced.
Violet field #1a0a2e. This file is the rule, not an emblem to replace with a logo mark.
</p>
</body>
</html>
`;
writeFileSync(join(outDir, "brand/wordmark.html"), wm);

console.log("built", OUT, "at", new Date(now).toISOString(), "stamp", view.generatedAt);
console.log(
  "counts",
  JSON.stringify({
    airing: view.airing.length,
    upcoming: view.upcoming.length,
    wrapped: view.wrapped.length,
    tonight: view.tonight.length,
    thisWeek: view.upcomingWeek.length,
    airedThisWeek: view.airedThisWeek.length,
  }),
);

// Standalone editorial pages travel with preview builds.
copyIfDifferent(join(ROOT, "essays"), join(outDir, "essays"));
copyIfDifferent(join(ROOT, "fact-vs-fiction"), join(outDir, "fact-vs-fiction"));

// Public newsletter archives accompany local preview builds.
copyIfDifferent(join(ROOT, "newsletter"), join(outDir, "newsletter"));
