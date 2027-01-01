import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { test } from "node:test";
import catalog from "../../data/series.json" with { type: "json" };
import { computeCatalog, computeSeries } from "./schedule.ts";
import type { Catalog } from "./types.ts";

const data = catalog as Catalog;

/** The incident: as of 4 Sep 2026 afternoon EDT, The Fire finale (29 Aug) must not be upcoming. */
test("The Fire finale is wrapped after 29 Aug 2026 20:30 ICT", () => {
  const now = Date.parse("2026-09-04T13:24:00-04:00");
  const fire = data.series.find((s) => s.id === "4-elements-the-fire");
  assert.ok(fire);
  const computed = computeSeries(fire, now);
  assert.equal(computed.derivedStatus, "wrapped");
  assert.equal(computed.finaleAired, true);
  assert.equal(computed.nextEpisode, null);
});

test("In Love Forever finale on 4 Sep 20:30 ICT is wrapped by 5 Sep 00:24 ICT", () => {
  const now = Date.parse("2026-09-05T00:24:00+07:00");
  const show = data.series.find((s) => s.id === "in-love-forever");
  assert.ok(show);
  const computed = computeSeries(show, now);
  assert.equal(computed.derivedStatus, "wrapped");
  assert.equal(computed.airedCount, 12);
});

test("Juliet & Juliet premiere is tonight, never listed as aired before 20:30 ICT 5 Sep", () => {
  const now = Date.parse("2026-09-05T00:24:00+07:00");
  const show = data.series.find((s) => s.id === "juliet-and-juliet");
  assert.ok(show);
  const computed = computeSeries(show, now);
  assert.equal(computed.derivedStatus, "upcoming");
  assert.ok(computed.nextEpisode);
  assert.equal(computed.nextEpisode.number, 1);
  assert.equal(computed.nextEpisode.isTonight, true);
  assert.equal(computed.nextEpisode.isPast, false);
});

test("upcoming week never contains a past episode", () => {
  const now = Date.parse("2026-09-05T00:24:00+07:00");
  const view = computeCatalog(data, now);
  for (const ep of view.upcomingWeek) {
    assert.equal(ep.isPast, false, `${ep.series.title} EP ${ep.number} leaked into upcoming`);
  }
  const fire = view.upcomingWeek.find((e) => e.series.id === "4-elements-the-fire");
  assert.equal(fire, undefined);
});

test("hot takes older than seven days roll off", () => {
  const now = Date.parse("2026-09-05T00:24:00+07:00");
  const view = computeCatalog(data, now);
  assert.equal(view.hotTakes.length, 0);
});

test("Moonshadow next is EP 5 on 9 Sep after EP 4 aired 2 Sep", () => {
  const now = Date.parse("2026-09-05T00:24:00+07:00");
  const show = data.series.find((s) => s.id === "moonshadow");
  assert.ok(show);
  const computed = computeSeries(show, now);
  assert.equal(computed.derivedStatus, "airing");
  assert.equal(computed.airedCount, 4);
  assert.equal(computed.nextEpisode?.number, 5);
});

test("every series has image.kind poster, thumbnail, or none", () => {
  const allowed = new Set(["poster", "thumbnail", "none"]);
  for (const s of data.series) {
    assert.ok(s.image, `${s.id} missing image`);
    assert.ok(allowed.has(s.image.kind), `${s.id} bad image.kind ${s.image.kind}`);
    if (s.image.kind === "none") {
      assert.equal(s.image.url, null);
    } else {
      assert.ok(s.image.url, `${s.id} kind ${s.image.kind} has no url`);
      assert.ok(s.image.source, `${s.id} missing image.source`);
      assert.ok(s.image.permission, `${s.id} missing image.permission`);
    }
  }
});

