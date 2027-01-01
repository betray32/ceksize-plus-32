// A file with several names takes its space once. These are real ones, made on this disk.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scan } from '../src/engine/scanner.js';
import { rows, largest, kinds, search } from '../src/engine/queries.js';
import { checkup } from '../src/engine/checkup.js';
import { treemap } from '../src/engine/layouts.js';
import { F_TWIN } from '../src/engine/store.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ck-links-')), P = (...n) => path.join(dir, ...n), MB = 1048576;
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const put = (p, n) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.alloc(n * MB, 7)); }, link = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.linkSync(a, b); };
put(P('a', 'deep', 'one.mp4'), 4); link(P('a', 'deep', 'one.mp4'), P('a', 'deep', 'two.mp4')); link(P('a', 'deep', 'one.mp4'), P('b', 'three.mp4')); put(P('b', 'own.txt'), 2); put(P('c', 'x.bin'), 3); link(P('c', 'x.bin'), P('c', 'y.bin'));
const look = async (root = dir, o) => (await scan(root, o).done).store, id = (s, ...n) => { for (let i = 0; i < s.n; i++) if (s.live(i) && s.path(i) === P(...n)) return i; }, mb = (v) => Math.round(v / MB);

test('each file weighs once, and always in the same place', async () => {
  for (const threads of [1, 4, 8]) {
    const s = await look(dir, { threads });
    assert.equal(mb(s.alloc[0]), 9); assert.equal(mb(s.size[0]), 9); assert.equal(s.files[0], 6);
    assert.deepEqual(['a', 'b', 'c'].map((n) => mb(s.alloc[id(s, n)])), [0, 6, 3]);
    assert.deepEqual(rows(s, id(s, 'c')).rows.map((d) => [d.name, d.twin, mb(d.alloc)]), [['x.bin', false, 3], ['y.bin', true, 3]]);
  }
});
test('the lists and the drawings add up to the same', async () => {
  const s = await look(); assert.deepEqual(largest(s, 0).map((d) => d.name), ['three.mp4', 'x.bin', 'own.txt']);
  assert.equal(mb(kinds(s, 0).cats.reduce((a, c) => a + c.value, 0)), 9); assert.equal(search(s, 0, { text: '*.mp4 >1mb' }).found, 3);
  const t = treemap(s, 0, { width: 900, height: 600 }); let twins = 0; for (let i = 4; i < t.boxes.length; i += t.stride) if (t.boxes[i] >= 0 && s.flags[t.boxes[i]] & F_TWIN) twins++; assert.equal(twins, 0);
});
test('what goes gives back its space only with its last name', async () => {
  const s = await look(), all = (...n) => mb([...s.frees(n).values()].reduce((a, v) => a + v, 0)), a = id(s, 'a'), b = id(s, 'b'), c = id(s, 'c');
  assert.equal(all(a), 0); assert.equal(all(b), 2); assert.equal(all(a, b), 6); assert.equal(all(c), 3); assert.equal(all(id(s, 'c', 'x.bin')), 0); assert.equal(all(id(s, 'c', 'x.bin'), id(s, 'c', 'y.bin')), 3);
});
test('a removal passes the weight to a name that stays', async () => {
  const s = await look(); s.remove(id(s, 'b')); const now = () => [0, id(s, 'a')].map((i) => mb(s.alloc[i])); assert.deepEqual(now(), [7, 4]); s.aggregate(); assert.deepEqual(now(), [7, 4]);
  s.remove(id(s, 'c', 'x.bin')); assert.equal(mb(s.alloc[0]), 7); s.remove(id(s, 'c', 'y.bin')); assert.equal(mb(s.alloc[0]), 4); s.remove(id(s, 'a')); assert.equal(mb(s.alloc[0]), 0); s.aggregate(); assert.equal(s.alloc[0], 0);
});
test('the weight goes to the closest name that stays', async () => {
  const d = P('three'); put(path.join(d, 'm', 'n', 'z'), 1); for (const p of [['b'], ['a', 'k'], ['c']]) link(path.join(d, 'm', 'n', 'z'), path.join(d, ...p));
  const s = await look(d), at = (...n) => id(s, 'three', ...n), lead = () => [['b'], ['c'], ['a', 'k'], ['m', 'n', 'z']].map((n) => at(...n)).filter((i) => i !== undefined && !(s.flags[i] & F_TWIN)).map((i) => s.name(i));
  for (const [go, next] of [['b', ['c']], ['c', ['k']]]) { s.remove(at(go)); assert.deepEqual(lead(), next); } s.remove(at('a')); assert.deepEqual(lead(), ['z']); assert.equal(mb(s.alloc[0]), 1); fs.rmSync(d, { recursive: true });
});
test('a folder scanned alone weighs what it holds', async () => { assert.equal(mb((await look(P('a'))).alloc[0]), 4); });
test('Optimize offers what comes back, and nothing that does not', async () => {
  const home = P('home'), proj = (n) => path.join(home, 'code', n); for (const n of ['p1', 'p2']) { fs.mkdirSync(proj(n), { recursive: true }); fs.writeFileSync(path.join(proj(n), 'package.json'), '{}'); }
  put(path.join(home, 'store', 'lib.js'), 5); link(path.join(home, 'store', 'lib.js'), path.join(proj('p1'), 'node_modules', 'lib.js')); put(path.join(proj('p2'), 'node_modules', 'mine.js'), 2);
  const s = await look(home), r = checkup(s, 0, { home }); assert.deepEqual(r.groups.map((g) => [g.key, mb(g.total), g.count]), [['dev', 2, 1]]); assert.ok(r.groups[0].items[0].path.includes('p2'));
  fs.rmSync(home, { recursive: true });
});
