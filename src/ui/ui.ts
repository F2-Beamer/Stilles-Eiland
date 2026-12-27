import type { Game, Tool } from '../game/game';
import { item, costEntries, type Cost, type ItemId } from '../core/items';
import { WEAR, moveWorn, warmthOf, wearIndex } from '../core/clothes';
import { shield } from '../core/needs';
import { count, has, transfer, HOTBAR, type Inv } from '../core/inventory';
import { RECIPES, visible, type Recipe, type Station } from '../core/recipes';
import { PIECES, MAT_NAME, COLORS, pieceCost, type Mat, type PieceType } from '../core/building';
import { MACHINES, accepts, takes } from '../core/machines';
import { PROPS, propDef, unlocked, matBlueprint, BLUEPRINTS, ISLAND_BLUEPRINTS, blueprintName, SUNK_BLUEPRINT, type PropType } from '../core/props';
import { RESEARCH, BRANCHES, canStudy, knows, lockedBy, missing, points } from '../core/research';
import { GOALS, current } from '../core/journal';
import { clock, dayNo } from '../core/time';
import { POI_COUNT } from '../core/terrain';
import type { GameState } from '../core/state';
import { FISH_IDS, fishDef } from '../core/fishing';
import type { Prop } from '../core/props';
import type { Settings } from '../game/settings';
import type { Sound } from '../game/audio';
import { clickMap, drawCompass, drawMap, drawMinimap, openMap, panMap, zoomMap } from './map';

export type Panel = 'inv' | 'build' | 'map' | 'chest' | 'journal' | 'research' | 'pause' | 'settings' | 'travel' | null;
export interface Slot { i: number; state: GameState | null; broken: boolean }
export interface Actions {
  start(slot: number, name: string, seed: number | null, creative: boolean): void; load(slot: number): void; remove(slot: number): void;
  travel(to: Prop): void; resume(): void; toMenu(): void; quit(): void; save(): void; settings(s: Settings): void;
}
const $ = <T extends HTMLElement = HTMLElement>(q: string, p: ParentNode = document) => p.querySelector<T>(q)!;
const zoom = () => +getComputedStyle(document.documentElement).getPropertyValue('--z') || 1;
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const STATION: Record<Station, string> = { workbench: 'Werkbank', campfire: 'Lagerfeuer', furnace: 'Schmelzofen', loom: 'Webstuhl' };

export class UI {
  panel: Panel = null; game: Game | null = null;
  private root = $('#ui'); private chest: { inv: Inv; title: string; m?: Prop } | null = null; private drag: { inv: Inv; i: number } | null = null;
  private mat: Mat = 'wood'; private tab: 'house' | 'props' | 'paint' = 'house'; private group: Recipe['group'] = 'Werkzeug'; private back: Panel = null; private post: Prop | null = null; private jtab: 'plans' | 'fish' = 'plans'; private sig = ''; private node = '';
  constructor(private icons: Record<string, string>, private act: Actions, private snd: Sound, public settings: Settings) {
    this.root.innerHTML = `
      <div id="hud" hidden>
        <div class="goal"><b></b><span></span></div>
        <canvas id="compass"></canvas>
        <div class="clock"><b></b><span></span></div>
        <canvas id="minimap" hidden></canvas>
        <div class="cross"><i></i></div><div class="prompt"></div><div class="dmg"><i></i></div><div class="reel" hidden><label>Fang</label><div><i></i></div><label>Leine</label><div><i class="t"></i></div></div>
        <div class="needs"><div class="need air" title="Luft" hidden><label>Luft</label><div><i></i></div></div><div class="need food" title="Sättigung"><label>Sättigung</label><div><i></i></div></div><div class="need warm" title="Wärme"><label>Wärme</label><div><i></i></div></div></div>
        <div class="hotbar"></div><div class="tool" hidden></div>
        <div class="keys"><kbd>Tab</kbd> Inventar <kbd>B</kbd> Bauen <kbd>M</kbd> Karte <kbd>J</kbd> Tagebuch <kbd>F</kbd> Forschung<b class="know" hidden></b></div>
      </div>
      <div id="toasts" role="status"></div><div id="panel" hidden></div><div id="menu"></div><div id="fade"></div>`;
    this.root.addEventListener('click', e => { if ((e.target as HTMLElement).closest('button')) this.snd.play('click'); });
    $('#panel').addEventListener('mousedown', e => { if (e.target === e.currentTarget) this.act.resume(); });
  }
  private icon(k: string) { return `<img src="${this.icons[k] ?? ''}" alt="" draggable="false">`; }
  private costHtml(c: Cost) { const inv = this.game!.s.inv, f = this.game!.s.creative; return `<span class="cost">${costEntries(c).map(([id, n]) => { const h = count(inv, id); return `<span class="${f || h >= n ? 'ok' : 'no'}" title="${item(id).name}">${this.icon(id)}${item(id).name} ${f ? n : `${Math.min(h, 999)}/${n}`}</span>`; }).join('')}</span>`; }

