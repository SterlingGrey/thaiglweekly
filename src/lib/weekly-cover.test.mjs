import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { coverDetails, newsletterHome } from "../../scripts/newsletter-home.mjs";

const config = JSON.parse(readFileSync(new URL("../../data/homepage.json", import.meta.url), "utf8"));

test("the current issue drives the cover, with the free signup and all four destinations", () => {
  const html = newsletterHome("", { series: [] });
  const hero = html.match(/<section class="hero"[\s\S]*?<\/section>/)[0];
  const { issue, featuredStory } = config;
  assert.match(html, /href="\/css\/mobile-cover\.css"/);
  assert.match(hero, /<time datetime="\d{4}-\d{2}-\d{2}">/);
  assert.ok(hero.includes("Issue " + issue.number));
  const title = hero.match(/id="home-title">([\s\S]+?)<\/h1>/)[1].replace(/<[^>]+>/g, "");
  const entities = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
  assert.equal(title.replace(/&(?:amp|lt|gt|quot|#39);/g, key => entities[key]), featuredStory.title);
  assert.equal(hero.match(/class="ml-embedded"/g)?.length, 1);
  assert.equal(hero.match(/id="newsletter"/g)?.length, 1);
  for (const path of [issue.href, featuredStory.href, "/tracker.html", "/tracker.html#this-week-section"]) {
    assert.ok(hero.includes('href="' + path + '"'), path);
  }
});

test("the cover follows the issue date and safely formats a multi-part title", () => {
  const story = {title: "A & B, on <film>", mobileFocusY: 4, href: "/essays/freen-on-her-own-terms/"};
  const result = coverDetails(story, {number: "014", href: "newsletter/issue-014/"});
  assert.equal(result.day, '<time datetime="2026-12-07">7 Dec 2026</time>');
  assert.equal(result.title, 'A &amp; B, <span class="subline">on &lt;film&gt;</span>');
  assert.match(result.style, /--focus:4%/);
  assert.ok(result.minutes > 0);
});

test("a new headline can stand alone without inheriting a previous date or read time", () => {
  const result = coverDetails({title: "A different feature", href: "/new/", mobileFocusY: "invalid"}, {number: "099", href: "/new/"});
  assert.equal(result.title, "A different feature");
  assert.equal(result.style, "");
  assert.equal(result.minutes, 0);
  assert.equal(result.day, "<span>Issue 099</span>");
});

test("an independently dated cover can lead while the latest web issue stays in the archive", () => {
  const result = coverDetails({title: "Special", href: "/new/", date: "2026-12-30"},
    {number: "014", href: "newsletter/issue-014/"});
  assert.equal(result.day, '<time datetime="2026-12-30">30 Dec 2026</time>');
});

test("homepage editorial links, anchors and film assets exist on the published site", () => {
  const { issue, featuredStory } = config;
  const paths = [featuredStory.href, featuredStory.src, issue.href, issue.eventLink?.href,
    ...issue.stories.flatMap(story => [story.href, ...(story.artwork ?? []), ...Object.values(story.film ?? {})])];
  for (const path of paths.filter(Boolean)) {
    const url = new URL(path, "https://thaiglweekly.com/");
    if (url.origin !== "https://thaiglweekly.com") continue;
    const file = new URL("../.." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""), import.meta.url);
    assert.ok(existsSync(file), path);
    if (url.hash) {
      const html = readFileSync(file, "utf8");
      assert.ok(html.includes(`id="${url.hash.slice(1)}"`), path);
    }
  }
});
