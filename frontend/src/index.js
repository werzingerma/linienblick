import * as T from 'three';
import { makeTrain, modelOf } from './vehicles.js';
import { setupWay } from './way.js';
import { createCity } from './city.js';
import { stationPanel, delayText } from './station.js';
import { setFeedBase, getTrips, maxAge, locate, reconcile } from '../../shared/train.js';
if (HOSTED) setFeedBase('/api/vag/');
const $ = (id) => document.getElementById(id);
const svg = (path) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + path + '</svg>';
const icon = (d) => svg('<path d="' + d + '"/>');
const icons = {
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>',
  compass:
    '<path fill="#f45343" d="M12 1 5 15 12 12 19 15Z"/><path fill="#354a5c" d="M12 23 5 15 12 12 19 15Z"/>',
  exitStation: '<path d="M6 6l12 12M18 6 6 18"/>',
  updateBoard: '<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
};
for (let id in icons) $(id).innerHTML = svg(icons[id]);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clock = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

const canvas = $('scene');
async function boot() {
  const encoded = $('data').textContent.trim();
  const raw = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const bytes = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
  const data = await new Response(bytes).json();
  const renderer = new T.WebGLRenderer({ antialias: true, canvas, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  const city = new T.Scene(),
    fleet = new T.Scene();
  for (const scene of [city, fleet]) {
    scene.add(new T.HemisphereLight(0xffffff, 0xebe4dc, 2.1));
    const l = new T.DirectionalLight(0xfff8ec, 2.15);
    l.position.set(-6, 10, -4);
    scene.add(l);
  }
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 110000);
  const routes = createCity(data, city);
  let line = 'U1',
    stops = routes[line].stops;
  // Cache the city at screen resolution while only the trains are moving.
  const background = new T.WebGLRenderTarget(1, 1, { samples: 4 });
  background.texture.colorSpace = T.SRGBColorSpace;
  const screenCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({ map: background.texture, depthWrite: false, depthTest: false }),
  );
  quad.position.z = -1;
  const bufferScene = new T.Scene();
  bufferScene.add(quad);
  let lastView = '';
  const timeline = $('timeline'),
    labels = $('labels');
  let width,
    height,
    scale,
    unit,
    az = -0.12,
    tilt = 0.91,
    station = 13,
    following = '',
    overview = false,
    starter = true;
  const center = stops[station].p.clone(),
    target = center.clone();
  let desiredAz = az,
    desiredTilt = tilt,
    desiredScale;
  function fitSize() {
    if (width < 620) return Math.max(10400 / (width * 0.88), 17500 / Math.max(240, height - 405));
    return Math.max(16800 / (width * 0.87), 7750 / Math.max(190, height - 300));
  }
  function usual() {
    return width < 620 ? 970 / width : Math.min(2900 / width, Math.max(1.05, 1920 / width, 1290 / height));
  }
  function resize() {
    // Labels and camera use CSS pixels. Only the WebGL buffers use device pixels.
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(1.65, devicePixelRatio));
    renderer.setSize(width, height, false);
    background.setSize(canvas.width, canvas.height);
    lastView = '';
    if (!scale || (!following && Math.abs(desiredScale - scale) < 0.01 && desiredScale > 1))
      scale = desiredScale = usual();
    if (overview) desiredScale = fitSize();
  }
  resize();
  addEventListener('resize', resize);
  function goTo(i) {
    starter = false;
    clearLift();
    following = '';
    station = i;
    overview = false;
    target.copy(stops[i].p);
    desiredScale = clamp(desiredScale, 0.55, usual());
    if (desiredTilt < 0.1) desiredTilt = 0.91;
    $('select').value = i;
    showPanel(true);
  }
  const captions = {
    U1: {
      0: 'Hardhöhe',
      4: 'Fürth Hbf',
      8: 'Eberhardshof',
      12: 'Plärrer',
      15: 'Nürnberg Hbf',
      18: 'Frankenstraße',
      21: 'Messe',
      26: 'Langwasser Süd',
    },
    U2: {
      0: 'Röthenbach',
      3: 'St. Leonhard',
      5: 'Plärrer',
      7: 'Nürnberg Hbf',
      9: 'Rathenauplatz',
      12: 'Nordostbahnhof',
      15: 'Flughafen',
    },
    U3: {
      0: 'Großreuth',
      2: 'Sündersbühl',
      4: 'Plärrer',
      6: 'Nürnberg Hbf',
      8: 'Rathenauplatz',
      10: 'Kaulbachplatz',
      13: 'Nordwestring',
    },
  };
  const main = { U1: [0, 4, 12, 18, 26], U2: [0, 5, 9, 15], U3: [0, 4, 8, 13] };
  const isTram = (id) => routes[id].product === 'Tram';
  let subway = 'U1',
    tram = '5';
  for (const [id, r] of Object.entries(routes)) {
    if (!isTram(id)) continue;
    const last = r.stops.length - 1,
      hub = r.stops.find((s) => ['HBF', 'PLAE'].includes(s.id))?.i;
    main[id] = [0, hub > last * 0.24 && hub < last * 0.76 ? hub : Math.round(last / 2), last];
    captions[id] = Object.fromEntries(main[id].map((i) => [i, r.stops[i].name.replace(/^Nürnberg[- ]/, '')]));
  }
  function switchMode(pref) {
    if (isTram(pref) === isTram(line)) return;
    const prev = stops[station].vgn;
    choose(
      [pref, ...Object.keys(routes)].find(
        (id) => isTram(id) === isTram(pref) && routes[id].stops.some((s) => s.vgn === prev),
      ) ?? pref,
    );
  }
  $('showTram').onclick = () => switchMode(tram);
  $('showSubway').onclick = () => switchMode(subway);
  const allStops = new Map();
  const color = (id) => $(id).style.getPropertyValue('--line');
  for (const [id, r] of Object.entries(routes)) {
    $(id).onclick = () => choose(id);
    for (const s of r.stops) {
      if (!allStops.has(s.id)) allStops.set(s.id, { members: {}, el: document.createElement('button') });
      allStops.get(s.id).members[id] = s;
    }
  }
  for (const { members, el } of allStops.values()) {
    el.className = 'place';
    const markers = document.createElement('span');
    markers.className = 'badges';
    for (const name in members) {
      const tag = document.createElement('b');
      tag.style.setProperty('--line', color(name));
      tag.textContent = name;
      markers.append(tag);
    }
    el.append(markers, Object.values(members)[0].name);
    el.onclick = () => {
      const id = members[line] ? line : Object.keys(members)[0];
      choose(id, members[id].i);
    };
    labels.append(el);
  }
  let pins = [];
  function setLine(id) {
    line = id;
    stops = routes[id].stops;
    document.documentElement.style.setProperty('--blue', color(id));
    if (isTram(id)) tram = id;
    else subway = id;
    $('brand').classList.toggle('tram', isTram(id));
    $('showTram').setAttribute('aria-pressed', String(isTram(id)));
    $('showSubway').setAttribute('aria-pressed', String(!isTram(id)));
    for (const key in routes) {
      $(key).hidden = isTram(key) !== isTram(line);
      $(key).setAttribute('aria-pressed', String(key === line));
    }
    for (const pin of pins) pin.b.remove();
    $('select').replaceChildren();
    const fragment = document.createDocumentFragment();
    timeline.style.setProperty('--space', 100 / (stops.length - 1) + '%');
    pins = stops.map((s) => {
      const b = document.createElement('button');
      b.className = 'dot' + (main[id].includes(s.i) ? ' major' : '');
      b.style.left = (100 * s.i) / (stops.length - 1) + '%';
      b.title = s.name;
      b.setAttribute('aria-label', s.name);
      if (captions[id][s.i]) b.innerHTML = '<span>' + captions[id][s.i] + '</span>';
      b.onclick = () => goTo(s.i);
      fragment.append(b);
      $('select').add(new Option(s.name, s.i));
      return { b, s };
    });
    timeline.prepend(fragment);
    $('select').value = station;
  }
  function choose(id, index) {
    const prev = stops[station],
      change = isTram(id) !== isTram(line);
    if (change) {
      fetching?.abort();
      fetching = null;
      trips = [];
      byKey.clear();
      cancelled.clear();
      version++;
      stamp = 0;
      mode = 'loading';
    }
    setLine(id);
    for (const m of fleetList) {
      m.mini.hidden = m.route.id !== line || !m.root.visible;
      if (change) {
        m.root.visible = false;
        m.tag.hidden = true;
      }
    }
    goTo(
      index ??
        stops.find((s) => s.id === prev.id)?.i ??
        stops.find((s) => s.vgn === prev.vgn)?.i ??
        stops.find((s) => ['HB', 'HBF', 'PLAE'].includes(s.id))?.i ??
        Math.floor(stops.length / 2),
    );
    if (change) {
      updateStatus();
      refresh();
    }
  }
  setLine(line);
  $('select').onchange = (e) => goTo(Number(e.target.value));

  const liftPin = document.createElement('button');
  liftPin.id = 'liftPin';
  liftPin.hidden = true;
  labels.append(liftPin);
  const liftMesh = new T.Group();
  const cabin = new T.Mesh(new T.BoxGeometry(5, 7, 5), new T.MeshLambertMaterial({ color: 0x608c9f }));
  cabin.position.y = 3.5;
  const roof = new T.Mesh(new T.BoxGeometry(5.5, 0.7, 5.5), new T.MeshLambertMaterial({ color: 0xe9f3f5 }));
  roof.position.y = 7.3;
  liftMesh.add(cabin, roof);
  liftMesh.visible = false;
  fleet.add(liftMesh);
  function clearLift() {
    liftMesh.visible = false;
    liftPin.hidden = true;
  }
  function showLift(lift, n) {
    liftMesh.position.set(lift.x, 1, lift.z);
    liftMesh.visible = true;
    target.copy(liftMesh.position);
    desiredScale = 0.37;
    desiredTilt = 0.74;
    overview = false;
    liftPin.innerHTML = icon('M7 19V5m-4 4 4-4 4 4m6-4v14m-4-4 4 4 4-4');
    liftPin.append('Aufzug ' + n + ' · ' + stops[station].name);
    liftPin.onclick = () => panel.open('facilities');
  }
  const panel = stationPanel({ routes, color, follow, showLift, goTo });
  const regions = [
    ['Altstadt', 395, -717],
    ['Gostenhof', -1120, 240],
    ['Tafelhof', 260, 545],
    ['Wöhrd', 1690, -560],
    ['St. Johannis', -690, -1100],
    ['Galgenhof', 1183, 994],
    ['St. Leonhard', -1490, 1430],
    ['Südstadt', 160, 1500],
    ['Muggenhof', -3520, -2090],
    ['Eberhardshof', -2700, -320],
    ['Stadtpark', -5210, -2780],
    ['Südstadt', -5320, -1530],
    ['Altstadt', -5950, -3430],
    ['Hasenbuck', 1500, 2360],
    ['Dutzendteich', 3460, 2540],
    ['Langwasser', 4530, 4340],
    ['Fürth', -5940, -4100],
    ['Nürnberg', 20, -1000],
  ].map(([name, x, z], i) => {
    const el = document.createElement('span');
    el.className = 'region';
    el.textContent = name;
    labels.append(el);
    return { p: V(x, 0, z), el, large: i > 14 };
  });
  const project = (p) => {
    const v = p.clone().project(cam);
    return { x: ((1 + v.x) * width) / 2, y: ((1 - v.y) * height) / 2 };
  };
  function drawLabels() {
    const blocked = [];
    for (const id of ['brand', 'card', 'bottom', 'live', 'myWay', 'side']) {
      const rect = $(id).getBoundingClientRect();
      if (rect.width) blocked.push([rect.left, rect.top, rect.right, rect.bottom]);
    }
    // Reserve the marker as well as the text. A lower-priority label must
    // never cover another label's pin, or point behind a control.
    function place(el, p, w, dy, h, radius = 0) {
      const { x, y } = project(p),
        a = x - w / 2,
        b = y + dy - h,
        c = x + w / 2,
        d = y + dy;
      if (
        a < 2 ||
        c > width - 2 ||
        b < 0 ||
        d > height ||
        (radius &&
          (y < radius ||
            y > height - radius ||
            blocked.some(
              (r) => x + radius > r[0] && x - radius < r[2] && y + radius > r[1] && y - radius < r[3],
            ))) ||
        blocked.some((r) => a < r[2] + 5 && c > r[0] - 5 && b < r[3] + 3 && d > r[1] - 3)
      ) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(d) + 'px) translate(-50%,-100%)';
      blocked.push([a, b, c, d]);
      if (radius) blocked.push([x - radius, y - radius, x + radius, y + radius]);
    }
    if (following) {
      const car = fleetList.find((m) => m.root.visible && m.key === following);
      if (car)
        for (const p of car.screen) {
          const radius = Math.min(65, Math.max(14, (car.spacing * 0.6) / unit));
          blocked.push([p.x - radius, p.y - radius, p.x + radius, p.y + radius]);
        }
    }
    if (liftMesh.visible) {
      liftPin.hidden = false;
      place(liftPin, liftMesh.position, liftPin.offsetWidth, -27, 34, 10);
    }
    const ranked = [...allStops.values()]
      .map(({ members, el }) => {
        const s = members[line] || Object.values(members)[0];
        if (s.product !== routes[line].product) {
          el.hidden = true;
          return null;
        }
        const active = !!members[line] && s.i === station && !following;
        const end = Object.entries(members).some(
          ([id, p]) => p.i === 0 || p.i === routes[id].stops.length - 1,
        );
        const rank = active
          ? -1
          : end
            ? 0
            : Object.keys(members).length > 1
              ? 1
              : members[line] && captions[line][s.i]
                ? 2
                : members[line]
                  ? 3
                  : 4;
        return { el, s, active, rank };
      })
      .filter(Boolean)
      .sort((a, b) => a.rank - b.rank);
    for (const { el, s, active, rank } of ranked) {
      el.classList.toggle('active', active);
      if ((overview || unit > 7) && rank > 2) {
        el.hidden = true;
        continue;
      }
      const item = allStops.get(s.id);
      if (!item.size || item.width !== width) {
        el.hidden = false;
        item.size = [el.offsetWidth + 2, el.offsetHeight];
        item.width = width;
      }
      place(el, s.p, item.size[0], active ? -23 : -17, item.size[1], active ? 15 : unit > 7 ? 7 : 10);
    }
    for (const m of fleetList) {
      if (unit > 4.6 || !m.root.visible || !m.screen) {
        m.tag.hidden = true;
        continue;
      }
      if (m.key === following) {
        m.tag.hidden = true;
        continue;
      }
      const angle = Math.atan2(m.screen[0].y - m.screen.at(-1).y, m.screen[0].x - m.screen.at(-1).x);
      m.tag.lastChild.style.transform = 'rotate(' + angle + 'rad)';
      const badge = m.route.id + (m.delay >= 60 ? ' +' + Math.floor(m.delay / 60) + '′' : '');
      if (m.tag.firstChild.textContent !== badge) m.tag.firstChild.textContent = badge;
      m.tag.classList.toggle('delayed', m.delay >= 60);
      m.tag.classList.toggle('veryLate', m.delay >= 180);
      m.tag.style.background = color(m.route.id);
      place(m.tag, m.center, m.delay >= 60 ? 72 : 42, 30, 18);
    }
    for (const { el, p, large } of regions) {
      if (unit > 5 !== large) el.hidden = true;
      else place(el, p, el.textContent.length * 11, 0, 17);
    }
  }
  let mode = 'loading',
    now = Date.now(),
    stamp = 0,
    trips = [],
    lastUpdate = 0,
    partial = false;
  const fetchTrips = getTrips(routes);
  let fetching = null,
    cancelled = new Set(),
    version = 0,
    byKey = new Map();
  // Start near a moving train in the inner city, unless the user has already navigated.
  addEventListener('pointerdown', () => (starter = false), { once: true });
  addEventListener('wheel', () => (starter = false), { once: true });
  function firstTrain() {
    if (!starter || $('stationDialog').open || $('connections').open) return;
    starter = false;
    const nearest = trips
      .filter((t) => t.line === line)
      .map((t) => locate(t, stops, now))
      .filter(Boolean)
      .sort((a, b) => Math.abs(a.d - 9970) - Math.abs(b.d - 9970))[0];
    if (!nearest) return;
    const s = stops.reduce((a, b) => (Math.abs(a.s - nearest.d) < Math.abs(b.s - nearest.d) ? a : b));
    station = s.i;
    target.copy(routes[line].at(nearest.d)).lerp(s.p, 0.42);
  }
  function statusNote() {
    if (mode === 'loading') return 'Verbindung zur VAG wird aufgebaut …';
    if (mode === 'offline') return 'Keine Live-Daten · Neuer Versuch in Kürze';
    if (!trips.length) return 'Keine Fahrten gemeldet · ' + clock.format(stamp);
    return (partial ? 'Daten unvollständig · ' : 'VAG · Stand ') + clock.format(stamp);
  }
  function updateStatus() {
    $('feed').textContent =
      mode === 'live'
        ? partial
          ? 'Teildaten'
          : 'Live · VAG'
        : mode === 'loading'
          ? 'Verbinde …'
          : 'Keine Daten';
    $('feed').classList.toggle('ok', mode === 'live' && !partial);
    $('feed').classList.toggle('offline', mode === 'offline');
    $('details').textContent =
      statusNote() +
      '. Die Karte ruft VAG-Fahrten etwa jede Minute ab. Zwischen den Halten schätzt sie die Position aus den gemeldeten Zeiten, ersatzweise aus Sollzeiten.';
    showPanel(true);
  }
  function unavailable() {
    trips = [];
    cancelled.clear();
    byKey.clear();
    version++;
    stamp = 0;
    mode = 'offline';
    following = '';
    updateStatus();
  }
  async function refresh() {
    if (fetching || document.hidden) return;
    const request = (fetching = new AbortController());
    $('retry').disabled = true;
    if (mode === 'offline') {
      mode = 'loading';
      updateStatus();
    }
    try {
      const data = await fetchTrips(routes[line].product, request.signal);
      if (request.signal.aborted) return;
      now = Date.now();
      reconcile(trips, data.trips, routes, now);
      trips = data.trips;
      cancelled = data.cancelled;
      byKey = new Map(trips.map((t) => [t.key, t]));
      version++;
      stamp = data.stamp;
      partial = data.partial;
      mode = 'live';
      firstTrain();
      updateStatus();
    } catch {
      if (!request.signal.aborted) unavailable();
    } finally {
      if (fetching === request) {
        fetching = null;
        $('retry').disabled = false;
      }
    }
  }
  $('retry').onclick = () => {
    $('help').close();
    panel.reload();
    refresh();
  };
  $('done').onclick = () => $('help').close();
  $('feed').onclick = $('info').onclick = () => $('help').showModal();
  function zoom(factor) {
    desiredScale = clamp(desiredScale * factor, 0.16, fitSize());
    overview = false;
  }
  $('plus').onclick = () => zoom(0.67);
  $('minus').onclick = () => zoom(1.5);
  $('tilt').onclick = () => {
    desiredTilt = desiredTilt > 0.05 ? 0.001 : 0.91;
    overview = false;
  };
  $('compass').onclick = () => {
    desiredAz = Math.round(az / (Math.PI * 2)) * Math.PI * 2;
  };
  $('fit').onclick = () => {
    clearLift();
    following = '';
    overview = true;
    desiredTilt = width < 620 ? 0.41 : 0.72;
    desiredAz = (width < 620 ? 0.93 : -0.43) + Math.round(az / (2 * Math.PI)) * Math.PI * 2;
    target.set(-1100, 0, 730);
    desiredScale = fitSize();
    showPanel(true);
  };
  $('close').onclick = () => goTo(station);
  const fleetList = [];
  function newTrain() {
    const mini = document.createElement('div');
    mini.className = 'mini';
    timeline.append(mini);
    const tag = document.createElement('button');
    tag.className = 'trainTag';
    tag.hidden = true;
    tag.innerHTML = '<b></b>' + icon('M4 12h16m-7-7 7 7-7 7');
    labels.append(tag);
    const train = { mini, tag };
    tag.onclick = () => follow(train.key);
    mini.onclick = () => follow(train.key);
    mini.title = 'Zug verfolgen';
    return train;
  }
  function follow(key) {
    const t = trips.find((t) => t.key === key);
    if (!t || !locate(t, routes[t.line].stops, now)) return;
    clearLift();
    if (line !== t.line) setLine(t.line);
    station = t.list[locate(t, stops, now)?.next ?? 0].i;
    following = key;
    overview = false;
    desiredScale = isTram(line) ? 0.23 : 0.35;
    desiredTilt = 0.96;
    showPanel(true);
  }
  function animateTrains() {
    let count = 0,
      found = false;
    for (const trip of trips) {
      const route = routes[trip.line],
        stops = route.stops;
      const pos = locate(trip, stops, now);
      if (!pos) continue;
      if (!fleetList[count]) fleetList.push(newTrain());
      const m = fleetList[count++];
      const model = modelOf(trip);
      if (m.model !== model) {
        if (m.root) fleet.remove(m.root);
        Object.assign(m, makeTrain(fleet, model));
        m.model = model;
      }
      m.key = trip.key;
      m.root.visible = true;
      m.route = route;
      m.delay = trip.list[pos.next].delay;
      m.tag.title = trip.line + ' → ' + trip.target + ' · ' + delayText(m.delay);
      m.mini.title = m.tag.title;
      m.mini.style.background = m.delay >= 180 ? '#aa1535' : m.delay >= 60 ? '#e98b13' : '';
      m.mini.hidden = trip.line !== line;
      m.center = route.at(pos.d).setY(4);
      m.dir = trip.dir;
      m.d = pos.d;
      if (m.key === following) {
        found = true;
        target.copy(m.center);
        station = trip.list[pos.next].i;
      }
      // Calculate the mini marker from the same corrected distance as the 3D train.
      let upper = stops.findIndex((s) => s.s >= pos.d);
      if (upper < 0) upper = stops.length - 1;
      const lower = Math.max(0, upper - 1);
      const fraction = (pos.d - stops[lower].s) / (stops[upper].s - stops[lower].s || 1);
      m.mini.style.left = (100 * (lower + (upper - lower) * fraction)) / (stops.length - 1) + '%';
      m.mini.style.transform = 'translate(-50%,calc(-50% + ' + trip.dir * (width < 620 ? 8 : 11) + 'px))';
      m.mini.classList.toggle('selected', m.key === following);
    }
    for (let i = count; i < fleetList.length; i++) {
      fleetList[i].root.visible = false;
      fleetList[i].mini.hidden = true;
    }
    if (following && !found) {
      following = '';
      showPanel(true);
    }
  }
  function drawTrains() {
    const size = Math.max(1.03, unit * clamp(1.68 - unit * 0.13, 0.6, 1.36));
    for (let m of fleetList) {
      if (!m.root.visible) continue;
      const { trainPoint: at, length: trackLength } = m.route;
      m.cars.forEach((car, i) => {
        const span = ((m.cars.length - 1) * m.spacing * size) / 2;
        const d =
          clamp(m.d, span, trackLength - span) + ((m.cars.length - 1) / 2 - i) * m.dir * m.spacing * size;
        const a = at(d),
          dir = at(d + 8)
            .sub(at(d - 8))
            .normalize()
            .multiplyScalar(m.dir);
        car.rotation.y = -Math.atan2(dir.z, dir.x);
        car.position
          .copy(a)
          .addScaledVector(V(-dir.z, 0, dir.x), size * (m.route.product === 'Tram' ? 2.65 : 3.25));
        car.position.y = 4;
        car.scale.setScalar(size);
      });
      m.screen = m.cars.map((c) => project(c.position.clone().add(V(0, size * 4, 0))));
    }
  }
  let lastPanel = '';
  function showPanel(force = false) {
    const t = following && byKey.get(following);
    const stop = stops[station];
    const key = [line, station, following, version].join('/');
    if (force || lastPanel !== key) {
      lastPanel = key;
      $('kicker').textContent = t
        ? 'Mitfahrt · ' +
          line +
          ' · ' +
          modelOf(t) +
          (isTram(line) && modelOf(t) !== 'Tram' ? '' : '-Modell') +
          (t.num ? ' · ' + t.num : '')
        : 'Abfahrten · ' + line;
      $('title').textContent = t ? t.target : stop.name;
      $('select').value = station;
      $('close').innerHTML = t
        ? icon('M6 6l12 12M18 6 6 18')
        : svg(
            '<path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>',
          );
      $('close').title = t ? 'Mitfahrt beenden' : 'Station zentrieren';
      for (const pin of pins) pin.b.classList.toggle('selected', pin.s.i === station);
    }
    panel.update({ following: t, stop, trips, byKey, line, now, cancelled, version, status: statusNote() });
  }
  const pointers = new Map();
  let origin,
    drag = false,
    prev;
  function click(x, y) {
    let near,
      range = 23;
    for (let m of fleetList) {
      if (!m.root.visible) continue;
      for (const p of m.screen) {
        const l = Math.hypot(p.x - x, p.y - y);
        if (l < range) {
          near = m;
          range = l;
        }
      }
    }
    if (near) return follow(near.key);
    for (const id of [
      line,
      ...Object.keys(routes).filter((id) => id !== line && isTram(id) === isTram(line)),
    ])
      for (const s of routes[id].stops) {
        const p = project(s.p);
        if (Math.hypot(x - p.x, y - p.y) < 17) return choose(id, s.i);
      }
  }
  function vector() {
    const [a, b] = pointers.values();
    return b ? { dist: Math.hypot(a.x - b.x, a.y - b.y), angle: Math.atan2(b.y - a.y, b.x - a.x) } : null;
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    origin = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, origin);
    drag = pointers.size > 1;
    prev = vector();
  };
  canvas.onpointermove = (e) => {
    const a = pointers.get(e.pointerId);
    if (!a) {
      canvas.style.cursor = fleetList.some(
        (m) => m.root.visible && m.screen?.some((p) => Math.hypot(p.x - e.clientX, p.y - e.clientY) < 23),
      )
        ? 'pointer'
        : 'grab';
      return;
    }
    const x = e.clientX,
      y = e.clientY;
    if (Math.hypot(x - origin.x, y - origin.y) > 4) drag = true;
    pointers.set(e.pointerId, { x, y });
    if (!drag) return;
    if (pointers.size > 1) {
      const v = vector();
      if (prev) {
        zoom(prev.dist / (v.dist || 1));
        desiredAz -= v.angle - prev.angle;
      }
      prev = v;
    } else if (e.buttons === 2 || e.shiftKey) {
      desiredAz -= (x - a.x) * 0.006;
      desiredTilt = clamp(desiredTilt + (y - a.y) * 0.005, 0.001, 1.25);
    } else {
      if (following) {
        following = '';
        showPanel(true);
      }
      overview = false;
      const dx = (x - a.x) * unit,
        dz = ((y - a.y) * unit) / Math.cos(tilt);
      target.x -= dx * Math.cos(az) + dz * Math.sin(az);
      target.z -= -dx * Math.sin(az) + dz * Math.cos(az);
      target.x = clamp(target.x, -9300, 6400);
      target.z = clamp(target.z, -5900, 7000);
    }
  };
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId);
    if (!drag && e.button === 0) click(e.clientX, e.clientY);
  };
  canvas.onpointercancel = (e) => pointers.delete(e.pointerId);
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(Math.exp(clamp(e.deltaY * 0.0017, -0.32, 0.32)));
    },
    { passive: false },
  );
  let last = performance.now();
  function frame(t) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = t - last;
    if (dt < 30) return;
    last = t;
    now = Date.now();
    if (mode === 'live' && Math.abs(now - stamp) > maxAge) {
      unavailable();
      refresh();
    }
    const displayTime = clock.format(now);
    if ($('clock').textContent !== displayTime) $('clock').textContent = displayTime;
    animateTrains();
    const k = 1 - Math.exp(-dt / 120);
    center.lerp(target, k);
    scale += (desiredScale - scale) * k;
    az += (desiredAz - az) * k;
    tilt += (desiredTilt - tilt) * k;
    unit = scale;
    const direction = V(Math.sin(az) * Math.sin(tilt), Math.cos(tilt), Math.cos(az) * Math.sin(tilt));
    cam.position.copy(center).addScaledVector(direction, 50000);
    cam.up.set(-Math.sin(az) * Math.cos(tilt), Math.sin(tilt), -Math.cos(az) * Math.cos(tilt));
    cam.lookAt(center);
    const offset = height > 560 ? (width < 620 ? 0.145 : 0.065) : 0;
    cam.left = -width * unit * 0.5;
    cam.right = -cam.left;
    cam.top = height * unit * (0.5 - offset);
    cam.bottom = cam.top - height * unit;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    $('compass').firstChild.style.transform = 'rotate(' + az + 'rad)';
    $('tilt').textContent = desiredTilt > 0.05 ? '2D' : '3D';
    const view = [
      center.x.toFixed(2),
      center.y.toFixed(2),
      center.z.toFixed(2),
      unit.toFixed(5),
      az.toFixed(5),
      tilt.toFixed(5),
      line,
      following ? -1 : station,
    ].join(',');
    const changed = view !== lastView;
    if (changed)
      for (const r of Object.values(routes))
        r.update(unit, cam, following || r.id !== line ? -1 : station, line);
    drawTrains();
    if (t - lastUpdate > 300) {
      showPanel();
      lastUpdate = t;
    }
    if (changed) {
      renderer.setRenderTarget(background);
      renderer.clear();
      renderer.render(city, cam);
      renderer.setRenderTarget(null);
      lastView = view;
    }
    renderer.clear();
    renderer.render(bufferScene, screenCam);
    renderer.clearDepth();
    renderer.render(fleet, cam);
    drawLabels();
    $('loading').hidden = true;
  }
  setupWay(routes, () => stops[station], choose, color);
  updateStatus();
  requestAnimationFrame(frame);
  refresh();
  setInterval(refresh, 65000);
  setInterval(() => {
    if (!document.hidden) panel.reload();
  }, 30000);
  addEventListener('online', panel.reload);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) panel.reload();
  });
  addEventListener('online', refresh);
  document.addEventListener('visibilitychange', refresh);
}
boot().catch((err) => {
  console.error(err);
  $('loading').textContent =
    'Das Stadtmodell konnte nicht geladen werden. Öffne die HTML-Datei in einem aktuellen Browser mit aktiviertem WebGL 2.';
});