  // ---- Menü ----
  menu(slots: Slot[], notice = '') {
    $('#hud').hidden = true; this.close(); const m = $('#menu'); m.hidden = false; m.className = 'title';
    m.innerHTML = `<section><h1>Stilles Eiland</h1><p class="sub">Sammeln, bauen und eine Insel erkunden.</p>${notice ? `<p class="notice">${esc(notice)}</p>` : ''}
      <div class="slots">${slots.map(s => s.state ? `<div class="slot"><button class="go" data-load="${s.i}"><b>${esc(s.state.name)}</b><span>Tag ${dayNo(s.state.time)}, ${this.dur(s.state.played)} gespielt${s.state.creative ? ', Kreativmodus' : ''}</span></button><button class="del" data-del="${s.i}" title="Insel löschen" aria-label="${esc(s.state.name)} löschen">Löschen</button></div>`
        : s.broken ? `<div class="slot"><button class="go" disabled><b>Beschädigter Spielstand</b><span>Er lässt sich nicht mehr lesen</span></button><button class="del" data-del="${s.i}">Löschen</button></div>`
        : `<div class="slot"><button class="go new" data-new="${s.i}"><b>Neue Insel</b><span>Freier Platz ${s.i}</span></button></div>`).join('')}</div>
      <div class="row"><button data-a="set">Einstellungen</button><button data-a="quit">Spiel beenden</button></div></section>`;
    m.onclick = e => {
      const b = (e.target as HTMLElement).closest('button'); if (!b) return; const d = b.dataset;
      if (d.load) this.act.load(+d.load); else if (d.new) this.create(+d.new, slots); else if (d.a === 'quit') this.act.quit(); else if (d.a === 'set') { this.back = null; this.open('settings'); }
      else if (d.del) { if (b.classList.contains('sure')) this.act.remove(+d.del); else { b.classList.add('sure'); b.textContent = 'Wirklich löschen?'; setTimeout(() => { b.classList.remove('sure'); b.textContent = 'Löschen'; }, 3500); } }
    };
  }
  private create(slot: number, slots: Slot[]) {
    const m = $('#menu');
    m.innerHTML = `<section><h1>Neue Insel</h1><form><label>Name<input name="n" maxlength="24" value="Meine Insel" required></label>
      <label>Startwert<input name="s" maxlength="20" placeholder="leer lassen für Zufall"></label>
      <fieldset><legend>Spielart</legend><label class="opt"><input type="radio" name="c" value="0" checked><span><b>Leben auf der Insel</b>Rohstoffe sammeln, essen und warm bleiben. Sterben kannst du nicht.</span></label>
      <label class="opt"><input type="radio" name="c" value="1"><span><b>Kreativmodus</b>Alle Bauteile frei, ohne Kosten, Hunger und Kälte.</span></label></fieldset>
      <div class="row"><button class="main" type="submit">Insel betreten</button><button type="button" data-a="back">Zurück</button></div></form></section>`;
    m.onclick = e => { if ((e.target as HTMLElement).closest('[data-a=back]')) this.menu(slots); }; $<HTMLInputElement>('input[name=n]', m).select();
    $<HTMLFormElement>('form', m).onsubmit = e => {
      e.preventDefault(); const f = new FormData(e.target as HTMLFormElement), q = String(f.get('s')).trim(); let seed: number | null = null;
      if (q) { seed = /^\d{1,9}$/.test(q) ? +q : [...q].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7) % 1e9; }
      this.act.start(slot, String(f.get('n')).trim() || 'Meine Insel', seed, f.get('c') === '1');
    };
  }
  loading(t: string, p: number) { const m = $('#menu'); m.hidden = false; m.onclick = null; m.className = 'load'; m.innerHTML = `<section><h2>${t}</h2><div class="bar"><i style="width:${Math.round(p * 100)}%"></i></div></section>`; }
  play(g: Game) { this.game = g; $('#menu').hidden = true; $('#hud').hidden = false; this.sig = ''; this.refresh(); }
  private dur(s: number) { const m = Math.floor(s / 60); return m < 60 ? `${m} Min.` : `${Math.floor(m / 60)} Std. ${m % 60} Min.`; }

  // ---- HUD ----
  toast(t: string, ic?: string, big = false) {
    const box = $('#toasts'), key = t.replace(/^\+\d+ /, ''), old = [...box.children].find(x => (x as HTMLElement).dataset.k === key && !x.classList.contains('out')) as HTMLElement | undefined;
    if (old && /^\+/.test(t)) { const n = +old.dataset.n! + parseInt(t); old.dataset.n = String(n); $('span', old).textContent = `+${n} ${key}`; clearTimeout(+old.dataset.t!); this.expire(old, 2600); return; }
    if (old) return;
    const e = document.createElement('div'); e.className = big ? 'toast big' : 'toast'; e.dataset.k = key; e.dataset.n = String(parseInt(t) || 0); e.innerHTML = `${ic ? this.icon(ic) : ''}<span></span>`; $('span', e).textContent = t; box.append(e);
    while (box.children.length > 7) box.firstElementChild!.remove(); this.expire(e, big ? 5500 : 2800);
  }
  private expire(e: HTMLElement, ms: number) { e.dataset.t = String(window.setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 350); }, ms)); }
  fade(mid: () => void | Promise<void>, done: () => void) { const f = $('#fade'); f.classList.add('on'); setTimeout(async () => { await mid(); setTimeout(() => { f.classList.remove('on'); done(); }, 700); }, 900); }
  swing() { const c = $('.cross'); c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); }

  frame() {
    const g = this.game; if (!g) return; drawCompass($<HTMLCanvasElement>('#compass'), g);
    const mini = $<HTMLCanvasElement>('#minimap'); if (mini.hidden === this.settings.minimap) { mini.hidden = !this.settings.minimap; $('#toasts').classList.toggle('low', this.settings.minimap); } if (!mini.hidden) drawMinimap(mini, g);
    const fishing = g.angler.active, q = g.angler.reel, box = $('.reel'); box.hidden = !q; if (q) { const [a, b] = box.querySelectorAll<HTMLElement>('i'); a.style.width = `${q.progress * 100}%`; b.style.width = `${Math.min(1, q.tension) * 100}%`; b.classList.toggle('hot', q.tension > 0.65); } $('.prompt').classList.toggle('low', fishing); $('.prompt').classList.toggle('alert', g.angler.phase === 'bite' || !!q?.pulling);
    const t = g.target, note = g.tool ? g.buildNote : fishing ? g.angler.note() : t ? t.prompt : '', key = !g.tool && t && !(t.kind === 'node' && t.n && !/sammeln$/.test(t.prompt)) && (!/(:|%\))/.test(t.prompt) || (t.kind === 'prop' && t.p.type === 'signpost'));
    const h = note ? `${key ? '<kbd>E</kbd> ' : ''}${esc(note)}${!g.tool && t?.kind === 'prop' ? ' <kbd>V</kbd> Verschieben' : ''}` : ''; const p = $('.prompt'); if (p.dataset.h !== h) { p.dataset.h = h; p.innerHTML = h; }
    const air = $('.need.air'), low = g.air < 0.999 && !g.s.creative; if (air.hidden === low) air.hidden = !low; if (low) { $('i', air).style.width = `${g.air * 100}%`; air.classList.toggle('low', g.air < 0.25); }
    const d = g.damage(), bar = $('.dmg'); bar.style.opacity = d ? '1' : '0'; ($('i', bar)).style.width = `${(1 - d) * 100}%`;
  }
  refresh() {
    const g = this.game; if (!g) return; const s = g.s, q = current(s);
    $('.goal b').textContent = q ? q.title : 'Die Insel gehört dir'; $('.goal span').textContent = q ? (q.progress ? `${q.progress(s)}. ${q.hint}` : q.hint) : 'Bau und erkunde, so lange du magst.';
    const w = g.weather; $('.clock b').textContent = clock(s.time); $('.clock span').textContent = `Tag ${dayNo(s.time)}, ${w.rain > 0.3 ? (s.player.y > 54 || g.snowy ? 'Schnee' : 'Regen') : w.mist > 0.3 ? 'Nebel' : w.cloud > 0.55 ? 'bewölkt' : 'klar'}`;
    $('.needs').hidden = s.creative; for (const [k, v] of [['food', s.needs.food], ['warm', s.needs.warm]] as const) { const e = $(`.need.${k}`); $('i', e).style.width = `${v}%`; e.classList.toggle('low', v < 20); }
    const pts = points(s), know = $('.know'); know.hidden = s.creative || !RESEARCH.some(r => canStudy(s, r)); if (know.textContent !== `${pts}`) know.textContent = `${pts}`;
    const sig = JSON.stringify([pts, s.research.length, s.inv, s.worn, g.hot, g.tool, g.held?.id, this.panel, this.chest?.inv, this.chest?.m?.inv, this.chest?.m && g.machineText(this.chest.m), [...g.stations()], s.blueprints.length, s.known.length]);
    if (sig === this.sig) return; this.sig = sig;
    $('.hotbar').innerHTML = s.inv.slice(0, HOTBAR).map((x, i) => `<div class="cell ${i === g.hot ? 'on' : ''}"><small>${i + 1}</small>${x ? `${this.icon(x.id)}${x.n > 1 ? `<em>${x.n}</em>` : ''}` : ''}</div>`).join('');
    const tool = $('.tool'), t = g.tool; tool.hidden = !t; $('.hotbar').classList.toggle('dim', !!t);
    if (t) tool.innerHTML = t.kind === 'demolish' ? `<b>Abreißen</b><span>Du bekommst alle Rohstoffe zurück.</span><span class="k"><kbd>Linksklick</kbd> abreißen <kbd>Z</kbd> zurücknehmen <kbd>X</kbd> zurück zum Bauen <kbd>Rechtsklick</kbd> beenden</span>`
      : t.kind === 'move' ? (g.held ? `<b>${propDef(g.held.type).name} verschieben</b><span class="k"><kbd>Linksklick</kbd> absetzen <kbd>R</kbd> drehen <kbd>Umschalt</kbd> <kbd>R</kbd> fein drehen <kbd>Rechtsklick</kbd> zurück an den alten Platz</span>` : `<b>Verschieben</b><span>Kostet nichts. Inhalt und alles, was darauf steht, kommen mit.</span><span class="k"><kbd>Linksklick</kbd> aufnehmen <kbd>Z</kbd> zurücknehmen <kbd>Rechtsklick</kbd> beenden</span>`)
      : t.kind === 'paint' ? `<b>${t.color < 0 ? 'Farbe entfernen' : `Streichen: ${COLORS[t.color][0]}`}</b>${s.creative || t.color < 0 ? '' : this.costHtml(g.toolCost())}<span class="k"><kbd>Linksklick</kbd> ${t.color < 0 ? 'entfernen' : 'streichen'} <kbd>B</kbd> andere Farbe <kbd>Z</kbd> zurücknehmen <kbd>Rechtsklick</kbd> beenden</span>`
      : `<b>${t.kind === 'piece' ? `${PIECES[t.type].name} aus ${MAT_NAME[t.mat]}` : propDef(t.type).name}${t.color === undefined ? '' : `, ${COLORS[t.color][0]}`}</b>${s.creative ? '' : this.costHtml(g.toolCost())}<span class="k"><kbd>Linksklick</kbd> setzen <kbd>R</kbd> drehen${t.kind === 'prop' || t.type === 'foundation' ? ' <kbd>Umschalt</kbd> <kbd>R</kbd> fein drehen' : ''} <kbd>Rechtsklick</kbd> beenden</span><span class="k"><kbd>Z</kbd> zurücknehmen <kbd>C</kbd> kopieren <kbd>X</kbd> abreißen <kbd>B</kbd> Baumenü</span>`;
    if (this.panel === 'inv' || this.panel === 'chest' || this.panel === 'build' || this.panel === 'research') this.draw();
  }

  // ---- Fenster ----
  open(p: Panel) { this.panel = p; $('#panel').hidden = !p; this.sig = ''; if (p) { this.draw(true); this.refresh(); } }
  close() { this.panel = null; this.chest = null; this.drag = null; $('#panel').hidden = true; $('#panel').innerHTML = ''; this.tip(null); }
  openChest(inv: Inv, title: string, m?: Prop) { this.chest = { inv, title, m }; this.open('chest'); }
  private draw(first = false) {
    const el = $('#panel'), keep = first ? 0 : ($('.scroll', el)?.scrollTop ?? 0);
    ({ inv: () => this.drawInv(el), chest: () => this.drawChest(el), build: () => this.drawBuild(el), map: () => this.drawMapPanel(el), journal: () => this.drawJournal(el), research: () => this.drawResearch(el), pause: () => this.drawPause(el), travel: () => this.drawTravel(el), settings: () => this.drawSettings(el) })[this.panel!]();
    const s = $('.scroll', el); if (s) s.scrollTop = keep;
  }
  private grid(inv: Inv, key: string) { return `<div class="grid" data-inv="${key}">${inv.map((x, i) => `<div class="cell" data-i="${i}">${key === 'a' && i < HOTBAR ? `<small>${i + 1}</small>` : ''}${x ? `${this.icon(x.id)}${x.n > 1 ? `<em>${x.n}</em>` : ''}` : ''}</div>`).join('')}</div>`; }
  private wornHtml() {
    const w = this.game!.s.worn, p = Math.round(shield(warmthOf(w)) * 100);
    return `<div class="worn"><h3>Angezogen</h3><div class="grid" data-inv="w">${WEAR.map((d, k) => `<div class="cell ${w[k] ? '' : 'none'}" data-i="${k}">${this.icon(w[k]?.id ?? d.icon)}<label>${d.name}</label></div>`).join('')}</div><p class="hint">${p ? `Du kühlst ${p} % langsamer aus.` : 'Du trägst nichts Warmes.'}</p></div>`;
  }
  private bindGrid(el: HTMLElement, invs: Record<string, Inv>) {
    el.querySelectorAll<HTMLElement>('.grid').forEach(gr => gr.querySelectorAll<HTMLElement>('.cell').forEach(c => {
      const inv = invs[gr.dataset.inv!], i = +c.dataset.i!, worn = this.game!.s.worn, other = gr.dataset.inv === 'a' ? invs.b : invs.a;
      c.onmouseenter = () => { const x = inv[i]; this.tip(x ? `<b>${item(x.id).name}</b>${item(x.id).desc ? `<span>${item(x.id).desc}</span>` : ''}${item(x.id).food && !this.chest ? '<span>Rechtsklick: essen</span>' : ''}${wearIndex(x.id) >= 0 && !this.chest ? `<span>Rechtsklick: ${inv === worn ? 'ausziehen' : 'anziehen'}</span>` : ''}` : null); };
      c.onmouseleave = () => this.tip(null);
      c.onmousedown = e => {
        e.preventDefault(); if (e.button === 2) { if (this.chest) { if (other) this.send(inv, i, other); } else if (inv === worn) this.game!.takeOff(i); else this.game!.useItem(i); this.redraw(); return; }
        if (e.button) return; if (e.shiftKey && other && this.chest) { this.send(inv, i, other); this.redraw(); return; }
        if (!this.drag && inv[i]) { this.drag = { inv, i }; const f = document.createElement('div'); f.id = 'ghost'; f.innerHTML = this.icon(inv[i]!.id); document.body.append(f); const mv = (q: MouseEvent) => { const z = zoom(); f.style.left = `${q.clientX / z}px`; f.style.top = `${q.clientY / z}px`; }; mv(e); window.addEventListener('mousemove', mv); window.addEventListener('mouseup', () => { window.removeEventListener('mousemove', mv); f.remove(); setTimeout(() => (this.drag = null)); }, { once: true }); }
      };
      c.onmouseup = e => { if (e.button === 0 && this.drag) { const d = this.drag, x = d.inv[d.i], t = inv[i]; if (d.inv !== inv && x && !(this.fits(inv, x.id) && (!t || t.id === x.id || this.fits(d.inv, t.id)))) this.refuse(); else if (moveWorn(d.inv, d.i, inv, i, worn) && (d.inv === worn || inv === worn)) this.snd.play('dress'); this.drag = null; this.learn(); this.redraw(); } };
    }));
  }
  /** In eine Maschine passt nur, was sie verarbeitet; in ihr Fach für Fertiges legt nur sie selbst etwas. */
  private fits(inv: Inv, id: ItemId) { const m = this.chest?.m; return !m || (inv !== m.out && (inv !== m.inv || accepts(m.type, id))); }
  private refuse() { const m = this.chest!.m!; this.snd.play('no'); this.toast(takes(m.type) ? `Das passt nicht hinein: ${propDef(m.type).name}` : 'Hier kannst du nur etwas herausnehmen'); }
  private send(from: Inv, i: number, to: Inv) { const x = from[i]; if (!x) return; if (!this.fits(to, x.id)) return this.refuse(); transfer(from, i, to); this.learn(); }
  private learn() { const s = this.game!.s; for (const x of s.inv) if (x && !s.known.includes(x.id)) s.known.push(x.id); }
  private redraw() { this.sig = ''; this.tip(null); this.refresh(); }
  private tip(h: string | null) { let t = document.getElementById('tip'); if (!h) { t?.remove(); return; } if (!t) { t = document.createElement('div'); t.id = 'tip'; document.body.append(t); } t.innerHTML = h; const e = window.event as MouseEvent | undefined; if (e?.clientX) { const z = zoom(); t.style.left = `${Math.min(innerWidth / z - 270, e.clientX / z + 18)}px`; t.style.top = `${Math.min(innerHeight / z - 90, e.clientY / z + 14)}px`; } }

  private drawInv(el: HTMLElement) {
    const g = this.game!, s = g.s, st = g.stations(), known = new Set(s.known), groups: Recipe['group'][] = ['Werkzeug', 'Material', 'Essen', 'Kleidung'];
    const list = RECIPES.filter(r => r.group === this.group && (s.creative || visible(r, known))).sort((a, b) => +this.can(b, st) - +this.can(a, st));
    el.innerHTML = `<section class="wide two"><div><h2>Inventar</h2>${this.grid(s.inv, 'a')}<p class="hint">Die ersten acht Plätze sind deine Schnellleiste. Ziehen verschiebt, Rechtsklick isst oder zieht Kleidung an.</p>${this.wornHtml()}</div>
      <div><h2>Herstellen</h2><div class="tabs">${groups.map(x => `<button data-g="${x}" class="${x === this.group ? 'on' : ''}">${x}</button>`).join('')}</div>
      <div class="scroll list">${list.map(r => { const at = !r.at || st.has(r.at) || s.creative; return `<button class="rec" data-r="${RECIPES.indexOf(r)}" ${this.can(r, st) ? '' : 'disabled'}>${this.icon(r.out)}<span><b>${item(r.out).name}${r.n > 1 ? ` × ${r.n}` : ''}</b>${this.costHtml(r.cost)}${lockedBy(s, `make:${r.out}`) ? `<span class="at no">Erst erforschen (F): ${lockedBy(s, `make:${r.out}`)!.name}</span>` : r.at ? `<span class="at ${at ? '' : 'no'}">${at ? 'An' : 'Geh näher an'}: ${STATION[r.at]}${r.at === 'campfire' ? ' oder Kamin' : ''}</span>` : ''}</span></button>`; }).join('') || '<p class="hint">Hier erscheint etwas, sobald du passende Rohstoffe gefunden hast.</p>'}</div></div></section>`;
    this.bindGrid(el, { a: s.inv, w: s.worn });
    el.querySelectorAll<HTMLElement>('[data-g]').forEach(b => (b.onclick = () => { this.group = b.dataset.g as Recipe['group']; this.draw(true); }));
    el.querySelectorAll<HTMLElement>('[data-r]').forEach(b => (b.onclick = e => { const r = RECIPES[+b.dataset.r!]; for (let i = 0; i < (e.shiftKey ? 10 : 1); i++) if (!g.craft(r)) break; this.redraw(); }));
  }
  private can(r: Recipe, st: Set<Station>) { const s = this.game!.s; return s.creative || (!lockedBy(s, `make:${r.out}`) && has(s.inv, r.cost) && (!r.at || st.has(r.at))); }
  private drawMachine(el: HTMLElement, m: Prop, out: Inv) {
    const s = this.game!.s, feed = takes(m.type), use = feed ? [...new Set(MACHINES[m.type]!.jobs.flatMap(j => costEntries(j.cost).map(([id]) => id)))] : [];
    el.innerHTML = `<section class="wide two"><div><h2>Inventar</h2>${this.grid(s.inv, 'a')}<p class="hint">${feed ? 'Rechtsklick legt einen Stapel in die Maschine. Ziehen geht auch.' : 'Diese Maschine braucht kein Material.'}</p></div>
      <div class="machine"><h2>${esc(propDef(m.type).name)}</h2><p class="state">${esc(this.game!.machineText(m).replace(/^./, x => x.toUpperCase()))}</p>${feed ? `<h3>Material</h3>${this.grid(m.inv!, 'b')}<p class="hint">Verarbeitet: ${use.map(id => item(id).name).join(', ')}</p>` : ''}
      <h3>Fertig</h3>${this.grid(out, 'c')}<div class="row"><button data-all>Fertiges nehmen</button></div></div></section>`;
    this.bindGrid(el, { a: s.inv, ...(feed ? { b: m.inv! } : {}), c: out } as Record<string, Inv>);
    $('[data-all]', el).onclick = () => { out.forEach((_, i) => transfer(out, i, s.inv)); this.learn(); this.redraw(); };
  }
  private drawChest(el: HTMLElement) {
    const c = this.chest!; if (c.m) return this.drawMachine(el, c.m, c.inv);
    el.innerHTML = `<section class="wide two"><div><h2>Inventar</h2>${this.grid(this.game!.s.inv, 'a')}<p class="hint">Rechtsklick schickt einen Stapel auf die andere Seite.</p></div><div><h2>${esc(c.title)}</h2>${this.grid(c.inv, 'b')}<div class="row"><button data-all>Alles nehmen</button></div></div></section>`;
    this.bindGrid(el, { a: this.game!.s.inv, b: c.inv }); $('[data-all]', el).onclick = () => { c.inv.forEach((_, i) => transfer(c.inv, i, this.game!.s.inv)); this.learn(); this.redraw(); };
  }
  private drawBuild(el: HTMLElement) {
    const s = this.game!.s, open = (b: number | undefined) => unlocked(b, s.blueprints, s.creative);
    const card = (key: string, data: string, name: string, cost: Cost, ok: boolean, lock: string, desc = '') => `<button class="card ${ok ? '' : 'lock'} ${s.creative || has(s.inv, cost) ? '' : 'poor'}" ${data} ${ok ? '' : 'disabled'}>${this.icon(key)}<b>${name}</b>${ok ? `${desc ? `<span>${desc}</span>` : ''}${s.creative ? '' : this.costHtml(cost)}` : `<span>${lock}</span>`}</button>`;
    const mats = (['wood', 'stone', 'brick', 'thatch', 'plaster', 'glass', 'obsidian'] as Mat[]); const matLock = (m: Mat) => !open(matBlueprint(m)) ? 'Du brauchst den passenden Bauplan' : lockedBy(s, `mat:${m}`) ? `Erst erforschen (F): ${lockedBy(s, `mat:${m}`)!.name}` : ''; if (matLock(this.mat)) this.mat = 'wood'; const todo = (r: { name: string } | null) => (r ? `Erst erforschen (F): ${r.name}` : '');
    const house = `<div class="tabs sub">${mats.map(m => `<button data-m="${m}" class="${m === this.mat ? 'on' : ''}" ${matLock(m) ? `disabled title="${matLock(m)}"` : ''}>${MAT_NAME[m]}</button>`).join('')}</div>
      <div class="scroll cards">${(Object.keys(PIECES) as PieceType[]).filter(t => PIECES[t].mats.includes(this.mat)).map(t => card(`p:${t}:${this.mat}`, `data-p="${t}"`, PIECES[t].name, pieceCost(t, this.mat), !lockedBy(s, `piece:${t}`), todo(lockedBy(s, `piece:${t}`)))).join('')}</div>`;
    const props = `<div class="scroll">${(['Station', 'Maschine', 'Möbel', 'Garten'] as const).map(gr => `<h3>${gr === 'Station' ? 'Stationen' : gr === 'Maschine' ? 'Maschinen' : gr}</h3><div class="cards">${(Object.keys(PROPS) as PropType[]).filter(t => propDef(t).group === gr).map(t => { const d = propDef(t); return card(`o:${t}`, `data-o="${t}"`, d.name, d.cost, open(d.blueprint) && !lockedBy(s, `prop:${t}`), lockedBy(s, `prop:${t}`) ? todo(lockedBy(s, `prop:${t}`)) : d.blueprint === 10 ? 'Finde alle zehn Baupläne' : 'Bauplan noch nicht gefunden', d.desc); }).join('')}</div>`).join('')}</div>`;
    const dyes = `<p class="hint">Wähle eine Farbe und klicke dann Bauteile oder Möbel an. Dunkle Balken behalten ihre Farbe.${s.creative ? '' : ` Du hast ${count(s.inv, 'dye')} Farbe, jedes Stück braucht eine.`}</p><div class="scroll swatches">${COLORS.map(([n, c], i) => `<button data-c="${i}"><i style="background:#${c.toString(16).padStart(6, '0')}"></i>${n}</button>`).join('')}<button data-c="-1"><i class="none"></i>Farbe entfernen</button></div>`;
    el.innerHTML = `<section class="wide"><header><h2>Bauen</h2><div class="tabs"><button data-t="house" class="${this.tab === 'house' ? 'on' : ''}">Gebäude</button><button data-t="props" class="${this.tab === 'props' ? 'on' : ''}">Einrichtung</button><button data-t="paint" class="${this.tab === 'paint' ? 'on' : ''}">Farbe</button></div><button data-v>Verschieben</button><button data-x>Abreißen</button></header>${this.tab === 'house' ? house : this.tab === 'props' ? props : dyes}</section>`;
    const pick = (t: Tool) => { this.game!.setTool(t); this.act.resume(); };
    el.querySelectorAll<HTMLElement>('[data-t]').forEach(b => (b.onclick = () => { this.tab = b.dataset.t as 'house'; this.draw(true); }));
    el.querySelectorAll<HTMLElement>('[data-c]').forEach(b => (b.onclick = () => pick({ kind: 'paint', color: +b.dataset.c! })));
    el.querySelectorAll<HTMLElement>('[data-m]').forEach(b => (b.onclick = () => { this.mat = b.dataset.m as Mat; this.draw(true); }));
    el.querySelectorAll<HTMLElement>('[data-p]').forEach(b => (b.onclick = () => pick({ kind: 'piece', type: b.dataset.p as PieceType, mat: this.mat })));
    el.querySelectorAll<HTMLElement>('[data-o]').forEach(b => (b.onclick = () => pick({ kind: 'prop', type: b.dataset.o as PropType }))); $('[data-x]', el).onclick = () => pick({ kind: 'demolish' }); $('[data-v]', el).onclick = () => pick({ kind: 'move' });
  }
  private drawMapPanel(el: HTMLElement) {
    const s = this.game!.s; el.innerHTML = `<section class="map"><header><h2>Karte</h2><p class="hint">${s.found.length} von ${POI_COUNT} Orten entdeckt. Mausrad zoomt, Ziehen verschiebt, ein Klick setzt oder entfernt eine Markierung.</p></header><canvas></canvas></section>`;
    const c = $<HTMLCanvasElement>('canvas', el); const g = this.game!; openMap(g); drawMap(c, g);
    const at = (e: MouseEvent) => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height]; }; let last: number[] | null = null, way = 0;
    c.onmousedown = e => { if (e.button === 0) { last = at(e); way = 0; } };
    c.onmousemove = e => { if (!last) return; if (!(e.buttons & 1)) { last = null; return; } const q = at(e); way += Math.hypot(q[0] - last[0], q[1] - last[1]); if (way > 5) { panMap(q[0] - last[0], q[1] - last[1]); drawMap(c, g); } last = q; };
    c.onmouseup = e => { if (last && way <= 5) { const [x, y] = at(e); clickMap(g, x, y); drawMap(c, g); } last = null; };
    c.onwheel = e => { e.preventDefault(); const [x, y] = at(e); zoomMap(x, y, e.deltaY); drawMap(c, g); };
  }
  private drawJournal(el: HTMLElement) {
    const s = this.game!.s, cur = current(s);
    el.innerHTML = `<section class="wide two"><div><h2>Reisetagebuch</h2><ul class="scroll goals">${GOALS.map(g => { const d = s.done.includes(g.id); return `<li class="${d ? 'done' : g === cur ? 'cur' : ''}"><b>${g.title}</b><span>${d ? 'Geschafft' : `${g.progress ? `${g.progress(s)}. ` : ''}${g.hint}`}</span></li>`; }).join('')}</ul></div>
      <div><div class="tabs jt"><button data-j="plans" class="${this.jtab === 'plans' ? 'on' : ''}">Baupläne</button><button data-j="fish" class="${this.jtab === 'fish' ? 'on' : ''}">Fischbuch</button></div>${this.jtab === 'fish' ? `<ul class="scroll fishes">${FISH_IDS.map(id => { const b = s.fish[id]; return `<li class="${b ? '' : 'no'}">${this.icon(id)}<b>${b ? item(id).name : 'Noch nicht gefangen'}</b><span>${b ? `${b.n} gefangen, bis ${b.max} cm` : ''}</span><span>${fishDef(id).where}</span></li>`; }).join('')}</ul></div></section>` : `<ul class="scroll goals">${[...BLUEPRINTS.keys(), ...Object.keys(ISLAND_BLUEPRINTS).map(Number)].map(i => { const d = s.blueprints.includes(i); return `<li class="${d ? 'done' : ''}"><b>${d ? blueprintName(i) : 'Noch nicht gefunden'}</b>${i > 10 && !d ? `<span>${i >= SUNK_BLUEPRINT ? 'In einem versunkenen Schiff' : 'Auf einer Nachbarinsel'}</span>` : ''}</li>`; }).join('')}</ul></div></section>`}`;
    el.querySelectorAll<HTMLElement>('[data-j]').forEach(b => (b.onclick = () => { this.jtab = b.dataset.j as 'fish'; this.draw(); }));
  }
  openTravel(p: Prop) { this.post = p; this.open('travel'); }
  private drawTravel(el: HTMLElement) {
    const g = this.game!, p = this.post!, dirs = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'], far = (d: number) => (d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`);
    const list = g.signs(p).map(q => ({ q, d: Math.hypot(q.x - p.x, q.z - p.z), dir: dirs[(Math.round(Math.atan2(q.x - p.x, p.z - q.z) / (Math.PI / 4)) + 8) % 8] })).sort((a, b) => a.d - b.d);
    el.innerHTML = `<section class="small"><h2>Wegweiser</h2><label>Aufschrift<input name="n" maxlength="24" value="${esc(p.name ?? '')}"></label><h3>Wohin?</h3><div class="scroll list">${list.map(({ q, d, dir }) => `<button class="go" data-to="${q.id}"><b>${esc(q.name ?? 'Wegweiser')}</b><span>${far(d)} nach ${dir}</span></button>`).join('') || '<p class="hint">Das ist dein einziger Wegweiser. Stell anderswo einen zweiten auf, dann kannst du zwischen ihnen reisen.</p>'}</div><button data-a="no">Hierbleiben</button></section>`;
    $<HTMLInputElement>('input', el).onchange = e => { const v = (e.target as HTMLInputElement).value.trim(); if (v) p.name = v; else (e.target as HTMLInputElement).value = p.name ?? ''; };
    el.querySelectorAll<HTMLElement>('[data-to]').forEach(b => (b.onclick = () => { const q = g.signs().find(x => x.id === +b.dataset.to!); if (q) this.act.travel(q); })); $('[data-a=no]', el).onclick = () => this.act.resume();
  }
  private drawResearch(el: HTMLElement) {
    const g = this.game!, s = g.s, pts = points(s), W = 128, H = 118, TW = 116, TH = 92, pos = (r: { x: number; y: number }) => [r.x * W + W / 2, r.y * H + TH / 2];
    const lines = RESEARCH.flatMap(r => r.needs.map(id => RESEARCH.find(q => q.id === id)!).filter(q => q.branch === r.branch).map(q => { const [ax, ay] = pos(q), [bx, by] = pos(r), m = by - TH / 2 - (H - TH) / 2; return `<path class="${knows(s, q.id) ? 'on' : ''}" d="M${ax} ${ay + TH / 2}V${m}H${bx}V${by - TH / 2}"/>`; })).join('');
    const state = (r: (typeof RESEARCH)[number]) => knows(s, r.id) ? 'done' : canStudy(s, r) ? 'ready' : missing(s, r).length ? 'lock' : 'poor';
    el.innerHTML = `<section class="tree"><header><h2>Forschung</h2>${s.creative ? '<p class="hint">Im Kreativmodus ist alles frei.</p>' : `<b class="pts">${pts} Wissen</b><p class="hint">Gibt es für neue Gegenstände, Orte, Ziele, Schätze und Inseln.</p>`}</header>
      <div class="scroll"><div class="names">${BRANCHES.map(b => `<h3>${b}</h3>`).join('')}</div><div class="nodes" style="width:${8 * W}px;height:${3 * H + TH}px"><svg width="${8 * W}" height="${3 * H + TH}" aria-hidden="true">${lines}</svg>${RESEARCH.map(r => { const [x, y] = pos(r), st = state(r); return `<button class="node ${st}" data-n="${r.id}" aria-disabled="${st !== 'ready'}" style="left:${x - TW / 2}px;top:${y - TH / 2}px;width:${TW}px;height:${TH}px">${this.icon(r.icon)}<b>${r.name}</b><span>${st === 'done' ? 'Erforscht' : `${r.cost} Wissen`}</span></button>`; }).join('')}</div></div>
      <p class="info" aria-live="polite"></p></section>`;
    const info = (id: string) => {
      this.node = id; const r = RESEARCH.find(q => q.id === id), need = r ? missing(s, r) : []; if (!r) { $('.info', el).textContent = 'Zeig auf eine Forschung, um mehr zu erfahren. Ein Klick erforscht sie.'; return; }
      const st = state(r); $('.info', el).innerHTML = `<b>${r.name}.</b> ${r.desc} <span class="${st}">${st === 'done' ? 'Schon erforscht.' : st === 'ready' ? `Klicken zum Erforschen (${r.cost} Wissen).` : need.length ? `Braucht zuerst: ${need.map(q => q.name).join(' und ')}.` : `Dir fehlen noch ${r.cost - pts} Wissen.`}</span>`;
    };
    info(this.node);
    el.querySelectorAll<HTMLElement>('[data-n]').forEach(b => { const id = b.dataset.n!; b.onmouseenter = b.onfocus = () => info(id); b.onclick = () => { this.node = id; if (knows(s, id)) return; if (g.learn(id)) this.redraw(); else info(id); }; });
  }
  private drawPause(el: HTMLElement) {
    el.innerHTML = `<section class="small"><h2>Pause</h2><button class="main" data-a="go">Weiterspielen</button><button data-a="save">Speichern</button><button data-a="set">Einstellungen</button><button data-a="menu">Speichern und zum Hauptmenü</button><button data-a="quit">Speichern und beenden</button>
      <dl><dt>WASD</dt><dd>laufen</dd><dt>Umschalt</dt><dd>rennen</dd><dt>Leertaste</dt><dd>springen</dd><dt>E</dt><dd>sammeln, benutzen</dd><dt>Linke Maustaste</dt><dd>abbauen, bauen</dd><dt>Rechte Maustaste</dt><dd>essen, Kleidung anziehen, Baumodus beenden</dd><dt>1 bis 8, Mausrad</dt><dd>Schnellleiste</dd><dt>R, Mausrad</dt><dd>Bauteil drehen</dd><dt>V</dt><dd>Einrichtung verschieben</dd><dt>C</dt><dd>Angeschautes kopieren</dd><dt>Z</dt><dd>Bauschritt zurücknehmen</dd><dt>Umschalt mit R</dt><dd>fein drehen</dd><dt>F</dt><dd>Forschungsbaum</dd><dt>Beim Schwimmen</dt><dd>Umschalt taucht ab, Leertaste auf</dd><dt>Im Boot</dt><dd>W und S segeln, A und D steuern, E aussteigen</dd></dl></section>`;
    el.querySelectorAll<HTMLElement>('[data-a]').forEach(b => (b.onclick = () => { const a = b.dataset.a; if (a === 'go') this.act.resume(); else if (a === 'save') this.act.save(); else if (a === 'menu') this.act.toMenu(); else if (a === 'quit') this.act.quit(); else { this.back = 'pause'; this.open('settings'); } }));
  }
  private drawSettings(el: HTMLElement) {
    const s = { ...this.settings }, rng = (k: keyof Settings, n: string, a: number, b: number, st: number, f: (v: number) => string) => `<label>${n}<output>${f(s[k] as number)}</output><input type="range" name="${k}" min="${a}" max="${b}" step="${st}" value="${s[k]}"></label>`;
    const pc = (v: number) => `${Math.round(v * 100)} %`, fm: Record<string, (v: number) => string> = { view: v => `${v} m`, volume: pc, music: pc, mouse: pc, fov: v => `${v}°` };
    el.innerHTML = `<section class="small"><h2>Einstellungen</h2><form><label>Grafikqualität<select name="quality"><option value="low">Niedrig</option><option value="mid">Mittel</option><option value="high">Hoch</option></select></label>
      ${rng('view', 'Sichtweite', 300, 1500, 50, fm.view)}${rng('fov', 'Blickfeld', 55, 100, 1, fm.fov)}${rng('mouse', 'Mausempfindlichkeit', 0.2, 3, 0.05, pc)}${rng('volume', 'Lautstärke', 0, 1, 0.05, pc)}${rng('music', 'Musik', 0, 1, 0.05, pc)}
      <label class="chk"><input type="checkbox" name="fullscreen" ${s.fullscreen ? 'checked' : ''}>Vollbild</label><label class="chk"><input type="checkbox" name="bob" ${s.bob ? 'checked' : ''}>Kamerabewegung beim Laufen</label><label class="chk"><input type="checkbox" name="minimap" ${s.minimap ? 'checked' : ''}>Minimap anzeigen</label></form><button class="main" data-ok>Fertig</button></section>`;
    $<HTMLSelectElement>('select', el).value = s.quality;
    $('form', el).onsubmit = e => e.preventDefault();
    $('form', el).oninput = e => { const i = e.target as HTMLInputElement, k = i.name; if (i.type === 'range') i.parentElement!.querySelector('output')!.textContent = fm[k](+i.value); };
    $('form', el).onchange = e => { const i = e.target as HTMLInputElement; (s as Record<string, unknown>)[i.name] = i.type === 'range' ? +i.value : i.type === 'checkbox' ? i.checked : i.value; this.settings = { ...s }; this.act.settings(this.settings); };
    $('[data-ok]', el).onclick = () => this.leaveSettings();
  }
  leaveSettings() { if (this.back) { const b = this.back; this.back = null; this.open(b); } else this.close(); }
}
