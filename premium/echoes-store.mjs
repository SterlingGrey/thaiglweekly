// Private SQLite database in a separate Durable Object on the existing Worker.
const day = 86_400_000;
const windowMs = 15 * 60_000;
const publicColumns = "id, parent_id AS parentId, name, note, created_at AS createdAt, official";
const pageSize = 20;

export class EchoesStore {
  constructor(ctx) {
    this.storage = ctx.storage;
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS echo (
        id INTEGER PRIMARY KEY AUTOINCREMENT, article TEXT NOT NULL, parent_id INTEGER,
        name TEXT NOT NULL, email TEXT, note TEXT NOT NULL, created_at INTEGER NOT NULL,
        state TEXT NOT NULL CHECK(state IN ('pending','escalated','approved','rejected')),
        official INTEGER NOT NULL DEFAULT 0, decided_at INTEGER, decided_by TEXT,
        FOREIGN KEY (parent_id) REFERENCES echo(id)
      );
      CREATE INDEX IF NOT EXISTS echo_public ON echo(article, state, parent_id, id);
      CREATE INDEX IF NOT EXISTS echo_queue ON echo(state, id);
      CREATE TABLE IF NOT EXISTS echo_rate (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS echo_rate_expiry ON echo_rate(expires);
    `);
  }

  read(article, before) {
    const roots = this.sql.exec(`
      SELECT ${publicColumns} FROM echo
      WHERE article = ? AND state = 'approved' AND parent_id IS NULL AND id < ?
      ORDER BY id DESC LIMIT ?
    `, article, before, pageSize + 1).toArray();
    const hasMore = roots.length > pageSize;
    if (hasMore) roots.pop();
    const threads = roots.map(root => ({
      ...root,
      replies: this.sql.exec(`
        SELECT ${publicColumns} FROM echo
        WHERE article = ? AND parent_id = ? AND state = 'approved' ORDER BY id
      `, article, root.id).toArray(),
    }));
    return { threads, next: hasMore ? roots.at(-1).id : null };
  }

  submit(input) {
    return this.storage.transactionSync(() => {
      const { article, parentId, name, email, note, key, now, official } = input;
      if (key) {
        const rate = this.sql.exec(`
          INSERT INTO echo_rate(key, count, expires) VALUES (?, 1, ?)
          ON CONFLICT(key) DO UPDATE SET count = count + 1
          WHERE count < 4 RETURNING count
        `, key, now + windowMs).toArray();
        if (!rate.length) return Response.json({ error: "Too many echoes. Please try again in 15 minutes." }, { status: 429 });
      }
      if (parentId !== null) {
        const parent = this.sql.exec(`
          SELECT id FROM echo WHERE id = ? AND article = ? AND parent_id IS NULL AND state = 'approved'
        `, parentId, article).toArray();
        if (!parent.length) return Response.json({ error: "That echo is no longer available to reply to." }, { status: 404 });
      }
      this.sql.exec(`
        INSERT INTO echo(article,parent_id,name,email,note,created_at,state,official)
        VALUES (?,?,?,?,?,?,'pending',?)
      `, article, parentId, name, email, note, now, official ? 1 : 0);
      return Response.json({ status: "held" }, { status: 201 });
    });
  }

  queue(before, targetBefore) {
    const items = this.sql.exec(`
      SELECT e.id, e.article, e.parent_id AS parentId, e.name, e.note, e.created_at AS createdAt,
        e.state, e.official, parent.name AS parentName, parent.note AS parentNote
      FROM echo e LEFT JOIN echo parent ON e.parent_id = parent.id
      WHERE e.state IN ('pending','escalated') AND e.id < ? ORDER BY e.id DESC LIMIT ?
    `, before, pageSize + 1).toArray();
    const hasMore = items.length > pageSize;
    if (hasMore) items.pop();
    const targets = targetBefore ? this.sql.exec(`
      SELECT id, article, name, substr(note, 1, 100) AS excerpt FROM echo
      WHERE state = 'approved' AND parent_id IS NULL AND id < ? ORDER BY id DESC LIMIT ?
    `, targetBefore, pageSize + 1).toArray() : [];
    const moreTargets = targets.length > pageSize;
    if (moreTargets) targets.pop();
    return { items, next: hasMore ? items.at(-1).id : null, targets, nextTarget: moreTargets ? targets.at(-1).id : null };
  }

  review({ id, action, reviewer, owner, now }) {
    const state = { approve: "approved", reject: "rejected", escalate: "escalated" }[action];
    const result = this.sql.exec(`
      UPDATE echo SET state = ?, decided_at = ?, decided_by = ?
      WHERE id = ? AND (state = 'pending' OR (state = 'escalated' AND ? = 1 AND ? != 'escalated'))
      RETURNING id
    `, state, now, reviewer, id, owner ? 1 : 0, state).toArray();
    return Response.json({ updated: !!result.length }, { status: result.length ? 200 : 409 });
  }

  async alarm() {
    const now = Date.now();
    this.storage.transactionSync(() => {
      this.sql.exec("DELETE FROM echo_rate WHERE expires <= ?", now);
      this.sql.exec("UPDATE echo SET email = NULL WHERE email IS NOT NULL AND created_at <= ?", now - 90 * day);
      this.sql.exec("DELETE FROM echo WHERE state = 'rejected' AND decided_at <= ?", now - 30 * day);
    });
    // Continue while there is anything left to expire.
    const pendingCleanup = this.sql.exec(`
      SELECT 1 FROM echo_rate UNION ALL SELECT 1 FROM echo WHERE email IS NOT NULL OR state = 'rejected' LIMIT 1
    `).toArray().length;
    if (pendingCleanup) await this.storage.setAlarm(now + day);
  }

  async fetch(request) {
    const url = new URL(request.url);
    const before = Number(url.searchParams.get("before") || Number.MAX_SAFE_INTEGER);
    const path = url.pathname;
    if (request.method === "GET") {
      if (path === "/list") return Response.json(this.read(url.searchParams.get("article"), before));
      if (path === "/queue") return Response.json(this.queue(before, Number(url.searchParams.get("targetBefore"))));
    }
    if (request.method === "POST") {
      if (path === "/submit" || path === "/review") {
        const input = await request.json();
        const result = path === "/submit" ? this.submit(input) : this.review(input);
        if (result.ok && await this.storage.getAlarm() === null) await this.storage.setAlarm(Date.now() + day);
        return result;
      }
    }
    return Response.json({ error: "Not found." }, { status: 404 });
  }
}

export function echoesStore(env, path, input) {
  const database = env.ECHOES_STORE;
  const scope = env.ECHOES_RELEASE === "review" ? "feature-echoes-review-v1" : "feature-echoes-v1";
  return database.get(database.idFromName(scope)).fetch(new Request("https://internal" + path, {
    ...(input === undefined ? {} : { method: "POST", body: JSON.stringify(input) }),
  }));
}
