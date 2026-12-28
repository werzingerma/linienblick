import type { FastifyInstance } from 'fastify';
import { FeedBudget } from './limits.ts';
import { timestamp } from '../shared/train.js';

export function upstream(path: string, params: Record<string, string>) {
  const url = new URL('https://start.vag.de/dm/api/v1/');
  const board = /^Abfahrten\/VGN\/\d{1,8}$/.test(path);
  if (!board && !/^fahrten\/(UBahn|Tram)(\/\d{4}-\d{2}-\d{2}\/\d{1,12})?$/.test(path)) return;
  url.pathname += path;
  url.searchParams.set('format', 'json');
  for (const k of Object.keys(params).sort()) {
    const value = params[k];
    if (typeof value !== 'string') return;
    if (k === 'format' && value === 'json') continue;
    if (!board) return;
    if (
      k === 'product'
        ? !['UBahn', 'Tram'].includes(value)
        : !['timespan', 'timedelay', 'limitcount'].includes(k) ||
          !/^\d{1,3}$/.test(value) ||
          Number(value) > (k === 'limitcount' ? 100 : 240)
    )
      return;
    url.searchParams.set(k, value);
  }
  return url.href;
}

// Coalesce concurrent requests as well as caching completed results.
export function createFeed(request = fetch, budget = new FeedBudget()) {
  const entries = new Map<string, { expires: number; value: Promise<unknown> }>();
  return (url: string) => {
    const old = entries.get(url);
    if (old && old.expires > Date.now()) return old.value;
    if (!budget.take()) return Promise.reject(new BudgetExceeded());
    const value = Promise.resolve()
      .then(() => request(url, { signal: AbortSignal.timeout(7200), redirect: 'error' }))
      .then(async (response) => {
        if (!response.ok) throw Error('VAG unavailable');
        const data = await response.json();
        timestamp(data);
        return data;
      })
      .catch((err) => {
        if (entries.get(url)?.value === value) entries.delete(url);
        throw err;
      })
      .finally(() => budget.release());
    entries.delete(url);
    if (entries.size >= 600) entries.delete(entries.keys().next().value!);
    entries.set(url, { value, expires: Date.now() + 20000 });
    return value;
  };
}
class BudgetExceeded extends Error {}
export function attachFeed(app: FastifyInstance, budget: FeedBudget) {
  const load = createFeed(fetch, budget);
  app.get<{ Params: { '*': string }; Querystring: Record<string, string> }>(
    '/api/vag/*',
    async (req, reply) => {
      const target = upstream(req.params['*'], req.query);
      if (!target) return reply.code(400).send({ error: 'Ungültige Abfrage' });
      try {
        return await load(target);
      } catch (error) {
        if (error instanceof BudgetExceeded)
          return reply.header('Retry-After', '60').code(503).send({ error: 'Abfragelimit erreicht' });
        return reply.code(502).send({ error: 'Keine aktuellen VAG-Daten' });
      }
    },
  );
}
