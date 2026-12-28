import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export function verifyEchoesPolicies(out, { sourceRoot = out } = {}) {
  const privacy = readFileSync(join(out, "privacy.html"), "utf8");
  const terms = readFileSync(join(out, "terms.html"), "utf8");
  const echoes = readFileSync(join(sourceRoot, "tide-and-shadow-echoes.html"), "utf8");
  assert.match(privacy, /id="reader-echoes"/, "Privacy must retain the Echoes disclosure");
  assert.match(privacy, /id="feature-echoes-privacy"/, "Privacy must cover Features article Echoes");
  assert.match(privacy, /id="weekly-echoes-privacy"/, "Privacy must cover the weekly Echoes question");
  assert.match(readFileSync(join(sourceRoot, "echoes.html"), "utf8"), /href="\/privacy\.html#weekly-echoes-privacy"/, "The weekly Echoes page must link to its privacy note");
  assert.match(privacy, /An email address is optional and is never displayed/, "Features Echoes must explain email privacy");
  assert.match(privacy, /Cloudflare hosts this comment service/, "Features Echoes must name its hosting provider");

  assert.match(privacy, /Formspree processes the note and any public name/, "Privacy must name the Echoes processor and optional attribution");
  assert.match(privacy, /form does not ask for your email address/, "Echoes must not imply an email is requested");
  assert.match(privacy, /for moderation/, "Privacy must explain moderation");
  assert.match(privacy, /attribute it to “Reader” if you left the name blank/, "Privacy must retain anonymous attribution");
  assert.match(privacy, /href="https:\/\/formspree\.io\/legal\/privacy-policy\/"/, "Formspree privacy link must survive the build");
  assert.doesNotMatch(privacy, /nothing else that identifies you|collect your email address and nothing else/i, "Privacy cannot deny optional names or submitted notes");
  assert.doesNotMatch(terms, /no (?:public paid tier or )?user-generated content/i, "Terms cannot deny moderated reader submissions");
  assert.match(terms, /href="tide-and-shadow-echoes\.html"/, "Terms must link to Echoes");
  assert.match(terms, /review submissions before public display/, "Terms must retain moderated publication");
  assert.match(echoes, /href="privacy\.html(?:#reader-echoes)?"/, "Echoes must retain its working local privacy route");
}

// The weekly question stays unlisted until its release is approved. To launch: drop the noindex tag from
// echoes.html, add '/echoes.html' to the sitemap routes, run site-analytics.mjs, and remove this check.
export function verifyEchoesUnlisted(out) {
  const read = file => readFileSync(join(out, file), "utf8");
  assert.match(read("echoes.html"), /<meta name="robots" content="noindex">/, "The unlisted Echoes page must stay out of search");
  assert.doesNotMatch(read("sitemap.xml"), /\/echoes\.html/, "The unlisted Echoes page must stay out of the sitemap");
  for (const file of readdirSync(out, { recursive: true }).filter(name => name.endsWith(".html") && name !== "echoes.html")) {
    assert.doesNotMatch(read(file), /href\s*=\s*["'](?:https:\/\/thaiglweekly\.com)?[./]*echoes\.html/i, `${file} links to the unlisted Echoes page`);
  }
}
