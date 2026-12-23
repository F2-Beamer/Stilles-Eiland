const fs = require('node:fs/promises');
const path = require('node:path');

/** Spielstände: erst temporär schreiben, die vorige Fassung bleibt als .bak erhalten. */
module.exports = function saves(dir) {
  const file = (slot) => {
    if (![1, 2, 3].includes(slot)) throw new Error('Unbekannter Speicherplatz');
    return path.join(dir, `insel-${slot}.json`);
  };
  const read = (f) => fs.readFile(f, 'utf8').catch((e) => { if (e.code === 'ENOENT') return null; throw e; });
  let queue = Promise.resolve();
  const serial = (fn) => { const p = queue.then(fn); queue = p.catch(() => {}); return p; };
  const usable = (s) => { try { return typeof JSON.parse(s).seed === 'number'; } catch { return false; } };
  return {
    read: (slot) => serial(async () => ({ main: await read(file(slot)), backup: await read(file(slot) + '.bak') })),
    write: (slot, json) => serial(async () => {
      const f = file(slot);
      if (typeof json !== 'string' || !usable(json)) throw new Error('Ungültiger Spielstand');
      await fs.mkdir(dir, { recursive: true });
      const h = await fs.open(f + '.tmp', 'w');
      try { await h.writeFile(json, 'utf8'); await h.sync(); } finally { await h.close(); }
      // Eine beschädigte Datei darf die gute Sicherung nicht überschreiben.
      const old = await read(f);
      if (old && usable(old)) await fs.rename(f, f + '.bak');
      await fs.rename(f + '.tmp', f);
    }),
    remove: (slot) => serial(async () => { for (const x of ['', '.bak', '.tmp']) await fs.rm(file(slot) + x, { force: true }); }),
  };
};
