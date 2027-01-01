import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, F_LINK } from '../src/engine/store.js';
import { checkup } from '../src/engine/checkup.js';

const MB = 1048576, NOW = 1.8e9, DAY = 86400;
// A tree from { name: { ... } | [MB, days old] }.
function tree(root, what, sep = '/') {
  const s = new Store(root, sep), map = [0]; let next = 1; const todo = [[0, what]];
  while (todo.length) {
    const [id, node] = todo.shift(), names = Object.keys(node), enc = new TextEncoder(), exts = [...new Set(names.map((n) => (/.\.([^.]+)$/.exec(n)?.[1] ?? '').toLowerCase()))], first = next, bytes = names.map((n) => enc.encode(n)); let end = 0;
    const base = map.length; next += names.length;
    s.add({ exts, dirs: [id, first, names.length, 0], size: names.map((n) => (Array.isArray(node[n]) ? node[n][0] * MB : 0)), alloc: names.map((n) => (Array.isArray(node[n]) ? node[n][0] * MB : 0)), mtime: names.map((n) => NOW - (Array.isArray(node[n]) ? node[n][1] ?? 0 : 0) * DAY),
      kind: names.map((n) => (Array.isArray(node[n]) ? 0 : 1)), ext: names.map((n) => base + exts.indexOf((/.\.([^.]+)$/.exec(n)?.[1] ?? '').toLowerCase())), nameEnd: bytes.map((b) => (end += b.length)), names: Uint8Array.from(bytes.flatMap((b) => [...b])) }, map);
    names.forEach((n, i) => { if (!Array.isArray(node[n])) todo.push([first + i, node[n]]); });
  }
  s.aggregate(); return s;
}
const run = (s, id = 0) => checkup(s, id, { now: NOW, home: '/Users/ana' });
const names = (r, key) => r.groups.find((g) => g.key === key)?.items.map((i) => i.name) ?? [];
const find = (s, p) => { for (let i = 0; i < s.n; i++) if (s.path(i) === p) return i; };

const MAC = () => tree('/', {
  Applications: { 'Big.app': { node_modules: { x: [900, 900] }, 'package.json': [1, 900], 'old.bin': [500, 900] } },
  Library: { Caches: { sys: [300, 900] } },
  Users: { ana: {
    Library: { Caches: { Safari: { a: [40, 1] }, tiny: { a: [0.1, 1] } }, Logs: { app: { l: [5, 1] } }, 'Application Support': { MobileSync: { Backup: { phone: { b: [3000, 500] } } }, Game: { 'level.pak': [800, 900] } }, Developer: { Xcode: { DerivedData: { P1: { o: [700, 3] } } } } },
    '.Trash': { gone: [60, 2] }, '.vscode': { ext: { node_modules: { z: [90, 900] }, 'package.json': [1, 900] } }, '.npm': { _cacache: { c: [120, 1] } },
    Downloads: { 'App.dmg': [250, 800], 'new.zip': [500, 3], 'old.zip': [50, 200], 'small.txt': [2, 900], Course: { v: [400, 400] }, Fresh: { v: [400, 2] } },
    Movies: { 'trip.mov': [5000, 700], 'now.mov': [4000, 2] },
    code: { web: { node_modules: { a: { node_modules: { b: [10, 1] }, 'package.json': [1, 1] } }, 'package.json': [1, 1], src: { target: { k: [30, 1] } } }, rs: { target: { o: [200, 1] }, 'Cargo.toml': [1, 1] } },
    'Pics.photoslibrary': { 'old.heic': [900, 900] },
  } },
});

