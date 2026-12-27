"""Convert the archived VAG equipment and elevator CSVs to bundled JSON."""
import csv
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "data"

def rows(name):
    with (root / (name + ".csv")).open(encoding="utf-8-sig", newline="") as file:
        reader = csv.reader(file, delimiter=";")
        next(reader)
        for row in reader:
            if len(row) > 3 and row[3]:
                yield [x.strip() for x in row]

stations = {}
for r in rows("bahnhoefe-u-bahn"):
    d = stations.setdefault(r[3], {"features": [], "connections": [], "lifts": []})
    for i, label in [(4, "Aufzug"), (5, "WC"), (7, "Barrierefreies WC"), (8, "Bike & Ride"),
                     (9, "Fahrradbox"), (10, "Park & Ride"), (11, "Taxi"), (12, "Ticketautomat"),
                     (13, "Verkaufsstelle"), (14, "U-Bahn"), (15, "Tram"), (16, "Bus"), (17, "DB")]:
        group = d["features" if i < 14 else "connections"]
        if r[i].lower() == "x" and label not in group:
            group.append(label)
    if r[6]:
        d["wc"] = r[6]

for r in rows("u-bahn-aufzuege"):
    lift = dict(id=r[0], location=r[4], levels=list(filter(bool,r[6:10])),
                door=r[10], width=r[11], depth=r[12], through=r[13].lower()=="x")
    if r[14] and r[15]:
        lat, lon = (float(x.replace(",", ".")) for x in r[14:16])
        lift.update(x=round((lon-11.07)*72450), z=round((49.45-lat)*111210))
    stations[r[3]]["lifts"].append(lift)
assert len(stations)==49
print(len(stations), "stations,", sum(len(s["lifts"]) for s in stations.values()), "elevators")
(root / "stations.json").write_text(json.dumps(stations, ensure_ascii=False, indent=2), encoding="utf-8")
