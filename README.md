<p align="center">
  <img src="frontend/public/icon-192.png" width="72" alt="">
</p>
<h1 align="center">Linienblick</h1>
<p align="center">
  <strong>U-Bahn und Tram in Nürnberg und Fürth auf einer interaktiven 3D-Karte</strong><br>
  Sieh nach, wann deine Bahn kommt und ob du den Anschluss noch schaffst.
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

Auf der Karte siehst du die **U1, U2 und U3** sowie die **Tramlinien 4, 5, 6, 7, 8, 10 und 11**. Die VAG liefert die voraussichtlichen Abfahrtszeiten. Daraus schätzt Linienblick, wo die Bahnen gerade sind. Fehlen aktuelle Angaben, rechnet die App mit dem Fahrplan.

## Funktionen

### Lohnt es sich, zur U1 zu rennen?

Du willst vom Fürther Rathaus zum Tiergarten. Die U1 um **19:02 Uhr** schaffst du nur, wenn du dich beeilst. Die nächste fährt zehn Minuten später.

Am Nürnberger Hauptbahnhof steigst du in beiden Fällen in dieselbe Tram 5 um. Die fährt erst um **19:42 Uhr**. Du kannst also in Ruhe zur U-Bahn gehen und bist trotzdem gegen **20 Uhr** am Ziel.

<p align="center">
  <a href="docs/screenshots/mein-weg.jpg"><img src="docs/screenshots/mein-weg.jpg" width="32%" alt="Mein Weg empfiehlt, um 19:07 Uhr loszugehen. Nach dem Umstieg bleiben acht Minuten Puffer."></a>
  <a href="docs/screenshots/mitfahrt.jpg"><img src="docs/screenshots/mitfahrt.jpg" width="32%" alt="Mitfahrt in der Tram 5 Richtung Tiergarten am Celtisplatz mit den nächsten beiden Halten"></a>
  <a href="docs/screenshots/anschluesse.jpg"><img src="docs/screenshots/anschluesse.jpg" width="32%" alt="Anschlussprüfung am Nürnberger Hauptbahnhof mit vier Minuten Umsteigezeit"></a>
  <br>
  <em>Mein Weg · Mitfahrt · Anschlüsse</em><br>Tippe auf ein Bild, um es zu vergrößern.
</p>

