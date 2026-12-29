# Linienblick · U-Bahn und Tram in Nürnberg und Fürth

Diese Anleitung beschreibt die eigenständige HTML-Version. Hintergrund-Push ist in der [Version mit Docker Compose](../README.md) verfügbar.

**Linienblick-Netz.html** lässt sich direkt in einem aktuellen Browser mit WebGL 2 öffnen. Die Datei enthält Three.js, Geometrie und die komplette Bedienoberfläche. Nur der Abruf bei der VAG braucht Internetzugang. Ohne Verbindung bleibt die Karte bedienbar, Züge und Abfahrtszeiten werden ausgeblendet.

## Mein Weg

Unter **Mein Weg** lassen sich Hin- und Rückweg mit U-Bahn oder Straßenbahn speichern. Die Auswahl bietet direkte Verbindungen und Wege mit einem Umstieg an derselben VGN-Haltestelle. Neue Strecken starten am ausgewählten Halt, der ungespeicherte Rückweg übernimmt die umgekehrte Reihenfolge. Zum Bearbeiten oder Löschen einer gespeicherten Strecke auf „Ändern“ tippen. Einstellungen liegen lokal im Browser. Bei gesperrtem Speicher gelten sie für die geöffnete Seite. Ein anderer Browser oder Dateipfad kann einen eigenen Speicher verwenden.

- **Losgehzeit.** Die Berechnung berücksichtigt die Gehzeit zur Haltestelle bei normalem und zügigem Tempo, die Umsteigezeit und den Fußweg am Ziel. In den letzten 90 Minuten vor der täglichen Zielzeit wird die späteste passende Fahrt auf dem gewählten Weg ermittelt. Sonst zählt die schnellste erreichbare Ankunft. Bei gleicher Ankunft gewinnt die spätere Abfahrt. Die App rechnet vor dem Einstieg keinen Puffer ein. Wartezeiten und Treppen zählen daher zur Gehzeit.
- **Tempo und Abfahrtsvergleich.** Die App prüft die tatsächliche Haltefolge, Ein- und Ausstiegsverbote und die eingetragene Umsteigezeit. Sie vergleicht normales und zügiges Gehen ab jetzt und zeigt für normales Gehen auch die Ankunft bei 5, 10 und 15 Minuten späterem Aufbruch. Der Vergleich bezieht sich auf die gespeicherten Linien und den gewählten Umsteigehalt. Er berücksichtigt weder alternative Strecken noch die aktuelle Position der Person.
- **Verspätungsalarm.** Standardmäßig aus. Je Strecke ist ein Grenzwert ab 1, 3, 5, 10 oder 15 Minuten wählbar. Ausfälle und zu kurze Umstiege für die geplante oder zuvor empfohlene Fahrt lösen unabhängig vom Grenzwert Hinweise aus. Bei Zielzeit ist die Überwachung täglich in den 90 Minuten davor aktiv, ohne Zielzeit für die ausgewählte Strecke. Ein Tipp auf den Alarm im Kopfbereich führt zu den Einstellungen. Systemmeldungen sind optional und brauchen einen unterstützten Browser und Freigabe. Sie lassen sich für die Karte gemeinsam abschalten.
- **Grenzen.** Die HTML-Datei muss geöffnet sein. Im Hintergrund kann der Browser Aktualisierungen drosseln oder pausieren. Es gibt keinen externen Benachrichtigungsdienst. Ein aktiver Alarm prüft etwa alle 45 Sekunden, sonst wird der ausgewählte Weg in der sichtbaren Karte ungefähr alle 65 Sekunden aktualisiert. Bei fehlenden Daten ist keine zuverlässige Warnung möglich. Der Alarm ist für die Zeit vor dem Aufbruch gedacht. Unterwegs zeigt „Mitfahrt“ die nächsten Halte und Anschlüsse.
- **Daten.** Abfahrten, Fahrtverläufe und explizite Ausfallkennungen stammen aus PULS. Für die Abfragen gehen Haltestellenkennungen, Verkehrsmittel, Zeitfenster und Fahrtnummern an die VAG. Der Fahrplan ersetzt fehlende Prognosen. Es werden nur die zurückgegebenen Fahrten berücksichtigt, je Haltestellenabfrage höchstens 100. Angezeigte Ankünfte am Ziel sind auf volle Minuten aufgerundet, die Losgehzeiten auf volle Minuten abgerundet. Vergleiche und Anschlüsse werden sekundengenau berechnet.

## Bedienung

