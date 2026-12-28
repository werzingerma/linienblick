import {
  paths,
  restoreRoute,
  pathKey,
  deadline,
  hm,
  lineName,
  fetchCommute,
  evaluate,
  warning,
  minute,
} from '../../shared/commute.js';
import { maxAge } from '../../shared/train.js';
import { pushSettings } from './push.js';
import { renderWay } from './wayView.js';
const $ = (id) => document.getElementById(id);
const key = 'linienblick.way.v1';
const ids = ['there', 'back'];
const fields = {
  walk: 'wayWalk',
  fast: 'wayFast',
  last: 'wayLast',
  transfer: 'wayTransfer',
  goal: 'wayGoal',
  alarm: 'wayAlarm',
};
export function setupWay(routes, current, choose, color) {
  const dialog = $('way'),
    form = $('routeForm'),
    from = $('wayFrom'),
    to = $('wayTo'),
    path = $('wayPath');
  const stops = [
    ...new Map(Object.values(routes).flatMap((r) => r.stops.map((s) => [s.vgn, s.name]))).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1], 'de'));
  for (const node of [from, to]) node.replaceChildren(...stops.map(([vgn, name]) => new Option(name, vgn)));
  const profiles = {},
    state = { there: {}, back: {} };
  let active = 'there',
    notify = false,
    editing = false,
    shown = '',
    lastTab = '';
  const hydrate = (values) => restoreRoute(routes, values);
  try {
    const saved = JSON.parse(localStorage.getItem(key)) || {};
    for (const id of ids) if (saved[id]) profiles[id] = hydrate(saved[id]);
    if (ids.includes(saved.active)) active = saved.active;
    notify = !!saved.notify && window.Notification?.permission === 'granted';
  } catch {
    $('storageWarning').hidden = false;
  }
  const push = HOSTED ? pushSettings(profiles, open) : null;
  addEventListener('storage', (event) => {
    if (event.key === key && event.newValue === null) location.reload();
  });
  $('eraseWays').onclick = async () => {
    if (!confirm('Hinweg, Rückweg und alle zugehörigen Alarme auf diesem Gerät und dem Server löschen?')) return;
    const message = $('eraseStatus');
    dialog.inert = true;
    message.textContent = 'Daten werden gelöscht …';
    try {
      await push?.erase();
      localStorage.removeItem(key);
      for (const id of ids) {
        reset(id);
        delete profiles[id];
      }
      notify = false;
      location.reload();
    } catch {
      message.textContent = 'Löschung unvollständig. Bitte online erneut versuchen. Browserdaten vorerst behalten.';
    } finally {
      dialog.inert = false;
    }
  };
  function save() {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ ...profiles, active, notify }, (k, v) => (k === 'legs' ? undefined : v)),
      );
    } catch {
      $('storageWarning').hidden = false;
    }
  }
  function toggleOptions() {
    $('alarmHint').hidden = !Number($('wayAlarm').value);
    $('wayFast').max = $('wayWalk').value || 60;
  }
  $('wayAlarm').onchange = toggleOptions;
  $('wayWalk').oninput = () => {
    toggleOptions();
    if ($('wayWalk').value && Number($('wayFast').value) > Number($('wayWalk').value))
      $('wayFast').value = $('wayWalk').value;
  };
  function transferField() {
    const needed = path.value.includes('|');
    $('wayTransferLabel').hidden = !needed;
    $('wayTransfer').disabled = !needed;
  }
  function fillPaths(pref) {
    const options = paths(routes, Number(from.value), Number(to.value));
    path.replaceChildren(
      ...options.map((legs) => {
        const title =
          legs.map((l) => lineName(l.line)).join(' → ') +
          (legs.length === 1 ? ' · direkt' : ' · via ' + legs[0].to.name);
        return new Option(title, pathKey(legs));
      }),
    );
    if (options.some((l) => pathKey(l) === pref)) path.value = pref;
    $('pathHint').textContent = options.length
      ? 'U-Bahn und Tram mit bis zu einem Umstieg.'
      : from.value === to.value
        ? 'Bitte wähle zwei verschiedene Halte.'
        : 'Für diese Halte ist mehr als ein Umstieg nötig.';
    $('waySave').disabled = !options.length;
    transferField();
  }
  from.onchange = to.onchange = () => fillPaths();
  path.onchange = transferField;
  function edit() {
    editing = true;
    $('alarmShortcut').hidden = true;
    $('wayBody').scrollTop = 0;
    form.hidden = false;
    $('journey').hidden = true;
    $('wayRefresh').hidden = true;
    const cfg = profiles[active],
      opposite = profiles[ids.find((i) => i !== active)];
    const source = current().vgn;
    const def = {
      from: source,
      to: source === 510 ? 2164 : 510,
      walk: 5,
      fast: 3,
      transfer: 4,
      last: 0,
      goal: '',
      alarm: 0,
    };
    if (opposite) {
      const reversed = opposite.legs
        .slice()
        .reverse()
        .map((l) => ({ ...l, from: l.to, to: l.from }));
      Object.assign(def, {
        from: opposite.to,
        to: opposite.from,
        walk: opposite.last,
        fast: Math.max(0, opposite.last - 2),
        last: opposite.walk,
        transfer: opposite.transfer,
        path: pathKey(reversed),
      });
    }
    const route = cfg || def;
    from.value = route.from;
    to.value = route.to;
    fillPaths(route.path);
    for (const [name, id] of Object.entries(fields)) $(id).value = route[name];
    toggleOptions();
    $('wayCancel').hidden = $('wayDelete').hidden = !cfg;
  }
  function reset(id) {
    state[id].request?.abort();
    state[id] = {};
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const values = { from: Number(from.value), to: Number(to.value), path: path.value };
    for (const [name, id] of Object.entries(fields))
      values[name] = name === 'goal' ? $(id).value : Number($(id).value);
    const cfg = hydrate(values);
    if (!cfg) return;
    push?.remove(active);
    reset(active);
    profiles[active] = cfg;
    save();
    open(active);
  };
  $('wayEdit').onclick = edit;
  $('wayCancel').onclick = () => open(active);
  $('wayDelete').onclick = () => {
    if (!confirm('Diese gespeicherte Strecke löschen?')) return;
    push?.remove(active);
    reset(active);
    delete profiles[active];
    save();
    open(active);
  };
  function open(id) {
    active = id;
    editing = false;
    shown = '';
    save();
    if (!dialog.open) dialog.showModal();
    $('wayBody').scrollTop = 0;
    for (const tab of ids) $(tab).setAttribute('aria-pressed', String(tab === id));
    if (!profiles[id]) edit();
    else {
      form.hidden = true;
      $('journey').hidden = false;
      $('wayRefresh').hidden = false;
      const legs = profiles[id].legs;
      $('journeyName').textContent = legs[0].from.name + ' → ' + legs.at(-1).to.name;
      settings();
    }
    tick();
  }
  for (const id of ids)
    $(id).onclick = () => {
      if (id !== active) open(id);
    };
  $('wayExit').innerHTML = $('exitStation').innerHTML;
  $('wayRefresh').innerHTML = $('updateBoard').innerHTML;
  $('wayExit').onclick = () => dialog.close();
  $('wayRefresh').onclick = () => load(active);
  $('myWay').onclick = () => open(ids.find((id) => state[id].alert) || active);
  dialog.onclose = () => {
    editing = false;
    tick();
  };
  function settings() {
    const cfg = profiles[active];
    $('alarmShortcut').hidden = false;
    $('alarmShortcut').textContent = cfg.alarm ? 'Alarm · ' + cfg.alarm + ' Min.' : 'Alarm aus';
    $('alarmState').textContent = cfg.alarm ? 'Alarm ab ' + cfg.alarm + ' Min.' : 'Verspätungsalarm aus';
    $('toggleAlarm').textContent = cfg.alarm ? 'Ausschalten' : 'Einrichten';
    $('alarmDetails').textContent = cfg.alarm
      ? (cfg.goal
          ? 'Aktiv in den 90 Min. vor ' + cfg.goal + ' Uhr. '
          : 'Aktiv für die ausgewählte Strecke. ') +
        'Ausfälle und zu knappe Umstiege werden unabhängig vom Grenzwert gemeldet.' +
        (HOSTED ? '' : ' Die Karte muss geöffnet bleiben.')
      : '';
    if (push) return push.status(active);
    const supported = !!window.Notification && window.isSecureContext;
    $('notifyWay').hidden = !cfg.alarm || !supported || Notification.permission === 'denied';
    $('notifyWay').textContent = notify ? 'Systemmeldungen deaktivieren' : 'Systemmeldungen erlauben';
    $('notifyInfo').textContent = !cfg.alarm
      ? ''
      : notify
        ? 'Systemmeldungen aktiv. Der Browser kann Prüfungen im Hintergrund verzögern.'
        : !supported || Notification.permission === 'denied'
          ? 'Systemmeldungen sind gesperrt oder nicht verfügbar. Hinweise erscheinen in der Karte.'
          : 'Hinweise erscheinen in der Karte.';
  }
  $('alarmShortcut').onclick = () => {
    $('toggleAlarm').focus();
    $('alarmBox').scrollIntoView({ block: 'center' });
  };
  $('toggleAlarm').onclick = () => {
    const cfg = profiles[active];
    if (!cfg.alarm) {
      edit();
      $('wayAlarm').value = 3;
      toggleOptions();
      $('wayAlarm').focus();
      return;
    }
    push?.remove(active);
    cfg.alarm = 0;
    state[active].alert = null;
    state[active].sent = null;
    save();
    settings();
    tick();
  };
  if (!push)
    $('notifyWay').onclick = async () => {
      if (notify) notify = false;
      else
        try {
          notify = (await Notification.requestPermission()) === 'granted';
        } catch {
          notify = false;
        }
      save();
      if (profiles[active]) settings();
    };
  function alertFor(id, message) {
    const s = state[id];
    s.alert = message;
    if (!message || message.id === s.sent) return;
    s.sent = message.id;
    if (push || !notify || window.Notification?.permission !== 'granted') return;
    try {
      const n = new Notification('Linienblick · ' + $(id).textContent, {
        body: message.text,
        tag: 'way-' + id,
      });
      n.onclick = () => {
        window.focus();
        open(id);
        n.close();
      };
    } catch {
      notify = false;
      save();
      if (profiles[active]) settings();
      $('notifyInfo').textContent = 'Systemmeldung fehlgeschlagen. Hinweise bleiben in der Karte sichtbar.';
    }
  }

  function armed(id, now) {
    const cfg = profiles[id];
    return cfg?.alarm && (cfg.goal ? !!deadline(cfg.goal, now) : active === id);
  }
  async function load(id) {
    const s = state[id],
      cfg = profiles[id];
    if (s.request || !cfg) return;
    s.request = new AbortController();
    s.error = false;
    if (id === active) $('wayRefresh').disabled = true;
    try {
      const data = await fetchCommute(cfg, s.request.signal, Date.now());
      if (s !== state[id]) return;
      const now = Date.now();
      if (Math.abs(now - data.at) > maxAge) throw Error('Zeitabweichung');
      s.data = data;
      const decision = evaluate(cfg, data, now);
      const previous = s.previous?.a.dep > now - minute ? s.previous : null;
      alertFor(id, armed(id, now) ? warning(cfg, data, decision, previous) : null);
      s.previous = decision.choice;
    } catch {
      if (s !== state[id]) return;
      s.error = true;
      s.data = null;
      s.alert = null;
    } finally {
      if (s === state[id]) {
        s.request = null;
        s.loaded = Date.now();
        shown = '';
        tick();
      }
    }
  }
  function show(leg) {
    dialog.close();
    choose(leg.line, leg.from.i);
  }
  function tick() {
    const now = Date.now();
    for (const id of ids) {
      const cfg = profiles[id],
        s = state[id];
      if (!cfg) {
        $(id).classList.remove('warning');
        continue;
      }
      const watch = armed(id, now);
      if (!watch) s.alert = null;
      if (s.data && (Math.abs(now - s.data.at) > maxAge || s.data.limit !== deadline(cfg.goal, now))) {
        s.data = null;
        s.alert = null;
        s.loaded = 0;
      }
      const visible = active === id && (!document.hidden || dialog.open);
      if ((visible || watch) && (!s.loaded || now - s.loaded >= (watch ? 45000 : 65000))) load(id);
      $(id).classList.toggle('warning', !!s.alert);
    }
    const alertId = ids.find((id) => state[id].alert);
    const s = state[active],
      cfg = profiles[active];
    const decision = s.data ? evaluate(cfg, s.data, now) : null;
    const label = alertId
      ? '⚠ ' +
        (state[alertId].alert.id.startsWith('out')
          ? 'Ausfall'
          : state[alertId].alert.id.startsWith('miss')
            ? 'Umstieg'
            : state[alertId].alert.id.startsWith('early')
              ? 'Früher los'
              : 'Verspätung')
      : s.error
        ? 'Weg offline'
        : decision?.choice
          ? 'Los ' + hm(decision.choice.leave)
          : 'Mein Weg';
    if (label !== lastTab) {
      $('wayLabel').textContent = label;
      lastTab = label;
    }
    $('myWay').classList.toggle('warn', !!alertId);
    $('myWay').title = alertId ? state[alertId].alert.text : 'Mein Weg · Hin- und Rückweg planen';
    if (!dialog.open || editing || !cfg) return;
    $('wayRefresh').disabled = !!s.request;
    const warningBox = $('wayWarning');
    warningBox.hidden = !s.alert;
    if (warningBox.textContent !== (s.alert?.text || '')) warningBox.textContent = s.alert?.text || '';
    const box = $('wayResult');
    const renderKey = [s.loaded, s.error, Math.floor(now / 5000), decision?.choice?.a.key].join('/');
    if (shown === renderKey) return;
    shown = renderKey;
    if (!decision) {
      const msg = document.createElement('p');
      msg.className = 'empty';
      msg.textContent = s.error
        ? 'VAG-Daten fehlen. Keine verlässliche Empfehlung. Die Karte versucht es automatisch erneut.'
        : 'Prüfe Abfahrten und Ankunftszeiten …';
      box.replaceChildren(msg);
      return;
    }
    const focus = box.contains(document.activeElement)
      ? [...box.querySelectorAll('button')].indexOf(document.activeElement)
      : -1;
    renderWay(box, cfg, s.data, decision, now, show, color);
    if (focus >= 0) box.querySelectorAll('button')[focus]?.focus({ preventScroll: true });
  }
  addEventListener('online', () => {
    for (const id of ids) state[id].loaded = 0;
    tick();
  });
  document.addEventListener('visibilitychange', tick);
  setInterval(tick, 1000);
  tick();
}
