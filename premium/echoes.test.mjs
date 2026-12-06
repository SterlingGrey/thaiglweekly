import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, SignJWT } from "jose";
import { featureEchoes } from "./echoes.mjs";
import { echoReviewer } from "./echoes-review.mjs";
import { localEchoDatabase } from "./echoes-local.mjs";

const site = "https://thaiglweekly.com";
const api = "https://echoes.example";
const moderator = { email: "moderator@example.test", owner: false };
const owner = { email: "owner@example.test", owner: true };
const moderate = "reviewer-test";
const sterling = "owner-test";

function fixture(t) {
  const db = localEchoDatabase();
  t.after(() => db.sqlite.close());
  const env = {
    ECHOES_STORE: db.namespace, ECHOES_RELEASE: "enabled", ECHOES_PUBLIC_ORIGIN: site,
    ECHOES_ARTICLES: "lingorm,lmsy,lenamiu", ECHOES_RATE_SECRET: "repeatable-test-value-for-32-bytes",
  };
  let n = 0;
  const route = (path, opts) => featureEchoes(new Request(api + path, opts), env, async request => {
    return { [moderate]: moderator, [sterling]: owner }[request.headers.get("X-Test-Identity")] || null;
  });
  const publicGet = (article = "lingorm", suffix = "") => route(`/echoes?article=${article}${suffix}`, { headers: { Origin: site } });
  const submit = (data = {}, article = "lingorm", ip = `198.51.100.${++n}`, origin = site) => route(`/echoes?article=${article}`, {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "CF-Connecting-IP": ip },
    body: JSON.stringify({ name: "Reader", note: "An interesting scene.", ...data }),
  });
  const review = (id, action, who = moderate, origin = api, fields = {}) => route("/echoes/review", {
    method: "POST", headers: { Origin: origin, "X-Test-Identity": who },
    body: new URLSearchParams({ id, action, ...fields }),
  });
  return { db, env, route, submit, publicGet, review };
}

test("pending posts and replies are private, approved replies stay one level deep", async t => {
  const { submit, publicGet, review, route } = fixture(t);
  assert.equal((await submit({ name: "<b>Reader</b>", email: "private@example.test" })).status, 201);
  assert.equal((await publicGet()).headers.get("Access-Control-Allow-Origin"), site);
  assert.deepEqual(await (await publicGet()).json(), { threads: [], next: null });
  assert.equal((await submit({ parentId: 1 })).status, 404);
  const page = await route("/echoes/review", { headers: { "X-Test-Identity": moderate } });
  assert.equal(page.headers.get("Referrer-Policy"), "same-origin");
  const queue = await page.text();
  assert.match(queue, /&lt;b&gt;Reader&lt;\/b&gt;/);
  assert.doesNotMatch(queue, /private@example/);
  assert.equal((await review(1, "approve")).status, 303);
  assert.match((await review(1, "reject")).headers.get("Location"), /changed/);
  assert.equal((await submit({ parentId: 1 }, "lmsy")).status, 404);
  assert.equal((await submit({ parentId: 1, note: "I agree." })).status, 201);
  assert.deepEqual((await (await publicGet()).json()).threads[0].replies, []);
  assert.equal((await review(2, "approve")).status, 303);
  const result = await (await publicGet()).json();
  assert.equal(result.threads[0].replies[0].note, "I agree.");
  assert.equal(JSON.stringify(result).includes("email"), false);
  assert.equal((await submit({ parentId: 2 })).status, 404);
  assert.deepEqual((await (await publicGet("lmsy")).json()).threads, []);
});

test("unauthorized review, cross-origin writes, brand impersonation and spam are refused", async t => {
  const { route, submit, review, publicGet, env } = fixture(t);
  assert.equal((await route("/echoes/review")).status, 403);
  assert.equal((await submit({}, "lingorm", undefined, "https://elsewhere.example")).status, 403);
  assert.equal((await submit({ website: "bot" })).status, 422);
  assert.equal((await submit({ note: "https://example.test www.example.test" })).status, 422);
  assert.equal((await submit({ name: "Ｔｈａｉ　ＧＬ Weekly" })).status, 400);
  assert.equal((await submit({ note: "a".repeat(20000) })).status, 400);
  assert.equal((await submit({ email: "not-an-address" })).status, 400);
  assert.equal((await publicGet("missing")).status, 404);
  assert.equal((await submit()).status, 201);
  assert.equal((await review(1, "approve", moderate, "https://elsewhere.example")).status, 403);
  assert.equal((await review(1, "approve", "unauthenticated")).status, 403);
  assert.equal((await review(1, "escalate")).status, 303);
  assert.match((await review(1, "approve")).headers.get("Location"), /changed/);
  assert.match((await review(1, "approve", sterling)).headers.get("Location"), /approve/);
  const ownerPage = await (await route("/echoes/review", { headers: { "X-Test-Identity": sterling } })).text();
  assert.match(ownerPage, /option value="lingorm\/1"/);
  const readerPage = await (await route("/echoes/review", { headers: { "X-Test-Identity": moderate } })).text();
  assert.doesNotMatch(readerPage, /name="target"/);
  const reply = { target: "lingorm/1", note: "Written by Sterling." };
  assert.equal((await review(1, "official", moderate, api, reply)).status, 403);
  assert.equal((await review(1, "official", sterling, api, reply)).status, 303);
  assert.equal((await (await publicGet()).json()).threads[0].replies.length, 0);
  await review(2, "approve");
  assert.equal((await (await publicGet()).json()).threads[0].replies[0].official, 1);
  env.ECHOES_RELEASE = "disabled";
  assert.equal((await publicGet()).status, 404);
});