- Oben zwischen **U-Bahn** und **Tram** umschalten. An gemeinsamen Stationen bleibt nach Möglichkeit derselbe Halt ausgewählt. Die Tramkarte zeigt die Linien 4, 5, 6, 7, 8, 10 und 11 mit insgesamt 73 Haltestellen. Auf gemeinsam genutzten Abschnitten liegt die gewählte Linie vorn.
- **Anschlüsse** zeigt gemeldete Abfahrten in den nächsten 30 Minuten, wahlweise gefiltert nach Bus, Tram, U-Bahn, S-Bahn oder Regionalzug. Beim Mitfahren stehen die kommenden Halte mit erlaubtem Ausstieg zur Wahl. Die Berechnung verwendet die spätere Zeit aus Ankunft und aktueller Uhrzeit. Davon ausgehend wird die gewählte Umsteigezeit von der Zeit bis zur Weiterfahrt abgezogen. Vier Minuten sind voreingestellt. Fußwege und Aufzugsverfügbarkeit werden nicht automatisch berücksichtigt. Der Puffer ist eine Orientierung ohne Anschlussgarantie.
- Die Tasten U1, U2 und U3 wechseln die Abfahrtsanzeige und den Linienverlauf. Die Karte zeigt alle drei Linien mit 49 unterschiedlichen Stationen. Beim Wechsel bleibt ein gemeinsamer Halt ausgewählt, sonst springt die Karte zu einem zentralen Umsteigepunkt.
- U1 verbindet Fürth Hardhöhe und Langwasser Süd, U2 Röthenbach und Flughafen, U3 Großreuth bei Schweinau und Nordwestring. Kurze Fahrten wie U2 bis Ziegelstein erscheinen mit ihrem tatsächlichen Ziel. Die parallelen Linien zwischen Rothenburger Straße und Rathenauplatz sind grafisch versetzt.

- Ziehen verschiebt die Karte. Drehen und Neigen geht mit gedrückter rechter Maustaste. Auf Touchscreens drehen zwei Finger die Karte. Pinch und Mausrad zoomen.
- Eine Station lässt sich über den Namen, den Linienverlauf oder das Auswahlfeld in der Infokarte auswählen. Die Karte zeigt die nächste gemeldete Abfahrt der gewählten Linie je Richtung. Ausfälle, Durchfahrten und Einstiegsverbote werden gekennzeichnet.
- **Alle Abfahrten** öffnet die Tafel des ausgewählten Verkehrsmittels mit Gleis oder Steig, Prognose, Planzeit und Abweichung für die nächsten 30 Minuten. Eine positive Abweichung bedeutet Verspätung. „Fahrplan“ steht für eine Zeit ohne bestätigte Prognose. Für bereits fahrende Züge kann die Mitfahrt aus der Tafel gestartet werden.
- **Hinweise** zeigt gemeldete Ausnahmen und Sonderinformationen für den gesamten Bahnhof. Darunter können Baustellen an Bus- und Tramlinien sein. Die Hinweise decken nicht zwingend alle Störungen ab. Der Link zur VAG führt zur offiziellen Meldungsübersicht.
- **Bahnhof** listet Ausstattung, Umsteigemöglichkeiten und verfügbare Aufzugsdetails auf. „Auf der Karte zeigen“ hebt den gewählten Aufzug hervor. Antippen des Symbols öffnet wieder die Details. Die Zielscheibe zentriert den Bahnhof.
- Ein Tipp auf einen roten Zug oder eine rote Markierung im Linienband startet die Mitfahrt. Das Kreuz beendet die Mitfahrt.
- Die Schaltfläche mit den vier Ecken zeigt das gesamte Netz. Der Kompass richtet die Karte nach Norden aus.
- Die Anzeige folgt der aktuellen Uhrzeit. Der Status oben rechts zeigt die Verbindung zur VAG an. Bei unvollständigen Antworten erscheinen nur die verfügbaren Fahrten. Bei Ausfall oder mehr als 150 Sekunden Zeitabweichung verschwinden die Fahrten. Die Karte versucht automatisch, wieder Daten abzurufen. „Aktualisieren“ im Statusfenster lädt die Daten sofort neu.

## Entwickeln

Mit Node.js 26 im Ordner `frontend` ausführen.

```sh
npm ci
npm run build
npm test
```

Der Build erzeugt **Linienblick-Netz.html** im übergeordneten Ordner. Der Browsertest erwartet Chrome für Windows. Er prüft den Datenabruf, den Ausfall und die Wiederverbindung sowie die Ausrichtung der Beschriftungen bei 165 % Skalierung anhand der Bildpunkte markierter Stationen. Die Tests verwenden auch eine aufgezeichnete VAG-Fahrt und kontrollierte Antworten für Ausfälle und Sonderfälle. In der Karte werden ausschließlich aktuelle Abrufe verwendet. Die Tests der Positionskorrektur laufen separat mit `node build/train.test.cjs`. Für einen anderen Installationsort die Umgebungsvariable `CHROME_PATH` auf die Programmdatei setzen.

