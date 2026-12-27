/** Wo ein Kleidungsstück getragen wird. */
export type WearSlot = 'head' | 'body' | 'feet';
export interface ItemDef { name: string; stack: number; food?: number; warm?: number; tool?: 'axe' | 'pick'; tier?: number; wear?: number; slot?: WearSlot; light?: boolean; desc?: string }
const m = (name: string, desc = ''): ItemDef => ({ name, stack: 99, desc });
const f = (name: string, food: number, warm = 0): ItemDef => ({ name, stack: 99, food, warm, desc: `Sättigung +${food}${warm ? `, Wärme +${warm}` : ''}` });

export const ITEMS = {
  wood: m('Holz'), stone: m('Stein'), fiber: m('Fasern'), clay: m('Lehm'), sand: m('Sand'),
  copper_ore: m('Kupfererz'), iron_ore: m('Eisenerz'), crystal: m('Kristall'),
  plank: m('Bretter'), rope: m('Seil'), cloth: m('Stoff'), coal: m('Holzkohle'), brick: m('Ziegel'),
  copper: m('Kupferbarren'), iron: m('Eisenbarren'), glass: m('Glas'),
  obsidian: m('Obsidian'), frost: m('Frostkristall'), petal: m('Blütenblätter'), glowcap: m('Leuchtpilz'), shell: m('Muschel'), pearl: m('Perle'), gold: m('Goldmünze'),
  dye: m('Farbe', 'Zum Anstreichen: Baumenü, Reiter Farbe'),
  bottle: { name: 'Flaschenpost', stack: 99, desc: 'Rechtsklick: öffnen und Schatzkarte lesen' } as ItemDef,
  tin_ore: m('Zinnerz', 'Vom Meeresgrund, für Bronze'), bronze: m('Bronzebarren', 'Rostet auch im Meer nicht'), gear: m('Zahnrad', 'Für Maschinen'), kelp: m('Seetang'), coral: m('Koralle'),
  berry: f('Beeren', 6), mushroom: f('Pilz', 5), apple: f('Apfel', 9), carrot: f('Karotte', 8), pumpkin: f('Kürbis', 12), coconut: f('Kokosnuss', 14),
  roast_mushroom: f('Pilzspieß', 22, 10), baked_apple: f('Bratapfel', 26, 12), jam: f('Beerenmus', 28, 5),
  stew: f('Gemüseeintopf', 55, 30), soup: f('Kürbissuppe', 60, 35), tea: f('Beerentee', 8, 45), petal_tea: f('Blütentee', 12, 60), coco_pudding: f('Kokospudding', 65, 15),
  herring: m('Hering'), mackerel: m('Makrele'), carp: m('Karpfen'), pike: m('Hecht'), tuna: m('Thunfisch'), moonfish: m('Mondfisch'),
  koi: m('Koi'), emberfish: m('Glutbarsch'), parrotfish: m('Papageifisch'), icetrout: m('Eisforelle'), gloweel: m('Leuchtaal'),
  fillet: m('Fischfilet', 'Zum Kochen am Lagerfeuer'),
  grilled_fish: f('Grillfisch', 38, 15), fish_soup: f('Fischsuppe', 70, 40), coco_fish: f('Kokosfisch', 80, 25), algae_soup: f('Algensuppe', 45, 35),
  rod: { name: 'Angel', stack: 1, desc: 'In der Schnellleiste auswählen und aufs Wasser klicken' } as ItemDef,
  axe1: { name: 'Steinaxt', stack: 1, tool: 'axe', tier: 1, desc: 'Fällt Bäume' },
  axe2: { name: 'Kupferaxt', stack: 1, tool: 'axe', tier: 2, desc: 'Fällt Bäume schneller' },
  axe3: { name: 'Eisenaxt', stack: 1, tool: 'axe', tier: 3, desc: 'Fällt Bäume am schnellsten' },
  pick1: { name: 'Steinspitzhacke', stack: 1, tool: 'pick', tier: 1, desc: 'Baut Fels, Lehm und Kupfer ab' },
  pick2: { name: 'Kupferspitzhacke', stack: 1, tool: 'pick', tier: 2, desc: 'Baut auch Eisen ab' },
  pick3: { name: 'Eisenspitzhacke', stack: 1, tool: 'pick', tier: 3, desc: 'Baut auch Kristall ab' },
  torch: { name: 'Fackel', stack: 99, light: true, desc: 'In der Schnellleiste auswählen, um Licht zu haben' },
  helmet: { name: 'Taucherhelm', stack: 1, wear: 0.5, slot: 'head', desc: 'Angezogen reicht die Luft beim Tauchen 150 Sekunden, und er leuchtet unter Wasser' },
  hat: { name: 'Wollmütze', stack: 1, wear: 1, slot: 'head', desc: 'Hält warm, wenn du sie anziehst' },
  cloak: { name: 'Wetterumhang', stack: 1, wear: 1.5, slot: 'body', desc: 'Hält warm, wenn du ihn anziehst' },
  boots: { name: 'Gefütterte Stiefel', stack: 1, wear: 1, slot: 'feet', desc: 'Halten warm, wenn du sie anziehst' },
} satisfies Record<string, ItemDef>;
export type ItemId = keyof typeof ITEMS;
export const item = (id: ItemId): ItemDef => ITEMS[id];
export type Cost = Partial<Record<ItemId, number>>;
export const costEntries = (c: Cost) => Object.entries(c) as [ItemId, number][];
