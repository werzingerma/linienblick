const assert = require('node:assert/strict');
const { minute, paths, pathKey, deadline, evaluate, warning, readLeg } = require('../../shared/commute.js');
const now = Date.parse('2026-12-27T07:00:00+01:00');
const at = (n) => now + n * minute;
assert.equal(deadline('08:30', now), at(90));
assert.equal(deadline('08:31', now), null);
assert.equal(
  deadline('00:05', Date.parse('2026-12-27T23:40:00+01:00')),
  Date.parse('2026-12-28T00:05:00+01:00'),
);
const line = (id, stops) => ({ id, stops: stops.map(([id, vgn], i) => ({ id, vgn, i, name: id })) });
const routes = {
  U1: line('U1', [
    ['RF', 2164],
    ['HB', 510],
  ]),
  5: line('5', [
    ['HBF', 510],
    ['TIER', 1434],
  ]),
};
const legs = paths(routes, 2164, 1434)[0];
assert.equal(pathKey(legs), 'U1/RF/HB|5/HBF/TIER');
assert.equal(pathKey(paths(routes, 1434, 2164)[0]), '5/TIER/HBF|U1/HB/RF');
const config = { legs, walk: 5, fast: 3, transfer: 4, last: 2, alarm: 3 };
const ride = (key, dep, arr, delay = 0) => ({
  key,
  line: 'U1',
  dep: at(dep),
  arr: at(arr + delay),
  planDep: at(dep),
  planArr: at(arr),
  predicted: true,
});
const data = {
  first: [ride('fast', 4, 15), ride('normal', 8, 19), ride('later', 18, 29)],
  next: [ride('change', 23, 30), ride('change2', 33, 40)],
  cancelled: new Set(),
};
const evaluateNow = () => evaluate(config, data, now);
let d = evaluateNow();
assert.equal(d.sprint.b.key, d.normal.b.key);
assert.equal(d.choice.leave, at(3));
assert.deepEqual(
  d.rows.map((row) => row.trip?.end),
  [at(32), at(42), at(42), undefined],
);
data.next.unshift(ride('early', 19, 26));
d = evaluateNow();
assert.equal(d.sprint.end, at(28));
data.limit = at(45);
assert.equal(evaluateNow().choice.leave, at(13));
data.limit = at(33);
const old = evaluateNow().choice;
data.first[1] = ride('normal', 8, 19, 1);
d = evaluateNow();
assert.equal(d.choice.b.key, 'change2');
assert.match(warning(config, data, d, old).text, /Umstieg/);
data.cancelled.add('normal');
assert.notEqual(evaluateNow().choice.a.key, 'normal'); // Only the network summary reported the cancellation.
data.first[1].cancelled = true;
assert.match(warning(config, data, evaluateNow(), old).text, /fällt aus/);
data.limit = null;
config.legs = [legs[0]];
data.cancelled.clear();
data.first = [ride('direct', 9, 20, 3)];
assert.match(warning(config, data, evaluateNow()).text, /3 Min/);
config.alarm = 5;
assert.equal(warning(config, data, evaluateNow()), undefined);
const p = { AbfahrtszeitSoll: new Date(at(8)).toISOString(), Prognose: false };
const raw = {
  Fahrtverlauf: [
    { VAGKennung: 'RF' },
    {
      VAGKennung: 'HB',
      AnkunftszeitSoll: new Date(at(18)).toISOString(),
      AnkunftszeitIst: new Date(at(24)).toISOString(),
    },
  ],
};
assert.equal(readLeg(legs[0], p, raw).arr, at(18));
raw.Fahrtverlauf[1].Aussteigeverbot = true;
assert.equal(readLeg(legs[0], p, raw), undefined);
raw.Fahrtverlauf.pop();
assert.equal(readLeg(legs[0], p, raw), undefined);
console.log('Pendlerzeiten, Umstiege, Ausfälle, Schwellenwerte, Mitternacht und Kurzfahrten OK');
