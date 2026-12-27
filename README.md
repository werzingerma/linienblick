<p align="center">
  <img src="frontend/public/icon-192.png" width="72" alt="">
</p>
<h1 align="center">Linienblick</h1>
<p align="center">
  <strong>U-Bahn und Tram in Nürnberg und Fürth auf einer interaktiven 3D-Karte</strong><br>
  Wann musst du los? Wie viel Zeit bleibt zum Umsteigen? Und bringt es etwas, zur Bahn zu rennen?
</p>
<p align="center">
  <a href="#funktionen">Funktionen</a> ·
  <a href="#lokal-mit-docker-compose-starten">Schnellstart</a> ·
  <a href="#persönliche-alarme-einrichten">Alarme</a> ·
  <a href="#architektur">Architektur</a> ·
  <a href="#daten-und-betrieb">Betrieb</a> ·
  <a href="#entwicklung-und-tests">Entwicklung</a>
</p>

![Die U1 an der Lorenzkirche mit Abfahrten in beide Richtungen und den Linien U2 und U3 am Nürnberger Hauptbahnhof](docs/screenshots/lorenzkirche.jpg)

Linienblick zeigt die **U1, U2 und U3** sowie die **Tramlinien 4, 5, 6, 7, 8, 10 und 11**. Die Abfahrtsprognosen kommen von der VAG. Wo sich ein Fahrzeug zwischen zwei Halten befindet, schätzt die Karte anhand der Fahrzeiten. Fehlt eine Prognose, verwendet sie die Fahrplanzeit.

## Funktionen

### Lohnt sich der Sprint zur U1?

Von **Fürth Rathaus zum Tiergarten** geht es mit der U1 bis Nürnberg Hbf und weiter mit der Tram 5. Im Beispiel unten erreichst du mit beiden U1-Fahrten (**19:02 Uhr** und **19:12 Uhr**) dieselbe Tram um **19:42 Uhr**. Du kannst also bis **19:07 Uhr** bleiben, fünf Minuten zur U-Bahn gehen und kommst trotzdem gegen **20 Uhr** an.

<p align="center">
  <a href="docs/screenshots/mein-weg.jpg"><img src="docs/screenshots/mein-weg.jpg" width="32%" alt="Mein Weg empfiehlt, um 19:07 Uhr loszugehen. Nach dem Umstieg bleiben acht Minuten Puffer."></a>
  <a href="docs/screenshots/mitfahrt.jpg"><img src="docs/screenshots/mitfahrt.jpg" width="32%" alt="Mitfahrt in der Tram 5 Richtung Tiergarten am Celtisplatz mit den nächsten beiden Halten"></a>
  <a href="docs/screenshots/anschluesse.jpg"><img src="docs/screenshots/anschluesse.jpg" width="32%" alt="Anschlussprüfung am Nürnberger Hauptbahnhof mit vier Minuten Umsteigezeit"></a>
  <br>
  <em>Mein Weg · Mitfahrt · Anschlüsse</em> — Zum Vergrößern Bild antippen.
</p>

