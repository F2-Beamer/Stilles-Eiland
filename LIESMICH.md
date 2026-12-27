# Stilles Eiland

Ein friedliches 3D-Spiel für Windows 11: sammeln, herstellen, bauen und eine Insel erkunden. Keine Gegner, kein Tod.

**Starten:** `release/Stilles-Eiland.exe` doppelklicken. Kein Internet nötig. Beim ersten Start einer Version richtet sich das Spiel einmalig in `%LOCALAPPDATA%\Stilles Eiland Programm` ein (rund 320 MB), danach startet es sofort. Der Ordner darf gelöscht werden; Spielstände liegen woanders.

**Spielstände:** `%APPDATA%\Stilles Eiland\spielstaende`. Zu jeder Insel liegt daneben eine Sicherung (`.bak`).

## Was es zu entdecken gibt
- **Deine Insel** mit 20 Orten und zehn Bauplänen, dazu Flaschenpost am Strand: Rechtsklick im Inventar zeigt einen vergrabenen Schatz auf der Karte.
- **Fünf Nachbarinseln:** Blüteninsel, Feuerberg, Palmenring, Frostinsel und Pilzinsel. Jede hat eigene Rohstoffe und einen eigenen Bauplan. Du erreichst sie mit dem Segelboot (Baumenü, Einrichtung, Stationen).
- **Bauen:** 28 Bauteile aus bis zu sieben Baustoffen, zwölf Farben für Bauteile und Möbel und 61 Stationen, Maschinen, Möbel und Gartenteile.
- **Fischernetz:** steht im flachen Wasser und fängt etwa alle drei Minuten einen Fisch, auch während du schläfst. Es fasst sechs Fische; mit E leerst du es.
- **Maschinen:** mit E öffnen, Material direkt hineinlegen, Fertiges herausnehmen. Sie arbeiten von selbst weiter, auch während du schläfst. Sägewerk und Webautomat brauchen ein Wasserrad oder eine Windmühle in der Nähe, der Ofen mit Zuführung braucht Holzkohle. Die Baupläne für Bewässerung, Sammler und Webautomat liegen in versunkenen Schiffen.
- **Tauchen:** Seetang, Korallen, Austern und Zinn am Meeresgrund und drei versunkene Schiffe mit Truhen. Die Luft reicht 45 Sekunden, mit Taucherhelm zweieinhalb Minuten. Geht sie aus, tauchst du von selbst auf.
- **Angeln:** elf Fischarten je nach Gewässer und Tageszeit, Fischbuch im Tagebuch, Fischgerichte und ein Aquarium. Die Angel entsteht aus Holz und Seil.
- **Kleidung:** Mütze, Umhang und Stiefel anziehen (Rechtsklick oder auf den Kleidungsplatz ziehen). Angezogenes belegt keinen Inventarplatz und hält warm.
- **Wegweiser:** aufstellen, benennen und mit E zwischen ihnen reisen.
- **Forschungsbaum:** 24 Forschungen in vier Zweigen schalten Baustoffe, Möbel, Werkzeuge und Fähigkeiten frei. Wissen gibt es für neue Gegenstände, Orte, Ziele, Schätze und Inseln.

## Steuerung
| Taste | Wirkung |
|---|---|
| WASD, Umschalt, Leertaste | laufen, rennen, springen |
| E | sammeln, öffnen, benutzen, ins Boot ein- und aussteigen |
| Beim Schwimmen: Umschalt, Leertaste | abtauchen, auftauchen; W schwimmt unter Wasser in Blickrichtung |
| Im Boot: W, S, A, D, Umschalt | segeln, zurück, steuern, schneller |
| Linke Maustaste | abbauen (halten), Bauteil setzen |
| Rechte Maustaste | essen, Kleidung an- und ausziehen, Flaschenpost lesen, Baumodus beenden |
| Tab / B / M / J / F | Inventar und Herstellen / Bauen / Karte / Tagebuch / Forschung |
| R oder Mausrad, X | Bauteil drehen, abreißen |
| Umschalt + R oder Umschalt + Mausrad | Möbel und erstes Fundament fein drehen (3 Grad) |
| Z (beim Bauen) oder Strg + Z | letzten Bauschritt zurücknehmen, bis zu 60 Schritte |
| C oder mittlere Maustaste | Angeschautes kopieren: Art, Baustoff, Farbe und Richtung |
| Angel in der Hand: Linksklick | auswerfen, beim Biss anschlagen, dann halten; loslassen, wenn der Fisch zieht |
| V | Einrichtung verschieben: anschauen, V, hinstellen mit Linksklick, Rechtsklick bricht ab |
| 1 bis 8 | Schnellleiste |
| Minimap | oben rechts, Norden ist oben; abschaltbar in den Einstellungen |
| F11, Esc | Vollbild, Pause |

## Entwicklung
- `npm install`, danach `npm start` (spielen), `npm test` (Regeln prüfen), `npm run dist` (`.exe` erzeugen)
- `node tools/durchlauf.mjs`, `inhalte.mjs`, `inseln.mjs`, `verschieben.mjs`, `komfort.mjs`, `angeln.mjs`, `kleidung.mjs`, `maschinen.mjs` und `bedienung.mjs` (alle in `tools`, einzeln starten) spielen das echte Spiel automatisch durch.
- `streifen.mjs` prüft das Bild auf Streifen, `startzeit.mjs` misst den Start, `paket.mjs` prüft die fertige EXE. `exe.mjs` und `build/starter.nsi` bauen die EXE.
- `src/core`: Spielregeln, `src/render`: Darstellung (`trees.ts` Bäume, `surface.ts` Oberflächen, `post.ts` Licht), `src/game`: Ablauf und Ton, `src/ui`: Oberfläche, `electron`: Fenster und Spielstände
