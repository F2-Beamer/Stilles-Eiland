import type { ItemId } from './items';
import type { Mat, PieceType } from './building';
import type { PropType } from './props';
import type { GameState } from './state';

export type Branch = 'Handwerk' | 'Baukunst' | 'Wohnen' | 'Entdecken';
export const BRANCHES: Branch[] = ['Handwerk', 'Baukunst', 'Wohnen', 'Entdecken'];
/** Was eine Forschung freigibt. */
export type Key = `prop:${PropType}` | `mat:${Mat}` | `piece:${PieceType}` | `make:${ItemId}`;
/** x und y: Platz im Baum. icon: Schlüssel der gerenderten Bilder. */
export interface Research { id: string; name: string; branch: Branch; x: number; y: number; cost: number; needs: string[]; opens: Key[]; icon: string; desc: string }
const n = (branch: Branch, x: number, y: number, id: string, name: string, cost: number, needs: string[], icon: string, opens: Key[], desc: string): Research => ({ id, name, branch, x, y, cost, needs, opens, icon, desc });

export const RESEARCH: Research[] = [
  n('Handwerk', 0.5, 0, 'workbench', 'Werkbank', 3, [], 'o:workbench', ['prop:workbench'], 'Hier entstehen Bretter und bessere Werkzeuge.'),
  n('Handwerk', 0.5, 1, 'furnace', 'Schmelzofen', 5, ['workbench'], 'o:furnace', ['prop:furnace'], 'Schmilzt Erz zu Metall, Sand zu Glas und Lehm zu Ziegeln.'),
  n('Handwerk', 0, 2, 'copper', 'Kupferwerkzeug', 6, ['furnace'], 'pick2', ['make:axe2', 'make:pick2'], 'Kupferaxt und Kupferspitzhacke. Damit baust du Eisen ab.'),
  n('Handwerk', 1, 2, 'lights', 'Lampen', 5, ['furnace'], 'o:lantern', ['prop:lantern', 'prop:candles', 'prop:stonelamp', 'prop:streetlamp', 'prop:pearllamp'], 'Laterne, Kerzenständer, Steinlaterne, Wegleuchte und Perlenlampe.'),
  n('Handwerk', 0, 3, 'iron', 'Eisenwerkzeug', 9, ['copper'], 'pick3', ['make:axe3', 'make:pick3'], 'Eisenaxt und Eisenspitzhacke. Damit baust du Kristall ab.'),
  n('Handwerk', 1, 3, 'mechanics', 'Mechanik', 6, ['iron'], 'gear', ['make:gear', 'prop:waterwheel', 'prop:sawmill', 'prop:autofurnace'], 'Zahnräder, Wasserrad, Sägewerk und ein Ofen, der sich selbst bedient.'),
  n('Baukunst', 2.5, 0, 'stone', 'Steinbau', 4, [], 'p:wall:stone', ['mat:stone', 'prop:path'], 'Alle Bauteile aus Stein, dazu Wegplatten.'),
  n('Baukunst', 2, 1, 'brick', 'Ziegelbau', 6, ['stone', 'furnace'], 'p:wall:brick', ['mat:brick'], 'Alle Bauteile aus Ziegeln.'),
  n('Baukunst', 3, 1, 'roofs', 'Dachformen', 5, ['stone'], 'p:roofcorner:wood', ['piece:roofcorner', 'piece:roofinner', 'piece:roofridge', 'piece:roofwindow', 'piece:chimney'], 'Dachecke, Dachkehle, Dachfirst, Dach mit Fenster und Schornstein.'),
  n('Baukunst', 2, 2, 'windows', 'Große Fenster', 7, ['brick'], 'p:roundwindow:brick', ['piece:roundwindow', 'piece:bigwindow', 'piece:arch', 'piece:shutters', 'piece:gablewindow'], 'Rundfenster, Panoramafenster, Torbogen, Fenster mit Läden und Giebel mit Fenster.'),
  n('Baukunst', 3, 2, 'details', 'Zierwerk', 5, ['roofs'], 'p:column:stone', ['piece:column', 'piece:railing', 'piece:trellis', 'piece:beam'], 'Runde Säule, Geländer, Rankgitter und Querbalken.'),
  n('Wohnen', 4.5, 0, 'loom', 'Webstuhl', 5, ['workbench'], 'o:loom', ['prop:loom'], 'Webt Stoff und warme Kleidung.'),
  n('Wohnen', 4, 1, 'furniture', 'Möbel', 5, ['loom'], 'o:sofa', ['prop:table', 'prop:chair', 'prop:shelf', 'prop:rug', 'prop:bigtable', 'prop:sofa', 'prop:wardrobe'], 'Tisch, Stuhl, Regal, Teppich, lange Tafel, Sofa und Kleiderschrank.'),
  n('Wohnen', 5, 1, 'yard', 'Gartenkunst', 6, ['loom'], 'o:swing', ['prop:palmpot', 'prop:barrel', 'prop:crates', 'prop:rosearch', 'prop:hammock', 'prop:swing', 'prop:birdhouse', 'prop:sundial'], 'Schaukel, Hängematte, Blütenbogen, Vogelhaus, Sonnenuhr, Topfpalme, Fass und Kisten.'),
  n('Wohnen', 4, 2, 'kitchen', 'Küche und Bad', 7, ['furniture'], 'o:kitchen', ['prop:kitchen', 'prop:bathtub'], 'Küchenzeile zum Kochen im Haus und Badewanne.'),
  n('Wohnen', 4, 3, 'art', 'Musik und Kunst', 8, ['kitchen'], 'o:piano', ['prop:piano', 'prop:globe', 'prop:easel'], 'Klavier, Globus und Staffelei.'),
  n('Entdecken', 7, 0, 'fishing', 'Angelkunst', 4, [], 'rod', ['prop:aquarium'], 'Fische beißen deutlich schneller an. Dazu ein Aquarium für deinen Fang.'),
  n('Entdecken', 6, 0, 'tent', 'Reisezelt', 4, ['loom'], 'o:tent', ['prop:tent'], 'Zum Übernachten unterwegs.'),
  n('Entdecken', 6, 1, 'boat', 'Segelboot', 7, ['tent'], 'o:boat', ['prop:boat'], 'Bringt dich zu den fünf Nachbarinseln.'),
  n('Entdecken', 7, 1, 'step', 'Leichter Schritt', 6, ['tent'], 'boots', [], 'Du rennst 15 % schneller.'),
  n('Entdecken', 6, 2, 'sail', 'Großes Segel', 8, ['boat'], 'cloth', [], 'Dein Boot fährt 30 % schneller.'),
  n('Entdecken', 6, 3, 'diving', 'Tauchen', 6, ['boat'], 'helmet', ['make:helmet', 'prop:corallamp', 'prop:shipbell', 'prop:anchor'], 'Taucherhelm, Korallenlampe, Schiffsglocke und Anker. Zeigt dir versunkene Schiffe auf der Karte.'),
  n('Entdecken', 7, 2, 'travel', 'Wegweiser', 6, ['step'], 'o:signpost', ['prop:signpost'], 'Stell Wegweiser auf und reise zwischen ihnen hin und her.'),
  n('Entdecken', 7, 3, 'sight', 'Weitblick', 7, ['travel'], 'o:telescope', [], 'Du deckst beim Laufen und Segeln einen größeren Umkreis der Karte auf.'),
];
export const research = (id: string) => RESEARCH.find(r => r.id === id)!;
const BY_KEY = new Map(RESEARCH.flatMap(r => r.opens.map(k => [k as string, r] as const)));

