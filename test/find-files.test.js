import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scan } from '../src/engine/scanner.js';
import * as q from '../src/engine/queries.js';

const FILES = ['Readme.md', 'README.txt', 'notes readme old.md', 'cafe\u0301 readme.md', 'Canción.mp3', 'cancion.mp3', 'plain.tar.gz', 'a.b', 'rea.dme'];

test('search finds by name whatever the letters, and empty folders are the outermost ones', async (t) => {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cek-search-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const f of FILES) fs.writeFileSync(path.join(dir, f), 'x');
  for (const d of ['empty/one/two', 'mixed/left', 'mixed/right']) fs.mkdirSync(path.join(dir, d), { recursive: true });
  fs.writeFileSync(path.join(dir, 'mixed', 'skipped.log'), 'x');
  const { store } = await scan(dir, { threads: 2, exclude: ['skipped.log'] }).done;
  const find = (text) => q.search(store, 0, { text }).rows.map((r) => r.name.normalize()).sort();
  const having = (...words) => FILES.map((f) => f.normalize()).filter((f) => words.every((w) => f.toLowerCase().includes(w))).sort();
  assert.deepEqual(find('ReadMe'), having('readme'));
  assert.deepEqual(find('readme old'), having('readme', 'old'));
  assert.deepEqual(find('café'), having('café'));
  assert.deepEqual(find('CANCIÓN'), having('canción'));
  assert.deepEqual(find('cancion'), having('cancion'));
  assert.deepEqual(find('plain *.tar.gz'), ['plain.tar.gz']);
  assert.deepEqual(find('nothing-like-this'), []);
  // 'mixed' holds a file that the scan was told to leave out, so only the disk knows that it is not empty.
  assert.deepEqual((await q.emptyFolders(store, 0)).map((r) => r.name).sort(), ['empty', 'left', 'right']);
});