- `src/index.html` enthält Layout und Styles.
- `src/index.js` steuert Kamera, Animation und Oberfläche.
- `../shared/commute.js` berechnet Wege, Anschlüsse und Alarme. `src/way.js`, `src/wayView.js`, `src/way.html` und `src/way.css` bilden die Bedienoberfläche. `node build/commute.test.cjs` testet die Zeitberechnung ohne Netz. `npm run test:way` prüft zusätzlich das Speichern der Fahrt von Fürth Rathaus zum Tiergarten, Browsermeldungen über eine Testimplementierung und den Ausfall des Datenabrufs.
- `src/city.js` erzeugt Stadtmodell, Linien und Gleise. `src/vehicles.js` baut die Fahrzeuge abschnittsweise und teilt die Geometrie aller Wagen desselben Typs.
- `src/connections.js` lädt Abfahrten für die VGN-Kennung am gewählten Umstieg und verschiebt das Abfragefenster bei einer späteren Ankunft. Die API liefert bis zu 100 Einträge je Abfrage. Der Monitor aktualisiert sich alle 30 Sekunden, solange er sichtbar ist.
- `src/buildings.js` trianguliert die amtlichen Dachflächen und Fassaden und ergänzt die vereinfachten Gebäude um Dächer und Fenster.
- `../shared/train.js` lädt die Fahrtverläufe des ausgewählten Netzes. Bei sichtbarem Tab wird ungefähr alle 65 Sekunden aktualisiert. Der Prototyp fragt direkt vom Endgerät ab. Für einen größeren öffentlichen Betrieb sollten Abrufe gebündelt und zwischengespeichert werden.

- `src/station.js` ruft über die VGN-Kennung die PULS-Abfahrten aller Verkehrsmittel für die ausgewählte Station ab und zeigt das gewählte Verkehrsmittel sowie alle Bahnhofshinweise. Die Tafel aktualisiert sich bei sichtbarem Tab alle 30 Sekunden, unabhängig von den Fahrten. Bei Ausfall der Tafel können noch explizite Ausfallmeldungen aus den Fahrtverläufen angezeigt werden.
- Die Zuordnung nutzt Betriebstag und Fahrtnummer. Für fehlende Einzelmeldungen können nur Ausfälle mit bekannten Halten und Zeiten ergänzt werden. Abfahrtszeiten mit Ausblendekennzeichen werden unterdrückt. Eine fehlende Prognose gilt nicht als Pünktlichkeitsbestätigung.
- Die Positionsschätzung enthält Anfahr- und Bremsphasen. Bei einem Sprung nach vorne holt der Marker die Prognose sanft ein. Bei einer Korrektur nach hinten wartet er, bis die Schätzung ihn eingeholt hat. Die angegebenen Zeiten werden sofort aktualisiert.

## Daten und Grenzen

**Straßenbahn.** Geometrie aus OSM-Gleisen und den Haltefolgen der VAG vom 27.12.2026. Die Linien 6 und 8 enden in diesem Datenstand an der Schweiggerstraße. Linie 7 fährt zwischen Dutzendteich und Stadtpark. Die Strecken werden beim Build eingebettet. Neue oder umgeleitete Fahrten mit abweichenden Haltefolgen können deshalb auf der Karte fehlen. Für einen neuen Streckenstand die Referenzfahrten in `build/tram-sample.json` aktualisieren und den Kartenimport wiederholen. Die Beispieldaten dienen nur dem Import und den Tests.

