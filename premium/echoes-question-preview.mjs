// Loopback-only rehearsal of the weekly Echoes page with a throwaway database. Never ships to the Worker.
// Run after `npm run build`: ECHOES_NOW=2027-01-05T15:00:00Z node premium/echoes-question-preview.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { randomBytes } from "node:crypto";
import { featureEchoes } from "./echoes.mjs";
import { localEchoDatabase } from "./echoes-local.mjs";

const port = Number(process.env.ECHOES_PREVIEW_PORT || 4181), origin = `http://127.0.0.1:${port}`;
const { vars } = JSON.parse(await readFile(new URL("./wrangler.jsonc", import.meta.url), "utf8"));
const env = { ...vars, ECHOES_STORE: localEchoDatabase().namespace, ECHOES_RELEASE: "enabled", ECHOES_PUBLIC_ORIGIN: origin, ECHOES_RATE_SECRET: randomBytes(24).toString("hex") };
const shift = process.env.ECHOES_NOW ? Date.parse(process.env.ECHOES_NOW) - Date.now() : 0;
if (shift) { const real = Date.now; Date.now = () => real() + shift; } // the service keeps the same pretend time
const types = { css: "text/css", js: "application/javascript", html: "text/html" };
createServer(async (req, res) => {
  try {
    if (req.headers.host !== `127.0.0.1:${port}`) return void res.writeHead(403).end();
    const path = new URL(req.url, origin).pathname;
    if (!path.startsWith("/echoes") || path === "/echoes.html") {
      if (!/^\/(?:[\w-]+\/)*[\w-]+\.(css|js|html)$/.test(path)) return void res.writeHead(404).end();
      let file = await readFile(new URL("../site" + path, import.meta.url), "utf8").catch(() => null);
      if (file === null) return void res.writeHead(404).end();
      if (path === "/echoes.html") file = file.replace(/<body\b/, `<body data-echoes-service="${origin}/echoes"`).replace("</head>", `<script>{const n=Date.now;Date.now=()=>n()+${shift}}</script></head>`);
      return void res.writeHead(200, { "Content-Type": types[path.split(".").pop()] + "; charset=utf-8", "Cache-Control": "no-store" }).end(file);
    }
    const headers = new Headers(req.headers);
    headers.set("CF-Connecting-IP", "127.0.0.1");
    const body = req.method === "POST" ? Readable.toWeb(req) : undefined;
    const reply = await featureEchoes(new Request(origin + req.url, { method: req.method, headers, ...(body ? { body, duplex: "half" } : {}) }), env, async () => ({ email: "preview@example.test", owner: true }));
    res.writeHead(reply.status, Object.fromEntries(reply.headers));
    res.end(Buffer.from(await reply.arrayBuffer()));
  } catch (error) { console.error(error); res.writeHead(500).end("Preview unavailable."); }
}).listen(port, "127.0.0.1", () => console.log(`${origin}/echoes.html · review ${origin}/echoes/review`));
