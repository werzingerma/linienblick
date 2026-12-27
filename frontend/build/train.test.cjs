const assert = require('node:assert/strict');
const { parseTrip, departures, locate, reconcile } = require('../../shared/train.js');
const stops = [
  { id: 'A', s: 0 },
  { id: 'B', s: 1000 },
  { id: 'C', s: 2000 },
];
const routes = { U1: { stops } };
const samples = require('./tram-sample.json'),
  tram = require('../data/tram.json');
const ids = new Set();
for (const [line, route] of Object.entries(tram)) {
  const stationList = route.stops.map(([name, id, s, vgn]) => ({ name, id, s, vgn, product: 'Tram' }));
  for (const s of stationList) ids.add(s.id);
  for (const dir of [1, 2]) {
    const sample = samples[line + dir];
    const run = parseTrip(sample, sample, stationList, 'Tram');
    assert.equal(run.list.length, stationList.length);
    assert.equal(run.dir, dir === 1 ? 1 : -1);
    assert.equal(run.line, line);
    const short = { ...sample, Fahrtverlauf: sample.Fahrtverlauf.slice(2, 7) };
    assert.equal(parseTrip(short, sample, stationList, 'Tram').list.length, 5);
    short.Fahrtverlauf.splice(1, 1);
    assert.equal(parseTrip(short, sample, stationList, 'Tram'), null);
  }
}
assert.equal(ids.size, 73);
console.log('7 Tramlinien in beiden Richtungen, Kurzfahrten und Streckenabweichungen OK');
const now = Date.parse('2026-12-27T13:00:00+01:00');
const iso = (seconds) => new Date(now + seconds * 1000).toISOString();
const sample = {
  Linienname: 'U1',
  Fahrtnummer: 12,
  Betriebstag: '2026-12-27',
  Richtungstext: 'Ziel',
  Prognose: true,
};
const row = { ...sample, AbfahrtszeitSoll: iso(170), AbfahrtszeitIst: iso(274), HaltesteigText: '3' };
for (const dir of [1, -1]) {
  const trip = (delay, flags = {}) => {
    const seq = dir === 1 ? stops : [...stops].reverse();
    return parseTrip(
      {
        ...sample,
        Fahrtverlauf: seq.map((s, i) => ({
          VAGKennung: s.id,
          AbfahrtszeitSoll: iso(i * 100 - 50),
          AbfahrtszeitIst: iso(i * 100 - 50 + delay),
          ...(i === 1 ? flags : {}),
        })),
      },
      sample,
      stops,
    );
  };
  const prev = trip(0);
  for (const shift of [28, -28]) {
    const corrected = trip(shift),
      uncorrected = trip(shift);
    reconcile([prev], [corrected], routes, now);
    let d = locate(prev, stops, now).d;
    assert.ok(Math.abs(locate(corrected, stops, now).d - d) < 0.001);
    for (let delta = 0; delta <= 60000; delta += 100) {
      const next = locate(corrected, stops, now + delta).d;
      assert.ok((next - d) * dir >= -0.001, 'Unexpected reversal');
      d = next;
    }
    assert.equal(d, locate(uncorrected, stops, now + 60000).d);
  }
  const canceled = { ...prev, cancelled: true };
  assert.equal(locate(canceled, stops, now), undefined);
  const board = (rows, trips = [], cancelled = new Set()) =>
    departures({ rows }, stops[1], routes, trips, cancelled, now);
  assert.equal(board([row])[0].delay, 104);
  assert.equal(board([{ ...row, Prognose: false }])[0].time, now + 170000);
  assert.equal(board([row], [], new Set([prev.key]))[0].cancelled, true);
  assert.equal(board([], [canceled])[0].cancelled, true);
  assert.equal(board([{ ...row, AbfahrtszeitenAusblenden: true }], [canceled]).length, 0);
  assert.equal(board([row], [trip(0, { Durchfahrt: true })])[0].pass, true);
  assert.equal(board([row], [trip(0, { Einsteigeverbot: true })])[0].noEntry, true);
  assert.equal(board([{ ...row, AbfahrtszeitIst: iso(-2) }]).length, 0);
  assert.equal(board([{ ...row, AbfahrtszeitIst: iso(1801) }]).length, 0);
  assert.equal(board([row, row]).length, 1);
}
console.log('Prognosewechsel in beiden Richtungen, Ausfälle, Zusatzregeln und Zeitfenster OK');
