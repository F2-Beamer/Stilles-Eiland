import type { GameState } from './state';
import { BLUEPRINTS } from './props';
import { FISH_IDS } from './fishing';

export interface Goal { id: string; title: string; hint: string; done(s: GameState): boolean; progress?(s: GameState): string }
const st = (s: GameState, k: string) => s.stats[k] ?? 0;
const built = (s: GameState, k: string) => st(s, 'built:' + k) > 0;
const sum = (s: GameState, k: string[]) => k.reduce((n, x) => n + st(s, 'built:' + x), 0);
const made = (s: GameState, k: string) => st(s, 'made:' + k) > 0;

export const GOALS: Goal[] = [
  { id: 'gather', title: 'Sammle Äste, Kiesel und Fasern', hint: 'Schau etwas am Boden an und drücke E.', done: s => ['wood', 'stone', 'fiber'].every(k => s.known.includes(k)) },
  { id: 'axe', title: 'Stelle eine Steinaxt her', hint: 'Das Herstellen findest du im Inventar (Tab).', done: s => ['axe1', 'axe2', 'axe3'].some(k => made(s, k)) },
  { id: 'study', title: 'Erforsche die Werkbank', hint: 'Öffne mit F den Forschungsbaum. Wissen bekommst du für alles Neue.', done: s => s.creative || s.research.includes('workbench') },
  { id: 'bench', title: 'Baue eine Werkbank', hint: 'Öffne mit B das Baumenü, Reiter Einrichtung.', done: s => built(s, 'workbench') },
  { id: 'hut', title: 'Baue eine kleine Hütte', hint: 'Fundament, drei Wände, eine Tür und ein Dach.', done: s => built(s, 'foundation') && sum(s, ['door', 'doubledoor']) >= 1 && sum(s, ['wall', 'window', 'roundwindow', 'bigwindow', 'arch', 'timber', 'shutters']) >= 3 && sum(s, ['roof', 'roofwindow', 'roofcorner', 'roofridge', 'floor']) >= 1 },
  { id: 'fire', title: 'Zünde ein Lagerfeuer an', hint: 'Es wärmt dich, und du kannst daran kochen.', done: s => built(s, 'campfire') || built(s, 'fireplace') },
  { id: 'bed', title: 'Schlafe in einem Bett', hint: 'Ab 20 Uhr kannst du bis zum Morgen schlafen.', done: s => st(s, 'slept') > 0 },
  { id: 'poi', title: 'Entdecke einen besonderen Ort', hint: 'Halte Ausschau nach Türmen, Ruinen und Steinkreisen.', done: s => s.found.length > 0 },
  { id: 'bp', title: 'Finde einen Bauplan', hint: 'Baupläne liegen in Truhen an besonderen Orten.', done: s => s.blueprints.length > 0 },
  { id: 'copper', title: 'Schmelze Kupfer', hint: 'Adern gibt es im Nadelwald. Erforsche und baue einen Schmelzofen.', done: s => made(s, 'copper') },
  { id: 'garden', title: 'Lege ein Beet an und ernte', hint: 'Mit E pflanzt du eine Karotte oder einen Kürbis.', done: s => st(s, 'harvest') > 0 },
  { id: 'fish', title: 'Fange einen Fisch', hint: 'Eine Angel stellst du aus Holz und Seil her. Wähle sie aus und klicke aufs Wasser.', done: s => Object.keys(s.fish).length > 0 },
  { id: 'net', title: 'Stelle ein Fischernetz auf', hint: 'Es steht im flachen Wasser und fängt von selbst. Du findest es im Baumenü bei den Stationen.', done: s => built(s, 'net') },
  { id: 'paint', title: 'Streiche dein Haus', hint: 'Farbe machst du aus Beeren und Lehm. Dann: Baumenü, Reiter Farbe.', done: s => st(s, 'painted') > 0 },
  { id: 'boat', title: 'Baue ein Segelboot', hint: 'Erforsche es mit F. Du brauchst Bretter, Seil und Stoff.', done: s => built(s, 'boat') },
  { id: 'isle', title: 'Segle zu einer Nachbarinsel', hint: 'Fünf Inseln liegen rund um deine Heimat. Achte auf den Horizont.', done: s => st(s, 'isles') > 0 },
  { id: 'treasure', title: 'Grabe einen Schatz aus', hint: 'An Stränden liegt Flaschenpost. Öffne sie im Inventar mit Rechtsklick.', done: s => st(s, 'treasure') > 0 },
  { id: 'peak', title: 'Steige über die Schneegrenze', hint: 'Die Gipfel liegen im Norden. Zieh dir vorher im Inventar etwas Warmes an.', done: s => st(s, 'snow') > 0 },
  { id: 'iron', title: 'Schmelze Eisen', hint: 'Adern gibt es hoch in den Bergen. Du brauchst eine Kupferspitzhacke.', done: s => made(s, 'iron') },
  { id: 'machine', title: 'Lass eine Maschine für dich arbeiten', hint: 'Erforsche Mechanik. Stell ein Sägewerk mit einem Wasserrad in der Nähe auf und leg mit E Holz hinein.', done: s => st(s, 'machine') > 0 },
  { id: 'sunken', title: 'Tauche zu einem versunkenen Schiff', hint: 'Seine Masten ragen vor der Küste aus dem Meer. Umschalt taucht ab, Leertaste auf.', done: s => st(s, 'sunken') > 0 },
  { id: 'all', title: 'Finde alle zehn Baupläne', hint: 'Von Türmen aus entdeckst du weitere Orte.', done: s => BLUEPRINTS.every((_, i) => s.blueprints.includes(i)), progress: s => `${s.blueprints.filter(i => i < 10).length} von ${BLUEPRINTS.length}` },
  { id: 'isles', title: 'Besuche alle fünf Nachbarinseln', hint: 'Jede verbirgt einen eigenen Bauplan.', done: s => st(s, 'isles') >= 5, progress: s => `${st(s, 'isles')} von 5` },
  { id: 'fishbook', title: 'Fülle dein Fischbuch', hint: 'Jede Insel hat eigene Fische. Im Tagebuch steht, wo sie leben.', done: s => FISH_IDS.every(k => s.fish[k]), progress: s => `${Object.keys(s.fish).length} von ${FISH_IDS.length}` },
  { id: 'light', title: 'Baue den Leuchtturm', hint: 'Er strahlt nachts über die ganze Insel.', done: s => built(s, 'lighthouse') },
];
/** Trägt neu erreichte Ziele ein und gibt sie zurück. */
export function update(s: GameState): Goal[] {
  const fresh = GOALS.filter(g => !s.done.includes(g.id) && g.done(s));
  for (const g of fresh) s.done.push(g.id);
  return fresh;
}
export const current = (s: GameState) => GOALS.find(g => !s.done.includes(g.id));
