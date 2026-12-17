import { DurableObject } from 'cloudflare:workers';
import catalog from '../data/series.json';

const ids = new Set(catalog.series.map(show => show.id));
const day = 86400000;
const bangkok = 7 * 3600000;
const today = () => Math.floor((Date.now() + bangkok) / day);
const january = Date.parse('2027-01-01T00:00:00+07:00');

export class TitleTotals extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS opens (day INTEGER, title TEXT, hits INTEGER, PRIMARY KEY(day,title))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS start (day INTEGER PRIMARY KEY)');
  }

  async record(title) {
    const date = today();
    if (await this.ctx.storage.getAlarm() === null) {
      await this.ctx.storage.setAlarm((date + 1) * day - bangkok);
    }
    this.sql.exec('INSERT INTO start SELECT ? WHERE NOT EXISTS (SELECT 1 FROM start)', date);
    this.sql.exec('INSERT INTO opens VALUES (?, ?, 1) ON CONFLICT(day,title) DO UPDATE SET hits = hits + 1', date, title);
  }

  async alarm() {
    const date = today();
    this.sql.exec('DELETE FROM opens WHERE day < ?', date - 7);
    if (this.sql.exec('SELECT 1 FROM opens LIMIT 1').toArray().length) {
      await this.ctx.storage.setAlarm((date + 1) * day - bangkok);
    } else {
      this.sql.exec('DELETE FROM start');
    }
  }

  top() {
    const date = today();
    const first = this.sql.exec('SELECT day FROM start').toArray()[0];
    if (Date.now() < january || !first || date - first.day < 8) return [];
    const rows = this.sql.exec(
      `SELECT title FROM opens WHERE day >= ? AND day < ?
       GROUP BY title HAVING SUM(hits) >= 5 AND COUNT(*) >= 2
       ORDER BY SUM(hits) DESC, title`, date - 7, date
    ).toArray().filter(row => ids.has(row.title));
    return rows.length < 5 ? [] : rows.slice(0, 5).map(row => row.title);
  }
}

const origin = 'https://thaiglweekly.com';
const headers = { 'Access-Control-Allow-Origin': origin, 'Cache-Control': 'no-store' };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.headers.get('Origin') !== origin || url.search ||
        request.headers.get('Sec-GPC') === '1' || request.headers.get('DNT') === '1') {
      return new Response(null, { status: 403 });
    }
    const totals = env.TOTALS.getByName('tracker');
    if (url.pathname === '/top' && request.method === 'GET') {
      return Response.json(await totals.top(), { headers });
    }
    if (url.pathname === '/open' && request.method === 'POST' &&
        /^text\/plain(;|$)/i.test(request.headers.get('Content-Type') || '') &&
        Number(request.headers.get('Content-Length') ?? Infinity) <= 128) {
      const id = await request.text();
      if (ids.has(id)) {
        await totals.record(id);
        return new Response(null, { status: 204, headers });
      }
    }
    return new Response(null, { status: 400 });
  }
};
