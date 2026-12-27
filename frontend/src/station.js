import { connectionPanel } from './connections.js';
import facilities from '../data/stations.json';
import { fetchBoard, departures, maxAge, locate } from '../../shared/train.js';

const $ = (id) => document.getElementById(id);
function node(type, cls, text) {
  const el = document.createElement(type);
  el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}
export function delayText(seconds) {
  if (seconds == null) return 'Fahrplan';
  if (Math.abs(seconds) < 1) return 'Pünktlich';
  const n = Math.abs(seconds),
    m = Math.floor(n / 60),
    s = n % 60;
  return (seconds < 0 ? '−' : '+') + (m ? m + ' min' + (s ? ' ' : '') : '') + (s ? s + ' s' : '');
}
const blocked = (r) => r.cancelled || r.pass || r.noEntry;
const reason = (r) => (r.cancelled ? 'Fällt aus' : r.pass ? 'Durchfahrt' : r.noEntry ? 'Kein Einstieg' : '');
const level = (r) =>
  blocked(r)
    ? 'out'
    : !r.predicted
      ? 'planned'
      : r.delay >= 180
        ? 'late'
        : r.delay >= 60
          ? 'warn'
          : r.delay < 0
            ? 'early'
            : 'ontime';
const state = (r) =>
  reason(r) || (!r.predicted ? 'Fahrplan' : r.delay == null ? 'Prognose' : delayText(r.delay));
