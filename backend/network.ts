import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { restoreRoute } from '../shared/commute.js';

function network() {
  const file = (name: string) => readFileSync(new URL('../frontend/data/' + name, import.meta.url));
  const rail = JSON.parse(gunzipSync(file('city.gz')).toString()).routes;
  const tram = JSON.parse(file('tram.json').toString());
  return Object.fromEntries(
    Object.entries({ ...rail, ...tram }).map(([id, line]) => {
      const stops = (line as { stops: [string, string, number, number][] }).stops.map(
        ([name, id, s, vgn], i) => ({ name, id, s, vgn, i }),
      );
      return [id, { id, product: id.startsWith('U') ? 'UBahn' : 'Tram', stops }];
    }),
  );
}
const routes = network();
export const restore = (values: unknown) => restoreRoute(routes, values);
export function profiles(input: unknown) {
  if (!input || typeof input !== 'object') return;
  const accepted: Record<string, unknown> = {};
  for (const [id, values] of Object.entries(input)) {
    if (!['there', 'back'].includes(id)) return;
    const cfg = restore(values);
    if (!cfg?.alarm) return;
    const { legs, ...plain } = cfg;
    if (plain.goal) accepted[id] = plain;
    else {
      const until = (values as { until: number }).until;
      if (!Number.isSafeInteger(until) || until <= Date.now() || until > Date.now() + 91 * 60000) return;
      accepted[id] = { ...plain, until };
    }
  }
  if (Object.keys(accepted).length) return accepted;
}
