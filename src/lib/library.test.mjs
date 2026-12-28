import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { publishedIssue } from "../../js/newsletter-confirmation.js";

const root = new URL("../../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");

test("the archive lists all public dated issues once, newest first, for signup confirmation", () => {
  const editions = readdirSync(new URL("newsletter/",root))
    .filter(name => /^issue-\d{3}$/.test(name))
    .filter(name => existsSync(new URL("newsletter/"+name+"/index.html",root)))
    .filter(name => read("newsletter/"+name+"/index.html").includes('name="newsletter-archive-date"'))
    .sort().reverse().map(name => "/newsletter/"+name+"/");
  const page = read("newsletter/index.html");
  assert.ok(editions.length);
  assert.equal(publishedIssue(page),editions[0]);
  const list = page.split('<ul class="newsletter-archive-list"')[1].split('</ul>')[0];
  assert.deepEqual(Array.from(list.matchAll(/href="([^"]+)"/g),m => m[1]),editions);
  for (const field of ['class="issue-title"', 'class="issue-number"', '<time datetime=']) {
    assert.equal(list.split(field).length-1,editions.length,field);
  }
});

test("the home shelf links to the same books as the catalog, with a route between books and audio", () => {
  const home = read("index.html");
  const books = read("originals.html");
  const jackets = Array.from(home.matchAll(/class="jacket" href="([^"]+)"/g),m => m[1]);
  assert.ok(jackets.length);
  assert.deepEqual(jackets,Array.from(books.matchAll(/class="catalog-cover" href="([^"]+)"/g),m => m[1]));
  for (const path of jackets) assert.ok(existsSync(new URL(path,root)),path);
  assert.match(home,/id="books"/);
  assert.match(books,/href="\/listen\/">Listen to Steph/);
  assert.match(read("listen/index.html"),/href="\/originals.html">Books &amp; chapters/);
});

test("essay index features each reading once", () => {
  const main = read("essays/index.html").split("<main")[1].split("</main>")[0];
  const paths = Array.from(main.matchAll(/href="(\/essays\/[^"]+)"/g),m=>m[1]);
  assert.ok(paths.length);
  assert.equal(new Set(paths).size,paths.length);
});