type S = Pick<GameState, 'research' | 'creative'>;
export const knows = (s: S, id: string) => s.creative || s.research.includes(id);
/** Die noch fehlende Forschung, oder null, wenn nichts im Weg steht. */
export function lockedBy(s: S, ...keys: Key[]): Research | null {
  for (const k of keys) { const r = BY_KEY.get(k); if (r && !knows(s, r.id)) return r; }
  return null;
}
/** Wissenspunkte ergeben sich ganz aus dem, was man erlebt hat. */
export const earned = (s: GameState) => new Set(s.known).size + 2 * (s.done.length + (s.stats.treasure ?? 0)) + 3 * (s.found.length + (s.stats.isles ?? 0));
export const points = (s: GameState) => Math.max(0, earned(s) - s.spent);
export const missing = (s: S, r: Research) => r.needs.filter(id => !knows(s, id)).map(research);
export const canStudy = (s: GameState, r: Research) => !knows(s, r.id) && !missing(s, r).length && points(s) >= r.cost;
export function study(s: GameState, id: string): boolean {
  const r = RESEARCH.find(x => x.id === id); if (!r || !canStudy(s, r)) return false;
  s.spent += r.cost; s.research.push(id); return true;
}
/** Für Spielstände von vor dem Forschungsbaum: alles, was man schon gebaut oder hergestellt hat, samt Voraussetzungen. */
export function inherit(s: Pick<GameState, 'stats' | 'props' | 'pieces'>): string[] {
  const out = new Set<string>(), had = (k: Key) => {
    const [kind, id] = k.split(':');
    if (kind === 'make') return !!s.stats['made:' + id];
    // Das Material abgerissener Teile steht nicht im Spielstand: Wer gebaut hat, behält Stein; wer Ziegel gebrannt hat, Ziegel.
    if (kind === 'mat') return s.pieces.some(p => p.mat === id) || (id === 'stone' ? !!s.stats['built:foundation'] : !!s.stats['made:' + id]);
    return !!s.stats['built:' + id] || s.props.some(p => p.type === id) || s.pieces.some(p => p.type === id);
  };
  const take = (r: Research) => { if (out.has(r.id)) return; r.needs.forEach(i => take(research(i))); out.add(r.id); };
  for (const r of RESEARCH) if (r.opens.some(had)) take(r);
  return [...out];
}