| Funktion | So geht’s |
| --- | --- |
| **Mein Weg** | Speichere deinen Hin- und Rückweg und gib an, wie lange du zu Fuß brauchst. Du siehst, ob sich schnelleres Gehen lohnt und wann du ankommst, wenn du 5, 10 oder 15 Minuten später losgehst. |
| **Alle Abfahrten** | Tippe eine Haltestelle an. Für die nächsten 30 Minuten siehst du, was von welchem Gleis oder Steig abfährt und wie viel Verspätung die Bahn hat. |
| **Hinweise und Bahnhof** | Unter **Hinweise** findest du zum Beispiel Baustellenmeldungen. Unter **Bahnhof** kannst du nachsehen, wo die Aufzüge sind. |
| **Mitfahrt** | Tippe eine Bahn auf der Karte oder unten im Linienverlauf an. Die Karte folgt der Bahn und zeigt dir, wann sie die nächsten Haltestellen erreicht. |
| **Anschlüsse** | Wähle aus, wo du umsteigst und wie lange du dafür brauchst. Dann siehst du, wie viele Minuten dir danach noch bleiben. Du kannst auch gezielt nach Bussen, S-Bahnen oder Regionalzügen suchen. |
| **[Verspätungsalarm](#persönliche-alarme-einrichten)** | Lass dich benachrichtigen, wenn deine Bahn ausfällt, du den Anschluss voraussichtlich verpasst oder später ankommst. |

Unter **Mein Weg** legst du die Strecke selbst fest. Du kannst direkt fahren oder einmal an derselben Haltestelle umsteigen. Die App vergleicht die Fahrten auf dieser Strecke. Sie sucht keine anderen Routen und braucht keinen Zugriff auf deinen Standort.

Linienblick ist ein unabhängiges Projekt. Die Screenshots stammen von verschiedenen Fahrten.

[Fahrtdaten und Kartenlizenzen](frontend/README.md#daten-und-grenzen) · [VAG Nürnberg](https://opendata.vag.de/dataset/api-echtzeitauskunft) · © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright) · [Bayerische Vermessungsverwaltung](https://www.geodaten.bayern.de/)

## Lokal mit Docker Compose starten

Du brauchst Docker mit Compose v2 und Linux-Containern. Unter Windows reicht Docker Desktop im Linux-Modus. Hast du das Projekt schon auf deinem Rechner, öffne den Ordner mit der [compose.yaml](compose.yaml) und überspringe die ersten beiden Befehle.

```sh
git clone https://github.com/werzingerma/linienblick.git
cd linienblick
docker compose up -d --build --wait
docker compose ps
```

Öffne **[localhost:8080](http://localhost:8080)** in einem Browser mit WebGL 2.

Node.js und PostgreSQL laufen in den Containern. Eine `.env` brauchst du dafür nicht. Beim ersten Start legt Linienblick das Datenbankpasswort und die Schlüssel für Web Push an. Dass sich `init-key` danach beendet, ist normal.

Der Server muss die VAG und für Benachrichtigungen auch den Push-Dienst des Browsers erreichen können.

| Aufgabe | Befehl |
| --- | --- |
| Logs ansehen | `docker compose logs -f api worker` |
| Stoppen und Daten behalten | `docker compose down` |
| Nach einer Änderung neu bauen | `docker compose up -d --build --wait` |
| Andere Ports einstellen | [.env.example](.env.example) als `.env` kopieren, Ports ändern und erneut starten |

## Persönliche Alarme einrichten

1. Öffne **Mein Weg**. Wähle Start, Ziel und bei Bedarf den Umstieg. Trag deine Gehzeiten ein.
2. Stell unter **Verspätungsalarm** ein, ab wie vielen Minuten Verspätung du Bescheid bekommen möchtest. Speichere die Strecke.
3. Soll der Alarm auch bei geschlossener Karte funktionieren? Tippe oben auf den Alarm, wähle **Hintergrund-Push aktivieren** und erlaube die Benachrichtigungen im Browser. Für den Rückweg kannst du das getrennt einstellen.

**Mit Zielzeit** prüft Linienblick deine Verbindung jeden Tag in den 90 Minuten davor. Willst du um 8 Uhr ankommen, läuft der Alarm also von 6:30 bis 8 Uhr Ortszeit. **Ohne Zielzeit** läuft der Alarm im Hintergrund einmalig für 90 Minuten.

Der Rechner mit Docker muss eingeschaltet bleiben. Je nach Netz, Browser und Betriebssystem können Nachrichten verspätet eintreffen. Nach zwei Minuten verfällt eine noch nicht zugestellte Nachricht. Tippst du auf eine Meldung, öffnet sich die passende Strecke.

Tippe auf **Hintergrund-Push ausschalten**, um die Nachrichten abzubestellen. Das passiert auch automatisch, wenn du den Alarm ausschaltest oder die Strecke löschst. Änderst du die Strecke, musst du die Benachrichtigungen danach wieder einschalten.

## Architektur

![Der Browser fragt über Caddy und die Fastify-API Fahrtdaten bei der VAG ab. Der Worker prüft die in PostgreSQL gespeicherten Abos und verschickt Alarme über den Push-Dienst an den Service Worker.](docs/architektur.svg)

### Woher kommen die Abfahrtszeiten?

[Caddy](Caddyfile) liefert die [Karte](frontend/) aus und leitet Anfragen unter `/api/` an die [Fastify-API](backend/) weiter. Die API erlaubt nur die Abfragen zu Fahrten und Haltestellen, die Linienblick braucht.

Schauen mehrere Leute gleichzeitig auf dieselbe Abfahrtstafel, fragt die API nur einmal bei der VAG nach. Die Antwort von VAG PULS kann sie bis zu 20 Sekunden lang wiederverwenden.

### Wie kommt der Alarm aufs Handy?

Der [Worker](worker/) läuft auf dem Server weiter, wenn du die Karte schließt. Er holt etwa alle 45 Sekunden die aktuellen Fahrzeiten über die API. Ob du deinen Anschluss schaffst, [berechnet er genauso wie die App](shared/commute.js).

Bei einem Alarm schickt er eine verschlüsselte Nachricht an den Push-Dienst des Browsers. Der [Service Worker](frontend/public/sw.js) zeigt sie auf dem Handy an.

Die [Daten für den Versand](backend/subscriptions.ts) liegen in PostgreSQL. Dort steht auch, welche Fahrt der Worker zuletzt empfohlen und welche Warnung er bereits verschickt hat. So bekommst du dieselbe Nachricht nur einmal. Ist die Push-Adresse ungültig (HTTP 404 oder 410), löscht der Worker den Eintrag.

Öffnest du die [HTML-Datei](frontend/README.md) direkt, fragt der Browser die VAG selbst ab. Dann funktionieren Alarme nur bei geöffneter Karte.

## Smartphone und HTTPS

Über `localhost` erreichst du die Karte nur auf dem Rechner, auf dem Docker läuft. Für Benachrichtigungen auf dem Handy brauchst du eine HTTPS-Adresse mit gültigem Zertifikat. Das gilt auch im eigenen WLAN.

Auf dem iPhone brauchst du mindestens iOS 16.4. [Füge die Seite zum Home-Bildschirm hinzu](https://webkit.org/blog/13878/), öffne sie über das neue Symbol und erlaube die Benachrichtigungen.

<details>
<summary><strong>Eigene Domain und HTTPS mit Caddy einrichten</strong></summary>

Lass den DNS-Eintrag deiner Domain auf den Server zeigen. Sind die Ports 80 und 443 erreichbar, kümmert sich Caddy um das Zertifikat.

Übernimm die folgenden Zeilen in deine `.env` und ersetze die Beispieldomain und die E-Mail-Adresse. Bei `VAPID_SUBJECT` kannst du auch eine Kontaktseite angeben.

```dotenv
SITE_ADDRESS=linienblick.example.org
BIND_ADDRESS=0.0.0.0
HTTP_PORT=80
HTTPS_PORT=443
VAPID_SUBJECT=mailto:betrieb@example.org
```

Starte die Container mit `docker compose up -d --build --wait` neu.

**Damit ist die Karte öffentlich erreichbar.** Für private Tests kannst du die Standardeinstellungen für `localhost` beibehalten oder den Zugriff über einen vorgeschalteten HTTPS-Proxy einschränken. Von außen erreichst du die API über Caddy. Die Datenbank ist nur im Docker-Netz erreichbar.

</details>

## Daten und Betrieb

### Was speichert Linienblick?

Die Strecken aus **Mein Weg** speichert dein Browser auf dem Gerät, auf dem du sie eingerichtet hast. Für die aktuellen Fahrzeiten fragt die App beim Server nach. Dabei übermittelt sie unter anderem Haltestellen, Fahrtnummern und den Zeitraum.

Erst mit **Hintergrund-Push** speichert der Server die Strecke selbst. So kann er auch bei geschlossener Karte prüfen, ob du rechtzeitig ankommst. Nutzt du die Funktion nur für den Weg zur Arbeit, speichert er den Hinweg mit deinen Gehzeiten, deiner Zielzeit und den Alarmeinstellungen. Der Rückweg bleibt auf deinem Gerät.

Bevor du deine Browserdaten löschst, schalte die Benachrichtigungen unter **Mein Weg** aus. Solange dort „Abgleich ausstehend“ steht, kann der Server noch Nachrichten schicken.

<details>
<summary><strong>Welche Gerätedaten braucht der Server?</strong></summary>

Für den Versand speichert der Server die Push-Adresse und die zugehörigen Schlüssel. Am Hash eines zufällig erzeugten Geräteschlüssels erkennt er das Gerät wieder. Der Geräteschlüssel selbst bleibt im Browser.

Je nach Einstellung deines Handys können die Meldungen auch auf dem Sperrbildschirm erscheinen.

</details>

<details>
<summary><strong>Datensicherung und Schlüssel</strong></summary>

Sichere `pg-data` und `db-key` immer zusammen. In der Datenbank liegt auch der private Schlüssel für Web Push (VAPID). Bewahre die Sicherung deshalb geschützt auf. Gehen die Schlüssel verloren, musst du die Benachrichtigungen auf jedem Gerät neu einrichten.

Zum Beenden reicht `docker compose down`. **Mit `docker compose down -v` löschst du auch die Projektdaten.**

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

Die Browsertests laufen in Chrome. Falls die Tests Chrome nicht finden, gib den Pfad über `CHROME_PATH` an.

Für den Push-Test brauchst du auch die Pakete aus dem Hauptverzeichnis. Wenn du die Befehle oben schon ausgeführt hast, kannst du in PowerShell direkt im Ordner `frontend` weitermachen.

```powershell
$env:HOSTED = "1"
npm.cmd run build
node build/push.check.cjs
Remove-Item Env:HOSTED
```

GitHub Actions startet die Container unter Linux und prüft, ob Webserver und API antworten. Die Tests verwenden Beispieldaten für Fahrten und Geräte. Sie prüfen, wann ein Alarm ausgelöst wird, was der Server speichert und ob er die Nachricht verschlüsselt. Echte Geräte bekommen keine Nachrichten.

</details>
