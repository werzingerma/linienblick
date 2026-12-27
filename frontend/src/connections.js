import { fetchBoard, maxAge, timing, tripKey } from '../../shared/train.js';
const $ = (id) => document.getElementById(id);
const minute = 60000;
const names = { UBahn: 'U-Bahn', Tram: 'Tram', Bus: 'Bus', RBahn: 'Regionalzug', SBahn: 'S-Bahn' };
const clock = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
const time = (t) => clock.format(t);
function item(tag, cls, label) {
  const el = document.createElement(tag);
  el.className = cls;
  if (label != null) el.textContent = label;
  return el;
}
export function connectionPanel(routes, color) {
  const dialog = $('connections'),
    list = $('changes'),
    select = $('changeStop');
  let model,
    request,
    board,
    choice,
    ride,
    last = '',
    lastFetch = 0,
    failed = false,
    optionsKey;
  $('exitConnections').innerHTML = $('exitStation').innerHTML;
  $('refreshConnections').innerHTML = $('updateBoard').innerHTML;
  $('exitConnections').onclick = () => dialog.close();
  dialog.onclose = () => {
    request?.abort();
    request = null;
    board = null;
    choice = null;
    optionsKey = '';
  };
  $('connect').onclick = () => {
    ride = model.following?.key;
    select.replaceChildren();
    optionsKey = '';
    $('transport').value = '';
    dialog.showModal();
    sync(true);
  };
  $('refreshConnections').onclick = reload;
  select.onchange = () => sync(true);
  for (const id of ['transport', 'walk'])
    $(id).onchange = () => {
      list.scrollTop = 0;
      render();
    };
  function sync(reset = false) {
    if (!dialog.open) return;
    const t = model.following,
      now = model.now;
    if (ride && t?.key !== ride) {
      dialog.close();
      return;
    }
    const options = t
      ? t.list
          .filter((p) => !p.pass && !p.noExit && p.departure >= now)
          .map((p) => ({
            stop: routes[t.line].stops[p.i],
            arrival: p.arrival,
            predicted: p.arrivalPredicted,
          }))
      : [{ stop: model.stop, arrival: now }];
    if (!options.length) {
      dialog.close();
      return;
    }
    const key = options.map((o) => o.stop.id).join(',');
    const next = options.find((o) => o.stop.id === select.value) || options[0];
    if (optionsKey !== key) {
      optionsKey = key;
      select.replaceChildren(...options.map((o) => new Option(o.stop.name, o.stop.id)));
      select.value = next.stop.id;
    }
    $('interchange').hidden = !t;
    const changed =
      reset || choice?.stop.id !== next.stop.id || Math.abs((choice?.arrival || 0) - next.arrival) > minute;
    choice = next;
    if (changed) {
      board = null;
      list.scrollTop = 0;
      reload();
    } else if (!request && now - lastFetch >= 30000 && !document.hidden) reload();
    const version = [now - (now % 5000), model.version, next.stop.id].join('/');
    if (version !== last) {
      last = version;
      render();
    }
  }
  async function reload() {
    if (!choice) return;
    request?.abort();
    const task = (request = new AbortController());
    lastFetch = model.now;
    failed = false;
    render();
    try {
      const data = await fetchBoard(
        choice.stop.vgn,
        task.signal,
        Math.max(0, Math.floor((choice.arrival - model.now) / minute) - 1),
      );
      if (!task.signal.aborted) board = data;
    } catch {
      if (!task.signal.aborted) {
        failed = true;
        board = null;
      }
    } finally {
      if (task === request) {
        request = null;
        render();
      }
    }
  }
  function render() {
    if (!choice || !dialog.open) return;
    const now = model.now,
      start = Math.max(now, choice.arrival),
      walk = Number($('walk').value);
    if (board && Math.abs(board.stamp - now) > maxAge) {
      board = null;
      failed = true;
    }
    $('refreshConnections').disabled = !!request;
    $('connectionStamp').textContent = board ? 'VAG · Stand ' + time(board.stamp) : 'VAG · Anschlussmonitor';
    $('arrival').textContent = ride
      ? 'Ankunft ' + time(choice.arrival) + (choice.predicted ? ' · Prognose' : ' · Fahrplan')
      : choice.stop.name + ' · ab jetzt';
    const fragment = document.createDocumentFragment(),
      offset = list.scrollTop;
    const rows = [];
    for (const p of board?.rows || []) {
      const key = tripKey(p),
        linked = model.byKey.get(key);
      if (ride === key || p.Durchfahrt || p.Einsteigeverbot || p.AbfahrtszeitenAusblenden) continue;
      if ($('transport').value && p.Produkt !== $('transport').value) continue;
      const visit = linked?.list.find((s) => routes[linked.line].stops[s.i].vgn === choice.stop.vgn);
      if (visit?.noEntry || visit?.pass) continue;
      const out = p.FaelltAus || model.cancelled.has(key) || linked?.cancelled;
      const tm = timing(p, !out && p.Prognose);
      if (tm.time >= start && tm.time <= start + 30 * minute) rows.push({ p, tm, out });
    }
    for (const { p, tm, out } of rows.sort((a, b) => a.tm.time - b.tm.time)) {
      const buffer = (tm.time - start) / minute - walk;
      const state = out
        ? 'Fällt aus'
        : buffer < 0
          ? 'Zu kurz'
          : buffer < 1
            ? '< 1 Min. Puffer'
            : Math.floor(buffer) + ' Min. Puffer';
      const row = item(
        'div',
        'departure ' + (out ? 'out' : buffer < 0 ? 'late' : buffer < 2 ? 'warn' : 'ontime'),
      );
      const tag = item('span', 'lineBadge', p.Linienname);
      tag.style.background =
        Object.hasOwn(routes, p.Linienname) && routes[p.Linienname].product === p.Produkt
          ? color(p.Linienname)
          : { Bus: '#695099', SBahn: '#217555', RBahn: '#475b70' }[p.Produkt] || '#465365';
      const dest = item('div', 'dest'),
        times = item('div', 'times');
      const platform = p.HaltesteigText
        ? (['Tram', 'Bus'].includes(p.Produkt) ? ' · Steig ' : ' · Gleis ') + p.HaltesteigText
        : '';
      dest.append(
        item('strong', '', p.Richtungstext),
        item(
          'small',
          '',
          (names[p.Produkt] || p.Produkt) + platform + ' · ' + (tm.predicted ? 'Prognose' : 'Plan'),
        ),
      );
      times.append(item('strong', '', time(tm.time)), item('small', 'delta', state));
      row.append(tag, dest, times);
      fragment.append(row);
    }
    if (!rows.length)
      fragment.append(
        item(
          'p',
          'empty',
          failed
            ? 'Keine aktuellen Abfahrten verfügbar. Bitte erneut laden.'
            : !board
              ? 'Lade Anschlüsse …'
              : 'Keine passenden Abfahrten in den nächsten 30 Minuten.',
        ),
      );
    list.replaceChildren(fragment);
    list.scrollTop = offset;
  }
  return {
    update(data) {
      model = data;
      sync();
    },
  };
}
