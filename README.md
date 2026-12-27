# Linienblick

Eine interaktive 3D-Karte für U-Bahn und Straßenbahn in Nürnberg und Fürth. Die Karte verbindet aktuelle VAG-Abfahrten mit persönlichen Gehzeiten und Umstiegen. Die Positionen zwischen Haltestellen sind geschätzt. Linienblick ist ein unabhängiges Projekt.

## Lokal mit Docker Compose starten

Voraussetzung ist Docker mit Compose v2 und Linux-Containern. Unter Windows genügt beispielsweise ein laufendes Docker Desktop im Linux-Modus. Führe die Befehle im Verzeichnis der [compose.yaml](compose.yaml) aus.

```sh
git clone https://github.com/werzingerma/linienblick.git
cd linienblick
docker compose up -d --build --wait
docker compose ps
```

[Linienblick auf localhost:8080 öffnen](http://localhost:8080). Für den lokalen Start sind weder eine .env-Datei noch lokal installiertes Node.js oder PostgreSQL nötig. Beim ersten Start werden das Datenbankkennwort und die Web-Push-Schlüssel automatisch erzeugt. Der Hilfscontainer `init-key` beendet sich danach regulär. Die API benötigt Zugriff auf die VAG, der Worker auf den jeweiligen Push-Dienst.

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

Der Worker prüft ungefähr alle 45 Sekunden. Bei einem Ausfall, einem verpassten Anschluss oder einer relevanten Verschiebung der Ankunft kann er auch bei geschlossener Karte benachrichtigen. Die Zustellung hängt von Netz, Browser und Betriebssystem ab. Nachrichten verfallen nach zwei Minuten. Das Gerät mit den Containern muss laufen. Ohne Push-Freigabe bleiben die Alarme in der geöffneten Karte verfügbar.

## Smartphone und HTTPS

`localhost` ist nur auf dem Rechner mit dem laufenden Stack direkt erreichbar. Für Push auf anderen Geräten braucht die Web-App eine erreichbare HTTPS-Adresse mit gültigem Zertifikat. Die HTTP-Adresse im Heimnetz genügt dafür nicht. Auf iPhones ab iOS 16.4 die Seite zuerst [zum Home-Bildschirm hinzufügen](https://webkit.org/blog/13878/), darüber starten und dann die Freigabe erteilen.

Für einen Server mit eigener Domain den DNS-Eintrag setzen und folgende Werte in der lokalen `.env` anpassen. Caddy übernimmt TLS, wenn Port 80 und 443 erreichbar sind. Als VAPID-Kontakt eine gültige Kontakt-URL oder eine E-Mail-Adresse mit `mailto:` verwenden.

```dotenv
SITE_ADDRESS=linienblick.example.org
BIND_ADDRESS=0.0.0.0
HTTP_PORT=80
HTTPS_PORT=443
VAPID_SUBJECT=mailto:betrieb@example.org
```

Die Beispielwerte sind Platzhalter. Danach den Stack mit dem Startbefehl neu erstellen. Diese Konfiguration macht die Karte öffentlich zugänglich. Für private Tests die lokale Bindung belassen oder den Zugriff am vorgeschalteten HTTPS-Proxy beschränken. API und Datenbank haben keine veröffentlichten Host-Ports.

## Daten und Betrieb

- **Karte** unter `frontend/` mit Three.js, Manifest und Service Worker. [Bedienung, Datenquellen und Lizenzen](frontend/README.md). Die separat erstellbare HTML-Datei nutzt ausschließlich lokale Alarme.
- **API** unter `backend/` mit Fastify und TypeScript. Sie bündelt parallele VAG-Anfragen und hält Antworten bis zu 20 Sekunden im Speicher. Die API erlaubt nur die benötigten Haltestellen- und Fahrtenabfragen. Serverzustand unter `/api/health`, Webserver unter `/healthz`.
- **Alarme** unter `worker/` nutzen dieselbe Logik wie der Browser unter `shared/`. PostgreSQL speichert den letzten Prüfstand, um Wiederholungen zu vermeiden. Ungültige Abos mit HTTP 404 oder 410 werden entfernt.
- **Privatsphäre**. Ohne Push bleiben Profile im Browser. Fahrtdatenabfragen enthalten Haltestellenkennungen, Zeitfenster und Fahrtnummern. Für Web Push werden zusätzlich das Geräteabo, ein Hash des zufälligen Geräteschlüssels, die aktivierten Strecken, Gehzeiten, Alarmeinstellungen und der letzte Prüfstand in PostgreSQL gespeichert. Benachrichtigungstexte können auf dem Sperrbildschirm erscheinen. Vor dem Löschen der Browserdaten das Abo online deaktivieren. Bei einem fehlgeschlagenen Abgleich bleibt die alte Servereinstellung möglicherweise aktiv, bis der Abgleich wieder gelingt.
- **Persistenz**. Die Volumes `pg-data` und `db-key` gehören zusammen. Die Datenbank enthält auch den privaten VAPID-Schlüssel. Beide geschützt sichern. Ein Verlust der VAPID-Schlüssel erfordert die erneute Registrierung der Geräte. `docker compose down -v` löscht die Projektdaten.
- **Optionales Monitoring**. Mit `docker compose --profile monitoring up -d` zusätzlich Uptime Kuma starten. Unter [localhost:3001](http://localhost:3001) den ersten Administrator einrichten und als HTTP-Ziel `http://web/healthz` oder `http://api:3000/api/health` hinzufügen. Der Worker hat zusätzlich einen Docker-Healthcheck. Mit `docker compose --profile monitoring down` beenden.

## Entwicklung und Tests

Node.js 24 im Projektverzeichnis verwenden.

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

Die Browserprüfungen im Frontend setzen Chrome voraus. Den Pfad bei Bedarf über `CHROME_PATH` setzen. Der Push-Test benötigt zusätzlich die installierten Abhängigkeiten aus dem Hauptverzeichnis und einen Build mit `HOSTED=1`. Unter PowerShell im Frontend-Verzeichnis:

```powershell
$env:HOSTED = "1"
npm.cmd run build
node build/push.check.cjs
Remove-Item Env:HOSTED
```

[GitHub Actions](.github/workflows/compose.yml) baut den Compose-Stack auf Linux, prüft die HTTP-Endpunkte, legt Testabos an und prüft mit synthetischen VAG-Daten die Alarmberechnung, Speicherung und Erstellung verschlüsselter Push-Nachrichten. Die Tests versenden keine Meldungen an echte Geräte.
