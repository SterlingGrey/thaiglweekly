import { echoesStore } from "./echoes-store.mjs";
import { echoReviewer, reviewPage } from "./echoes-review.mjs";

const base = "/echoes";
const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
const maxBody = 8_192;
const quarterHour = 15 * 60_000;
const encoder = new TextEncoder();
const maxId = Number.MAX_SAFE_INTEGER;
const numberId = value => {
  if (!/^[1-9]\d{0,15}$/.test(String(value ?? ""))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
};

const trim = input => typeof input === "string" ? input.trim() : "";
const allowArticle = (id, env) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && id.length <= 64 &&
  ((env.ECHOES_ARTICLES || "").split(",").map(s => s.trim()).includes(id) || questionWindow(id, env) !== null);
// One question a week: "id=opening time/closing time" pairs. A question takes short notes only, never
// replies, so readers comment on our question and not on each other. It stays readable after it closes.
// Without two good times in the right order it isn't a question at all, so a typo can't open one early.
export function questionWindow(id, env) {
  for (const pair of (env.ECHOES_QUESTIONS || "").split(",")) {
    const [name, times] = pair.trim().split("=");
    const [opens, closes] = (times || "").split("/").map(Date.parse);
    if (name === id && opens < closes) return { opens, closes };
  }
  return null;
}
const error = (message, status, headers) => Response.json({ error: message }, { status, headers });
const privateReply = (message, status) => new Response(message, { status, headers: privateHeaders });

async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  while (true) {
    const part = await reader.read();
    if (part.done) return text + decoder.decode();
    size += part.value.byteLength;
    if (size > maxBody) {
      await reader.cancel();
      throw new Error("Body too long");
    }
    text += decoder.decode(part.value, { stream: true });
  }
}

function content(article, input, official = false) {
  const name = official ? "Thai GL Weekly" : trim(input.name).normalize("NFKC");
  const note = trim(input.note).replace(/\r\n?/g, "\n");
  const email = trim(input.email);
  const parentId = input.parentId == null || input.parentId === "" ? null : numberId(input.parentId);
  if (!name || [...name].length > 60 || !note || [...note].length > 1_200 ||
      email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
      (input.parentId != null && input.parentId !== "" && parentId === null)) return null;
  if (/[\p{Cc}\p{Cf}]/u.test(name) || /[\p{Cf}]/u.test(note) ||
      /[\p{Cc}]/u.test(note.replace(/[\n\t]/g, ""))) return null;
  const brand = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!official && (brand === "thaiglweekly" || brand === "thaiglweeklycom" || /@/.test(name))) return null;
  if (official && !parentId) return null;
  return { article, parentId, name, note, email: email || null, official };
}

async function rateKey(secret, ip, now) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(`${Math.floor(now / quarterHour)}:${ip}`));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

function publicHeaders(origin, allowed) {
  return {
    ...privateHeaders, Vary: "Origin",
    ...(origin === allowed && allowed ? { "Access-Control-Allow-Origin": allowed } : {}),
  };
}

async function readPublic(request, env, url, headers) {
  const before = url.searchParams.has("before") ? numberId(url.searchParams.get("before")) : maxId;
  if (!before) return error("Invalid page.", 400, headers);
  const query = new URLSearchParams({ article: url.searchParams.get("article"), before });
  const result = await echoesStore(env, "/list?" + query);
  return Response.json(await result.json(), { status: result.status, headers });
}

async function submitPublic(request, env, url, headers) {
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) return error("Send an echo as JSON.", 415, headers);
  let input;
  try { input = JSON.parse(await readBody(request)); } catch { return error("Invalid echo.", 400, headers); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return error("Invalid echo.", 400, headers);
  const article = url.searchParams.get("article");
  const now = Date.now();
  const question = questionWindow(article, env);
  if (question) {
    if (now < question.opens) return error("This question hasn’t opened yet.", 403, headers);
    if (now >= question.closes) return error("This question has closed.", 410, headers);
    if (input.parentId != null && input.parentId !== "") return error("This question doesn’t take replies.", 400, headers);
    if ([...trim(input.note)].length > 140) return error("Keep it under 140 characters.", 400, headers);
    input = { note: input.note, name: trim(input.name) || "A reader", website: input.website };
  }
  const entry = content(article, input);
  if (!entry) return error("Check your name, note, and optional email.", 400, headers);
  if (input.website || (entry.note.match(/https?:\/\/|www\./gi) || []).length > 1 || /(.)\1{19}/u.test(entry.note)) {
    return error("This echo was held back by the spam check.", 422, headers);
  }
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip || (env.ECHOES_RATE_SECRET || "").length < 32) return error("Submissions are temporarily unavailable.", 503, headers);
  const response = await echoesStore(env, "/submit", { ...entry, now, key: await rateKey(env.ECHOES_RATE_SECRET, ip, now) });
  if (response.status === 429) headers["Retry-After"] = "900";
  return Response.json(await response.json(), { headers, status: response.status });
}

