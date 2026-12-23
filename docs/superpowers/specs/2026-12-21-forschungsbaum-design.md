# Forschungsbaum (Freischalten)

**Ziel:** Jeder Fund soll einen Nutzen haben. Forschung schaltet Bauteile, Einrichtung, Werkzeuge und kleine Fähigkeiten frei.

**Gewählt:** Freischalten (A). Verworfen: nur Verbesserungen ohne Sperren (B), weil der Baum dann kaum Bedeutung hätte.

- Taste F öffnet den Baum: vier Zweige, 20 Forschungen, `src/core/research.ts`.
- Wissenspunkte werden aus dem Spielstand berechnet, nicht hochgezählt: 1 je bekanntem Gegenstand, 2 je Ziel und Schatz, 3 je Ort und Nachbarinsel. Gespeichert sind nur `research` und `spent`. Schätze sind unbegrenzt, Punkte gehen also nie aus.
- Von Anfang an frei: Holz und Reet, einfache Bauteile, Steinwerkzeug, Lagerfeuer, Bett, Truhe, Beet, Blumentopf.
- Baupläne aus Truhen bleiben eine eigene, unabhängige Bedingung. Kreativmodus: alles frei.
- Alte Spielstände: Was gebaut oder hergestellt wurde, ist samt Voraussetzungen kostenlos erforscht.
- Bereits Gebautes bleibt immer stehen und benutzbar.
