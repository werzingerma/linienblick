import { hm, stamp, lineName, minute } from '../../shared/commute.js';
function el(tag, css, label) {
  const node = document.createElement(tag);
  node.className = css;
  if (label !== undefined) node.textContent = label;
  return node;
}
const duration = (ms) => (ms < minute ? '< 1 Min.' : Math.floor(ms / minute) + ' Min.');
const arrival = (t) => hm(Math.ceil(t / minute) * minute);
function pace({ sprint, normal }, cfg) {
  if (cfg.fast >= cfg.walk)
    return 'Für den Vergleich unter „Ändern“ eine kürzere Gehzeit für zügiges Gehen angeben.';
  const intro = 'Mit ' + cfg.fast + ' statt ' + cfg.walk + ' Min. Fußweg ';
  if (!sprint) {
    if (!normal) return 'Für den Vergleich fehlen erreichbare Fahrten.';
    return (
      'Normal gehen reicht. Auch mit ' +
      cfg.fast +
      ' statt ' +
      cfg.walk +
      ' Min. Fußweg erreichst du keine frühere Ankunft.'
    );
  }
  const first = 'die Fahrt um ' + stamp(sprint.a.dep) + ' Uhr';
  if (!normal)
    return (
      intro +
      'erreichst du voraussichtlich ' +
      first +
      '. Ankunft ' +
      arrival(sprint.end) +
      ' Uhr. Für normales Tempo fehlt eine Vergleichsfahrt.'
    );
  if (sprint.end >= normal.end) {
    if (sprint.b && sprint.b.key === normal.b?.key)
      return (
        'Du kannst normal gehen. Die frühere Fahrt um ' +
        hm(sprint.a.dep) +
        ' Uhr bringt dich zum selben Anschluss um ' +
        hm(sprint.b.dep) +
        ' Uhr.'
      );
    return 'Du kannst normal gehen. Die frühere Fahrt bringt dich nicht schneller ans Ziel.';
  }
  return (
    intro +
    'erreichst du voraussichtlich ' +
    first +
    ' und kommst ' +
    duration(normal.end - sprint.end) +
    ' früher an (' +
    arrival(sprint.end) +
    ' Uhr).'
  );
}
export function renderWay(box, cfg, data, decision, now, show, color) {
  const { choice, rows, normal, limit } = decision;
  const fragment = document.createDocumentFragment();
  if (choice) {
    const remaining = choice.leave - now,
      late = limit && choice.end > limit;
    const summary = el('div', 'summaryWay' + (late || remaining < minute ? ' tight' : ''));
    const head = el('div', 'leaveTime');
    head.append(
      el('b', '', remaining < minute ? 'Jetzt los' : 'Los um ' + hm(choice.leave)),
      el('span', '', remaining < minute ? 'unter 1 Min.' : 'noch ' + duration(remaining)),
    );
    const target = limit ? ' · Ziel ' + hm(limit) + ' Uhr' + (late ? ' voraussichtlich zu spät' : '') : '';
    summary.append(head, el('p', '', 'Ankunft ca. ' + arrival(choice.end) + ' Uhr' + target));
    fragment.append(summary);
    [choice.a, choice.b].forEach((ride, i) => {
      if (!ride) return;
      const leg = cfg.legs[i];
      if (i)
        fragment.append(
          el(
            'p',
            'wayTransfer',
            'Ankunft ' +
              stamp(choice.a.arr) +
              ' in ' +
              leg.from.name +
              ' · ' +
              duration(ride.dep - choice.a.arr - cfg.transfer * minute) +
              ' Puffer nach ' +
              cfg.transfer +
              ' Min. Fußweg',
          ),
        );
      const button = el('button', 'wayLeg'),
        badge = el('span', 'lineBadge', ride.line);
      badge.style.background = color(ride.line);
      const detail = el('span', '');
      const track = ride.platform
        ? ' · ' + (leg.product === 'Tram' ? 'Steig ' : 'Gleis ') + ride.platform
        : '';
      detail.append(
        el('strong', '', leg.from.name + ' → ' + leg.to.name),
        el('small', '', 'Richtung ' + ride.target + track),
      );
      const timing = el('span', '');
      timing.append(
        el('time', '', stamp(ride.dep)),
        el('small', '', ride.predicted ? 'Prognose' : 'Fahrplan'),
      );
      button.append(badge, detail, timing);
      button.title = 'Abfahrt auf der Karte zeigen';
      button.onclick = () => show(leg);
      fragment.append(button);
    });
    fragment.append(
      el(
        'small',
        'desc',
        cfg.walk +
          ' Min. zum Einstieg · ' +
          cfg.last +
          ' Min. ab Zielhalt · Kein zusätzlicher Puffer beim Einstieg',
      ),
    );
  } else
    fragment.append(
      el(
        'p',
        'empty',
        'Keine erreichbare Verbindung im abgefragten Zeitraum. Prüfe Start, Ziel und Gehzeiten.',
      ),
    );
  if (cfg.goal && !limit)
    fragment.append(
      el(
        'small',
        'desc',
        'Zielzeit ' +
          cfg.goal +
          ' Uhr liegt außerhalb der nächsten 90 Minuten. Hier siehst du die nächste Fahrt.',
      ),
    );
  fragment.append(el('h3', '', 'Lohnt sich das Rennen?'), el('p', 'pace', pace(decision, cfg)));
  fragment.append(
    el('h3', '', 'Jetzt gehen oder noch bleiben?'),
    el('small', '', 'Früheste Ankunft bei normalem Tempo, inklusive Fußwegen'),
  );
  for (const { offset, trip } of rows) {
    const row = el('div', 'wayCompare'),
      diff = trip && normal ? trip.end - normal.end : 0;
    row.append(
      el('span', '', offset ? 'In ' + offset + ' Min.' : 'Jetzt'),
      el(
        'small',
        diff ? 'later' : 'same',
        !trip ? 'Keine Fahrt' : !offset ? '' : diff ? '+' + duration(diff) : 'Gleiche Ankunft',
      ),
      el('b', '', trip ? arrival(trip.end) : '–'),
    );
    fragment.append(row);
  }
  const planned = choice && (!choice.a.predicted || (choice.b && !choice.b.predicted));
  fragment.append(
    el(
      'small',
      'desc' + (data.partial ? ' error' : ''),
      'VAG · ' +
        stamp(data.at) +
        (data.partial ? ' · Unvollständige Fahrtdaten' : '') +
        (planned ? ' · Teils nur Fahrplanzeiten' : '') +
        ' · Zeiten in Nürnberg, ohne Gewähr.',
    ),
  );
  box.replaceChildren(fragment);
}
