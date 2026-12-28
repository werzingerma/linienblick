import { hm } from '../../shared/commute.js';

const storage = 'linienblick.push.v1';
export function pushSettings(profiles, open) {
  const button = document.getElementById('notifyWay'),
    info = document.getElementById('notifyInfo');
  let selected,
    token,
    active = {},
    busy = false,
    again = false,
    error = '',
    pending = false;
  document.getElementById('pushPrivacy').hidden = false;
  const supported =
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;
  const ready = supported
    ? navigator.serviceWorker
        .register('/sw.js')
        .then(() => navigator.serviceWorker.ready)
        .catch(() => null)
    : null;
  try {
    const saved = JSON.parse(localStorage.getItem(storage)) || {};
    token = saved.token;
    active = saved.active || {};
    pending = saved.pending || false;
  } catch {}
  function persist() {
    localStorage.setItem(storage, JSON.stringify({ token, active, pending }));
  }
  function status(id) {
    selected = id;
    const cfg = profiles[id],
      on = !!active[id];
    button.hidden = !cfg?.alarm || (!on && !supported);
    button.disabled = busy;
    button.textContent = busy
      ? 'Synchronisiere …'
      : on
        ? 'Hintergrund-Push ausschalten'
        : 'Hintergrund-Push aktivieren';
    info.textContent =
      error ||
      (pending
        ? 'Abgleich ausstehend. Bis zur Bestätigung kann der bisherige Alarm noch aktiv sein.'
        : !cfg?.alarm
          ? ''
          : !supported
            ? 'Web Push braucht HTTPS oder localhost. Auf dem iPhone die Web-App zum Home-Bildschirm hinzufügen und dort öffnen.'
            : on
              ? 'Push auch bei geschlossener Karte. ' +
                (cfg.goal ? 'Täglich vor der Zielzeit.' : 'Aktiv bis ' + hm(active[id]) + ' Uhr.') +
                ' Der Push-Dienst kann Meldungen verzögert zustellen.'
              : 'Optional auch bei geschlossener Karte. ' +
                (cfg.goal
                  ? 'Täglich in den 90 Minuten vor der Zielzeit.'
                  : 'Einmalig für die nächsten 90 Minuten.') +
                ' Der Server speichert Strecke, Zeiten, Alarmstatus und Push-Abo. Löschung nach 90 Tagen ohne Abgleich. Details unter „Datenschutz und Löschen“.');
  }
  async function request(method, body) {
    const res = await fetch('/api/push/device', {
      method,
      headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw Error('sync');
  }
  async function sync(enable) {
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    error = '';
    status(selected);
    try {
      if (enable) {
        if (!token)
          token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
            b.toString(16).padStart(2, '0'),
          ).join('');
        persist();
        if ((await Notification.requestPermission()) !== 'granted') throw Error('permission');
      }
      for (const [id, value] of Object.entries(active)) {
        if (!profiles[id]?.alarm || (value !== true && value <= Date.now())) delete active[id];
      }
      if (enable && profiles[enable]?.alarm)
        active[enable] = profiles[enable].goal ? true : Date.now() + 90 * 60000;
      if (!token) return;
      pending = true;
      persist();
      if (!Object.keys(active).length) {
        await request('DELETE');
        const reg = await ready;
        const sub = await reg?.pushManager.getSubscription();
        if (sub) await sub.unsubscribe();
        token = undefined;
      } else {
        const reg = await ready;
        if (!reg || Notification.permission !== 'granted') {
          await request('DELETE');
          active = {};
          pending = false;
          persist();
          throw Error('permission');
        }
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          const key = await fetch('/api/push/key', { signal: AbortSignal.timeout(10000) }).then((r) =>
            r.json(),
          );
          const bytes = Uint8Array.from(atob(key.publicKey.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
            c.charCodeAt(0),
          );
          sub = await reg.pushManager.subscribe({ applicationServerKey: bytes, userVisibleOnly: true });
        }
        const routes = {};
        for (const [id, end] of Object.entries(active)) {
          const { legs, ...plain } = profiles[id];
          routes[id] = end === true ? plain : { ...plain, until: end };
        }
        if (Object.keys(routes).length)
          await request('PUT', { profiles: routes, subscription: sub.toJSON() });
        else await request('DELETE');
      }
      pending = false;
      persist();
    } catch (e) {
      error =
        e.message === 'permission'
          ? 'Push ist nicht freigegeben. Prüfe die Browserberechtigung.'
          : 'Push-Abgleich fehlgeschlagen. Prüfe Verbindung und Browsereinstellungen.';
      if (enable) {
        delete active[enable];
        pending = !!token;
        try {
          persist();
        } catch {}
      }
    } finally {
      busy = false;
      status(selected);
      if (again) {
        again = false;
        sync();
      }
    }
  }
  function remove(id) {
    if (!active[id]) return;
    delete active[id];
    pending = true;
    try {
      persist();
    } catch {}
    sync();
  }
  button.onclick = () => (active[selected] ? remove(selected) : sync(selected));
  function launch(id) {
    if (['there', 'back'].includes(id) && profiles[id]) open(id);
  }
  navigator.serviceWorker?.addEventListener('message', (e) => {
    if (e.data?.type === 'way') launch(e.data.dir);
  });
  const requested = new URL(location.href).searchParams.get('way');
  if (requested) setTimeout(() => launch(requested), 0);
  if (pending || Object.keys(active).length) sync();
  addEventListener('online', () => {
    if (pending) sync();
  });
  setInterval(() => {
    if (pending || Object.values(active).some((x) => x !== true && x <= Date.now())) sync();
  }, 60000);
  async function erase() {
    if (busy) throw Error('sync');
    busy = true;
    try {
      if (token) await request('DELETE');
      const registration = await ready;
      const sub = await registration?.pushManager.getSubscription();
      if (sub && !(await sub.unsubscribe())) throw Error('unsubscribe');
      active = {};
      pending = false;
      token = undefined;
      localStorage.removeItem(storage);
    } finally {
      busy = false;
      again = false;
    }
  }
  return { remove, status, erase };
}