test("trailers use YouTube thumbnails; promotional artwork stays local with explicit provenance", () => {
  const withTrailer = data.series.filter((s) => s.trailer_youtube_id);
  assert.ok(withTrailer.length >= 60, `expected at least 60 series with a trailer id, got ${withTrailer.length}`);
  for (const s of withTrailer) {
    if (s.image.kind === "poster") continue;
    assert.equal(s.image.kind, "thumbnail", s.id);
    assert.equal(
      s.image.url,
      `https://img.youtube.com/vi/${s.trailer_youtube_id}/hqdefault.jpg`,
      s.id,
    );
    assert.equal(s.image.source, s.trailer_youtube_id);
  }
  const posters = data.series.filter((s) => s.image.kind === "poster");
  assert.ok(posters.length >= 1, "expected at least one official poster");
  for (const s of posters) {
    assert.match(s.image.url || "", /^assets\/series\//, `${s.id} poster must be a local asset`);
    assert.ok((s.image.url || "").includes(s.id), `${s.id} poster filename must identify the series`);
    if (s.image.source_type === "owner-supplied") {
      assert.match(s.image.source || "", /^Owner-supplied by Sterling Grey,/, `${s.id} needs explicit owner provenance`);
      assert.ok(s.image.source_filename && s.image.supplied_at && s.image.alt, `${s.id} needs supplied-file details`);
      const bytes = readFileSync(new URL(`../../${s.image.url}`, import.meta.url));
      assert.equal(createHash("sha256").update(bytes).digest("hex"), s.image.sha256, `${s.id} owner asset changed`);
    } else {
      assert.match(s.image.source || "", /^https:\/\//, `${s.id} poster needs an official source URL`);
      assert.match(s.image.permission || "", /Official/i, `${s.id} poster needs an official-source note`);
    }
    assert.match(s.image.permission || "", /Rights remain/i, `${s.id} poster needs a rights note`);
  }
  const tvdb = data.series.filter((s) => String(s.image.url || "").includes("thetvdb") || String(s.image.source || "").includes("tvdb"));
  assert.equal(tvdb.length, 0, "TVDB is out");
});

test("verified_at is set by hand and is never later than the build stamp", () => {
  assert.match(data.verified_at, /^\d{4}-\d{2}-\d{2}/, "verified_at must be an ISO date");
  const verified = Date.parse(data.verified_at.length === 10 ? data.verified_at + "T23:59:59+07:00" : data.verified_at);
  assert.ok(verified <= Date.parse(data.generated_at) + 24 * 60 * 60 * 1000, "verified_at cannot be after the build");
  const view = computeCatalog(data, Date.parse(data.generated_at));
  assert.equal(view.verifiedAt, data.verified_at);
});

test("Uranus 2324 does not present an Apple catalog page as a watch destination", () => {
  const uranus = data.series.find((s) => s.id === "uranus-2324");
  assert.ok(uranus);
  assert.equal(uranus.platforms.some((platform) => platform.name === "Apple TV"), false);
  assert.match(uranus.runtime || "", /Original 130 min/);
  assert.match(uranus.runtime || "", /Special Version 150 min/);
  assert.match(uranus.availability_note || "", /not confirmed global playback/i);
  assert.match(uranus.availability_note || "", /streaming unconfirmed/i);
});

test("the complete 2023 archive keeps the three standalone series and adds the verified film", () => {
  const series2023 = data.series.filter(
    (s) => s.year === 2023 && s.format !== "film" && s.format !== "gl_related",
  );
  const films2023 = data.series.filter((s) => s.year === 2023 && s.format === "film");
  assert.deepEqual(
    series2023.map((s) => s.id).sort(),
    ["love-senior", "lucky-my-love", "show-me-love"],
  );
  assert.equal(films2023.some((s) => s.id === "solids-by-the-seashore"), true);
});

test("the 2024 archive includes both verified follow-up series and omits micro-shorts", () => {
  const series2024 = data.series.filter(
    (s) => s.year === 2024 && s.format !== "film" && s.format !== "gl_related",
  );
  const related2024 = data.series.filter((s) => s.year === 2024 && s.format === "gl_related");
  assert.equal(series2024.length, 17);
  assert.equal(series2024.some((s) => s.id === "love-senior-special"), true);
  assert.equal(series2024.some((s) => s.id === "deep-night-the-two-of-us"), true);
  assert.deepEqual(
    related2024.map((s) => s.id).sort(),
    ["deep-night", "love-sea"],
  );
  assert.equal(data.series.some((s) => s.id === "delete-your-past"), false);
});

test("2024 audit corrections preserve official titles, platforms, and unresolved counts", () => {
  assert.equal(data.series.find((s) => s.id === "my-marvellous-dream-is-you")?.title_th, "ฝันรักห้วงนิทรา");
  assert.equal(data.series.find((s) => s.id === "reverse-4-you")?.title_th, "ดาวบริวาร");
  assert.deepEqual(
    data.series.find((s) => s.id === "mate")?.platforms.map((platform) => platform.name),
    ["Amarin TV", "WeTV"],
  );
  const devil = data.series.find((s) => s.id === "i-am-devil");
  assert.equal(devil?.total_episodes, null);
  assert.match(devil?.wrap_note || "", /2025/);
});

test("My Boss I Love You keeps its official teaser schedule, platform, and artwork", () => {
  const show = data.series.find((s) => s.id === "my-boss-i-love-you");
  assert.ok(show);
  assert.equal(show.title, "My Boss, I Love You");
  assert.equal(show.pairing, "DianaYoshi");
  assert.equal(show.episodes[6]?.airs_at, "2027-01-09T22:30:00+07:00");
  assert.equal(show.episodes[6]?.time_unverified, undefined);
  assert.ok(show.sources.some(s => s.url === "https://ch3plus.com/schedule"));
  assert.equal(show.episodes[0]?.airs_at, "2026-11-28T22:30:00+07:00");
  assert.equal(show.episodes[0]?.time_unverified, undefined);
  assert.deepEqual(show.platforms.map((platform) => platform.name), ["Channel 3", "WeTV", "GagaOOLala", "YouTube"]);
  assert.equal(show.platforms.at(-1)?.url, "https://www.youtube.com/watch?v=Dz_sJiSLhD0");
  assert.equal(show.platforms.at(-1)?.uncut, undefined);
  assert.equal(show.total_episodes, 10);
  assert.equal(show.image.kind, "poster");
  assert.match(show.image.url || "", /my-boss-i-love-you-official-poster/);
  assert.equal(show.trailer_youtube_id, "uXpZBnvfVj8");
  assert.match(show.availability_note || "", /WeTV lists full episodes 1–5/i);
});

test("2025 audit includes 24 qualifying full-length series and anthology arcs", () => {
  const series2025 = data.series.filter((s) => s.year === 2025 && s.format !== "film");
  assert.equal(series2025.length, 24);
  assert.equal(series2025.some((s) => s.id === "mission-love-or-lies"), true);
  assert.equal(series2025.some((s) => s.id === "i-am-devil-season-2"), true);
  assert.equal(series2025.some((s) => s.id === "merit-wins-the-soul"), true);
  assert.equal(series2025.find((s) => s.id === "muteluv-hello-is-this-luck")?.tags.includes("Anthology arc"), true);
  assert.equal(data.series.some((s) => s.id === "losing-control"), false);
  assert.equal(data.series.some((s) => s.id === "love-overdose"), false);
});

test("Khom Khlang uses WeTV's verified Monday 20:00 ICT release time", () => {
  const khom = data.series.find((s) => s.id === "khom-khlang");
  assert.ok(khom);
  assert.equal(khom.air_time_ict, "20:00");
  assert.equal(khom.episodes.length, 10);
  assert.equal(khom.episodes.some((episode) => episode.time_unverified), false);
});

test("Built in Love is scheduled for 21 Oct on GMM25 with uncut WeTV availability", () => {
  const built = data.series.find((s) => s.id === "built-in-love");
  assert.ok(built);
  assert.equal(built.episodes[0]?.airs_at, "2026-10-21T20:30:00+07:00");
  assert.deepEqual(
    built.platforms.map((platform) => platform.name),
    ["GMM25", "WeTV"],
  );
  assert.equal(built.platforms.find((platform) => platform.name === "WeTV")?.uncut, true);
  assert.equal(built.trailer_youtube_id, "nLUGPmoh8vs");
  assert.equal(built.pilot_youtube_id, "3fOkgCnjv5M");
});

test("Under Her Rules reflects MGI Beyond's 7 Nov delay and 20:00 slot", () => {
  const rules = data.series.find((s) => s.id === "under-her-rules");
  assert.ok(rules);
  assert.equal(rules.air_time_ict, "20:00");
  assert.equal(rules.episodes[0]?.airs_at, "2026-11-07T20:00:00+07:00");
  assert.equal(rules.episodes.some((episode) => episode.time_unverified), false);
  assert.match(rules.wrap_note || "", /moved the premiere/i);
});

test("Buy My Boss uses FRT's confirmed premiere time with provisional later dates", () => {
  const show = data.series.find((s) => s.id === "buy-my-boss");
  assert.ok(show);
  assert.equal(show.episodes.length, 8);
  assert.equal(show.episodes[0]?.airs_at, "2026-12-02T19:00:00+07:00");
  assert.equal(show.episodes[7]?.airs_at, "2027-01-20T19:00:00+07:00");
  assert.equal(Boolean(show.episodes[0]?.time_unverified), false);
  assert.equal(show.episodes.slice(1).every((episode) => episode.time_unverified), true);
  assert.equal(
    show.sources.some((source) => source.url === "https://www.naewna.com/n/entertainment/95626/"),
    true,
  );
  assert.match(show.wrap_note || "", /Later episode dates remain provisional/i);
});

test("Bake Love Feeling keeps only its official pilot and no placeholder date", () => {
  const show = data.series.find((s) => s.id === "bake-love-feeling");
  assert.ok(show);
  assert.equal(show.confidence, "announced");
  assert.equal(show.episodes.length, 0);
  assert.equal(show.day_of_week, null);
  assert.deepEqual(show.platforms.map((platform) => platform.name), ["TBA"]);
  assert.equal(show.trailer_youtube_id, "NFFWV0X4i_c");
  assert.match(show.wrap_note || "", /unsupported placeholder/i);
});

test("2022 audit keeps GAP as the sole standalone series with the special and film separate", () => {
  const series2022 = data.series.filter(
    (s) =>
      s.year === 2022 &&
      s.format !== "film" &&
      s.format !== "anthology_segment" &&
      s.format !== "gl_related",
  );
  const specials2022 = data.series.filter((s) => s.year === 2022 && s.format === "anthology_segment");
  const related2022 = data.series.filter((s) => s.year === 2022 && s.format === "gl_related");
  const films2022 = data.series.filter((s) => s.year === 2022 && s.format === "film");
  assert.deepEqual(series2022.map((s) => s.id), ["gap"]);
  assert.equal(series2022[0]?.total_episodes, 12);
  assert.deepEqual(specials2022.map((s) => s.id), ["magic-of-zero-zero-photography"]);
  assert.equal(specials2022[0]?.trailer_youtube_id, "Cw8bKydjDzQ");
  assert.deepEqual(related2022.map((s) => s.id), ["the-root", "the-warp-effect"]);
  assert.equal(related2022.every((s) => s.confidence === "aired"), true);
  assert.equal(films2022.some((s) => s.id === "the-cheese-sisters"), true);
});

test("2023 audit keeps three standalone GL series and Wedding Plan on the related shelf", () => {
  const standalone2023 = data.series.filter(
    (s) =>
      s.year === 2023 &&
      s.format !== "film" &&
      s.format !== "anthology_segment" &&
      s.format !== "gl_related",
  );
  const related2023 = data.series.filter((s) => s.year === 2023 && s.format === "gl_related");
  assert.deepEqual(
    standalone2023.map((s) => s.id),
    ["show-me-love", "love-senior", "lucky-my-love"],
  );
  assert.deepEqual(related2023.map((s) => s.id), ["wedding-plan"]);
  assert.equal(related2023[0]?.total_episodes, 7);
  assert.equal(related2023[0]?.confidence, "aired");
});

test("Roller Coaster exposes Motion Minds' official uncut YouTube route", () => {
  const show = data.series.find((s) => s.id === "roller-coaster");
  assert.ok(show);
  const youtube = show.platforms.find((platform) => platform.name === "YouTube");
  assert.ok(youtube);
  assert.equal(youtube.uncut, true);
  assert.equal(youtube.url, "https://www.youtube.com/watch?v=aw6l3ABHWyk");
  assert.equal(
    show.sources.some((source) => source.url === "https://www.youtube.com/watch?v=fkgUkYvPnfU"),
    true,
  );
});

test("YES maybe NO carries its official pilot without inventing a release date", () => {
  const yesMaybeNo = data.series.find((s) => s.id === "yes-maybe-no");
  assert.ok(yesMaybeNo);
  assert.equal(yesMaybeNo.trailer_youtube_id, "AWnUGoONk_o");
  assert.equal(yesMaybeNo.trailer_kind, "pilot");
  assert.equal(yesMaybeNo.episodes.length, 0);
  assert.equal(yesMaybeNo.image.kind, "poster");
  assert.match(yesMaybeNo.image.url || "", /yes-maybe-no-official-poster/);
  assert.match(yesMaybeNo.wrap_note || "", /premiere date.*remain unannounced/i);
});

test("Did You Know records active Mandee production without inventing a release date", () => {
  const didYouKnow = data.series.find((s) => s.id === "did-you-know");
  assert.ok(didYouKnow);
  assert.equal(didYouKnow.studio, "DARAREEM · Mandee Work");
  assert.equal(didYouKnow.trailer_youtube_id, "_N7ep1NtUN0");
  assert.equal(didYouKnow.trailer_kind, "pilot");
  assert.equal(didYouKnow.episodes.length, 0);
  assert.deepEqual(didYouKnow.platforms.map((platform) => platform.name), ["TBA"]);
  assert.equal(
    didYouKnow.sources.some((source) => source.url === "https://siamrath.co.th/entertainment/321310"),
    true,
  );
  assert.match(didYouKnow.wrap_note || "", /blessing ceremony on 11 Sep 2026/i);
  assert.match(didYouKnow.availability_note || "", /premiere date.*remain unannounced/i);
});

test("Love on Hire keeps verified episodes 3 through 10 without guessing episode 2", () => {
  const loveOnHire = data.series.find((s) => s.id === "love-on-hire");
  assert.ok(loveOnHire);
  assert.deepEqual(loveOnHire.episodes.map(e => e.number), [1, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(loveOnHire.episodes.at(-1)?.airs_at, "2026-12-17T20:00:00+07:00");
  assert.equal(loveOnHire.episodes[1]?.airs_at, "2026-10-29T20:00:00+07:00");
  assert.equal(loveOnHire.episodes[2]?.airs_at, "2026-11-05T20:00:00+07:00");
  assert.equal(loveOnHire.episodes[3]?.airs_at, "2026-11-12T20:00:00+07:00");
  assert.equal(loveOnHire.episodes[4]?.airs_at, "2026-11-19T20:00:00+07:00");
  assert.equal(loveOnHire.total_episodes, 10);
  assert.equal(loveOnHire.episodes[0]?.airs_at, "2026-10-22T20:00:00+07:00");
  assert.equal(
    loveOnHire.sources.some((source) => source.url === "https://x.com/LoveOnHire/status/2102020024772764038"),
    true,
  );
  assert.match(loveOnHire.wrap_note || "", /episode 2.*exact release date is not verified/i);
  assert.equal(loveOnHire.image.kind, "poster");
  assert.equal(loveOnHire.image.url, "assets/series/love-on-hire-official-poster.jpg");
  assert.equal(loveOnHire.image.source, "https://x.com/LoveOnHire/status/2102020024772764038");
});

test("Love Bound records its official eight-episode run and 27 December finale", () => {
  const loveBound = data.series.find((s) => s.id === "love-bound");
  assert.ok(loveBound);
  assert.equal(loveBound.episodes.length, 8);
  assert.equal(loveBound.episodes[7]?.airs_at, "2026-12-27T22:30:00+07:00");
  assert.equal(loveBound.episodes[1]?.airs_at, "2026-11-15T22:30:00+07:00");
  assert.equal(loveBound.episodes[0]?.airs_at, "2026-11-08T22:30:00+07:00");
  assert.equal(loveBound.air_time_ict, "22:30");
  assert.equal(loveBound.trailer_youtube_id, "WrPrBNo_7jA");
  assert.equal(loveBound.pilot_youtube_id, "iflgdLZf_BU");
  assert.match(loveBound.platforms.find(p => p.preferred)?.url || "", /iq\.com\/album\/love-bound-2026-/);
  assert.equal(loveBound.total_episodes, 8);
  assert.equal(loveBound.episodes[0]?.time_unverified, undefined);
  assert.equal(
    loveBound.sources.some((source) => source.url === "https://www.youtube.com/watch?v=NyB6xacTFp4"),
    true,
  );
  assert.match(loveBound.wrap_note || "", /episode 8, is Sunday 27 December/i);
  assert.ok(loveBound.sources.some(source => source.url === "https://www.youtube.com/watch?v=WrPrBNo_7jA" && source.checked === "2026-11-04"));
});

test("Resonance carries verified official pilot artwork and confirmed filming start", () => {
  const resonance = data.series.find((s) => s.id === "resonance");
  assert.ok(resonance);
  assert.equal(resonance.trailer_youtube_id, "FoVP2y29_Tk");
  assert.equal(resonance.trailer_kind, "pilot");
  assert.equal(resonance.image.kind, "poster");
  assert.match(resonance.image.url || "", /resonance-official-poster/);
  assert.match(resonance.image.source || "", /^https:\/\//);
  assert.match(resonance.image.permission || "", /Official/i);
  assert.match(resonance.image.permission || "", /Rights remain/i);
  assert.match(resonance.wrap_note || "", /first filming queue began 25 Sep/);
});

test("Dangerous Queen Special Edition records official production activity", () => {
  const dangerousQueen = data.series.find((s) => s.id === "dangerous-queen-special");
  assert.ok(dangerousQueen);
  assert.equal(dangerousQueen.studio, "S.nur Entertainment");
  assert.equal(dangerousQueen.confidence, "confirmed");
  assert.match(dangerousQueen.availability_note!, /All four parts of episode 1/);
  assert.equal(dangerousQueen.trailer_youtube_id, "6zTkAcXZIxg");
  assert.equal(dangerousQueen.trailer_kind, "trailer");
  assert.ok(dangerousQueen.sources.some(s => s.url?.endsWith("v=eztbhZDstn0")), "Keep original teaser provenance");
  assert.ok(dangerousQueen.sources.some(s => s.url?.endsWith("v=6zTkAcXZIxg")), "Link to the studio trailer");
  assert.match(dangerousQueen.wrap_note || "", /blessing ceremony on 23 Sep/);
  assert.match(dangerousQueen.wrap_note || "", /within 2026/);
});


test("Premiere-only schedule remains airing until a finale is established", () => {
 const show=data.series.find(s=>s.id==='love-on-hire');
 assert.ok(show);
 const premiereOnly={...show,total_episodes:null,episodes:[show.episodes[0]]};
 const view=computeSeries(premiereOnly,Date.parse('2026-10-22T21:30:00+07:00'));
 assert.equal(view.derivedStatus,'airing');
 assert.equal(view.finaleAired,false);
 assert.equal(view.nextEpisode,null);
 assert.equal(view.airedCount,1);
 assert.equal(computeSeries({...premiereOnly,status:'wrapped'},Date.parse('2026-10-22T21:30:00+07:00')).derivedStatus,'wrapped');
});

test("a scoped fact update never advances the full catalog verification date", () => {
  const partial = structuredClone(data);
  partial.series[0].verified_updates = [{ checked: "2026-10-29", note: "A single official fact", source: "https://example.com/official" }];
  const view = computeCatalog(partial, Date.parse("2026-10-29T12:00:00Z"));
  assert.equal(view.verifiedAt, data.verified_at);
  assert.deepEqual(view.series.find(s => s.id === partial.series[0].id)?.verified_updates, partial.series[0].verified_updates);
});


test("October status review uses episode dates rather than stored launch labels", () => {
  const view = computeCatalog(data, Date.parse("2026-10-29T17:00:00-04:00"));
  for (const id of ["moonshadow", "juliet-and-juliet", "fairway-of-love"]) {
    assert.equal(view.series.find(s => s.id === id)?.derivedStatus, "wrapped", id);
  }
  for (const id of ["pls-love", "khom-khlang", "third-person", "built-in-love", "love-on-hire"]) {
    assert.equal(view.series.find(s => s.id === id)?.derivedStatus, "airing", id);
  }
  assert.equal(view.series.find(s => s.id === "love-on-hire")?.latestAired?.number, 3);
  assert.equal(view.series.find(s => s.id === "love-on-hire")?.nextEpisode?.number, 4);
});

test("Juliet territory announcement preserves exclusions and playback limits", () => {
  const juliet = data.series.find(s => s.id === "juliet-and-juliet");
  for (const territory of ["Thailand", "South Korea", "Japan", "Hong Kong", "Macau"]) {
    assert.ok(juliet?.availability_note?.includes(territory), territory);
  }
  assert.match(juliet?.availability_note || "", /not a new playback test/);
});


test("reviewed card artwork cannot regress to third-party poster provenance", () => {
  const reviewed = ["love-above-the-clouds", "resonance", "remain"];
  for (const id of reviewed) {
    const show = data.series.find(s => s.id === id);
    assert.equal(show?.image.kind, "poster", id);
    assert.match(show?.image.url || "", /official-poster/, id);
    assert.match(show?.image.source || "", /^https:\/\//, id);
    assert.match(show?.image.permission || "", /Official/i, id);
    assert.match(show?.image.permission || "", /Rights remain/i, id);
  }
  // juliet-and-juliet, fairway-of-love, third-person, love-bound, pls-love, my-boss-i-love-you, bake-love-feeling, oxytoxin, love-me-to-hurt-me, did-you-know now have official posters
  for (const id of ["juliet-and-juliet", "fairway-of-love", "third-person", "love-bound", "pls-love", "my-boss-i-love-you", "bake-love-feeling", "oxytoxin", "love-me-to-hurt-me", "did-you-know"]) {
    const show = data.series.find(s => s.id === id);
    assert.equal(show?.image.kind, "poster", id);
    assert.match(show?.image.url || "", /official-poster/, id);
  }
  // loves-echoes, when-osmanthus-blooms, the-dragon-house now have official posters
  for (const id of []) {
    assert.equal(data.series.find(s => s.id === id)?.image.kind, "none", id);
  }
});

test("full streaming listings do not fabricate air dates or regular episodes", () => {
  for (const [id, through] of [["love-on-hire",10],["oxytoxin",8],["love-me-to-hurt-me",8]] as const) {
    const row = data.series.find(s => s.id === id)!;
    assert.equal(row.streaming_verified?.through, through);
    assert.ok(row.platforms.some(p => p.url === row.streaming_verified?.url));
    assert.ok(through <= row.total_episodes!);
    assert.match(row.availability_note!, new RegExp("1–" + through));
  }
  const built = data.series.find(s => s.id === "built-in-love")!;
  assert.equal(built.total_episodes, 9);
  assert.equal(built.episodes.length, 9);
  assert.match(built.availability_note!, /2–9 marked VIP/);
  assert.match(built.availability_note!, /separate special is also marked VIP/);
});

test("Buy My Boss links to the four-part YouTube premiere separately from the uncut edition", () => {
  const show = data.series.find(s => s.id === "buy-my-boss")!;
  const youtube = show.platforms.find(p => p.name === "YouTube")!;
  assert.equal(youtube.url, "https://www.youtube.com/watch?v=-P7mofnUIbY");
  assert.equal(youtube.link_label, "Ep. 1 · Part 1");
  assert.ok(!youtube.uncut);
  assert.ok(show.platforms.some(p => p.name === "iQIYI" && p.uncut && p.preferred));
  for (const id of ["-P7mofnUIbY", "6KxhiMV9eNU", "GGRjVs2wDhg", "oGenIiBS4n8"]) {
    assert.ok(show.sources.some(s => s.url === "https://www.youtube.com/watch?v=" + id));
  }
});

test("Oxytoxin episode 9 has a confirmed GMM25 time independent of Netflix", () => {
  const show = data.series.find(s => s.id === "oxytoxin")!;
  assert.equal(show.episodes[8].airs_at, "2027-01-02T21:30:00+07:00");
  assert.ok(!show.episodes[8].time_unverified);
  assert.ok(show.sources.some(s => s.url === "https://www.gmm25.com/scheduleGMM.html"));
});

test("Rental Love Lab includes all four K11D House episodes through June 19", () => {
  const show = data.series.find(s => s.id === "rental-love-lab")!;
  assert.equal(show.total_episodes, 4);
  assert.equal(show.wrap_note, "Aired 2026-05-29 to 2026-06-19");
  assert.deepEqual(show.tags, ["2026-05-29 – 2026-06-19"]);
  for (const id of ["DH6b3St6DVU", "7HbO2qF4B_8", "XYssHJKsh34", "8h1WitA0swU"]) {
    assert.ok(show.sources.some(s => s.url === "https://www.youtube.com/watch?v=" + id));
  }
});
