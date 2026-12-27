import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { featureEchoes, questionCloses } from "./echoes.mjs";
import { localEchoDatabase } from "./echoes-local.mjs";

const site = "https://thaiglweekly.com", api = "https://echoes.example";
const open = "echoes-open", shut = "echoes-shut";

function fixture(t) {
  const db = localEchoDatabase();
  t.after(() => db.sqlite.close());
  const env = {
    ECHOES_STORE: db.namespace, ECHOES_RELEASE: "enabled", ECHOES_PUBLIC_ORIGIN: site, ECHOES_ARTICLES: "lingorm",
    ECHOES_QUESTIONS: `${open}=${new Date(Date.now() + 86_400_000).toISOString()}, ${shut}=2020-01-01T05:00:00Z`,
    ECHOES_RATE_SECRET: "repeatable-test-value-for-32-bytes",
  };
  let n = 0;
  const route = (path, opts) => featureEchoes(new Request(api + path, opts), env, async () => ({ email: "owner@example.test", owner: true }));
  return {
    db, env, route,
    read: async id => (await route(`/echoes?article=${id}`, { headers: { Origin: site } })).json(),
    send: (data, id = open) => route(`/echoes?article=${id}`, {
      method: "POST", headers: { Origin: site, "Content-Type": "application/json", "CF-Connecting-IP": `198.51.100.${++n}` }, body: JSON.stringify(data),
    }),
    review: body => route("/echoes/review", { method: "POST", headers: { Origin: api }, body: new URLSearchParams(body) }),
  };
}

test("an answer needs no name, keeps no email, and waits for approval", async t => {
  const { db, send, read, review } = fixture(t);
  assert.equal((await send({ note: "That yellow umbrella.", name: "", email: "private@example.test" })).status, 201);
  assert.deepEqual((await read(open)).threads, []);
  assert.equal(db.sqlite.prepare("SELECT email FROM echo").get().email, null);
  assert.equal((await review({ id: 1, action: "approve" })).status, 303);
  const [echo] = (await read(open)).threads;
  assert.equal(echo.note, "That yellow umbrella.");
  assert.equal(echo.name, "A reader");
});

test("a rejected answer never shows", async t => {
  const { send, read, review } = fixture(t);
  await send({ note: "Something unkind.", name: "X" });
  await review({ id: 1, action: "reject" });
  assert.deepEqual((await read(open)).threads, []);
});

test("questions take short notes only, never replies, not even official ones", async t => {
  const { send, review } = fixture(t);
  assert.equal((await send({ note: "a b ".repeat(35) })).status, 201);
  assert.equal((await send({ note: "ab ".repeat(47) + "x" })).status, 400);
  assert.equal((await send({ note: "   " })).status, 400);
  await review({ id: 1, action: "approve" });
  assert.equal((await send({ note: "I agree.", parentId: 1 })).status, 400);
  assert.equal((await review({ action: "official", target: `${open}/1`, note: "Hello." })).status, 400);
});

test("a closed question can be read and not answered; spam and unknown questions are refused", async t => {
  const { send, read, route } = fixture(t);
  assert.equal((await send({ note: "Too late." }, shut)).status, 410);
  assert.deepEqual((await read(shut)).threads, []);
  assert.equal((await send({ note: "Hello", website: "bot" })).status, 422);
  assert.equal((await send({ note: "Hello", name: "Thai GL Weekly" })).status, 400);
  assert.equal((await route("/echoes?article=echoes-unknown", { headers: { Origin: site } })).status, 404);
});

test("article echoes keep their own rules", async t => {
  const { send } = fixture(t);
  assert.equal((await send({ note: "No name given." }, "lingorm")).status, 400);
  assert.equal((await send({ note: "x y ".repeat(100), name: "Mali" }, "lingorm")).status, 201);
});

test("every question on the page is registered with the same closing time", () => {
  const vars = JSON.parse(readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8")).vars;
  const page = readFileSync(new URL("../js/echoes.js", import.meta.url), "utf8");
  const weeks = [...page.matchAll(/id: "(echoes-[\d-]+)", opens: "([^"]+)", closes: "([^"]+)"/g)];
  assert.ok(weeks.length);
  for (const [, id, opens, closes] of weeks) {
    assert.equal(questionCloses(id, vars), Date.parse(closes), id);
    assert.ok(Date.parse(opens) < Date.parse(closes), id);
  }
});