test('the checkup finds what can go, each thing once and only where it is a leftover', () => {
  const s = MAC(), r = run(s);
  assert.deepEqual(names(r, 'caches'), ['Safari', 'app']); assert.deepEqual(names(r, 'dev'), ['P1', 'target', '_cacache', 'node_modules']); assert.deepEqual(names(r, 'bin'), ['.Trash']);
  assert.deepEqual(names(r, 'installers'), ['App.dmg']); assert.deepEqual(names(r, 'downloads'), ['Course', 'old.zip']); assert.deepEqual(names(r, 'backups'), ['phone']); assert.deepEqual(names(r, 'old'), ['trip.mov']);
  assert.equal(Math.round(r.stale / MB), 5252);   // trip.mov, App.dmg and small.txt: nothing of the system, of a program or of a library
  const all = r.groups.flatMap((g) => g.items.map((i) => i.path)); assert.equal(new Set(all).size, all.length); for (const a of all) assert.ok(!all.some((b) => b !== a && b.startsWith(a + '/')), a);
  assert.equal(r.safe + r.review, r.groups.reduce((a, g) => a + g.items.reduce((x, i) => x + i.alloc, 0), 0)); assert.ok(r.safe + r.review <= r.total);
  assert.deepEqual(r.groups.map((g) => g.safe), r.groups.map((g) => g.safe).toSorted((a, b) => b - a), 'the safe ones first');
});
test('the checkup of a folder inside follows the same rules', () => {
  const s = MAC();
  assert.deepEqual(run(s, find(s, '/Applications')).groups, []); assert.deepEqual(run(s, find(s, '/Users/ana/.vscode')).groups, []); assert.deepEqual(run(s, find(s, '/Applications/Big.app')).groups, []);
  assert.deepEqual(names(run(s, find(s, '/Users/ana/Downloads')), 'installers'), ['App.dmg']); assert.deepEqual(names(run(s, find(s, '/Users/ana/Library/Caches')), 'caches'), ['Safari']);
  assert.deepEqual(names(run(s, find(s, '/Users/ana/Movies')), 'old'), ['trip.mov']); assert.deepEqual(names(run(s, find(s, '/Users/ana')), 'old'), ['trip.mov']);
});
test('the heaviest places are the ones that say something', () => {
  const r = run(MAC()), most = r.most.map((d) => d.path);
  assert.equal(most[0], '/Users/ana/Movies'); assert.ok(!most.includes('/Users') && !most.includes('/Users/ana'), most.join()); assert.ok(most.length <= 6);
  for (const a of most) assert.ok(!most.some((b) => b !== a && b.startsWith(a + '/')), 'nothing is counted twice');
});
test('a checkup on Windows, on an empty folder and after a removal', () => {
  const w = tree('C:\\', { Windows: { Temp: { a: [900, 900] } }, Users: { ana: { AppData: { Local: { Temp: { t: [70, 8], busy: [70, 1] }, App: { 'x.bin': [900, 900] } } }, Downloads: { 'setup.msi': [80, 1] }, Videos: { 'v.mp4': [600, 800] } } }, '$Recycle.Bin': { 'S-1': { r: [40, 2] } }, XboxGames: { 'g.pak': [900, 900] }, Tool: { 'Tool.exe': [2, 900], 'a.dll': [2, 900], 'big.bin': [500, 900], 'package.json': [1, 900], node_modules: { x: [30, 900] } } }, '\\'), r = run(w);
  assert.deepEqual(names(r, 'caches'), ['t']); assert.deepEqual(names(r, 'installers'), ['setup.msi']); assert.deepEqual(names(r, 'old'), ['v.mp4']); assert.deepEqual(names(r, 'bin'), ['$Recycle.Bin']); assert.equal(r.groups.length, 4);
  assert.ok(!r.most.some((d) => d.path.includes('node_modules\\')));
  const e = run(tree('/x', {})); assert.deepEqual([e.total, e.safe, e.review, e.groups, e.most, e.small], [0, 0, 0, [], [], { count: 0, total: 0 }]);
  const s = MAC(), before = run(s).review; s.remove(find(s, '/Users/ana/Movies/trip.mov')); s.aggregate(); assert.equal(run(s).review, before - 5000 * MB);
});
test('a home folder that the system keeps in one of its places', () => {
  const what = { home: { ana: { Downloads: { 'a.iso': [30, 1] }, Videos: { 'v.mp4': [300, 800] } } }, lib: { 'x.img': [300, 800] } }, opts = { now: NOW, home: '/var/home/ana' };
  for (const s of [tree('/', { var: what }), tree('/var', what), tree('/var/home/ana', what.home.ana)]) { const r = checkup(s, 0, opts); assert.deepEqual([names(r, 'installers'), names(r, 'old')], [['a.iso'], ['v.mp4']], s.rootPath); }
});
test('installers and the libraries of a project', () => {
  const r = run(tree('/', { Users: { ana: { Downloads: { 'setup.exe': [30, 1] }, web: { 'package.json': [1, 1], node_modules: { a: { i: [90, 1] } } } } } }));
  assert.deepEqual(names(r, 'installers'), ['setup.exe']); assert.ok(!r.most.some((d) => d.name === 'a'));
});
test('a cache in use stays, and what hardly weighs is added up', () => {
  const s = tree('/', { home: { ana: { '.cache': { busy: { a: [900, 0] }, idle: { a: [300, 30] } } } } }), r = run(s);
  assert.deepEqual(names(r, 'caches'), ['idle']); assert.equal(Math.round(r.safe / MB), 300);
  const many = run(tree('/x', { big: { a: [5000, 1] }, ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['f' + i, { a: [40, 1] }])) }));
  assert.equal(many.small.count, 30); assert.equal(Math.round(many.small.total / MB), 1200);
});
test('what cannot be told apart from something in use is not offered', () => {
  const s = tree('/', { web: { 'package.json': [1, 1], node_modules: { a: { 'package.json': [1, 1], node_modules: { b: [30, 1] } } } }, rs: { 'Cargo.toml': [1, 1], target: { deep: { 'big.rlib': [300, 500] } } }, mine: { target: { 'v.mp4': [300, 500] } } });
  for (const p of ['/web/node_modules', '/web/node_modules/a', '/rs/target', '/rs/target/deep']) assert.deepEqual(run(s, find(s, p)).groups, [], p);
  assert.deepEqual(names(run(s, find(s, '/mine/target')), 'old'), ['v.mp4']); assert.deepEqual(names(run(s), 'dev'), ['target', 'node_modules']);
  assert.deepEqual(run(tree('C:\\', { 'hiberfil.sys': [6000, 500], 'pagefile.sys': [9000, 500] }, '\\')).groups, []);
  assert.deepEqual(run(tree('/d', { 'x.mp4': [500, NOW / 86400] })).groups, []);
});
