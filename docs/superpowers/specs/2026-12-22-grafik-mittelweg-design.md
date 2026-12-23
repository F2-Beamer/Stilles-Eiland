# Grafik: der Mittelweg

Stand: 22.12.2026. Status: **Freigegeben am 22.12.2026 [Tom].** **[Tom]** = vom Auftraggeber entschieden, **[Vorschlag]** = Annahme.

## Absicht

Das Spiel soll schöner aussehen **[Tom]**. Natur, Boden, Wasser und Licht werden natürlicher, Häuser und Möbel behalten ihre Formen und bekommen Oberflächenstruktur **[Tom]**.

## Ansätze

- **Low-Poly mit besserem Licht:** wenig Aufwand, Wiesen und Bäume bleiben grob.
- **Ganz natürlicher Stil:** größte Wirkung, aber jedes Modell müsste neu gebaut werden.
- **Mittelweg:** neue Natur, vorhandene Bauteile mit Struktur. **Gewählt [Tom].**

## Umfang

- **Bäume und Büsche** (`render/trees.ts`): Äste mit Rinde, Blattwerk aus Karten. Drei Detailstufen und eine eigene, einfache Schattenform.
- **Gras und Blumen** (`render/world.ts`): gebogene Halme in Kacheln von 12 m bis 60 m Entfernung, eine Kachel je Bild nachgeladen.
- **Boden:** weiche Übergänge zwischen Landschaften, Struktur für Gras, Sand und Fels.
- **Bauteile und Möbel** (`render/surface.ts`): Struktur für Holz, Stein, Putz, Reet und Dachziegel, abgeleitet aus der Grundfarbe. Anstriche bleiben erhalten.
- **Wasser und Himmel** (`render/sky.ts`): runde Wellen, Schaum am Ufer, plastischere Wolken.
- **Licht** (`render/post.ts`): weiche Schatten in Ecken, Lichtschein um Lampen und Sonne. Entfällt in der niedrigen Stufe.
- **Tiere:** gleiche Körperteile, aber rundlich.

## Grenzen

- Spielregeln, Kollisionen, Spielstände, Karte und Bedienung ändern sich nicht.
- Keine fremden Dateien: Alle Texturen entstehen im Code.
- Ziel: im Schnitt mindestens 60 Bilder pro Sekunde in 1920×1080, hohe Stufe, auf RTX 3070 Ti, auch im dichten Wald.

## Einbau

1. Sicherungskopie von `src` und der jetzigen EXE anlegen, denn das Projekt hat keine Versionsverwaltung.
2. Geprüfte Dateien aus der Testkopie übernehmen, Messhilfen entfernen.
3. Regeltests und alle Prüfläufe im echten Spiel, dazu ein alter Spielstand.
4. Neue portable EXE bauen und prüfen.

## Bewusst offen

- Einzelne langsamere Bilder im Wald (rund 50 ms) sind noch nicht beseitigt.
- An manchen Hausecken flimmern zwei Flächen. Das war schon vorher so und ist nicht Teil dieser Arbeit.
