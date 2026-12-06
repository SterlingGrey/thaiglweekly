// Loopback-only sandbox. Its fixtures and signed-in moderator simulation never ship to the Worker.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { randomBytes } from "node:crypto";
import { featureEchoes } from "./echoes.mjs";
import { localEchoDatabase } from "./echoes-local.mjs";

const port = Number(process.env.ECHOES_PREVIEW_PORT || 4179);
const origin = `http://127.0.0.1:${port}`;
const { namespace, store } = localEchoDatabase();
const env = {
  ECHOES_STORE: namespace, ECHOES_RELEASE: "enabled", ECHOES_PUBLIC_ORIGIN: origin,
  ECHOES_ARTICLES: "lingorm,lmsy,lenamiu", ECHOES_RATE_SECRET: randomBytes(24).toString("hex"),
};
const titles = { lingorm: "LingOrm", lmsy: "LMSY", lenamiu: "LenaMiu" };
const [css, js, include] = await Promise.all([
  readFile(new URL("../css/feature-echoes.css", import.meta.url), "utf8"),
  readFile(new URL("../js/feature-echoes.js", import.meta.url), "utf8"),
  readFile(new URL("../_includes/feature-echoes.html", import.meta.url), "utf8"),
]);
const script = js.replace("https://thai-gl-weekly-premium.se-1a1.workers.dev/echoes", origin + "/echoes");

for (const article of Object.keys(titles)) {
  const now = Date.now();
  const seed = (name, note, parentId = null) => store.submit({ article, name, note, parentId, email: null, now });
  seed("Mali", "I’d love a closer look at what the costuming tells us about the characters.");
  const id = store.sql.exec("SELECT MAX(id) AS id FROM echo").toArray()[0].id;
  store.review({ id, action: "approve", reviewer: "demo", owner: false, now });
  seed("Nok", "Good point. I noticed the choices change as the two characters spend more time together.", id);
  store.review({ id: id + 1, action: "approve", reviewer: "demo", owner: false, now });
  seed("Pim", "Could a future feature include more about how these scenes were filmed?");
  seed("Mali", "The choices in the final scene would be a great example.", id);
}

function page(article) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex"><title>Echoes 2 preview · ${titles[article]}</title>
  <style>
    body{margin:0;background:#fff8ee;color:#392630;font:1.03rem/1.6 system-ui,sans-serif}main{max-width:43rem;margin:auto;padding:1.3rem}
    header{padding:.85rem 0;border-bottom:1px solid #ad8880}a{color:#722b49}nav{display:flex;gap:1rem;flex-wrap:wrap}
    h1,h2{font-family:Georgia,serif}h1{font-size:clamp(2rem,7vw,3.5rem);line-height:1.12}.preview-signup{background:#f2e3da;padding:1rem 1.2rem;border-radius:.8rem}
  </style>
  <main><header><nav><a href="/features/lingorm/">LingOrm</a><a href="/features/lmsy/">LMSY</a><a href="/features/lenamiu/">LenaMiu</a><a href="/echoes/review">Moderation preview</a></nav></header>
  <article><p>Thai GL Weekly · Features preview</p><h1>${titles[article]} · Fact vs. Fiction</h1>
  <p>Preview with sample comments. The article copy is handled separately.</p>
  <aside class="preview-signup"><h2>Get Thai GL Weekly</h2><p>A free newsletter every Monday.</p></aside>
  ${include.replaceAll("{{ include.article | escape }}", article)}</article></main></html>`;
}

createServer(async (req, res) => {
  try {
    // Reject alternate Host headers so local-only authorization cannot be reached by DNS rebinding.
    if (req.headers.host !== `127.0.0.1:${port}`) { res.writeHead(403).end(); return; }
    const path = new URL(req.url, origin).pathname;
    const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
    const article = path.split("/")[2];
    if (req.method === "GET" && path.startsWith("/features/") && Object.hasOwn(titles, article)) {
      res.writeHead(200, { ...headers, "Content-Type": "text/html; charset=utf-8" }).end(page(article));
      return;
    }
    if (req.method === "GET" && path === "/privacy.html") {
      const privacy = await readFile(new URL("../privacy.html", import.meta.url), "utf8");
      res.writeHead(200, { ...headers, "Content-Type": "text/html; charset=utf-8" }).end(privacy);
      return;
    }
    if (req.method === "GET" && (path === "/css/feature-echoes.css" || path === "/js/feature-echoes.js")) {
      const isStyle = path.endsWith(".css");
      res.writeHead(200, { ...headers, "Content-Type": isStyle ? "text/css; charset=utf-8" : "application/javascript; charset=utf-8" }).end(isStyle ? css : script);
      return;
    }
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("CF-Connecting-IP", "127.0.0.1");
    const body = ["POST", "PUT", "PATCH"].includes(req.method) ? Readable.toWeb(req) : undefined;
    const request = new Request(origin + req.url, { method: req.method, headers: requestHeaders, ...(body ? { body, duplex: "half" } : {}) });
    const response = await featureEchoes(request, env, async () => ({ email: "preview-moderator@example.test", owner: false }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500).end("Preview unavailable.");
  }
}).listen(port, "127.0.0.1", () => console.log(`Echoes 2 preview: ${origin}/features/lingorm/ · review: ${origin}/echoes/review`));