| Im Alltag | So geht’s |
| --- | --- |
| **Wann muss ich los?** | Speichere Hin- und Rückweg mit Gehzeiten und optionaler Zielzeit. **Mein Weg** vergleicht zwei Gehtempi und zeigt, was 5, 10 oder 15 Minuten späteres Losgehen ausmacht. |
| **Was fährt gleich?** | Tippe einen Halt an. **Alle Abfahrten** zeigt die nächsten 30 Minuten mit Gleis, Planzeit und Prognose. **Hinweise** listet Änderungen, **Bahnhof** zeigt Ausstattung und Aufzugsstandorte. |
| **Wo ist meine Bahn?** | Tippe ein Fahrzeug auf der Karte oder im Linienband an. Die **Mitfahrt** folgt der Bahn und zeigt die nächsten Halte mit Uhrzeiten. |
| **Schaffe ich den Anschluss?** | Wähle unter **Anschlüsse** einen kommenden Halt und deine Umsteigezeit. Der Puffer zeigt, wie viel Zeit nach dem Fußweg bleibt. Du kannst auch nach Bus, S-Bahn oder Regionalzug filtern. |
| **Was, wenn sich etwas ändert?** | Aktiviere den **Verspätungsalarm** für deinen Weg. Mit [Hintergrund-Push](#persönliche-alarme-einrichten) bekommst du auch bei geschlossener Karte Hinweise auf Ausfälle, verpasste Anschlüsse und spätere Ankünfte. |

**Mein Weg** vergleicht Fahrten auf deiner gespeicherten Strecke, direkt oder mit einem Umstieg an derselben Haltestelle. Alternative Routen und deinen GPS-Standort bezieht die Berechnung nicht ein.

Linienblick ist ein unabhängiges Projekt. Die Screenshots zeigen einzelne Fahrten zu unterschiedlichen Zeitpunkten.

[Fahrtdaten und Kartenlizenzen](frontend/README.md#daten-und-grenzen) · [VAG Nürnberg](https://opendata.vag.de/dataset/api-echtzeitauskunft) · © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright) · [Bayerische Vermessungsverwaltung](https://www.geodaten.bayern.de/)

## Lokal mit Docker Compose starten

Voraussetzung ist Docker mit Compose v2 und Linux-Containern. Unter Windows genügt beispielsweise ein laufendes Docker Desktop im Linux-Modus. Wenn du das Repository schon geklont hast, starte direkt im Verzeichnis der [compose.yaml](compose.yaml) mit dem dritten Befehl.

```sh
git clone https://github.com/werzingerma/linienblick.git
cd linienblick
docker compose up -d --build --wait
docker compose ps
```

Öffne **[Linienblick auf localhost:8080](http://localhost:8080)** in einem Browser mit WebGL 2.

Für den lokalen Start brauchst du weder eine `.env`-Datei noch eine lokale Installation von Node.js oder PostgreSQL. Beim ersten Start werden das Datenbankkennwort und die Web-Push-Schlüssel automatisch erzeugt. Der Hilfscontainer `init-key` beendet sich danach regulär. Die API benötigt Zugriff auf die VAG, der Worker auf den jeweiligen Push-Dienst.

| Aufgabe | Befehl |
| --- | --- |
| Logausgabe | `docker compose logs -f api worker` |
| Beenden, Daten behalten | `docker compose down` |
| Nach einer Änderung neu bauen | `docker compose up -d --build --wait` |
| Andere Ports einstellen | [.env.example](.env.example) als `.env` kopieren, Ports ändern und erneut starten |

## Persönliche Alarme einrichten

1. **Mein Weg** öffnen, Start, Ziel und bei Bedarf den Umstieg wählen. Gehzeiten eintragen, einen Grenzwert unter **Verspätungsalarm** wählen und speichern.
2. Auf den Alarm oben im Dialog tippen und **Hintergrund-Push aktivieren** wählen. Die Browserfreigabe bestätigen. Für die andere Richtung separat wiederholen.
3. Mit Zielzeit arbeitet der Server täglich in den 90 Minuten vor dieser Uhrzeit in Nürnberg. Ohne Zielzeit gilt die Freigabe einmalig für 90 Minuten. Ein Klick auf eine Meldung öffnet den passenden Weg.
4. Über **Hintergrund-Push ausschalten** abmelden. Beim Ändern der Strecke, Löschen oder Ausschalten des Alarms wird das bisherige Abo für diese Richtung ebenfalls entfernt. Nach einer Streckenänderung Push bei Bedarf wieder aktivieren.

Bei einem Ausfall, einem verpassten Anschluss oder einer relevanten Verschiebung der Ankunft kann er auch bei geschlossener Karte benachrichtigen. Die Zustellung hängt von Netz, Browser und Betriebssystem ab. Nachrichten verfallen nach zwei Minuten. Das Gerät mit den Containern muss laufen. Ohne Push-Freigabe bleiben die Alarme in der geöffneten Karte verfügbar.

## Architektur

![Der Browser fragt über Caddy und die Fastify-API Fahrtdaten bei der VAG ab. Der Worker prüft die in PostgreSQL gespeicherten Abos und verschickt Alarme über den Push-Dienst an den Service Worker.](docs/architektur.svg)

- **Fahrtdaten abrufen.** [Caddy](Caddyfile) liefert die [3D-Karte](frontend/) aus und leitet Anfragen unter `/api/` an die [Fastify-API](backend/) weiter. Die API lässt nur die benötigten Fahrten- und Haltestellenabfragen zu. Sie bündelt identische Anfragen an VAG PULS und speichert Antworten bis zu 20 Sekunden zwischen.
- **Abos verwalten.** Wenn du Hintergrund-Push aktivierst, speichert die [API](backend/subscriptions.ts) das Abo für die gewählte Richtung in PostgreSQL. Der [Worker](worker/) hält dort den letzten Prüfstand fest, damit er dieselbe Warnung nicht wiederholt. Ungültige Abos entfernt er bei HTTP 404 oder 410.
- **Alarme senden.** Der Worker fragt etwa alle 45 Sekunden die aktuellen Fahrtdaten über die interne API ab. Er nutzt [dieselbe Berechnung](shared/commute.js) wie der Browser. Bei einer relevanten Änderung sendet er eine verschlüsselte Nachricht über den Push-Dienst des Browsers. Der [Service Worker](frontend/public/sw.js) zeigt sie auf dem Gerät an.

Die [eigenständige HTML-Version](frontend/README.md) ruft die VAG direkt auf. Dort funktionieren Alarme nur bei geöffneter Karte.

## Smartphone und HTTPS

`localhost` ist nur auf dem Rechner mit dem laufenden Stack direkt erreichbar. Für Push auf anderen Geräten braucht die Web-App eine erreichbare HTTPS-Adresse mit gültigem Zertifikat. Die HTTP-Adresse im Heimnetz genügt dafür nicht. Auf iPhones ab iOS 16.4 die Seite zuerst [zum Home-Bildschirm hinzufügen](https://webkit.org/blog/13878/), darüber starten und dann die Freigabe erteilen.

<details>
<summary><strong>Eigene Domain und HTTPS mit Caddy einrichten</strong></summary>

Für einen Server mit eigener Domain den DNS-Eintrag setzen und folgende Werte in der lokalen `.env` anpassen. Caddy übernimmt TLS, wenn Port 80 und 443 erreichbar sind. Als VAPID-Kontakt eine gültige Kontakt-URL oder eine E-Mail-Adresse mit `mailto:` verwenden.

```dotenv
SITE_ADDRESS=linienblick.example.org
BIND_ADDRESS=0.0.0.0
HTTP_PORT=80
HTTPS_PORT=443
VAPID_SUBJECT=mailto:betrieb@example.org
```

Die Beispielwerte sind Platzhalter. Danach den Stack mit dem Startbefehl neu erstellen. Diese Konfiguration macht die Karte öffentlich zugänglich. Für private Tests die lokale Bindung belassen oder den Zugriff am vorgeschalteten HTTPS-Proxy beschränken. API und Datenbank haben keine veröffentlichten Host-Ports.

</details>

## Daten und Betrieb

**Ohne Push** bleiben deine Wege im Browser. Für Fahrtdaten sendet die App unter anderem Haltestellenkennungen, Zeitfenster und Fahrtnummern an die API.

**Mit Hintergrund-Push** speichert PostgreSQL zusätzlich das Geräteabo, einen Hash des zufälligen Geräteschlüssels, die aktivierten Strecken, Gehzeiten, Alarmeinstellungen und den letzten Prüfstand. Meldungen können auf dem Sperrbildschirm erscheinen.

Deaktiviere das Abo online, bevor du deine Browserdaten löschst. Schlägt der Abgleich fehl, kann die bisherige Servereinstellung aktiv bleiben, bis der Abgleich wieder gelingt.

<details>
<summary><strong>Datensicherung und Schlüssel</strong></summary>

Sichere die Volumes `pg-data` und `db-key` gemeinsam und schütze die Sicherung vor fremdem Zugriff. Die Datenbank enthält auch den privaten VAPID-Schlüssel. Gehen die VAPID-Schlüssel verloren, müssen sich die Geräte erneut registrieren.

**Achtung** – `docker compose down -v` löscht die Projektdaten. Nutze zum normalen Beenden `docker compose down`.

</details>

<details>
<summary><strong>Healthchecks und optionales Monitoring mit Uptime Kuma</strong></summary>

Der Webserver antwortet unter [`/healthz`](http://localhost:8080/healthz), die API unter [`/api/health`](http://localhost:8080/api/health). Den Zustand des Workers zeigt `docker compose ps`.

1. Starte Uptime Kuma mit `docker compose --profile monitoring up -d`.
2. Richte auf [localhost:3001](http://localhost:3001) das erste Administratorkonto ein.
3. Verwende im Compose-Netz `http://web/healthz` und `http://api:3000/api/health` als HTTP-Ziele.

Mit `docker compose --profile monitoring down` beendest du den gesamten Stack einschließlich Monitoring.

</details>

## Entwicklung und Tests

Für die lokale Entwicklung brauchst du Node.js 24. Der [Compose-Test auf GitHub](.github/workflows/compose.yml) läuft bei jedem Push und Pull Request.

<details>
<summary><strong>Projekt bauen und Tests lokal ausführen</strong></summary>

Starte im Projektverzeichnis.

```sh
npm ci
npm run check
npm test
cd frontend
npm ci
npm run build
node build/train.test.cjs
node build/commute.test.cjs
```

Die Browserprüfungen im Frontend setzen Chrome voraus. Den Pfad bei Bedarf über `CHROME_PATH` setzen. Der Push-Test benötigt zusätzlich die installierten Abhängigkeiten aus dem Hauptverzeichnis und einen Build mit `HOSTED=1`. Führe dazu im Frontend-Verzeichnis diese PowerShell-Befehle aus.

```powershell
$env:HOSTED = "1"
npm.cmd run build
node build/push.check.cjs
Remove-Item Env:HOSTED
```

GitHub Actions baut den Compose-Stack auf Linux, prüft die HTTP-Endpunkte, legt Testabos an und prüft mit synthetischen VAG-Daten die Alarmberechnung, Speicherung und Erstellung verschlüsselter Push-Nachrichten. Die Tests versenden keine Meldungen an echte Geräte.

</details>
