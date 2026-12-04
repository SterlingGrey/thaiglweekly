import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const page = readFileSync(join(root, "shop/index.html"), "utf8");

test("shop is indexable and linked from the home navigation and footer", () => {
  assert.match(page, /rel="canonical" href="https:\/\/thaiglweekly\.com\/shop\/"/);
  assert.doesNotMatch(page, /noindex|Opening soon/);
  assert.doesNotMatch(readFileSync(join(root, "_config.yml"), "utf8"), /^\s*- shop\s*$/m);
  assert.match(readFileSync(join(root, "sitemap.xml"), "utf8"), /<loc>https:\/\/thaiglweekly\.com\/shop\/<\/loc>/);
  for (const file of ["index.html", "scripts/newsletter-home.mjs"]) {
    const home = readFileSync(join(root, file), "utf8");
    assert.equal((home.match(/href="\/shop\/">Shop<\/a>/g) || []).length, 2);
  }
});

test("shop has eight direct product links and the approved prices", () => {
  const markup = page.replace(/<!--[\s\S]*?-->/g, "");
  const wired = [...markup.matchAll(/href="([^"]+)">View product<\/a>/g)].map(match => match[1]);
  const base = "https://thai-gl-weekly-shop.fourthwall.com/products/";
  assert.deepEqual(wired, ["the-ledger-and-the-rose-cover-tee", "the-ledger-and-the-rose-mug", "anin-rattanakosin-tee",
    "phattara-lin-tee", "anin-rattanakosin-back-print-tee", "phattara-lin-back-print-tee", "tide-shadow-cover-tee", "tide-shadow-mug"].map(slug => base + slug));
  // Prices as set on the Fourthwall products, 22 Nov 2026: tees 28, mugs 18 and 20. Back-print tees $28, Sterling 24 Nov.
  const prices = [...markup.matchAll(/<p class="price">([^<]*)<\/p>/g)].map(match => match[1]);
  assert.deepEqual(prices, ["From $28", "11 oz $18 · 15 oz $20", "From $28", "From $28", "From $28", "From $28", "From $28", "11 oz $18 · 15 oz $20"]);
  assert.equal((markup.match(/[$€£฿]\s?\d/g) || []).length, 10, "no price outside the eight cards");
  for (const [, address] of markup.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)) {
    // The one allowed outside script is the site-wide Cloudflare Web Analytics beacon (cookieless; see privacy.html).
    if (["https://static.cloudflareinsights.com/beacon.min.js", "https://thaiglweekly.com/shop/"].includes(address)) continue;
    assert.ok(!/^(?:[a-z]+:)?\/\//i.test(address), `outside resource: ${address}`);
  }
});
