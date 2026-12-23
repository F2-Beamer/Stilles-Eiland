import { it, expect } from 'vitest';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import saves from '../electron/saves.cjs';

const j = (n: number) => JSON.stringify({ seed: n });
it('bewahrt die vorige Fassung und schützt sie vor beschädigten Dateien', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'eiland-')), s = saves(dir), f = path.join(dir, 'insel-1.json');
  expect(await s.read(1)).toEqual({ main: null, backup: null });
  await s.write(1, j(1)); await s.write(1, j(2)); expect(await s.read(1)).toEqual({ main: j(2), backup: j(1) });
  await writeFile(f, '{kaputt'); await s.write(1, j(3)); expect(await s.read(1)).toEqual({ main: j(3), backup: j(1) });
  await expect(s.write(1, 'quatsch')).rejects.toThrow(); expect(await readFile(f, 'utf8')).toBe(j(3));
  await s.remove(1); expect(await s.read(1)).toEqual({ main: null, backup: null });
  await expect(s.read(9)).rejects.toThrow();
});
