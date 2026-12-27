# Fischernetz, Bauteile, Maschinen, Tauchen

Freigegeben am 27.12.2026 ("mache alles von 1 bis 3"). Ziel: Erkunden liefert neue Materialien, daraus entstehen Maschinen, die Arbeit abnehmen. Die Stimmung bleibt ruhig: keine Gegner, kein Verlust, keine Förderbänder oder Leitungen. Keine Dorfbewohner.

## Ansätze
- **Eigene Fächer in der Maschine (gewählt, Wunsch vom 27.12.2026):** Material kommt direkt in die Maschine, Fertiges liegt in einem zweiten Fach. Truhen spielen keine Rolle.
- Maschine neben Truhe: zuerst so gebaut, auf Wunsch ersetzt.
- Förderbänder und Leitungen: mehr Tüftelei, stört aber die Ruhe. Verworfen.
- Tauchen statt Höhlen: Das Meer ist schon da, Höhlen bräuchten ein neues Gelände.

## Schritt 1
**Fischernetz:** steht im Wasser (`y = 0`), fängt alle 3 Minuten einen Fisch des Gewässers, höchstens 6. Fische mit Zugkraft ab 0,7 (Hecht, Thunfisch, Mondfisch) gibt es nur mit der Angel. Ohne Forschung.
**Bauteile:** Doppeltür, Gartentor, Fachwerkwand (sofort), Fenster mit Läden, Giebelfenster (Große Fenster), Dachfenster, Schornstein (Dachformen), Querbalken (Zierwerk). Raster und Einrasten bleiben unverändert.

## Schritt 2
Regeln in `src/core/machines.ts`. Jede Maschine hat acht Plätze für Material (`inv`, nur Verwertbares) und acht für Fertiges (`out`). Sammelkorb und Bewässerung haben nur das zweite Fach. Beim Schlafen läuft sie weiter.
- **Antrieb:** Wasserrad (25 m) oder Windmühle (40 m) für Sägewerk und Webautomat.
- **Ofen mit Zuführung:** läuft mit Holzkohle, kennt alle Rezepte des Schmelzofens.
- Neue Forschung Mechanik; Zahnrad aus Kupfer und Eisen.

## Schritt 3
**Tauchen:** Umschalt taucht ab, Leertaste steigt auf, W schwimmt in Blickrichtung. 45 s Luft, mit Taucherhelm 150 s. Ist sie leer, treibt man von selbst nach oben, sonst passiert nichts.
**Meeresgrund:** eigener Zufall (`seabed`), damit Land und alte Spielstände gleich bleiben. Seetang, Korallen, Austern, Zinn. Zinn und Kupfer ergeben Bronze.
**Drei versunkene Schiffe** (Orte 30 bis 32) mit den Bauplänen 16 bis 18: Bewässerung, Sammelkorb, Webautomat. Ihre Masten ragen aus dem Wasser.

## Alte Spielstände
Bleiben ladbar; `VERSION` ändert sich nicht. Neue Felder an Möbeln (`work`) sind freiwillig.
