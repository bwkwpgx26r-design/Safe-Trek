# Pilot-Touren: Herkunft und Datenqualität

Stand: 15.12.2026. Alle vier Touren sind **nicht vor Ort geprüft** (`verifiedAt = null`). Die App zeigt das bei jedem Vorschlag als Unsicherheit an.

## Übersicht (berechnet)

| Tour | Variante | Länge | Gehzeit ohne Pausen | Anstieg | max. Steigung (100 m) | größter Abstand zwischen Ausstiegen | Bänke | Toiletten |
|---|---|---|---|---|---|---|---|---|
| Osterseen bei Iffeldorf | Fohnsee-Runde über die Blaue Gumpe | 4.5 km | 80 min | 18 m | 4.4 % | 49 min | 13 | 2 |
| Osterseen bei Iffeldorf | Kurze Runde zum Fohnsee-Ufer | 3.3 km | 58 min | 4 m | 3.1 % | 8 min | 7 | 2 |
| Osterseen bei Iffeldorf | Aussichtspunkt Alpenpanorama | 0.0 km | 1 min | 0 m | 0.0 % | 1 min | 2 | 0 |
| Loisach-Uferweg Garmisch – Farchant | Loisach-Uferweg Garmisch – Farchant | 6.9 km | 119 min | 0 m | 1.3 % | 21 min | 32 | 4 |
| Loisach-Uferweg Garmisch – Farchant | Loisach-Uferweg Garmisch – Burgrain | 4.7 km | 80 min | 4 m | 1.9 % | 21 min | 23 | 4 |
| Staffelsee bei Murnau | Staffelsee-Ufer Murnau – Seehausen – Rieden | 5.4 km | 100 min | 36 m | 9.1 % | 26 min | 21 | 1 |
| Staffelsee bei Murnau | Murnau – Strandbad – Seehausen | 1.7 km | 33 min | 20 m | 9.3 % | 15 min | 12 | 1 |
| Eibsee bei Grainau | Große Runde um den See | 7.2 km | 137 min | 89 m | 13.2 % | 137 min | 36 | 4 |
| Eibsee bei Grainau | Am Nordufer ein Stück hin und zurück | 1.4 km | 27 min | 15 m | 7.6 % | 27 min | 11 | 1 |
| Eibsee bei Grainau | Kurzer Uferweg zum Aussichtspunkt | 0.9 km | 16 min | 9 m | 3.8 % | 15 min | 10 | 2 |

Gehzeit nach DIN 33466 mit gemütlichen 3,5 km/h, 300 Hm/h aufwärts, 500 Hm/h abwärts.

## Quellen

- Wege, Wegart, Belag, Haltestellen, Parkplätze, Bergbahn, Bänke, Toiletten: OpenStreetMap über Overture Maps (Release 2026-11-18). Lizenz ODbL, Namensnennung „© OpenStreetMap-Mitwirkende“ in der App nötig.
- Höhen: AWS Terrain Tiles (Zoom 14, Quellen u. a. EU-DEM/SRTM), über 300 m geglättet, Höhenmeter mit 4-m-Schwelle gezählt.
- Abgleich mit öffentlichen Tourenbeschreibungen: Eibsee-Rundweg dort 6,8–7,6 km, 2:00–2:26 h, ca. 50 Hm. Großer Ostersee-Rundweg ab Iffeldorf ca. 10,3 km, 2:30 h, 50–86 Hm. Unsere Varianten sind kürzer zugeschnitten.
- Routen werden mit `tools/build_route.py` aus Wegpunkten erzeugt (`tools/*_spec.json`) und mit `tools/to_seed.py` ins App-Format gebracht.

## Was die Regel-Engine damit macht

- **Loisach-Uferweg und Staffelsee:** erfüllen die Regeln am besten. Bahnhof bzw. Bus an Start und Ziel, flach, höchstens 21–26 Minuten zwischen Ausstiegen. Achtung: Strecken von A nach B, die Rückfahrt mit Bahn oder Bus muss eingeplant werden.

- **Eibsee, Große Runde:** wird nie vorgeschlagen. Zwischen Start und Ziel gibt es keinen Ausstieg mit Bus, Bahn, Parkplatz oder öffentlicher Straße (über 2 Stunden). Außerdem meldet das Geländemodell eine Stelle mit 13 % Steigung, die vermutlich ein Messfehler am steilen Ufer ist.
- **Osterseen, Fohnsee-Runde:** fällt mit 49 Minuten ohne Ausstieg knapp durch (Grenze 45 Minuten). Das Stück westlich der Seen über „Am Brücklein“ ist ein Feldweg ohne Zufahrt.
- **Osterseen, Kurze Runde:** führt großteils über Fohnseeweg und Osterseenstraße. Deshalb gibt es viele Ausstiege, aber der Weg ist eher Straße als Naturpfad.

## Bekannte Schwächen der automatischen Daten

1. **Steigung:** Das Geländemodell hat ca. 25 m Auflösung. Am Ufer unter steilen Hängen kommen falsche Werte vor. Abhilfe: Bayerisches DGM1 (1 m, Open Data) oder Messung vor Ort.
2. **Schatten:** Die Landbedeckung zeigt fast überall „Wald“ und ist zu grob. `shadeShare` ist deshalb leer und muss vor Ort erfasst werden.
3. **Exponierte Stellen:** Alle Abschnitte sind als „nicht exponiert“ markiert. Das ist eine Annahme für Seewege und muss vor Ort bestätigt werden.
4. **Belag-Qualität (smoothness):** fehlt in den Daten.
5. **Ausstiege:** Haltestellen sagen nichts über Fahrzeiten aus. Fahrpläne, Taxi-Nummern und Hinweise („nur Mo–Fr“) fehlen noch.

## Prüfliste für die Begehung vor Ort

- [ ] Weg genau wie in der Karte begehbar? Sperrungen, Umleitungen?
- [ ] Steilste Stelle je Abschnitt messen (Neigungsmesser-App reicht)
- [ ] Exponierte Stellen, Absturzkanten, Stufen, Wurzeln notieren
- [ ] Schattenanteil grob schätzen (je Abschnitt: sonnig, halb, schattig)
- [ ] Bänke und Toiletten bestätigen (Toiletten: Öffnungszeiten, saisonal?)
- [ ] Ausstiege: Haltestelle mit Fahrplan, Parkplatz für Abholung, Straßenzugang
- [ ] Datum und Kürzel als `verifiedAt` / `verifiedBy` eintragen
