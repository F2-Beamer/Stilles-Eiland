# Umsetzungsplan: Stilles Eiland

**Ziel:** Friedliches 3D-Crafting-Spiel als portable Windows-`.exe`, Schwerpunkt Bauen und Erkunden.
**Architektur:** `src/core` enthält alle Spielregeln ohne Three.js und ist testbar. `src/render`, `src/game` und `src/ui` bauen darauf auf. `electron/` liefert Fenster und Dateizugriff.
**Technik:** TypeScript, Three.js, Vite, Vitest, Electron, electron-builder.
**Entwurf:** `docs/superpowers/specs/2026-12-21-crafting-spiel-design.md`
**Ausführung:** direkt in dieser Sitzung. Keine Git-Commits, da kein Repository gewünscht wurde.

## Feste Vorgaben
- Kein Tod, keine Gegner, kein Verlust. Oberfläche auf Deutsch. Läuft ohne Internet.
- Insel 2 × 2 km, Tag 1200 s, Raster 2 m, Halbgeschoss 1,25 m, Inventar 32 × 99.
- 20 Orte, 10 Baupläne, 3 Spielstände, Sicherung alle 120 s.

## Worauf besonders zu achten ist
1. Inventar voll beim Ernten, Abreißen oder Herstellen: nichts darf verschwinden.
2. Beschädigter Spielstand: Sicherung laden und Hinweis zeigen.
3. Bauen an Hang, Wasser und Bäumen: verständliche Meldung statt kaputter Teile.
4. Fenster schließen während des Spiels: vorher speichern.
5. Truhe mit Inhalt abreißen: verweigern.

## Aufgaben
- [x] **1 Welt:** `noise.ts`, `terrain.ts`, `nodes.ts`. Tests: gleicher Startwert ergibt gleiche Welt, alle fünf Landschaften, 20 Orte an Land, Startpunkt am Strand.
- [x] **2 Gegenstände:** `items.ts`, `inventory.ts`, `recipes.ts`. Tests: Stapel, voll, Kosten, alle Rezepte aus sammelbaren Rohstoffen erreichbar.
- [x] **3 Bauen:** `building.ts`, `parts.ts`, `collide.ts`. Tests: Einrasten, Anschluss, Doppelbelegung, Drehung, Laufen auf Treppen, Wände blockieren.
- [x] **4 Ablauf:** `needs.ts`, `time.ts`, `journal.ts`, `state.ts`. Tests: Sättigung hält 2 Tage, leere Werte bremsen nur, Speichern und Laden, kaputte Daten.
- [x] **5 Darstellung:** Gelände, Wasser, Himmel, Pflanzen, Tiere, Bauteile, Symbole.
- [x] **6 Spiel und Oberfläche:** Steuerung, Ernten, Bauen, Menüs, Karte, Ton, Einstellungen.
- [x] **7 Electron:** Fenster, Speicherdateien (Test für Sicherung), `.exe`.
- [x] **8 Prüfung im fertigen Spiel:** Durchlauf bis zur Hütte, Speichern und Laden, Bilder, Bildrate.
