import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { typed } from '../src/engine/places.js';
import { looksPath } from '../src/shared/names.js';
import { handle } from '../src/engine/process.js';

const WIN = process.platform === 'win32', call = async (method, args) => { const r = await handle({ id: 1, method, args }); if (r.error) throw new Error(r.error); return r.result; };
const setup = async (t, dirs) => {
  const box = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cek-places-'))), root = path.join(box, 'root'); t.after(() => fs.rmSync(box, { recursive: true, force: true }));
  for (const d of dirs) fs.mkdirSync(path.join(root, d), { recursive: true }); fs.mkdirSync(path.join(box, 'outside', 'deep'), { recursive: true });
  return { box, root, at: (...p) => path.join(root, ...p) };
};

test('what is written becomes a path', () => {
  const win = (s) => typed(s, { from: 'D:\\work', platform: 'win32', home: 'C:\\Users\\ana', env: { AppData: 'C:\\Users\\ana\\AppData\\Roaming' } }), is = (s) => win(s).path;
  for (const s of ['D:\\test_vault', '"D:\\test_vault"', '  d:/test_vault/ ', 'D:test_vault', '\\\\?\\D:\\test_vault', '..\\test_vault', "'D:\\test_vault'", '"D:\\test_vault']) assert.equal(is(s), 'D:\\test_vault', s);
  assert.equal(is('d:'), 'D:\\'); assert.equal(is('~'), 'C:\\Users\\ana'); assert.equal(is('~\\x'), 'C:\\Users\\ana\\x'); assert.equal(is('%appdata%\\x'), 'C:\\Users\\ana\\AppData\\Roaming\\x'); assert.equal(is('\\\\nas\\share\\x'), '\\\\nas\\share\\x');
  assert.equal(win('test_vault').bare, true); assert.equal(win('D:\\x').bare, false); assert.equal(win('D:\\x\\').slash, true); assert.equal(win('D:\\x').slash, false); assert.equal(win('  "" '), null); assert.equal(is('50% off%'), 'D:\\work\\50% off%');
  for (const n of ["rock 'n'", "'90s", "Ana's"]) assert.equal(is('D:\\' + n), 'D:\\' + n); assert.equal(win("'90s").name, "'90s");
  const nix = (s) => typed(s, { from: '/home/ana', platform: 'linux', home: '/home/ana', env: {} });
  assert.equal(nix('~/x').path, '/home/ana/x'); assert.equal(nix('/a/b/').path, '/a/b'); assert.equal(nix('a\\b').bare, true);
  for (const [s, p, yes] of [['D:', 'win32', true], ['"d:\\x', 'win32', true], ['*.mp4', 'win32', false], ['>500mb', 'win32', false], ['a\\b', 'linux', false], ['~/x', 'linux', true]]) assert.equal(looksPath(s, p), yes, s);
});
test('a path leads to its folder, also an empty one, a new one, and a file', async (t) => {
  const { root, at, box } = await setup(t, ['a/in', 'empty', 'kept/secret']); fs.writeFileSync(at('a', 'f.txt'), 'x'); await call('scan', { root, omit: [at('kept')] });
  const go = (text, o) => call('reach', { text, go: true, omit: [at('kept')], ...o }), place = async (r) => (await call('path', { ids: [r.id] }))[0];
  assert.equal(await place(await go(at('empty'))), at('empty')); assert.equal(await place(await go('"' + at('empty') + path.sep + '"')), at('empty')); assert.equal(await place(await go('empty')), at('empty')); assert.equal((await go(root)).id, 0);
  if (process.platform !== 'linux') assert.equal(await place(await go(at('EMPTY'))), at('empty'));
  const f = await go(at('a', 'f.txt')); assert.equal(await place(f), at('a')); assert.equal((await call('path', { ids: [f.item] }))[0], at('a', 'f.txt'));
  // new since the scan, two levels down, with what it holds
  fs.mkdirSync(at('a', 'Nueva ñ', 'dos'), { recursive: true }); fs.writeFileSync(at('a', 'Nueva ñ', 'dos', 'x'), 'x'); const before = (await call('describe', { id: 0 })).files;
  assert.ok((await call('reach', { text: at('a', 'Nueva ñ', 'dos') })).fresh); assert.equal((await call('describe', { id: 0 })).files, before, 'only looking changes nothing');
  const n = await go(at('a', WIN ? 'nueva Ñ' : 'Nueva ñ', 'dos')); assert.equal(await place(n), at('a', 'Nueva ñ', 'dos'), 'with the name it has on the disk'); assert.equal(n.root.files, before + 1); assert.equal((await go(at('a', 'Nueva ñ'))).root, undefined);
  // not there, and in the vault: the same answer
  for (const p of [at('a', 'nope', 'x'), at('kept', 'secret'), at('kept')]) { const r = await go(p); assert.deepEqual(Object.keys(r).sort(), ['missing', 'near'], p); assert.equal(r.missing, p); assert.ok([at('a'), root].includes(r.near.path), r.near.path); }
  assert.equal((await go(path.join(box, 'outside', 'deep'))).other, path.join(box, 'outside', 'deep')); assert.equal((await go(path.join(box, 'nope', 'x'))).near.path, box);
  // left out by the settings: it can only be scanned by itself
  fs.mkdirSync(at('node_modules')); assert.equal((await go(at('node_modules'), { exclude: ['node_modules'] })).other, at('node_modules'));
});
test('a link into the vault says nothing, and one to a folder of the scan leads to it', async (t) => {
  const { root, at, box } = await setup(t, ['kept/secret', 'a/in']); fs.symlinkSync(at('kept'), at('door'), 'junction'); fs.symlinkSync(at('a'), at('short'), 'junction'); fs.symlinkSync(at('kept'), path.join(box, 'far'), 'junction');
  await call('scan', { root, omit: [at('kept')] }); const go = (text) => call('reach', { text, go: true, omit: [at('kept')] });
  for (const p of [at('door'), at('door', 'secret'), path.join(box, 'far', 'secret')]) assert.equal((await go(p)).missing, p);
  assert.equal((await call('path', { ids: [(await go(at('short', 'in'))).id] }))[0], at('a', 'in'));
});
test('suggestions: empty folders too, the likeliest first, never the vault', async (t) => {
  const { root, at, box } = await setup(t, ['test_vault', 'my test', 'Testing', 'other', 'a/test_deep', 'kept/test_secret']); fs.writeFileSync(at('a', 'test.txt'), 'x'); await call('scan', { root, omit: [at('kept')] });
  const names = async (text, o) => (await call('suggest', { text, omit: [at('kept')], ...o })).rows.map((r) => r.name);
  const win = process.platform !== 'linux';
  assert.deepEqual(await names(at('test')), win ? ['test_vault', 'Testing', 'my test'] : ['test_vault', 'my test']); assert.deepEqual((await names(root + path.sep)).sort(), ['Testing', 'a', 'my test', 'other', 'test_vault']);
  assert.deepEqual((await names('test_')).sort(), ['test_deep', 'test_vault']); assert.deepEqual(await names('zzz'), []); assert.deepEqual(await names(''), []); assert.deepEqual(await names(at('kept') + path.sep), []); assert.deepEqual(await names(at('kep')), []);
  assert.deepEqual(await names(path.join(box, 'outside') + path.sep), ['deep']); assert.deepEqual(await names(path.join(box, 'nope') + path.sep), []);
  const many = await call('suggest', { text: root + path.sep, omit: [at('kept')], limit: 2 }); assert.equal(many.rows.length, 2); assert.equal(many.more, 3);
});
test('what is still being written asks nothing of the network', async (t) => {
  const { root } = await setup(t, ['a']); await call('scan', { root }); const real = fs.promises.stat, asked = []; fs.promises.stat = async (p) => { asked.push(p); throw new Error('no'); }; t.after(() => { fs.promises.stat = real; });
  await call('reach', { text: '\\\\ser\\x' }); await call('suggest', { text: '\\\\ser\\x' }); fs.promises.stat = real; assert.deepEqual(asked.filter((p) => p.startsWith('\\\\')), []);
});
test('two folders whose names differ only in capitals', { skip: process.platform !== 'linux' }, async (t) => {
  const { root, at } = await setup(t, ['x', 'X']); await call('scan', { root }); for (const n of ['x', 'X']) assert.equal((await call('path', { ids: [(await call('reach', { text: at(n) })).id] }))[0], at(n));
});
