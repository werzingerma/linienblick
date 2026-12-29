<p align="center">
  <img src="frontend/public/icon-192.png" width="72" alt="">
</p>
<h1 align="center">Linienblick</h1>
<p align="center">
  <strong>U-Bahn und Tram in Nürnberg und Fürth auf einer interaktiven 3D-Karte</strong><br>
  Abfahrtszeiten, Anschlüsse und Verspätungsalarme für den täglichen Weg.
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

Linienblick zeigt die **U1, U2 und U3** sowie die **Tramlinien 4, 5, 6, 7, 8, 10 und 11**. Die Karte schätzt die Position der Bahnen anhand der aktuellen Fahrzeiten der VAG. Fehlt eine Prognose, gilt die Fahrplanzeit.

## Funktionen

### Beispiel für einen Umstieg am Nürnberger Hauptbahnhof

Im Beispiel fährt die U1 ab Fürth Rathaus um **19:02 Uhr** und **19:12 Uhr**. In beiden Fällen geht es am Hauptbahnhof um **19:42 Uhr** mit der Tram 5 zum Tiergarten weiter. Mit der späteren U1 bleiben nach vier Minuten Fußweg noch acht Minuten bis zur Abfahrt der Tram.

<p align="center">
  <a href="docs/screenshots/mein-weg.jpg"><img src="docs/screenshots/mein-weg.jpg" width="32%" alt="Mein Weg empfiehlt, um 19:07 Uhr loszugehen. Nach dem Umstieg bleiben acht Minuten Puffer."></a>
  <a href="docs/screenshots/mitfahrt.jpg"><img src="docs/screenshots/mitfahrt.jpg" width="32%" alt="Mitfahrt in der Tram 5 Richtung Tiergarten am Celtisplatz mit den nächsten beiden Halten"></a>
  <a href="docs/screenshots/anschluesse.jpg"><img src="docs/screenshots/anschluesse.jpg" width="32%" alt="Anschlussprüfung am Nürnberger Hauptbahnhof mit vier Minuten Umsteigezeit"></a>
  <br>
  <em>Mein Weg · Mitfahrt · Anschlüsse</em>
</p>

