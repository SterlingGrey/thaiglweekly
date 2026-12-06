// Local SQLite adapter for the preview and automated tests. The live Worker uses Cloudflare storage.
import { DatabaseSync } from "node:sqlite";
import { EchoesStore } from "./echoes-store.mjs";

export function localEchoDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  let alarm = null;
  const storage = {
    sql: { exec(query, ...args) {
      if (!args.length && !/^\s*(SELECT|UPDATE|DELETE)/i.test(query)) {
        sqlite.exec(query);
        return { toArray: () => [] };
      }
      const stmt = sqlite.prepare(query);
      return { toArray: () => stmt.all(...args) };
    } },
    transactionSync(fn) {
      sqlite.exec("BEGIN");
      try { const result = fn(); sqlite.exec("COMMIT"); return result; }
      catch (error) { sqlite.exec("ROLLBACK"); throw error; }
    },
    getAlarm: async () => alarm,
    setAlarm: async value => { alarm = value; },
  };
  // Worker SQL executes statements eagerly, even when the result cursor is ignored.
  const cursor = storage.sql.exec;
  storage.sql.exec = (...args) => {
    const rows = cursor(...args).toArray();
    return { toArray: () => rows };
  };
  const store = new EchoesStore({ storage });
  return { namespace: { idFromName: id => id, get: () => store }, sqlite, store };
}
