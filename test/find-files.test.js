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
  // with or without accents, on either side
  assert.deepEqual(find('café'), having('café')); assert.deepEqual(find('cafe'), having('café'));
  for (const w of ['CANCIÓN', 'cancion', 'cancio\u0301n', 'canci?n.mp3', 'canc*.mp3']) assert.deepEqual(find(w), ['Canción.mp3', 'cancion.mp3'].sort(), w);
  assert.deepEqual(find('plain *.tar.gz'), ['plain.tar.gz']);
  assert.deepEqual(find('nothing-like-this'), []);
  // 'mixed' holds a file that the scan was told to leave out, so only the disk knows that it is not empty.
  assert.deepEqual((await q.emptyFolders(store, 0)).map((r) => r.name).sort(), ['empty', 'left', 'right']);
});
test('the search for empty folders leaves closed what the scan left closed', async (t) => {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cek-guard-'))); t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  for (const d of ['Desktop/a', 'Music/Music', 'Music/Free', 'Free/x']) fs.mkdirSync(path.join(home, d), { recursive: true });
  const { store } = await scan(home, { threads: 2, guard: ['Desktop', 'Music/Music'].map((d) => path.join(home, d)) }).done, opened = [], real = fs.promises.readdir;
  t.mock.method(fs.promises, 'readdir', (p, o) => { opened.push(path.relative(home, p).replaceAll('\\', '/')); return real(p, o); });
  assert.deepEqual((await q.emptyFolders(store, 0)).map((r) => r.path ?? r.name).length, 2); assert.deepEqual(opened.sort(), ['Free', 'Free/x', 'Music/Free']);
});
