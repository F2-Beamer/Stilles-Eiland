# Baukomfort, Angeln, Wegweiser

**Baukomfort:** Bauschritte (setzen, abreißen, streichen, verschieben) landen auf einem Stapel mit höchstens 60 Einträgen. Er gilt nur für die laufende Sitzung. Zurücknehmen verrechnet Rohstoffe über `propWorth` und `pieceWorth`. Weggeräumte Pflanzen kommen nicht zurück. Möbel tragen `color`; gestrichen wird nur ihre vorherrschende Farbe (`paintProp`).

**Angeln:** Regeln in `src/core/fishing.ts` (Arten, Biss, Einholen), Ablauf und Darstellung in `src/game/angler.ts`. Kein Verlust außer dem Fisch selbst: Die Angel nutzt sich nicht ab. Das Gewässer bestimmt `Terrain.water`. `fish` im Spielstand ist das Fischbuch.

**Wegweiser:** Möbelstück mit `name`. Reisen ist kostenlos und braucht keine Spielzeit. Das Boot bleibt, wo es ist.

**Forschung:** Angelkunst (ohne Voraussetzung), Wegweiser (nach Leichter Schritt). Weitblick folgt jetzt auf Wegweiser; bereits Erforschtes bleibt.