test("rate cap covers all articles and retains no raw IP, and the alarm prunes stored contact data", async t => {
  const { db, submit, review } = fixture(t);
  for (let i = 0; i < 4; i++) assert.equal((await submit({ email: "erase@example.test" }, "lingorm", "198.51.100.50")).status, 201);
  const limited = await submit({}, "lmsy", "198.51.100.50");
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("Retry-After"), "900");
  const rate = db.sqlite.prepare("SELECT key, count FROM echo_rate").get();
  assert.match(rate.key, /^[a-f0-9]{64}$/);
  assert.equal(rate.count, 4);
  await review(1, "reject");
  db.sqlite.exec("UPDATE echo SET created_at=0,decided_at=0; UPDATE echo_rate SET expires=0");
  await db.store.alarm();
  assert.equal(db.sqlite.prepare("SELECT COUNT(*) AS n FROM echo_rate").get().n, 0);
  assert.equal(db.sqlite.prepare("SELECT COUNT(*) AS n FROM echo WHERE email IS NOT NULL OR state='rejected'").get().n, 0);
});

test("Cloudflare Access requires a signed assertion, matching audience and an allowed identity", async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const { privateKey: wrongKey } = await generateKeyPair("RS256");
  const env = {
    ECHOES_ACCESS_TEAM: "example", ECHOES_ACCESS_AUD: "echo-review",
    ECHOES_MODERATOR_EMAILS: moderator.email, ECHOES_OWNER_EMAIL: owner.email,
  };
  const token = (email, audience = env.ECHOES_ACCESS_AUD, key = privateKey) => new SignJWT({ email })
    .setProtectedHeader({ alg: "RS256" }).setIssuer("https://example.cloudflareaccess.com")
    .setAudience(audience).setExpirationTime("5m").sign(key);
  const check = async jwt => echoReviewer(new Request(api + "/echoes/review", {
    headers: { "Cf-Access-Jwt-Assertion": await jwt },
  }), env, publicKey);
  assert.deepEqual(await check(token(moderator.email)), moderator);
  assert.deepEqual(await check(token(owner.email)), owner);
  assert.equal(await check(token("stranger@example.test")), null);
  assert.equal(await check(token(owner.email, "incorrect")), null);
  assert.equal(await check(token(owner.email, env.ECHOES_ACCESS_AUD, wrongKey)), null);
  env.ECHOES_SCOUT_CLIENT_ID = "scout-token.access";
  env.ECHOES_JARVIS_CLIENT_ID = "jarvis-token.access";
  const service = clientId => new SignJWT({ common_name: clientId })
    .setProtectedHeader({ alg: "RS256" }).setIssuer("https://example.cloudflareaccess.com")
    .setAudience(env.ECHOES_ACCESS_AUD).setExpirationTime("5m").sign(privateKey);
  assert.deepEqual(await check(service(env.ECHOES_SCOUT_CLIENT_ID)), { id: "Scout", owner: false });
  assert.deepEqual(await check(service(env.ECHOES_JARVIS_CLIENT_ID)), { id: "Jarvis", owner: false });
  assert.equal(await check(service("random-token.access")), null);
  env.ECHOES_JARVIS_CLIENT_ID = env.ECHOES_SCOUT_CLIENT_ID;
  assert.equal(await check(service(env.ECHOES_SCOUT_CLIENT_ID)), null);
});

test("article and review queues paginate without duplicating roots", async t => {
  const { submit, review, publicGet, route } = fixture(t);
  for (let id = 1; id <= 42; id++) {
    assert.equal((await submit({ note: "Echo number " + id })).status, 201);
    if (id <= 21) await review(id, "approve");
  }
  const first = await (await publicGet()).json();
  assert.equal(first.threads.length, 20);
  assert.equal(first.next, 2);
  assert.deepEqual((await (await publicGet("lingorm", "&before=2")).json()).threads.map(x => x.id), [1]);
  const queue = await (await route("/echoes/review", { headers: { "X-Test-Identity": moderate } })).text();
  assert.match(queue, /href="\?before=23&amp;targetBefore=/);
  assert.doesNotMatch(queue, /Echo number 22</);
});

test("private rehearsal admits verified moderators, stays separate from public comments and cannot publish samples", async t => {
  const { env, route, publicGet, review, db } = fixture(t);
  const rehearsal = localEchoDatabase();
  t.after(() => rehearsal.sqlite.close());
  env.ECHOES_STORE = {
    idFromName: id => id,
    get: id => (id === "feature-echoes-review-v1" ? rehearsal.namespace : db.namespace).get(),
  };
  env.ECHOES_RELEASE = "review";
  assert.equal((await publicGet()).status, 404);
  assert.equal((await route("/echoes/review")).status, 403);
  assert.equal((await review("", "sample")).status, 303);
  assert.match(await (await route("/echoes/review", { headers: { "X-Test-Identity": moderate } })).text(), /Private rehearsal sample/);
  assert.equal((await review(1, "approve")).status, 303);
  env.ECHOES_RELEASE = "enabled";
  assert.deepEqual((await (await publicGet()).json()).threads, []);
  assert.equal((await review("", "sample")).status, 400);
});
