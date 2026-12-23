# Entwurf: Friedliches 3D-Crafting-Spiel

Stand: 21.12.2026. Status: freigegeben. Arbeitstitel: **Stilles Eiland**

**[Tom]** = vom Auftraggeber entschieden. **[Vorschlag]** = Annahme, die noch geändert werden kann.

## Absicht

Ein Crafting-Survival-Sandbox-Spiel in 3D für Windows 11, friedlich und ohne Gegner **[Tom]**. Im Mittelpunkt stehen Bauen und Erkunden **[Tom]**. Erkunden liefert Rohstoffe und Baupläne, Bauen macht daraus ein Zuhause, das weitere Ausflüge ermöglicht.

## Ziele

- Nach 10 Minuten steht eine erste einfache Hütte.
- Aus der Ferne sichtbare Ziele machen neugierig, und jedes davon lohnt sich.
- Häuser sehen ohne Mühe gut aus, weil die Teile sauber einrasten.
- Start per Doppelklick auf eine `.exe`, ohne Installation und ohne Internet.
- 60 Bilder pro Sekunde in 1920×1080 auf RTX 3070 Ti / Ryzen 7 5800X.

## Nicht enthalten

Gegner, Waffen, Jagd, Tod, Verlust von Gegenständen, Mehrspieler, Graben im Gelände, Controller-Steuerung, Käufe, Online-Dienste.

Gescheitert wäre das Spiel, wenn es sich nach Pflichtarbeit anfühlt, etwa durch ständiges Essen, langes Sammeln oder Zeitdruck.

## Ansätze

- **A, Blockwelt:** völlige Freiheit und Graben, aber kantiger, vertrauter Look.
- **B, Low-Poly-Landschaft mit einrastenden Bauteilen:** stimmungsvolle Welt und schnell schöne Häuser, dafür kein Graben. **Gewählt [Tom].**
- **C, Mischung:** freie Blöcke in glatter Landschaft, passt optisch und beim Bauen schlecht zusammen.

Technik **[Vorschlag]**: TypeScript, Three.js, Vite und Electron, verpackt mit electron-builder als portable `.exe`. Node.js ist vorhanden, eine Engine nicht. Alle Modelle und Klänge entstehen im Code, es gibt also keine fremden Dateien und keine Lizenzfragen.

## Spielwelt [Vorschlag]

- Eine aus einem Startwert erzeugte Inselwelt, 2 × 2 km, ringsum Meer. Gleicher Startwert ergibt die gleiche Welt.
- Fünf Landschaften: Strand, Wiese, Laubwald, Nadelwald mit Schneegipfeln, Herbsthain. Dazu Seen.
- Gelände wird in Abschnitten rund um den Spieler geladen, entfernte Abschnitte sind vereinfacht. Pflanzen und Steine werden gebündelt gezeichnet.
- 20 besondere Orte: Ruinen, Steinkreise, Aussichtstürme, verlassene Lager. Jeder enthält eine Truhe mit Rohstoffen, 10 davon zusätzlich einen Bauplan.
- Friedliche Tiere: Hirsche, Hasen, Vögel, Schmetterlinge. Sie laufen umher und weichen aus, sind aber nicht verletzbar.
- Tag und Nacht (20 Minuten je Tag), Wetter: klar, bewölkt, Regen, in den Bergen Schnee, dazu Nebel am Morgen.

## Spielfigur und Steuerung [Vorschlag]

Ich-Perspektive. WASD laufen, Umschalt rennen, Leertaste springen, schwimmen im Wasser. E benutzen und aufheben, linke Maustaste abbauen, Tab Inventar und Herstellen, B Baumenü, M Karte, 1 bis 8 Schnellleiste, Esc Pause.

Die Karte deckt sich beim Erkunden auf und zeigt entdeckte Orte. Die Spielfigur kann eigene Markierungen setzen.

## Überleben, sanft [Vorschlag]

- Zwei Werte: Sättigung und Wärme. Sättigung reicht von voll bis leer etwa zwei Spieltage.
- Ist ein Wert leer, wird man langsamer und kann nicht rennen. Mehr passiert nicht.
- Essen: Beeren, Pilze, Äpfel, Gemüse aus dem Beet, gekochte Gerichte. Kein Fleisch.
- Wärme sinkt nachts, bei Regen und im Schnee. Lagerfeuer, Dach und warme Kleidung helfen.
- Stürze schaden nicht. Schlafen im Bett überspringt die Nacht.

## Sammeln und Herstellen [Vorschlag]