const formatter = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
const stamp = (t) => formatter.format(t);
const hm = (t) => stamp(t).slice(0, 5);
const remaining = (t, now) => (t - now < 60000 ? '< 1 Min.' : Math.ceil((t - now) / 60000) + ' Min.');
export function stationPanel({ routes, color, follow, showLift, goTo }) {
  let selected,
    board,
    pending,
    failed = false,
    revision = 0,
    tab = 'departures',
    last = '',
    lastDialog = '',
    model;
  const dialog = $('stationDialog');
  const connections = connectionPanel(routes, color);
  let lastRide = '';
  const active = (t) => t && !t.cancelled && locate(t, routes[t.line].stops, model.now);
  function reload() {
    if (!selected || document.hidden) return;
    pending?.abort();
    const request = new AbortController();
    pending = request;
    failed = false;
    revision++;
    fetchBoard(selected.vgn, request.signal)
      .then((result) => {
        if (request.signal.aborted) return;
        board = result;
      })
      .catch(() => {
        if (request.signal.aborted) return;
        failed = true;
        board = null;
      })
      .finally(() => {
        if (request.signal.aborted) return;
        pending = null;
        revision++;
        render();
      });
  }
  function select(stop) {
    if (selected?.id === stop?.id) return;
    pending?.abort();
    pending = null;
    selected = stop;
    for (const key of ['open-facilities', 'tab-facilities'])
      $(key).textContent = stop?.product === 'Tram' ? 'Haltestelle' : 'Bahnhof';
    board = null;
    failed = false;
    revision++;
    if (stop) reload();
    if (dialog.open) dialog.close();
  }
  function status() {
    if (failed) return 'Keine Live-Daten für diese Station';
    if (!board) return 'Abfahrten werden geladen …';
    return 'VAG · Stand ' + stamp(board.stamp);
  }
  function open(key) {
    if (!selected) return;
    tab = key;
    if (!dialog.open) dialog.showModal();
    $('sheetBody').scrollTop = 0;
    lastDialog = '';
    render();
  }
  for (const id of ['departures', 'messages', 'facilities']) {
    $('open-' + id).onclick = () => open(id);
    $('tab-' + id).onclick = () => open(id);
  }
  $('exitStation').onclick = () => dialog.close();
  $('updateBoard').onclick = reload;
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      dialog.close();
  });

  function row(r, full) {
    const button = node('button', 'departure ' + level(r));
    const badge = node('span', 'lineBadge', r.line);
    badge.style.background = color(r.line);
    const destination = node('span', 'dest');
    const track = (selected.product === 'Tram' ? 'Steig ' : 'Gleis ') + (r.platform || 'offen');
    const extra = r.extra ? ' · Zusatzfahrt' : '';
    destination.append(node('strong', '', r.target), node('small', '', track + extra));
    const times = node('span', 'times');
    const liveTrain = !blocked(r) && active(model.byKey.get(r.key));
    const when = blocked(r) ? hm(r.time) : remaining(r.time, model.now);
    times.append(node('strong', '', full ? stamp(r.time) : when), node('small', 'delta', state(r)));
    if (full) {
      const meta = node('span', 'meta');
      meta.append(
        node('strong', '', blocked(r) ? '–' : when),
        node('small', '', Number.isFinite(r.scheduled) ? 'Plan ' + stamp(r.scheduled) : ''),
      );
      button.append(badge, destination, times, meta);
    } else {
      destination.lastChild.textContent = track + ' · ' + hm(r.time) + extra;
      button.append(destination, times);
    }
    button.title = (liveTrain ? 'Mitfahren · ' : '') + track + ' · ' + stamp(r.time) + ' · ' + state(r);
    button.disabled = !liveTrain;
    if (liveTrain)
      button.onclick = () => {
        if (dialog.open) dialog.close();
        follow(r.key);
      };
    return button;
  }

  function amenities(body) {
    const tram = selected.product === 'Tram';
    const info = tram ? TRAM_STOPS[selected.id] : facilities[selected.id];
    if (!info) {
      body.append(node('p', 'empty', 'Keine Ausstattungsdaten für diese Haltestelle.'));
      return;
    }
    const chips = node('div', 'features');
    for (const name of info.features) chips.append(node('span', 'feature', name));
    body.append(node('h3', '', 'Ausstattung'), chips);
    if (info.wc) body.append(node('p', 'muted', 'WC · ' + info.wc));
    if (info.connections.length) body.append(node('p', 'muted', 'Umstieg · ' + info.connections.join(' · ')));
    if (tram) {
      body.append(
        node(
          'p',
          'muted',
          'Tramhaltestelle · VAG-Verzeichnis, September 2025. Ausstattung und Umstiege können sich geändert haben.',
        ),
      );
      return;
    }
    body.append(
      node('h3', '', 'Aufzüge'),
      node(
        'p',
        'muted',
        'Standort und Maße laut VAG-Verzeichnis. Der aktuelle Betriebszustand ist unbekannt.',
      ),
    );
    if (!info.lifts.length)
      body.append(node('p', 'empty', 'Für diese Station fehlen Detailangaben zum Aufzug.'));
    info.lifts.forEach((lift, i) => {
      const card = node('div', 'liftCard');
      card.append(
        node('strong', '', 'Aufzug ' + (i + 1) + (lift.location ? ' · ' + lift.location : '')),
        node('div', 'levels', lift.levels.join(' ↔ ')),
      );
      const details = [];
      if (lift.door) details.push('Tür ' + lift.door + ' cm');
      if (lift.width && lift.depth) details.push('Kabine ' + lift.width + ' × ' + lift.depth + ' cm');
      if (lift.through) details.push('Durchlader');
      card.append(node('small', '', details.join(' · ')));
      // Some source coordinates are missing or several kilometres from the station.
      if (Math.hypot(lift.x - selected.p.x, lift.z - selected.p.z) < 250) {
        const show = node('button', 'textAction', 'Auf der Karte zeigen ↗');
        show.onclick = () => {
          dialog.close();
          showLift(lift, i + 1);
        };
        card.append(show);
      } else card.append(node('small', 'noPin', 'Keine verlässliche Kartenposition'));
      body.append(card);
    });
    body.append(node('p', 'muted', 'Ausstattung · Oktober 2025 · Aufzugsverzeichnis der VAG, teils älter'));
  }
  function render() {
    if (!model || !selected) return;
    const { trips, now, cancelled, line } = model;
    if (board && Math.abs(now - board.stamp) > maxAge) {
      board = null;
      failed = true;
      revision++;
    }
    const entries = departures(board, selected, routes, trips, cancelled, now);
    const notices = board?.notices || [];
    const exceptions = entries.filter(blocked);
    const count = exceptions.length + notices.length;
    const key = [
      revision,
      line,
      selected.id,
      model.version,
      entries
        .map((r) => [r.key, remaining(r.time, now), !!active(model.byKey.get(r.key))].join(':'))
        .join('|'),
    ].join('/');
    if (last !== key) {
      last = key;
      const rows = $('rows');
      const filtered = entries.filter((r) => r.line === line);
      const visible = [];
      for (const dir of [-1, 1]) {
        const matches = filtered.filter((r) => r.dir === dir);
        if (matches[0]) visible.push(matches[0]);
        if (matches[0] && blocked(matches[0])) {
          const next = matches.find((r) => !blocked(r));
          if (next) visible.push(next);
        }
      }
      rows.replaceChildren(...visible.map((r) => row(r, false)));
      if (!visible.length)
        rows.append(
          node(
            'div',
            'empty',
            !board
              ? failed
                ? 'Abfahrten nicht verfügbar'
                : 'Lade Abfahrten …'
              : 'Keine ' + line + ' in den nächsten 30 Min.',
          ),
        );
      $('note').textContent = status();
      $('open-messages').classList.toggle('hasMessage', !!count);
      $('labels').classList.toggle('withNotice', !!count);
      $('tab-messages').classList.toggle('hasMessage', !!count);
      $('open-messages').textContent = 'Hinweise' + (count ? ' · ' + count : '');
      $('open-departures').textContent = 'Alle Abfahrten';
      $('tab-messages').textContent = 'Hinweise' + (count ? ' · ' + count : '');
      $('updateBoard').disabled = !!pending;
    }
    if (!dialog.open) return;
    const dialogKey = tab === 'facilities' ? selected.id + tab : key + tab;
    if (lastDialog === dialogKey) return;
    lastDialog = dialogKey;
    $('sheetTitle').textContent = selected.name;
    $('sheetStamp').textContent = tab === 'facilities' ? 'Stationsinformationen' : status();
    $('updateBoard').hidden = tab === 'facilities';
    for (const button of $('tabs').children)
      button.setAttribute('aria-pressed', String(button.id === 'tab-' + tab));
    const body = $('sheetBody'),
      offset = body.scrollTop;
    body.replaceChildren();
    if (tab === 'departures') {
      body.append(
        node(
          'p',
          'muted',
          (selected.product === 'Tram' ? 'Tram' : 'U-Bahn') +
            ' · Nächste 30 Minuten · Aktive Fahrten zum Mitfahren antippen.',
        ),
      );
      if (!entries.length) body.append(node('p', 'empty', board ? 'Keine Fahrten gemeldet' : status()));
      for (const r of entries) body.append(row(r, true));
    } else if (tab === 'messages') {
      for (const r of exceptions)
        body.append(
          node('div', 'alert', r.line + ' · ' + r.target + ' · ' + stamp(r.time) + ' · ' + reason(r)),
        );
      for (const text of notices) body.append(node('div', 'alert', text));
      if (!count)
        body.append(node('p', 'empty', board ? 'Keine Hinweise für diese Station gemeldet.' : status()));
      body.append(
        node(
          'p',
          'muted',
          'Die VAG meldet hier auch Hinweise zu Bus und Tram. Die Liste kann unvollständig sein.',
        ),
      );
      const link = node('a', 'textAction', 'Alle VAG-Störungsmeldungen ↗');
      link.href = 'https://www.vag.de/fahrplan/fahrplanaenderungen-stoerungen';
      link.target = '_blank';
      link.rel = 'noopener';
      body.append(link);
    } else amenities(body);
    body.scrollTop = offset;
  }
  function update(data) {
    model = data;
    connections.update(data);
    select(data.following ? null : data.stop);
    $('stationActions').hidden = !!data.following;
    if (!data.following) {
      lastRide = '';
      render();
      return;
    }
    last = '';
    const t = data.following;
    const pos = locate(t, routes[t.line].stops, data.now);
    const rideKey = [t.key, data.version, pos?.next, pos?.correcting].join('/');
    if (lastRide === rideKey) return;
    lastRide = rideKey;
    $('rows').replaceChildren();
    if (pos) {
      for (const p of t.list
        .slice(pos.next)
        .filter((p) => !p.pass)
        .slice(0, 2)) {
        const b = node('button', 'row');
        b.append(
          node('span', '', routes[t.line].stops[p.i].name),
          node('b', '', p.noExit ? 'Kein Ausstieg' : hm(p.arrival)),
        );
        b.onclick = () => goTo(p.i);
        $('rows').append(b);
      }
      const next = t.list[pos.next];
      $('note').textContent =
        (pos.correcting ? 'Position wird angepasst · ' : '') +
        (next.predicted ? delayText(next.delay) : 'Fahrplanzeit') +
        ' · ' +
        data.status;
    }
  }
  return { reload, update, open };
}
