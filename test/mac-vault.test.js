// The two ways of hiding on a Mac, with the real disk.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Vault } from '../src/main/vault.js';
import * as hider from '../src/main/hide.js';
import { findHidden } from '../src/engine/find-hidden.js';
import { scan } from '../src/engine/scanner.js';

const skip = process.platform !== 'darwin', hidden = (p) => /\bhidden\b/.test(execFileSync('/bin/ls', ['-ldO', p], { encoding: 'utf8' }).split(' /')[0]);
async function place(t, ...names) {
  const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cek-two-'))); t.after(() => { execFileSync('/bin/chmod', ['-RN', d]); fs.rmSync(d, { recursive: true, force: true }); });
  for (const n of names) { fs.mkdirSync(path.join(d, 'in', n), { recursive: true }); fs.writeFileSync(path.join(d, 'in', n, 'a.txt'), n); }
  const file = path.join(d, 'vault.json'), v = new Vault({ file, hider }); await v.setPassword('test-only-1');
  return { v, file, at: (n) => path.join(d, 'in', n), ls: () => fs.readdirSync(path.join(d, 'in')).sort(), again: () => new Vault({ file, hider }) };
}
test('changing the way of hiding there and back, also after a restart', { skip }, async (t) => {
  const { v, at, ls, again } = await place(t, 'Fotos', 'Música'); await v.add(at('Fotos')); await v.add(at('Música')); const told = [];
  assert.equal(await v.setDeep(true, (m) => told.push(m)), 0); assert.deepEqual(told, [{ done: 0, total: 2 }, { done: 1, total: 2 }]); assert.deepEqual(ls(), ['Fotos.noindex', 'Música.noindex']);
  const w = again(); assert.ok(w.deep); assert.deepEqual(w.list().map((i) => [i.name, i.missing, i.findable, hidden(i.at)]), [['Fotos', false, false, true], ['Música', false, false, true]]);
  assert.ok(w.holds(at('Fotos.noindex')) && w.holds(path.dirname(at('x'))) && w.has(at('Fotos.noindex')));
  assert.equal((await scan(path.dirname(at('x')), { omit: w.list().map((i) => i.at) }).done).store.dirs[0], 0);
  assert.equal(w.uncover([at('Fotos')]), 0); assert.ok(!hidden(at('Fotos.noindex'))); assert.equal(w.cover(), 0); assert.ok(hidden(at('Fotos.noindex')));
  assert.equal(await w.setDeep(false), 0); assert.deepEqual(ls(), ['Fotos', 'Música']); assert.ok(hidden(at('Fotos'))); assert.equal(execFileSync('/usr/bin/xattr', [at('Fotos')], { encoding: 'utf8' }).includes('ceksize'), false);
  assert.equal(await w.remove(at('Fotos')), true); assert.ok(!hidden(at('Fotos'))); assert.equal(fs.readFileSync(at('Fotos/a.txt'), 'utf8'), 'Fotos');
});
test('a folder of the vault inside another one', { skip }, async (t) => {
  for (const order of [['A', 'A/B'], ['A/B', 'A']]) {
    const { v, at, ls } = await place(t, 'A/B'); for (const n of order) await v.add(at(n));
    assert.equal(await v.setDeep(true), 0); assert.ok(fs.existsSync(at('A.noindex/B.noindex/a.txt'))); assert.ok(v.list().every((i) => !i.missing));
    fs.mkdirSync(at('A.noindex/C')); await v.add(at('A.noindex/C')); assert.ok(fs.existsSync(at('A.noindex/C.noindex')));
    assert.equal(await v.remove(at('A')), true); assert.deepEqual(ls(), ['A']); assert.ok(v.list().every((i) => !i.missing)); assert.equal(await v.setDeep(false), 0); assert.deepEqual(fs.readdirSync(at('A')).sort(), ['B', 'C']); assert.equal(await v.remove(at('A/C')), true);
  }
});
test('a name that is taken is never written over', { skip }, async (t) => {
  const { v, at, ls } = await place(t, 'Fotos', 'Viajes'); fs.mkdirSync(at('Viajes.noindex')); await v.add(at('Fotos')); await v.add(at('Viajes'));
  assert.equal(await v.setDeep(true), 1); assert.deepEqual(ls(), ['Fotos.noindex', 'Viajes', 'Viajes.noindex']); assert.ok(hidden(at('Viajes')) && !hidden(at('Viajes.noindex')));
  fs.mkdirSync(at('Fotos')); await assert.rejects(v.remove(at('Fotos')), /taken/); assert.ok(v.list().find((i) => i.name === 'Fotos').at.endsWith('.noindex')); assert.ok(hidden(at('Fotos.noindex')));
  assert.equal(v.has(at('Fotos')), false, 'the new one is not in the vault'); assert.equal(v.holds(at('Fotos')), false); await assert.rejects(v.add(at('Fotos')), /taken/); assert.ok(!hidden(at('Fotos')));
  assert.equal(await v.setDeep(false), 1); assert.ok(fs.existsSync(at('Fotos.noindex/a.txt'))); fs.rmdirSync(at('Fotos')); assert.equal(await v.suit(), 0); assert.ok(fs.existsSync(at('Fotos/a.txt')));
});
test('ending halfway loses nothing', { skip }, async (t) => {
  const { v, at, again, ls } = await place(t, 'uno', 'dos'); await v.add(at('uno')); await v.add(at('dos'));
  const stop = Object.create(hider, { bury: { value: () => new Promise(() => {}) } }); v.hider = stop; v.setDeep(true); await new Promise((r) => setTimeout(r, 50));   // written down, not yet renamed
  const w = again(); assert.ok(w.list().every((i) => !i.missing)); assert.equal(await w.suit(), 0); assert.deepEqual(ls(), ['dos.noindex', 'uno.noindex']);
  w.hider = Object.create(hider, { unbury: { value: async (a, b) => { fs.renameSync(a, b); return new Promise(() => {}); } } }); w.setDeep(false); await new Promise((r) => setTimeout(r, 50));   // renamed, not yet written down
  const x = again(); assert.ok(x.list().every((i) => !i.missing)); assert.equal(await x.suit(), 0); assert.deepEqual(ls(), ['dos', 'uno']);
});
test('one that the system does not let rename is still hidden', { skip }, async (t) => {
  const { v, at, ls } = await place(t, 'Documentos'); execFileSync('/bin/chmod', ['+a', 'everyone deny delete', at('Documentos')]); await v.setDeep(true); await v.add(at('Documentos'));
  assert.deepEqual(ls(), ['Documentos']); assert.ok(hidden(at('Documentos'))); assert.equal(v.list()[0].findable, true); assert.equal(await v.suit(), 1); assert.equal(await v.remove(at('Documentos')), true); assert.ok(!hidden(at('Documentos')));
});
test('with the list lost, folders come back with their own names', { skip }, async (t) => {
  const { v, at, ls, file } = await place(t, 'Fotos ñ', 'Viajes', 'Otra'); await v.setDeep(true); for (const n of ['Fotos ñ', 'Viajes', 'Otra']) await v.add(at(n));
  fs.writeFileSync(file, 'broken'); const w = new Vault({ file, hider }); assert.ok(w.broken); w.restart(); await w.setPassword('test-only-1');
  const found = await findHidden(path.dirname(at('x'))); assert.equal(found.length, 3); const of = (n) => found.find((p) => path.basename(p).normalize().startsWith(n));
  await w.reveal(of('Viajes')); assert.ok(fs.existsSync(at('Viajes/a.txt')) && !hidden(at('Viajes')));
  await w.add(of('Fotos ñ'), true); assert.ok(fs.existsSync(at('Fotos ñ/a.txt')), 'the new vault hides only from Finder'); await w.setDeep(true); await w.add(of('Otra'), true); assert.deepEqual(ls().map((n) => n.normalize()), ['Fotos ñ.noindex', 'Otra.noindex', 'Viajes']);
  assert.equal(await w.remove(at('Otra')), true); assert.ok(!hidden(at('Otra')));
});
test('closing the app in the middle of a change, and pressing twice', { skip }, async (t) => {
  const { v, at, again } = await place(t, 'a', 'b', 'c'); for (const n of 'abc') await v.add(at(n)); v.uncover([at('a'), at('b'), at('c')]);
  const one = v.setDeep(true); await assert.rejects(v.setDeep(false), /busy/); v.cover(); await one; v.cover(); assert.equal(again().shown, 0); assert.ok(['a', 'b', 'c'].every((n) => hidden(at(n + '.noindex'))));
});
test('a program that is writing: an open file goes on, looking for the folder again does not', { skip }, async (t) => {
  const { v, at } = await place(t, 'Descargas'); await v.add(at('Descargas')); const f = fs.openSync(at('Descargas/a.part'), 'w'); fs.writeSync(f, 'one'); await v.setDeep(true); fs.writeSync(f, 'two'); fs.closeSync(f);
  assert.equal(fs.readFileSync(at('Descargas.noindex/a.part'), 'utf8'), 'onetwo'); assert.throws(() => fs.openSync(at('Descargas/a.part'), 'r+'), /ENOENT/);
  fs.mkdirSync(at('Descargas')); fs.writeFileSync(at('Descargas/a.part'), 'again'); assert.equal(await v.setDeep(false), 1); assert.equal(fs.readFileSync(at('Descargas.noindex/a.part'), 'utf8'), 'onetwo');
});
