import test from 'node:test';
import assert from 'node:assert/strict';
import { activeWindow, decide } from '../worker/check.ts';
import { restore, profiles } from './network.ts';

const now = Date.parse('2026-12-27T07:00:00+01:00');
const at = (n: number) => now + n * 60000;
const route = {
  from: 2164,
  to: 510,
  path: 'U1/RF/HB',
  walk: 5,
  fast: 3,
  last: 2,
  transfer: 4,
  goal: '',
  alarm: 3,
};
test('Alarmfenster und Geräteeinstellungen', () => {
  assert.ok(activeWindow('08:30', 0, now));
  assert.ok(!activeWindow('08:31', 0, now));
  assert.ok(!activeWindow('', now, now));
  assert.ok(!profiles({ there: route }));
  assert.ok(profiles({ there: { ...route, until: Date.now() + 60000 } }));
  assert.ok(!profiles({ there: { ...route, goal: '07:30', path: 'x' } }));
});
test('Verspätung einmal melden und nach Neustart merken', () => {
  const cfg = restore(route)!;
  const ride = { key: 'abc', line: 'U1', dep: at(10), arr: at(35), planArr: at(30), planDep: at(10), predicted: true };
  const data = {
    first: [ride],
    next: [],
    at: now,
    limit: null,
    partial: false,
    cancelled: new Set<string>(),
  };
  const first = decide(cfg, data, now, {});
  assert.match(first.notice!.text, /5 Min/);
  assert.equal(decide(cfg, data, now, { sent: first.notice!.id }).notice, null);
  data.cancelled.add(ride.key);
  assert.match(decide(cfg, data, now, { previous: first.previous }).notice!.text, /fällt aus/);
});
