import { FeedBudget } from './limits.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { upstream, createFeed } from './vag.ts';

test('VAG erlaubt nur ausgewählte Routen und Zeitfenster', () => {
  assert.ok(upstream('fahrten/Tram/2026-12-27/123', {}));
  assert.equal(upstream('fahrten/Bus', {}), undefined);
  assert.equal(upstream('Abfahrten/VGN/510', { timespan: '900' }), undefined);
  assert.equal(
    upstream('Abfahrten/VGN/510', { timespan: '35', timedelay: '1' }),
    upstream('Abfahrten/VGN/510', { timedelay: '1', timespan: '35' }),
  );
});
test('Parallele Abfragen teilen eine frische Antwort, Fehler werden verworfen', async () => {
  let count = 0;
  const feed = createFeed(async () =>
    ++count === 1
      ? new Response('', { status: 500 })
      : Response.json({ Metadata: { Timestamp: new Date().toISOString() } }),
  );
  await assert.rejects(feed('x'));
  await Promise.all([feed('x'), feed('x')]);
  await feed('x');
  assert.equal(count, 2);
});

test('Gesamtlimit zählt nur Abrufe außerhalb des Caches und gibt Plätze wieder frei', async () => {
  const budget = new FeedBudget(2, 1);
  const feed = createFeed(
    async () => Response.json({ Metadata: { Timestamp: new Date().toISOString() } }),
    budget,
  );
  const first = feed('a');
  await assert.rejects(feed('b'));
  await first;
  await feed('a');
  await feed('b');
  await assert.rejects(feed('c'));
  assert.ok(budget.overloaded());
  const clock = new FeedBudget(1);
  assert.ok(clock.take(0));
  clock.release();
  assert.equal(clock.take(59999), false);
  assert.ok(clock.take(60000));
});
