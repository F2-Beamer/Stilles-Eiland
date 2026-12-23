// Packt release/win-unpacked in eine einzelne EXE: node tools/exe.mjs [Ausgabeordner] (Aufruf über npm run dist)
import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { readFileSync, readdirSync, statSync } from 'node:fs'; import path from 'node:path';
const out = path.resolve(process.argv[2] ?? 'release'), src = path.join(out, 'win-unpacked'), cache = path.join(process.env.LOCALAPPDATA, 'electron-builder/Cache');
const nsis = readdirSync(cache, { recursive: true }).find(f => /nsis-3[^\\/]*[\\/]Bin[\\/]makensis\.exe$/i.test(f));
if (!nsis) throw new Error('NSIS fehlt. Einmal "npx electron-builder --win portable" ausführen, dabei wird es geladen.');
const stand = createHash('sha256').update(readFileSync(path.join(src, 'resources/app.asar'))).update(String(statSync(path.join(src, 'Stilles Eiland.exe')).size)).digest('hex').slice(0, 16), bin = path.join(cache, nsis);
execFileSync(bin, ['/V2', '/INPUTCHARSET', 'UTF8', `/DQUELLE=${src}`, `/DSTAND=${stand}`, `/DSYMBOL=${path.join(out, '.icon-ico/icon.ico')}`, `/DZIEL=${path.join(out, 'Stilles-Eiland.exe')}`, path.resolve('build/starter.nsi')], { stdio: 'inherit', env: { ...process.env, NSISDIR: path.dirname(path.dirname(bin)) } });
console.log('Fertig', path.join(out, 'Stilles-Eiland.exe'), (statSync(path.join(out, 'Stilles-Eiland.exe')).size / 1e6).toFixed(0), 'MB, Stand', stand);
