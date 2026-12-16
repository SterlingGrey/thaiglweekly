import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {newsletterHome} from "../../scripts/newsletter-home.mjs";

const read = file => readFileSync(new URL("../../" + file, import.meta.url), "utf8");
const shelf = html => html.match(/<section [^>]*id="books"[\s\S]*?<\/section>/)[0];

test("home rebuilds preserve the public bookshelf and standalone title", () => {
  const home = shelf(read("index.html"));
  const generated = newsletterHome("", {series: []});
  assert.equal(shelf(generated), home);
  assert.ok(generated.includes('href="/css/home-books.css"'));
  assert.ok(home.includes('href="tide-and-shadow.html"'));
  assert.ok(home.includes('href="/shop/wallpapers/"'));
});

test("the series cards and Originals point to the same store editions as each book", () => {
  const home = shelf(read("index.html"));
  const originals = read("originals.html");
  for (const name of ["the-ledger-and-the-rose","terms-of-surrender","material-breach"]) {
    const detail = read(name+".html").split('<section class="book-two-preorder"')[0];
    const stores = [...detail.matchAll(/href="(https:\/\/(?:www\.amazon\.com\/dp|books\.apple\.com\/us\/book)\/[^"]+)"/g)];
    assert.ok(stores.length >= 2, name);
    for (const html of [home, originals]) {
      assert.ok(html.includes('href="'+name+'.html"'), name);
      for (const [,url] of stores) assert.ok(html.includes('href="'+url+'"'),url);
    }
  }
});
