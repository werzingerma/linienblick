import { get, timestamp, tripKey, timing } from './train.js';
export const minute = 60000;
const clock = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
export const hm = (t) => clock.format(t).slice(0, 5);
export const stamp = (t) => clock.format(t);
export const lineName = (id) => (id.startsWith('U') ? id : 'Tram ' + id);

// Use station groups for interchanges and product-specific stop IDs for each actual ride.
export function paths(routes, from, to) {
  if (from === to) return [];
  const legs = [];
  const segment = (r, a, b) => ({ line: r.id, product: r.product, from: a, to: b });
  for (const r of Object.values(routes)) {
    const a = r.stops.find((s) => s.vgn === from);
    if (!a) continue;
    const b = r.stops.find((s) => s.vgn === to);
    if (b) legs.push([segment(r, a, b)]);
    for (const other of Object.values(routes)) {
      if (other === r) continue;
      const dest = other.stops.find((s) => s.vgn === to);
      if (!dest) continue;
      for (const stop of r.stops) {
        if (stop === a || stop === b) continue;
        // Suppress detours past the destination or back through the origin.
        if (b && (stop.i - a.i) * (stop.i - b.i) > 0) continue;
        const change = other.stops.find((s) => s.vgn === stop.vgn);
        if (!change) continue;
        const origin = other.stops.find((s) => s.vgn === from);
        if (origin && (origin.i - change.i) * (origin.i - dest.i) < 0) continue;
        legs.push([segment(r, a, stop), segment(other, change, dest)]);
      }
    }
  }
  const cost = (path) => path.reduce((sum, l) => sum + Math.abs(l.to.i - l.from.i) + 5, 0);
  return legs.sort((a, b) => a.length - b.length || cost(a) - cost(b));
}
export const pathKey = (path) => path.map((l) => [l.line, l.from.id, l.to.id].join('/')).join('|');

// A recurring wall-clock target is relevant inside the next 90 minutes, including across midnight.
export function deadline(target, now) {
  if (!target) return null;
  const [h, m] = stamp(now).split(':').map(Number);
  const [hour, min] = target.split(':').map(Number);
  const delta = ((hour - h) * 60 + min - m + 1440) % 1440;
  const base = Math.floor(now / minute) * minute;
  for (let i = delta - 60; i <= delta + 60; i += 60) {
    const t = base + i * minute;
    if (i >= 0 && i <= 90 && hm(t) === target && t >= now) return t;
  }
  return null;
}

export function readLeg(leg, row, raw) {
  const seq = raw.Fahrtverlauf || [],
    a = seq.findIndex((s) => s.VAGKennung === leg.from.id);
  const b = seq.findIndex((s, i) => i > a && s.VAGKennung === leg.to.id);
  if (
    a < 0 ||
    b < 0 ||
    seq[a].Durchfahrt ||
    seq[a].Einsteigeverbot ||
    seq[b].Durchfahrt ||
    seq[b].Aussteigeverbot
  )
    return;
  const dep = timing(row, row.Prognose);
  const end = seq[b];
  const planArr = Date.parse(end.AnkunftszeitSoll || end.AbfahrtszeitSoll);
  const est = Date.parse(end.AnkunftszeitIst);
  const predicted = !!(raw.Prognose ?? row.Prognose) && Number.isFinite(est);
  const arr = predicted ? est : planArr;
  const cancelled = !!(raw.FaelltAus || row.FaelltAus);
  if (!Number.isFinite(dep.scheduled + planArr) || (!cancelled && !(arr >= dep.time))) return;
  return {
    key: tripKey(row),
    line: leg.line,
    target: row.Richtungstext,
    dep: dep.time,
    arr,
    planDep: dep.scheduled,
    planArr,
    cancelled,
    predicted: predicted && dep.predicted,
    platform: row.HaltesteigText,
  };
}

