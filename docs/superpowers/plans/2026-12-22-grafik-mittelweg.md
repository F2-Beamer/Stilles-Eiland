# Grafik-Mittelweg: Einbauplan

**Ziel:** Die in der Testkopie geprüfte Grafik ins echte Spiel übernehmen und die portable EXE ersetzen.
**Entwurf:** `docs/superpowers/specs/2026-12-22-grafik-mittelweg-design.md` (freigegeben am 22.12.2026)
**Ausführung:** direkt in dieser Sitzung.

## Randbedingungen
- Spielregeln, Kollisionen, Spielstände, Karte und Bedienung bleiben gleich.
- Keine fremden Dateien, im Schnitt mindestens 60 Bilder pro Sekunde (1920×1080, hoch).

## Worauf besonders zu achten ist
- Alter Spielstand muss laden (`inseln.mjs`).
- Die Messhilfe `__dbg` darf nicht im Spiel landen.
- Die Sicherung darf weder mitgetestet noch mitverpackt werden.

## Schritte
- [x] 1. `src` und EXE nach `sicherung/2026-12-22-vor-grafik` kopieren, Prüfsumme vergleichen
- [x] 2. Übernehmen: `core/parts.ts`, `main.ts` (ohne `__dbg`), `render/{animals,builds,geo,sky,world,post,surface,trees}.ts`
- [x] 3. Geweih: Test, dass jeder Ast an der Stange ansetzt (`tests/parts.test.ts`), dann `deer()` korrigieren
- [x] 4. `npm run check`, `npm test`, `npm run build`
- [x] 5. Prüfläufe: komfort, angeln, verschieben, minimap, durchlauf, inseln, inhalte; Tempo messen
- [x] 6. `npm run dist`, `tools/paket.mjs`, LIESMICH und Status des Entwurfs nachziehen