| Funktion | Beschreibung |
| --- | --- |
| **Mein Weg** | Vergleicht normales und zügiges Gehen und zeigt, wie sich die Ankunft bei einem 5, 10 oder 15 Minuten späteren Start verschiebt. |
| **Alle Abfahrten** | Zeigt alle Abfahrten der nächsten 30 Minuten mit Gleis oder Steig, Fahrplanzeit und aktueller Prognose. |
| **Hinweise und Bahnhof** | Unter **Hinweise** stehen Meldungen zu Baustellen und Änderungen. **Bahnhof** zeigt die Ausstattung und die Standorte der Aufzüge. |
| **Mitfahrt** | Nach Auswahl einer Bahn auf der Karte oder im Linienverlauf folgt die Kamera der Fahrt. Die nächsten Halte erscheinen mit Ankunftszeiten. |
| **Anschlüsse** | Zeigt, wie viel Zeit nach dem Fußweg zum Anschluss bleibt. Filter für Bus, Tram, U-Bahn, S-Bahn und Regionalzug grenzen die Auswahl ein. |
| **[Verspätungsalarm](#persönliche-alarme-einrichten)** | Warnt vor Ausfällen, Verspätungen und Anschlüssen, die voraussichtlich nicht mehr zu schaffen sind. |

**Mein Weg** unterstützt Direktfahrten und Verbindungen mit einem Umstieg an derselben Haltestelle. Der Vergleich beschränkt sich auf die gespeicherte Strecke und kommt ohne Standortzugriff aus.

Linienblick ist ein unabhängiges Projekt. Die Screenshots stammen von verschiedenen Fahrten.

[Fahrtdaten und Kartenlizenzen](frontend/README.md#daten-und-grenzen) · [VAG Nürnberg](https://opendata.vag.de/dataset/api-echtzeitauskunft) · © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright) · [Bayerische Vermessungsverwaltung](https://www.geodaten.bayern.de/)

## Lokal mit Docker Compose starten

Voraussetzung ist Docker mit Compose v2 und Linux-Containern. Unter Windows genügt Docker Desktop im Linux-Modus. Ist das Projekt bereits lokal vorhanden, reichen die letzten beiden Befehle im Ordner der [compose.yaml](compose.yaml).

```sh
git clone https://github.com/werzingerma/linienblick.git
cd linienblick
docker compose up -d --build --wait
docker compose ps
```

Die Karte läuft unter **[localhost:8080](http://localhost:8080)** und benötigt einen Browser mit WebGL 2.

Node.js und PostgreSQL laufen in den Containern. Der lokale Start funktioniert ohne `.env`. Beim ersten Start erzeugt Linienblick das Datenbankpasswort und die Schlüssel für Web Push. Die Hilfscontainer `init-key` und `migrate` beenden sich nach der Einrichtung. Die bestehende Admin-Rolle `linienblick` richtet die Datenbank ein. API und Worker verwenden getrennte Rollen und Passwort-Volumes. Nur der Worker benötigt im laufenden Betrieb den privaten Push-Schlüssel. Bestehende Installationen behalten Daten und VAPID-Schlüssel.

Für aktuelle Fahrzeiten braucht der Server Zugang zur VAG, für Benachrichtigungen zum Push-Dienst des Browsers.

| Aufgabe | Befehl |
| --- | --- |
| Logs ansehen | `docker compose logs -f api worker` |
| Stoppen und Daten behalten | `docker compose down` |
| Nach einer Änderung neu bauen | `docker compose up -d --build --wait` |
| Andere Ports einstellen | [.env.example](.env.example) als `.env` kopieren, Ports ändern und erneut starten |

## Persönliche Alarme einrichten

1. Unter **Mein Weg** Start, Ziel, Gehzeiten und gegebenenfalls den Umstieg eintragen.
2. Unter **Verspätungsalarm** die gewünschte Grenze in Minuten wählen und die Strecke speichern.
3. Für Meldungen bei geschlossener Karte oben auf den Alarm tippen, **Hintergrund-Push aktivieren** wählen und Benachrichtigungen im Browser erlauben.

Hin- und Rückweg haben getrennte Alarme. Mit einer Zielzeit läuft die Prüfung täglich in den 90 Minuten davor, bei einer Ankunft um 8 Uhr also von 6:30 bis 8 Uhr Ortszeit. Ohne Zielzeit läuft der Hintergrundalarm einmalig für 90 Minuten.

Der Rechner mit Docker muss eingeschaltet bleiben. Je nach Netz, Browser und Betriebssystem können Meldungen verspätet eintreffen. Nach zwei Minuten verfallen noch nicht zugestellte Nachrichten. Ein Tipp auf eine Meldung öffnet die zugehörige Strecke.

**Hintergrund-Push ausschalten** beendet den Versand. Das geschieht auch beim Abschalten des Alarms sowie beim Löschen oder Ändern der Strecke. Nach einer Änderung lässt sich der Versand erneut aktivieren.

## Architektur

![Der Browser fragt über Caddy und die Fastify-API Fahrtdaten bei der VAG ab. Der Worker prüft die in PostgreSQL gespeicherten Abos und verschickt Alarme über den Push-Dienst an den Service Worker.](docs/architektur.svg)

### Fahrtdaten

[Caddy](Caddyfile) liefert die [Karte](frontend/) aus und leitet Anfragen unter `/api/` an die [Fastify-API](backend/) weiter. Die API erlaubt nur die benötigten Abfragen zu Fahrten und Haltestellen. Sie bündelt gleichzeitige Anfragen für dieselben Daten und speichert Antworten von VAG PULS bis zu 20 Sekunden zwischen.

### Benachrichtigungen

Der [Worker](worker/) prüft aktive Alarme etwa alle 45 Sekunden. Er ruft die Fahrzeiten über die API ab und verwendet für die [Berechnung der Anschlüsse](shared/commute.js) denselben Code wie die Karte.

Bei einem Alarm sendet der Worker eine verschlüsselte Nachricht an den Push-Dienst des Browsers. Der [Service Worker](frontend/public/sw.js) zeigt sie auf dem Gerät an.

PostgreSQL enthält die [Daten für den Versand](backend/subscriptions.ts), die letzte Fahrtempfehlung und die Kennung der letzten Warnung. Damit vermeidet der Worker doppelte Meldungen. Bei einer ungültigen Push-Adresse (HTTP 404 oder 410) löscht er den Eintrag.

Die [eigenständige HTML-Version](frontend/README.md) fragt die VAG direkt ab. Dort funktionieren Alarme nur bei geöffneter Karte.

## Smartphone und HTTPS

Die Adresse `localhost` funktioniert nur auf dem Rechner, auf dem Docker läuft. Für Benachrichtigungen auf dem Smartphone ist auch im eigenen WLAN eine HTTPS-Adresse mit gültigem Zertifikat erforderlich.

Auf dem iPhone setzt Web Push mindestens iOS 16.4 voraus. Die Seite zuerst [zum Home-Bildschirm hinzufügen](https://webkit.org/blog/13878/), über das neue Symbol öffnen und Benachrichtigungen erlauben.

<details>
<summary><strong>Eigene Domain und HTTPS mit Caddy einrichten</strong></summary>

Der DNS-Eintrag der Domain muss auf den Server zeigen. Sind die Ports 80 und 443 erreichbar, kümmert sich Caddy um das Zertifikat.

Beispiel für die `.env` mit Platzhaltern für Domain und E-Mail-Adresse. Als `VAPID_SUBJECT` ist auch eine Kontaktseite möglich.

```dotenv
SITE_ADDRESS=linienblick.example.org
BIND_ADDRESS=0.0.0.0
HTTP_PORT=80
HTTPS_PORT=443
VAPID_SUBJECT=mailto:betrieb@example.org
```

Die Änderungen übernimmt Docker mit `docker compose up -d --build --wait`.

**Diese Konfiguration macht die Karte öffentlich erreichbar.** Für private Tests eignet sich die Voreinstellung mit `localhost` oder ein vorgeschalteter HTTPS-Proxy mit Zugriffsbeschränkung. Externe API-Anfragen laufen über Caddy. Die Datenbank ist nur im Docker-Netz erreichbar.

</details>

## Daten und Betrieb

### Gespeicherte Daten

Der Browser speichert die unter **Mein Weg** angelegten Strecken lokal. Für Fahrplanabfragen erhält der Server unter anderem Haltestellen, Fahrtnummern und Zeiträume.

Bei aktivem **Hintergrund-Push** speichert der Server zusätzlich die jeweilige Strecke mit Gehzeiten, Zielzeit und Alarmeinstellungen. Hin- und Rückweg lassen sich dafür getrennt aktivieren.

Unter **Mein Weg → Datenschutz und Löschen** lassen sich beide Strecken und die zugehörigen Alarme dieses Browsers gemeinsam löschen. Der Server bestätigt die Abmeldung vor der lokalen Löschung. Bei einem Fehler bleiben die Daten für einen erneuten Versuch erhalten. Die Funktion erreicht keine anderen Browser oder vorhandenen Backups.

Der Worker entfernt einmalige Alarme nach Ablauf der 90 Minuten und inaktive Geräte samt Alarmstatus 90 Tage nach dem letzten erfolgreichen Abgleich. Ein erneuter Aufruf mit lokal aktivierten Alarmen kann das Gerät wieder anmelden. Der Zeitraum beginnt bei der ersten Migration für vorhandene Geräte neu.

<details>
<summary><strong>Gerätedaten für Web Push</strong></summary>

Für den Versand speichert der Server die Push-Adresse und die zugehörigen Schlüssel. Am Hash eines zufällig erzeugten Geräteschlüssels erkennt er das Gerät wieder. Der Geräteschlüssel selbst bleibt im Browser.

Je nach Geräteeinstellung können die Meldungen auch auf dem Sperrbildschirm erscheinen.

</details>

<details>
<summary><strong>Datensicherung und Schlüssel</strong></summary>

Bei laufender Datenbank erzeugt `docker compose run --rm --build --no-deps backup` eine verschlüsselte Sicherung im Ordner `backups/`. Der Hilfscontainer fragt im Terminal nach einer Passphrase. Alternativ lässt sich in `.env` ein öffentlicher [age](https://github.com/FiloSottile/age)-Empfänger als `AGE_RECIPIENT` hinterlegen. Dann entfällt die Abfrage. Der private Schlüssel gehört getrennt von den Backups an einen sicheren Ort.

Der Datenbankexport läuft direkt von `pg_dump` in die Verschlüsselung. Er enthält auch den privaten VAPID-Schlüssel und aktive Abos. Der Zielordner lässt sich mit `BACKUP_DIR` festlegen. Sicherungen außerhalb des Rechners geschützt aufbewahren und nach Ablauf der eigenen Aufbewahrungsfrist löschen. Nach einer Wiederherstellung können bereits abgemeldete Geräte im alten Datenbestand enthalten sein. Vor dem Start des Workers die Abos prüfen.

Für einen Wiederherstellungstest die Datei mit `age --decrypt` entschlüsseln und den Inhalt mit `pg_restore` in eine separate, leere PostgreSQL-Datenbank einspielen. Anschließend richtet `migrate` die Rollen und Rechte ein. Der Export enthält keine Rollenpasswörter. Bei einer Sicherung der Volumes statt eines Exports gehören `pg-data` und `db-key` zusammen.

**PostgreSQL aktualisieren.** Linienblick nutzt PostgreSQL 17 mit `pg-data` unter `/var/lib/postgresql/data`. Dependabot prüft weiter Updates innerhalb dieser Hauptversion. Ab PostgreSQL 18 verwendet das [offizielle Image](https://github.com/docker-library/docs/blob/master/postgres/README.md#pgdata) einen gemeinsamen Mount unter `/var/lib/postgresql` mit versionsabhängigem Datenpfad.

Für einen [Versionswechsel](https://www.postgresql.org/docs/current/upgrading.html) zuerst Schreibzugriffe und Worker anhalten und ein aktuelles Backup prüfen. Den neuen Stand in einem separaten Projekt mit neuem Volume und passendem Mount testen. Den Export in die leere Datenbank einspielen, danach `migrate` für Rollen und Rechte ausführen. Geräteanzahl und öffentlichen VAPID-Schlüssel mit dem Ausgangsstand vergleichen. Erst danach umschalten. Den alten Datenbestand für den Rückweg behalten. Ein Image-Wechsel allein migriert die Daten nicht.

Zum Beenden reicht `docker compose down`. **`docker compose down -v` löscht auch die Projektdaten.**

</details>

<details>
<summary><strong>Healthchecks und optionales Monitoring mit Uptime Kuma</strong></summary>

Der Webserver antwortet unter [`/healthz`](http://localhost:8080/healthz), die API unter [`/api/health`](http://localhost:8080/api/health). Den Zustand des Workers zeigt `docker compose ps`.

Das Standardprofil benötigt Uptime Kuma nicht. Das optionale Profil nutzt das Slim-Image für HTTP-Prüfungen ohne mitgelieferten Chromium-Browser. Es hat keinen direkten Zugang zum internen Datenbanknetz.

Der [Uptime-Kuma-Scan](https://github.com/werzingerma/linienblick/actions/workflows/monitoring.yml) prüft das festgelegte Image bei Änderungen an Compose oder am Scan, wöchentlich und auf manuellen Aufruf. Er verwendet dieselben Schwellenwerte wie der [App-Scan](.github/workflows/security.yml). Ein erfolgreicher App-Scan sagt nichts über Uptime Kuma aus.

**Vor dem Aktivieren den letzten Scan des eingesetzten Images prüfen.** Solange hohe oder kritische Befunde offen sind, das Profil ausgeschaltet lassen. Für Auslastungswarnungen genügt der integrierte Monitor. Eine bereits laufende Instanz lässt sich mit `docker compose --profile monitoring stop monitoring` separat stoppen. Die Daten bleiben erhalten.

1. Uptime Kuma mit `docker compose --profile monitoring up -d` starten.
2. Unter [localhost:3001](http://localhost:3001) das erste Administratorkonto einrichten.
3. Im Compose-Netz `http://web/healthz` und `http://api:3000/api/health` als HTTP-Ziele eintragen.

`docker compose --profile monitoring down` beendet alle Dienste einschließlich Uptime Kuma.

</details>

### Betriebsgrenzen und Warnungen

Jeder Dienst hat maximal einen CPU-Kern, 512 MiB RAM, 192 Prozesse und drei lokale Logdateien à 10 MB. Die API lässt standardmäßig 100 Push-Geräte zu. Die Grenze gilt nur für neue Anmeldungen. Pro API-Instanz sind höchstens 300 neue VAG-Abfragen innerhalb von 60 Sekunden und 16 parallele Abrufe vorgesehen. Cache-Treffer zählen nicht mit. Das sind eigene Grenzwerte, keine Zusage der VAG. In `.env` lassen sich `MAX_DEVICES` und `VAG_REQUESTS_PER_MINUTE` anpassen.

API und Worker melden hohe Prozesslast (90 % CPU oder 85 % RAM) alle 30 Sekunden bei einem Zustandswechsel im Log. Die API meldet auch 80 % Gerätebelegung und ausgeschöpfte Abruflimits. Der interne Endpunkt `http://api:3000/internal/capacity` liefert bei diesen beiden Warnungen HTTP 503. Docker-Statistiken für alle Container zeigt `docker compose stats`.

Für externe Warnungen die HTTPS-Adresse eines Webhooks in `secrets/alerts` ablegen und `docker compose -f compose.yaml -f compose.alerts.yaml up -d --build --wait` verwenden. Die Datei muss für den Node-Benutzer im Container lesbar sein. Der Empfänger erhält JSON mit einem Feld `text`, ohne Gerätedaten oder Strecken. Pro Dienst erfolgt höchstens ein Versandversuch in fünf Minuten. Ohne aktivierte Zusatzkonfiguration bleiben Warnungen lokal.

## Entwicklung und Tests

Voraussetzung für die lokale Entwicklung ist **Node.js 26**. Der [Compose-Test auf GitHub](.github/workflows/compose.yml) läuft bei jedem Push und Pull Request.

<details>
<summary><strong>Projekt bauen und Tests lokal ausführen</strong></summary>

Die folgenden Befehle laufen im Projektverzeichnis.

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

Die Browsertests laufen in Chrome. Bei Bedarf lässt sich der Pfad zur Programmdatei über `CHROME_PATH` angeben.

Der Push-Test setzt die Pakete aus dem Hauptverzeichnis voraus und läuft in PowerShell im Ordner `frontend`.

```powershell
$env:HOSTED = "1"
npm.cmd run build
node build/push.check.cjs
Remove-Item Env:HOSTED
```

GitHub Actions startet die Container unter Linux und prüft, ob Webserver und API antworten. Die Tests verwenden Beispieldaten für Fahrten und Geräte. Sie prüfen, wann ein Alarm ausgelöst wird, was der Server speichert und ob er die Nachricht verschlüsselt. Echte Geräte bekommen keine Nachrichten.

</details>
