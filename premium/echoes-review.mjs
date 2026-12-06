import { createRemoteJWKSet, jwtVerify } from "jose";

const keySets = new Map();
const addresses = value => (value || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);

export async function echoReviewer(request, env, keyResolver) {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  const team = env.ECHOES_ACCESS_TEAM;
  const audience = env.ECHOES_ACCESS_AUD;
  if (!token || !/^[a-z0-9-]+$/.test(team || "") || !audience) return null;
  const issuer = `https://${team}.cloudflareaccess.com`;
  if (!keyResolver) {
    if (!keySets.has(issuer)) keySets.set(issuer, createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer)));
    keyResolver = keySets.get(issuer);
  }
  try {
    const { payload } = await jwtVerify(token, keyResolver, {
      issuer, audience, algorithms: ["RS256"], requiredClaims: ["exp"],
    });
    if (typeof payload.email !== "string") {
      const clientId = payload.common_name;
      if (typeof clientId !== "string" || !clientId) return null;
      if (env.ECHOES_SCOUT_CLIENT_ID && env.ECHOES_SCOUT_CLIENT_ID !== env.ECHOES_JARVIS_CLIENT_ID &&
          clientId === env.ECHOES_SCOUT_CLIENT_ID) return { id: "Scout", owner: false };
      if (env.ECHOES_JARVIS_CLIENT_ID && env.ECHOES_SCOUT_CLIENT_ID !== env.ECHOES_JARVIS_CLIENT_ID &&
          clientId === env.ECHOES_JARVIS_CLIENT_ID) return { id: "Jarvis", owner: false };
      return null;
    }
    const email = payload.email.toLowerCase();
    const owner = !!env.ECHOES_OWNER_EMAIL && email === env.ECHOES_OWNER_EMAIL.trim().toLowerCase();
    return owner || addresses(env.ECHOES_MODERATOR_EMAILS).includes(email) ? { email, owner } : null;
  } catch {
    return null;
  }
}

const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]);
const displayDate = value => new Date(value).toISOString().slice(0, 16).replace("T", " ") + " UTC";
const action = (id, value, label) => `<form method="post" action="/echoes/review"><input type="hidden" name="id" value="${id}"><button name="action" value="${value}">${label}</button></form>`;

export function reviewPage({ items, next, targets, nextTarget }, reviewer, notice, { before, targetBefore, rehearsal }) {
  const targetOptions = targets.map(target => `<option value="${escape(target.article)}/${target.id}">${escape(target.article)} · #${target.id} · ${escape(target.name)} · ${escape(target.excerpt)}</option>`).join("");
  const olderTargets = nextTarget ? `<p><a href="?before=${before}&amp;targetBefore=${nextTarget}#official-reply">Earlier published echoes</a></p>` : "";
  const cards = items.map(item => `<article>
    <h2>${escape(item.name)} <small>${item.official ? "· Official reply" : ""}</small></h2>
    <p class="meta">${escape(item.article)} · ${escape(displayDate(item.createdAt))} · ${item.parentId ? `Reply to #${item.parentId}` : `Echo #${item.id}`} · ${item.state === "escalated" ? "For Sterling" : "Pending"}</p>
    ${item.parentId ? `<details><summary>Read the parent echo</summary><p class="note"><strong>${escape(item.parentName)}</strong> · ${escape(item.parentNote)}</p></details>` : ""}
    <p class="note">${escape(item.note)}</p>
    <div class="actions">${item.state === "escalated" && !reviewer.owner ? "<span>Waiting for Sterling.</span>" :
      action(item.id, "approve", "Approve") + action(item.id, "reject", "Reject") +
      (item.state === "pending" && !reviewer.owner ? action(item.id, "escalate", "Flag for Sterling") : "")}</div>
  </article>`).join("");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex"><title>Echoes review · Thai GL Weekly</title>
  <style>
    :root{color-scheme:dark}body{margin:0 auto;max-width:48rem;padding:1.5rem;background:#20171f;color:#fff3e5;font:1rem/1.55 system-ui}
    h1,h2{font-family:Georgia,serif}h2{margin-bottom:.3rem}.meta{color:#e7c7a9;font-size:.9rem}.note{white-space:pre-wrap;overflow-wrap:anywhere}
    article,details{background:#392831;border:1px solid #906a56;border-radius:18px;padding:1rem 1.25rem;margin:1rem 0}
    .actions{display:flex;gap:.6rem;flex-wrap:wrap}button,input,textarea,select{font:inherit;padding:.55rem;color:inherit;background:#583646;border:1px solid #c6a46e;border-radius:.55rem}
    button,summary{cursor:pointer}a{color:#f6d999}label{display:block;margin:.75rem 0}.official-form textarea,.official-form select{display:block;width:100%;box-sizing:border-box}.notice{border-left:3px solid #f6d999;padding-left:.75rem}
  </style><main><h1>Echoes review</h1>
  ${rehearsal ? `<p>Private rehearsal. Actions here do not publish to the articles.</p><form method="post" action="/echoes/review">
    <button name="action" value="sample">Add a sample echo</button></form>` :
    "<p>Approve to publish, reject to keep it off the article, or flag a borderline submission for Sterling.</p>"}
  ${notice ? `<p class="notice" role="status">${escape(notice)}</p>` : ""}
  ${cards || "<p>No echoes or replies waiting for review.</p>"}
  ${next ? `<p><a href="?before=${next}&amp;targetBefore=${targetBefore}">Older submissions</a></p>` : ""}
  ${reviewer.owner ? `<section id="official-reply"><h2>Write a reply as Thai GL Weekly</h2>
    ${targetOptions ? `<form class="official-form" method="post" action="/echoes/review">
      <label>Published echo <select name="target" required><option value="">Choose an echo</option>${targetOptions}</select></label>
      <label>Reply <textarea name="note" maxlength="1200" rows="4" required></textarea></label>
      <button name="action" value="official">Hold reply for review</button>
    </form>` : "<p>There are no published echoes to reply to.</p>"}${olderTargets}</section>` : ""}
  </main></html>`;
}