**Fahrzeugmodelle und Tramhaltestellen.** [VAG Fahrzeugtypen Tram](https://opendata.vag.de/dataset/fahrzeugtypen-tram) und Haltestellenverzeichnis Tram © VAG Verkehrs-Aktiengesellschaft Nürnberg, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de). CSV-Dateien am 27.12.2026 abgerufen und für die Darstellung aufbereitet. Der Build übernimmt Typ, Länge und Türabstände für 88 Wagen. Die vier Typen GT6N, GT8N, GTV6 und GTA8 werden über die Wagennummer zugeordnet. Bei unbekannter Nummer erscheint ein allgemeines Trambild. U1 verwendet exemplarisch ein G1-Modell, U2 und U3 ein DT3-Modell. Die tatsächliche U-Bahn-Baureihe und Zuglänge können abweichen. Konturen, Gelenke und Türpositionen sind vereinfacht, Breiten und Höhen für bessere Lesbarkeit überzeichnet. Das Haltestellenverzeichnis vom September 2025 enthält keine aktuellen Betriebszustände.

**Bahnhöfe und Aufzüge.** [U-Bahn-Ausstattung](https://opendata.vag.de/dataset/bahnhoefe-u-bahn) und [Aufzüge](https://opendata.vag.de/dataset/u-bahn-aufzuege) © VAG Verkehrs-Aktiengesellschaft Nürnberg, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de). CSV-Dateien am 27.12.2026 abgerufen, nach UTF-8 konvertiert, nach Stationskürzel zusammengeführt und für die Karte aufbereitet. `python build/stations.py` erzeugt `data/stations.json` aus beiden mitgelieferten CSV-Dateien. Die Ausstattung stammt vom Oktober 2025, das Aufzugsverzeichnis ist zum Teil älter. Von 61 Aufzugseinträgen können 58 auf der Karte ausgewählt werden. Für einen Eintrag an der Lorenzkirche fehlen Koordinaten. In Gostenhof und Ziegelstein liegen die gelieferten Positionen mehr als 250 m vom Haltepunkt entfernt und werden daher ausgelassen. Großreuth hat laut Ausstattung einen Aufzug, zu dem im Verzeichnis keine Details vorliegen. Die Symbole sind schematisch und geben keine Auskunft über Betriebszustand oder barrierefreie Wege.

**Fahrten.** [VAG Verkehrs-Aktiengesellschaft Nürnberg, PULS](https://opendata.vag.de/dataset/api-echtzeitauskunft), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de). Die Karte ordnet die Halte ihren Stationskürzeln zu und schätzt die Zugposition aus den gemeldeten Zeiten, ersatzweise aus Sollzeiten. Abweichungen sind möglich, insbesondere bei Betriebsstörungen, Baustellen und Kurzfahrten. Die Darstellung ist keine GPS-Ortung. Das Modell nutzt einen gemeinsamen Streckenverlauf für beide Richtungen. Unterirdische Abschnitte werden an der Oberfläche sichtbar gehalten. Die offizielle Fahrplanauskunft bleibt maßgeblich.

**Karte.** Stadt- und Streckengeometrie © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright), bereitgestellt unter [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Die abgeleiteten OSM-Daten in `data/city.gz` (gzip-komprimiertes JSON, außer dem getrennten Feld `models`) sowie die OSM-Geometrien in `data/extension.gz` und `data/tram.json` stehen ebenfalls unter ODbL 1.0. Auszug vom 27.12.2026 über [Geofabrik Mittelfranken](https://download.geofabrik.de/europe/germany/bayern/mittelfranken.html) und die OSM-Relationen [538906](https://www.openstreetmap.org/relation/538906), [905096](https://www.openstreetmap.org/relation/905096) und [905097](https://www.openstreetmap.org/relation/905097). Der Ausschnitt beschränkt sich auf das Umfeld der Linien. Außerhalb der detaillierten Stadtbereiche sind Grundrisse vereinfacht und fehlende Höhen sowie Dachformen geschätzt.

**3D-Modelle** im Feld `models` aus [LoD2](https://geodaten.bayern.de/opengeodata/OpenDataDetail.html?pn=lod2). Datenquelle: Bayerische Vermessungsverwaltung – www.geodaten.bayern.de ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de)). Sechs Kacheln in Nürnberg und Fürth wurden räumlich gefiltert, auf eine ebene Grundfläche bezogen und auf 25 cm gerundet. Kleine Nebengebäude sind teils ausgelassen. Fenster, Farben, Bäume und Schatten sind stilisiert.

## Optionaler Kartenimport

Das gebündelte Stadtmodell genügt für Build und Tests. Für einen Neuimport mit Python 3.9 oder kompatibler Version den Mittelfranken-Auszug von Geofabrik als `build/map.osm.pbf` speichern. Die sechs CityGML-Dateien benötigen zusammen rund 740 MB. Der Import läuft im Ordner `frontend`.

```sh
python -m pip install numpy==1.26.4 requests osmium==4.0.2 shapely==2.0.7 pyproj==3.6.1 networkx scipy
python build/tiles.py
python build/map.py
python build/lod.py
python build/rails.py
python build/tram.py
python build/map.py --tram
npm run build
```

Die Dateien `data/route*.json` enthalten die drei OSM-Relationen, `data/example*.json` die passenden VAG-Beispielfahrten. Die Reihenfolge der Halte muss pro Linie übereinstimmen. Unter Windows blieb der osmium-Prozess im Test nach dem Schreiben von `build/base.gz` beim Beenden hängen. Sobald die fertige Datei per gzip lesbar ist, kann der Prozess beendet werden.

**Bibliothek.** Three.js unter MIT, Lizenztext in der erzeugten HTML-Datei.
