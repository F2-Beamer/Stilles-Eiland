// Misst den Start mit leerem und mit gefülltem Shader-Zwischenspeicher: node tools/startzeit.mjs [exe]
import { start, neu } from './start.mjs';
let dir; for (const n of ['erster Start', 'zweiter Start']) { const t = Date.now(), a = await start(dir, process.argv[2]); dir = a.dir; const m = Date.now() - t, t2 = Date.now(); await neu(a.page, '4242', true); console.log(n, 'bis Menü', m, 'ms, Insel', Date.now() - t2 - 800, 'ms, Fehler', a.errors); await a.app.evaluate(({ app }) => app.exit()); }
