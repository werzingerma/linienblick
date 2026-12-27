let url = 'https://start.vag.de/dm/api/v1/';
export function setFeedBase(base) {
  url = base;
}
export const maxAge = 150_000;
const minute = 60_000;
export const tripKey = (t) => t.Betriebstag + '-' + t.Fahrtnummer;

export async function get(path, signal, params = {}) {
  const q = new URLSearchParams({ format: 'json', ...params });
  const r = await fetch(url + path + '?' + q, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8500)]),
    cache: 'no-store',
  });
  if (!r.ok) throw Error('VAG ' + r.status);
  return r.json();
}
export function timestamp(data) {
  const stamp = Date.parse(data.Metadata.Timestamp);
  if (!Number.isFinite(stamp) || Math.abs(stamp - Date.now()) > maxAge) throw Error('Veraltete Daten');
  return stamp;
}

export async function fetchBoard(vgn, signal, delay = 0) {
  // VGN groups all platforms at one station, including messages on surface stops.
  const data = await get('Abfahrten/VGN/' + vgn, signal, { timedelay: delay, timespan: 32, limitcount: 100 });
  const stamp = timestamp(data);
  if (!Array.isArray(data.Abfahrten) || String(data.VGNKennung) !== String(vgn))
    throw Error('Abfahrtstafel fehlt');
  return {
    stamp,
    rows: data.Abfahrten,
    notices: [...new Set((data.Sonderinformationen || []).map((x) => x.trim()).filter(Boolean))],
  };
}

export function timing(p, prognosis) {
  const scheduled = Date.parse(p.AbfahrtszeitSoll || p.AnkunftszeitSoll);
  const estimate = Date.parse(
    p.AbfahrtszeitSoll ? p.AbfahrtszeitIst : p.AbfahrtszeitIst || p.AnkunftszeitIst,
  );
  const predicted = !!prognosis && Number.isFinite(estimate);
  const time = predicted ? estimate : scheduled;
  return {
    time,
    scheduled,
    predicted,
    delay: predicted && Number.isFinite(scheduled) ? Math.round((time - scheduled) / 1000) : null,
  };
}
export function parseTrip(raw, summary, stops, product = summary.Produkt) {
  const cancelled = !!(raw.FaelltAus || summary.FaelltAus);
  const live = raw.Prognose ?? summary.Prognose ?? false;
  const list = [];
  for (const p of raw.Fahrtverlauf || []) {
    const i = stops.findIndex((s) => s.id === p.VAGKennung);
    if (i < 0) {
      if (product === 'Tram') return null;
      continue;
    }
    if (product === 'Tram' && list.length && Math.abs(list.at(-1).i - i) !== 1) return null;
    const tm = timing(p, live);
    const arrival = Date.parse((live && p.AnkunftszeitIst) || p.AnkunftszeitSoll) || tm.time;
    if (!Number.isFinite(arrival + tm.time)) continue;
    list.push({
      ...tm,
      i,
      arrival,
      arrivalPredicted: !!live && Number.isFinite(Date.parse(p.AnkunftszeitIst)),
      departure: p.Durchfahrt ? arrival : Math.max(tm.time, arrival),
      pass: !!p.Durchfahrt,
      noEntry: !!p.Einsteigeverbot,
      noExit: !!p.Aussteigeverbot,
      extra: !!p.Zusatzhalt,
      platform: p.Haltepunkt?.split(':')[1],
    });
  }
  if (list.length < 2) return null;
  const dir = Math.sign(list.at(-1).i - list[0].i);
  if (!dir || list.some((p, i) => i && (p.i - list[i - 1].i) * dir <= 0)) return null;
  return {
    key: tripKey(summary),
    line: summary.Linienname,
    num: raw.Fahrzeugnummer || summary.Fahrzeugnummer,
    number: summary.Fahrtnummer,
    live,
    cancelled,
    extra: !!(raw.Zusatzfahrt || summary.Zusatzfahrt),
    list,
    dir,
    target: raw.Richtungstext || summary.Richtungstext,
  };
}

export function getTrips(routes) {
  return async function refresh(product = 'UBahn', outer = new AbortController().signal) {
    const signal = AbortSignal.any([outer, AbortSignal.timeout(25000)]);
    const data = await get('fahrten/' + product, signal);
    const stamp = timestamp(data);
    const relevant = data.Fahrten.filter(
      (t) =>
        Object.hasOwn(routes, t.Linienname) &&
        routes[t.Linienname].product === product &&
        Date.parse(t.Startzeit) < stamp + (t.FaelltAus ? 31 : 9) * minute &&
        Date.parse(t.Endzeit) > stamp - 2 * minute,
    );
    const cancelled = new Set(data.Fahrten.filter((t) => t.FaelltAus).map(tripKey));
    const result = new Map();
    let index = 0;
    async function load() {
      while (index < relevant.length && !signal.aborted) {
        const t = relevant[index++];
        try {
          const raw = await get('fahrten/' + product + '/' + t.Betriebstag + '/' + t.Fahrtnummer, signal);
          if (raw.FaelltAus) cancelled.add(tripKey(t));
          const trip = parseTrip(raw, t, routes[t.Linienname].stops, product);
          if (trip) result.set(trip.key, trip);
        } catch {
          // Still use successful detail requests and explicit cancellations from the summary.
        }
      }
    }
    await Promise.all([load(), load(), load()]);
    if ((!result.size && relevant.some((t) => !t.FaelltAus)) || Date.now() - stamp > maxAge)
      throw Error('Fahrtdaten fehlen');
    return { trips: [...result.values()], stamp, cancelled, partial: result.size < relevant.length };
  };
}