async function loadLeg(leg, start, end, signal) {
  const delay = Math.max(0, Math.floor((start - Date.now()) / minute) - 1);
  const span = Math.ceil((end - start) / minute) + 3;
  const data = await get('Abfahrten/VGN/' + leg.from.vgn, signal, {
    product: leg.product,
    timedelay: delay,
    timespan: span,
    limitcount: 100,
  });
  const at = timestamp(data);
  if (Number(data.VGNKennung) !== leg.from.vgn || !Array.isArray(data.Abfahrten))
    throw Error('Abfahrten fehlen');
  const dir = leg.from.i < leg.to.i ? 'Richtung1' : 'Richtung2';
  const records = data.Abfahrten.filter(
    (r) =>
      r.Linienname === leg.line &&
      r.Richtung === dir &&
      r.Produkt === leg.product &&
      !r.AbfahrtszeitenAusblenden &&
      !r.Einsteigeverbot &&
      !r.Durchfahrt,
  );
  let partial = data.Abfahrten.length >= 100,
    errors = 0;
  const results = [],
    cancelled = new Set();
  const queue = [...new Map(records.map((row) => [tripKey(row), row])).values()];
  async function worker() {
    while (queue.length && !signal.aborted) {
      const row = queue.shift(),
        key = tripKey(row);
      if (row.FaelltAus) cancelled.add(key);
      try {
        const raw = await get(
          'fahrten/' +
            leg.product +
            '/' +
            encodeURIComponent(row.Betriebstag) +
            '/' +
            encodeURIComponent(row.Fahrtnummer),
          signal,
        );
        timestamp(raw);
        if (!Array.isArray(raw.Fahrtverlauf)) throw Error('Fahrt fehlt');
        if (raw.FaelltAus) cancelled.add(key);
        const ride = readLeg(leg, row, raw);
        if (ride) results.push(ride);
      } catch {
        partial = true;
        errors++;
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  signal.throwIfAborted();
  if (errors && errors === records.length) throw Error('Keine Fahrtverläufe');
  return { at, rides: results.sort((a, b) => a.dep - b.dep), partial, cancelled };
}
export async function fetchCommute(config, signal, now) {
  signal = AbortSignal.any([signal, AbortSignal.timeout(24000)]);
  const { legs, walk, transfer, goal } = config;
  const limit = deadline(goal, now);
  const end = Math.max(limit || 0, now + (walk + 38) * minute);
  const first = await loadLeg(legs[0], now, end, signal);
  let next;
  if (legs[1] && first.rides.length) {
    const arrivals = first.rides.flatMap((r) => [r.arr, r.planArr]).filter(Number.isFinite);
    next = await loadLeg(
      legs[1],
      Math.min(...arrivals),
      Math.max(...arrivals) + (transfer + 25) * minute,
      signal,
    );
  }
  // A cancelled trip can disappear from the station board entirely. Keep its ID
  // from the network feed so an earlier recommendation can still trigger a warning.
  const cancelled = new Set([...first.cancelled, ...(next?.cancelled || [])]);
  let incomplete = !!(first.partial || next?.partial);
  await Promise.all(
    [...new Set(legs.map((l) => l.product))].map(async (product) => {
      try {
        const data = await get('fahrten/' + product, signal);
        timestamp(data);
        for (const row of data.Fahrten) if (row.FaelltAus) cancelled.add(tripKey(row));
      } catch {
        incomplete = true;
      }
    }),
  );
  signal.throwIfAborted();
  return {
    at: first.at,
    limit,
    first: first.rides,
    next: next?.rides || [],
    partial: incomplete,
    cancelled,
  };
}

function options(config, data, plan = false) {
  const convert = (r) => (plan ? { ...r, dep: r.planDep, arr: r.planArr } : r);
  const usable = (r) => plan || (!r.cancelled && !data.cancelled.has(r.key));
  const onward = data.next
    .filter(usable)
    .map(convert)
    .sort((a, b) => a.arr - b.arr);
  const trips = [];
  for (const a of data.first.filter(usable).map(convert)) {
    const b = config.legs.length > 1 ? onward.find((r) => r.dep >= a.arr + config.transfer * minute) : null;
    if (config.legs.length > 1 && !b) continue;
    trips.push({ a, b, end: (b || a).arr + config.last * minute, leave: a.dep - config.walk * minute });
  }
  return trips.sort((x, y) => x.end - y.end || y.leave - x.leave);
}
function pick(trips, now, limit) {
  const valid = trips.filter((t) => t.leave >= now);
  if (limit) {
    const onTime = valid.filter((t) => t.end <= limit);
    if (onTime.length) return onTime.reduce((best, t) => (t.leave > best.leave ? t : best));
  }
  return valid[0];
}
export function evaluate(config, data, now) {
  const trips = options(config, data);
  const limit = data.limit;
  const choice = pick(trips, now, limit);
  const scheduled = pick(options(config, data, true), now, limit);
  const rows = [0, 5, 10, 15].map((offset) => ({ offset, trip: pick(trips, now + offset * minute, null) }));
  const normal = rows[0].trip;
  const fast = pick(trips, now - (config.walk - config.fast) * minute, null);
  // Compare a reachable earlier departure even if the second leg is identical.
  const earlier = trips
    .filter((t) => t.a.dep >= now + config.fast * minute && t.a.dep < now + config.walk * minute)
    .sort((a, b) => a.a.dep - b.a.dep)[0];
  const sprint = fast && (!normal || fast.end < normal.end) ? fast : earlier;
  return { choice, scheduled, normal, sprint, rows, limit };
}
export function warning(config, data, decision, previous) {
  if (!config.alarm) return;
  const { choice, scheduled, limit } = decision;
  const threshold = config.alarm * minute;
  const advice = choice
    ? ' Los um ' + hm(choice.leave) + ' Uhr, Ankunft ' + hm(Math.ceil(choice.end / minute) * minute) + ' Uhr.'
    : ' Keine passende Alternative gemeldet.';
  for (const t of [previous, scheduled]) {
    if (!t) continue;
    const out = [t.a, t.b].find((r) => r && data.cancelled.has(r.key));
    if (out)
      return {
        id: 'out' + out.key,
        text: lineName(out.line) + ' um ' + hm(out.planDep) + ' Uhr fällt aus.' + advice,
      };
    if (t.b) {
      const a = data.first.find((r) => r.key === t.a.key),
        b = data.next.find((r) => r.key === t.b.key);
      if (a && b && b.dep - a.arr < config.transfer * minute)
        return {
          id: 'miss' + a.key + b.key,
          text:
            'Umstieg in ' +
            config.legs[0].to.name +
            ' zu knapp für ' +
            config.transfer +
            ' Min. Fußweg.' +
            advice,
        };
    }
  }
  if (!choice) return;
  if (limit && choice.end - limit >= threshold)
    return {
      id: 'late' + limit,
      text: 'Zielzeit um ' + Math.ceil((choice.end - limit) / minute) + ' Min. überschritten.' + advice,
    };
  if (limit && scheduled && scheduled.leave - choice.leave >= threshold && scheduled.end <= limit)
    return {
      id: 'early' + scheduled.a.key,
      text:
        'Heute ' + Math.ceil((scheduled.leave - choice.leave) / minute) + ' Min. früher losgehen.' + advice,
    };
  if (data.partial && !choice.a.predicted && !choice.b?.predicted) return;
  const delay = Math.max(
    choice.end - ((choice.b || choice.a).planArr + config.last * minute),
    choice.end - (scheduled?.end ?? choice.end),
  );
  if (delay >= threshold)
    return {
      id: 'delay' + choice.a.key,
      text: 'Ankunft etwa ' + Math.round(delay / minute) + ' Min. später als geplant.' + advice,
    };
}

// Accept only a known route and bounded settings. Never take API paths or stop data from the client.
export function restoreRoute(routes, values) {
  if (!values || typeof values !== 'object') return;
  const { from, to, path, walk, fast, last, transfer, goal, alarm } = values;
  if (
    ![from, to, walk, fast, last, transfer].every(Number.isInteger) ||
    [walk, fast, last, transfer].some((n) => n < 0 || n > 60) ||
    transfer > 30 ||
    fast > walk ||
    ![0, 1, 3, 5, 10, 15].includes(alarm) ||
    typeof goal !== 'string' ||
    (goal !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(goal))
  )
    return;
  const legs = paths(routes, from, to).find((candidate) => pathKey(candidate) === path);
  if (legs) return { from, to, path, walk, fast, last, transfer, goal, alarm, legs };
}