- Rohstoffe: Holz, Stein, Fasern, Lehm, Kupfererz, Eisenerz, Kristall, Sand sowie Nahrung.
- Drei Werkzeugstufen (Stein, Kupfer, Eisen) für Axt und Spitzhacke. Bessere Stufen sind schneller; Eisenerz braucht Kupfer, Kristall braucht Eisen. Werkzeuge gehen nicht kaputt.
- Kleine Rohstoffe und Bäume wachsen nach drei Spieltagen nach, außer dort, wo gebaut wurde.
- Stationen: Werkbank, Lagerfeuer, Schmelzofen, Webstuhl.
- Etwa 40 Rezepte. Rezepte erscheinen, sobald man eine ihrer Zutaten kennt.
- Inventar mit 32 Plätzen, stapelbar bis 99. Truhen mit 32 Plätzen. Kein Gewicht.

## Bauen [Vorschlag]

- Halbdurchsichtige Vorschau, grün bei gültiger und rot bei ungültiger Position. Teile rasten an passenden Kanten ein, R dreht, Raster 2 m.
- Strukturteile: Fundament, Boden, Wand, halbe Wand, Wand mit Tür, Wand mit Fenster, Pfosten, Treppe, Dach, Dachecke, Giebel, Zaun.
- Materialien: Holz und Stein von Anfang an, Lehmputz und Glas durch Baupläne oder Fortschritt.
- Einrichtung: Bett, Tisch, Stuhl, Regal, Truhe, Laterne, Teppich, Blumentopf, Kamin, Beet. Weitere durch Baupläne.
- Abreißen gibt alle Rohstoffe zurück. Teile müssen am Boden oder an anderen Teilen ansetzen; es gibt keinen Verfall und keinen Einsturz.
- Fundamente gleichen Hanglagen mit Stützen aus.
- Im Hauptmenü wählbarer **Kreativmodus**: alle Teile frei, keine Kosten, keine Bedürfnisse.

## Fortschritt [Vorschlag]

Ein Reisetagebuch gibt freiwillige Hinweise („Baue eine Werkbank“, „Besuche den Turm im Norden“). Letztes Ziel: Aus 10 Bauplänen einen Leuchtturm bauen, der nachts über die Insel strahlt. Danach geht es ohne Ende weiter.

## Darstellung und Ton [Vorschlag]

Flach schattierte Low-Poly-Formen, warme Farben, weiche Schatten, Dunst in der Ferne, bewegtes Wasser und wiegendes Gras. Oberfläche auf Deutsch. Im Code erzeugte Naturklänge, Schritt- und Werkzeuggeräusche und leise Musik.

Einstellungen: Grafikqualität (niedrig, mittel, hoch), Sichtweite, Lautstärke, Mausempfindlichkeit, Vollbild.

## Speichern

Drei Spielstände im Windows-Benutzerordner. Automatisch alle zwei Minuten sowie beim Beenden. Gespeichert werden Startwert und Änderungen, nicht die ganze Welt. Es wird erst in eine temporäre Datei geschrieben und die vorige Version aufbewahrt. Ist ein Stand beschädigt, wird die Sicherung geladen und darauf hingewiesen.

## Aufbau

Spielregeln (Welt, Inventar, Rezepte, Bauen, Bedürfnisse, Speichern) sind von Three.js getrennt und automatisch testbar. Darstellung, Eingabe, Ton und Oberfläche bauen darauf auf. Electron liefert nur Fenster und Dateizugriff.

## Reihenfolge

1. Welt, Bewegung, Himmel, Startfenster
2. Sammeln, Inventar, Herstellen
3. Bauen und Einrichtung
4. Orte, Baupläne, Karte, Tiere
5. Bedürfnisse, Wetter, Tagebuch, Ton
6. Speichern, Einstellungen, `.exe`

## Prüfung

Automatische Tests für alle Spielregeln. Dazu das fertige Spiel starten, Bilder ansehen, Bildrate messen, den Weg vom Start bis zur Hütte durchspielen sowie Speichern und Laden prüfen.

## Dem Entwickler überlassen

Genaue Rezeptkosten, Farben, Formen, Geländefunktionen und Klanggestaltung, solange die Ziele oben erfüllt sind.

## Erweiterung 1: mehr bauen, mehr erkunden (21.12.2026)
- Das Weltgitter reicht jetzt bis ±2000 m. Fünf Nachbarinseln (`Terrain.islands`) liegen außerhalb von r = 1050 m; die Hauptinsel bleibt Punkt für Punkt gleich (`tests/unveraendert.test.ts`).
- Orte 20 bis 29 gehören zu den Inseln: je ein Wahrzeichen mit Bauplan 11 bis 15 und ein zweiter Ort mit Gold und Perlen (`src/core/loot.ts`).
- Das Segelboot ist ein gewöhnliches Möbelstück; `GameState.riding` merkt sich, ob man darin sitzt.
- Flaschenpost legt `GameState.treasures` an. Farbe steht als `Piece.color` (Stelle in `COLORS`) im Spielstand.
- Die Karte hat 116 statt 64 Felder; ältere Spielstände werden beim Laden eingesetzt.