// Prefer the departure board. Add missing cancelled or restricted stops only
// when a real journey record identifies the station and its scheduled time.
export function departures(board, station, routes, trips, cancelled, now) {
  const found = new Map(),
    hidden = new Set();
  const atStation = new Map();
  for (const t of trips) {
    const stops = routes[t.line].stops;
    const p = t.list.find((p) => stops[p.i].id === station.id);
    if (p && p !== t.list.at(-1)) atStation.set(t.key, { p, t });
  }
  for (const row of board?.rows || []) {
    if (!Object.hasOwn(routes, row.Linienname) || (station.product && row.Produkt !== station.product))
      continue;
    const key = tripKey(row);
    if (row.AbfahrtszeitenAusblenden) {
      hidden.add(key);
      continue;
    }
    const link = atStation.get(key);
    const tm = timing(row, row.Prognose);
    const out = !!row.FaelltAus || cancelled.has(key) || !!link?.t.cancelled;
    found.set(key, {
      ...tm,
      key,
      line: row.Linienname,
      target: row.Richtungstext,
      platform: row.HaltesteigText,
      cancelled: out,
      pass: !!(row.Durchfahrt || link?.p.pass),
      noEntry: !!(row.Einsteigeverbot || link?.p.noEntry),
      extra: !!(row.Zusatzfahrt || link?.t.extra || link?.p.extra),
      dir: link?.t.dir || (row.Richtung === 'Richtung1' ? 1 : -1),
    });
  }
  for (const [key, { p, t }] of atStation) {
    if (found.has(key) || (!t.cancelled && !p.pass && !p.noEntry)) continue;
    found.set(key, { ...p, key, line: t.line, target: t.target, dir: t.dir, cancelled: t.cancelled });
  }
  return [...found.values()]
    .filter((r) => !hidden.has(r.key))
    .map((r) => {
      if (r.cancelled || r.pass || r.noEntry)
        return { ...r, time: r.scheduled, delay: null, predicted: false };
      return r;
    })
    .filter((r) => Number.isFinite(r.time) && r.time >= now && r.time <= now + 30 * minute)
    .sort((a, b) => a.time - b.time);
}

function trajectory(t, stops, now) {
  const a = t.list;
  if (t.cancelled || !a.length || now < a[0].arrival || now > a.at(-1).departure) return;
  for (let j = 0; j < a.length; j++) {
    const p = a[j],
      s = stops[p.i];
    if (now <= p.departure) return { d: s.s, next: j, dwell: !p.pass };
    const q = a[j + 1];
    if (q && now < q.arrival) {
      const u = (now - p.departure) / (q.arrival - p.departure);
      // Trapezoidal velocity, with a shorter acceleration phase on longer trips.
      const ramp = Math.min(0.25, 13500 / (q.arrival - p.departure));
      const start = p.pass ? 0 : ramp,
        end = q.pass ? 0 : ramp;
      const total = 1 - (start + end) / 2;
      const fraction =
        u < start
          ? (u * u) / (2 * start * total)
          : u > 1 - end
            ? 1 - ((1 - u) * (1 - u)) / (2 * end * total)
            : (u - start / 2) / total;
      return { d: s.s + (stops[q.i].s - s.s) * fraction, next: j + 1, dwell: false };
    }
  }
}
export function locate(t, stops, now) {
  const pos = trajectory(t, stops, now);
  if (!pos || !t.correction) return pos;
  const { from, until, offset, anchor } = t.correction;
  // A later estimate may put the train behind its previous marker. Let
  // the estimate catch up, then ease back into motion over the next 35 m.
  if (offset * t.dir > 0) {
    const advance = (pos.d - anchor) * t.dir;
    if (advance >= 35) return pos;
    const distance = Math.max(0, advance);
    pos.d = anchor + t.dir * distance * (1 - (1 - distance / 35) ** 2);
    pos.correcting = true;
    return pos;
  }
  if (now >= until) return pos;
  const u = Math.max(0, (now - from) / (until - from));
  pos.d += offset * (1 - u * u * (3 - 2 * u));
  pos.correcting = true;
  return pos;
}
export function reconcile(previous, trips, routes, now) {
  const prior = new Map(previous.map((t) => [t.key, t]));
  for (const t of trips) {
    const old = prior.get(t.key);
    if (!old || t.line !== old.line || t.dir !== old.dir) continue;
    const stops = routes[t.line].stops;
    const before = locate(old, stops, now),
      after = trajectory(t, stops, now);
    if (!before || !after) continue;
    const offset = before.d - after.d;
    if (Math.abs(offset) < 0.01) continue;
    // Only smooth the marker. Times and cancellation flags take effect immediately.
    t.correction = {
      anchor: before.d,
      offset,
      from: now,
      until: now + Math.min(16000, 2200 + Math.abs(offset) * 55),
    };
  }
}
