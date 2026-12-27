import * as THREE from 'three';
import { ITEMS, type ItemId } from '../core/items';
import { PIECES, type PieceType } from '../core/building';
import { PROPS } from '../core/props';
import { itemParts } from '../core/parts';
import { isFish } from '../core/fishing';
import { build, MATS, type Geos } from './geo';
import { geosFor } from './builds';

/** Rendert Bilder aller Gegenstände und Bauteile einmal beim Start. */
export function renderIcons(): Record<string, string> {
  const out: Record<string, string> = {}, r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(112, 112); r.setClearColor(0, 0);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 200), sun = new THREE.DirectionalLight(0xfff3dc, 2.9);
  sun.position.set(2.5, 5, 4); scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x9c9070, 1.7));
  const shot = (key: string, g: Geos, dir: [number, number, number]) => {
    const o = new THREE.Group();
    for (const k of ['solid', 'glass', 'glow'] as const) if (g[k]) o.add(new THREE.Mesh(g[k]!, MATS[k]));
    scene.add(o); const box = new THREE.Box3().setFromObject(o);
    if (/^o:(net|waterwheel)/.test(key)) box.min.y = -1.4;
    if (key.includes('foundation')) box.min.y = Math.max(box.min.y, -0.9);
    const s = box.getBoundingSphere(new THREE.Sphere());
    cam.position.copy(s.center).addScaledVector(new THREE.Vector3(...dir).normalize(), s.radius * 3.9); cam.lookAt(s.center); r.render(scene, cam); out[key] = r.domElement.toDataURL(); scene.remove(o);
  };
  for (const id of Object.keys(ITEMS) as ItemId[]) shot(id, build(itemParts(id)), /^(axe|pick|rod)/.test(id) || isFish(id) ? [0.25, 0.2, 1] : [0.7, 0.75, 1]);
  for (const [t, d] of Object.entries(PIECES)) for (const m of d.mats) shot(`p:${t as PieceType}:${m}`, geosFor(`p:${t}:${m}:0`), [0.75, 0.6, 1]);
  for (const t of Object.keys(PROPS)) shot(`o:${t}`, geosFor(`o:${t}`), [0.7, 0.55, 1]);
  r.dispose(); r.forceContextLoss(); return out;
}
