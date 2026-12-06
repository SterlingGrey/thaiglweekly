// Office-only acceptance helper. Access credentials stay in the local credential file.
import { readFile, lstat } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";

const role = process.argv[2];
if (process.argv.length !== 3 || !["Scout", "Jarvis"].includes(role)) throw new Error("Specify Scout or Jarvis.");
const credential = join(homedir(), ".config", "thaiglweekly-echoes", `${role.toLowerCase()}.json`);
const stat = await lstat(credential);
if (!stat.isFile() || (stat.mode & 0o077)) throw new Error("The local Access credential must be a private regular file.");
const { id, secret } = JSON.parse(await readFile(credential, "utf8"));
if (typeof id !== "string" || !id.endsWith(".access") || typeof secret !== "string" || secret.length < 32) {
  throw new Error("Invalid Access credential format.");
}
const base = "https://thai-gl-weekly-premium.se-1a1.workers.dev";
const url = `${base}/echoes/review`;
const headers = { "CF-Access-Client-Id": id, "CF-Access-Client-Secret": secret };
const rehearsal = "Private rehearsal. Actions here do not publish to the articles.";
const note = "Private rehearsal sample. Safe to approve or reject.";

async function queue() {
  const response = await fetch(url, { headers, redirect: "manual" });
  if (!response.ok) throw new Error(`Private review returned HTTP ${response.status}.`);
  const html = await response.text();
  if (!html.includes(rehearsal)) throw new Error("The server is not in private rehearsal mode.");
  const items = Array.from(html.matchAll(/<article>([\s\S]*?)<\/article>/g), m => m[1]);
  return new Set(items.filter(item => item.includes(note)).map(item => item.match(/name="id" value="(\d+)"/)?.[1]).filter(Boolean));
}
async function post(data, expected) {
  const response = await fetch(url, {
    method: "POST", redirect: "manual", headers: { ...headers, Origin: base },
    body: new URLSearchParams(data),
  });
  if (response.status !== 303 || response.headers.get("Location") !== `/echoes/review?result=${expected}`) {
    throw new Error(`Private rehearsal submission was not accepted (HTTP ${response.status}).`);
  }
}

const existing = await queue();
await post({ action: "sample" }, "sample");
const created = [...await queue()].filter(item => !existing.has(item));
if (created.length !== 1) throw new Error("Could not identify the newly added sample echo.");
await post({ action: "approve", id: created[0] }, "approve");
if ((await queue()).has(created[0])) throw new Error("The approved sample still appears in the pending queue.");
console.log(JSON.stringify({ role, sampleId: Number(created[0]), approved: true, privateRehearsal: true, at: new Date().toISOString() }));