const notices = {
  approve: "Published.", reject: "Rejected.", escalate: "Moved to Sterling’s queue.",
  official: "Official reply held for approval.", sample: "Sample echo added to the private rehearsal.", changed: "This submission already changed. Review the current queue.",
};

async function privateReview(request, env, url, authenticate) {
  const reviewer = await authenticate(request, env);
  if (!reviewer) return privateReply("Sign in with an authorized moderator account.", 403);
  if (request.method === "GET") {
    const before = url.searchParams.has("before") ? numberId(url.searchParams.get("before")) : maxId;
    if (!before) return privateReply("Invalid page.", 400);
    const targetBefore = url.searchParams.has("targetBefore") ? numberId(url.searchParams.get("targetBefore")) : maxId;
    if (!targetBefore) return privateReply("Invalid page.", 400);
    const query = new URLSearchParams({ before });
    if (reviewer.owner) query.set("targetBefore", targetBefore);
    const queue = await echoesStore(env, "/queue?" + query);
    const result = url.searchParams.get("result");
    return new Response(reviewPage(await queue.json(), reviewer, Object.hasOwn(notices, result) ? notices[result] : "", { before, targetBefore, rehearsal: env.ECHOES_RELEASE === "review" }), {
      headers: { ...privateHeaders, "Referrer-Policy": "same-origin", "Content-Type": "text/html; charset=utf-8" },
    });
  }
  if (request.method !== "POST") return privateReply("Method not allowed.", 405);
  if (request.headers.get("Origin") !== url.origin ||
      !request.headers.get("Content-Type")?.startsWith("application/x-www-form-urlencoded")) return privateReply("Forbidden.", 403);
  let form;
  try { form = new URLSearchParams(await readBody(request)); } catch { return privateReply("Invalid submission.", 400); }
  const action = form.get("action");
  let result;
  if (action === "sample" && env.ECHOES_RELEASE === "review") {
    const article = (env.ECHOES_ARTICLES || "").split(",")[0]?.trim() || "";
    if (!allowArticle(article, env)) return privateReply("No rehearsal article is configured.", 503);
    result = await echoesStore(env, "/submit", {
      article, parentId: null, name: "Sample reader", email: null, note: "Private rehearsal sample. Safe to approve or reject.",
      official: false, now: Date.now(),
    });
  } else if (action === "official") {
    if (!reviewer.owner) return privateReply("Only Sterling can write an official reply.", 403);
    const [article, parentId, ...rest] = (form.get("target") || "").split("/");
    const entry = !rest.length && allowArticle(article, env) && questionWindow(article, env) === null && content(article, { parentId, note: form.get("note") }, true);
    if (!entry) return privateReply("Invalid official reply.", 400);
    result = await echoesStore(env, "/submit", { ...entry, now: Date.now() });
    if (!result.ok) return privateReply("The parent echo is no longer available.", result.status);
  } else {
    const id = numberId(form.get("id"));
    if (!id || !["approve", "reject", "escalate"].includes(action)) return privateReply("Invalid moderation action.", 400);
    result = await echoesStore(env, "/review", { id, action, reviewer: reviewer.id ?? reviewer.email, owner: reviewer.owner, now: Date.now() });
    if (!result.ok && result.status !== 409) return privateReply("The review could not be saved.", result.status);
  }
  return new Response(null, { status: 303, headers: { ...privateHeaders, Location: `${base}/review?result=${result.ok ? action : "changed"}` } });
}

export async function featureEchoes(request, env, authenticate = echoReviewer) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  const allowed = env.ECHOES_PUBLIC_ORIGIN;
  const headers = publicHeaders(origin, allowed);
  if (!env.ECHOES_STORE || !allowed || !["review", "enabled"].includes(env.ECHOES_RELEASE)) return privateReply("Not found.", 404);
  if (url.pathname === `${base}/review`) return privateReview(request, env, url, authenticate);
  if (env.ECHOES_RELEASE !== "enabled" || url.pathname !== base) return error("Not found.", 404, headers);
  if ((origin && origin !== allowed) || (request.method !== "GET" && origin !== allowed)) return error("Forbidden.", 403, headers);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
    ...headers, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type",
  } });
  if (!allowArticle(url.searchParams.get("article") || "", env)) return error("Unknown article.", 404, headers);
  if (request.method === "GET") return readPublic(request, env, url, headers);
  if (request.method === "POST") return submitPublic(request, env, url, headers);
  return error("Method not allowed.", 405, headers);
}
