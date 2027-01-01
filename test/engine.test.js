import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { execFileSync } from 'node:child_process';
import { volumes, watchDisks } from '../src/engine/volumes.js';
import { handle } from '../src/engine/process.js';
import { rows } from '../src/engine/queries.js';
import { Store } from '../src/engine/store.js';
import { scan } from '../src/engine/scanner.js';
import { getLister, fsLister, agrees } from '../src/engine/listers.js';
import { squarify, treemap, partition, bubbles, branches } from '../src/engine/layouts.js';
import * as q from '../src/engine/queries.js';
import { duplicates } from '../src/engine/duplicates.js';
import { protectedReason } from '../src/main/protect.js';

let root, store;
const put = (p, size, fill = 1) => { const f = path.join(root, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.alloc(size, fill)); };
const find = (rel) => { let r = -1; store.walk(0, (i) => { if (store.path(i) === path.join(root, rel)) r = i; }); return r; };

before(async () => {
  root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'ceksize-test-'));
  put('video/film.mp4', 300000); put('video/copy of film.mp4', 300000); put('video/other.mp4', 300000, 2);
  put('música ñandú 日本/tema 🎸.wav', 120000);
  put('code/a/b/c/deep.js', 5000); put('code/index.js', 7000); put('no extension', 10);
  put('.hidden', 20);
  fs.mkdirSync(path.join(root, 'empty/nested/inside'), { recursive: true });
  fs.mkdirSync(path.join(root, 'secret')); put('secret/skipme/x.txt', 9);
  for (let i = 0; i < 3000; i++) put(`many/file number ${i}.txt`, 1);
  fs.symlinkSync(path.join(root, 'video'), path.join(root, 'link to video'), 'junction');
  store = (await scan(root, { threads: 4 }).done).store;
});
after(() => fs.rmSync(root, { recursive: true, force: true }));

test('the native lister is in use on Windows and macOS and agrees with Node', () => {
  const { list, native } = getLister();
  if (process.platform !== 'linux') assert.equal(native, true);
  for (const d of ['', 'video', 'música ñandú 日本', 'many', 'empty/nested/inside']) {
    if (d === '') continue;
    assert.ok(agrees(list, path.join(root, d)), d);
  }
  assert.equal(list(path.join(root, 'does not exist'), () => {}), 1);
});

test('totals match an independent walk', () => {
  let files = 0, dirs = 0, size = 0;
  const visit = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isSymbolicLink()) continue; if (e.isDirectory()) { dirs++; visit(p); } else { files++; size += fs.statSync(p).size; } } };
  visit(root);
  assert.deepEqual([store.files[0], store.dirs[0], store.size[0]], [files, dirs, size]);
  assert.ok(store.alloc[0] >= 1000000);
});

test('names and paths survive accents, emoji and spaces', () => assert.ok(find('música ñandú 日本/tema 🎸.wav') > 0));
test('junctions and symlinks are listed but not followed', () => { const i = find('link to video'); assert.equal(q.describe(store, i).link, true); assert.equal(store.count[i], 0); });

test('one thread and many threads agree', async () => {
  const one = (await scan(root, { threads: 1 }).done).store;
  assert.deepEqual([one.files[0], one.dirs[0], one.size[0], one.alloc[0]], [store.files[0], store.dirs[0], store.size[0], store.alloc[0]]);
});

test('excluded names are left out, and are not reported as empty folders', async () => {
  const s = (await scan(root, { exclude: ['SkipMe'] }).done).store;
  assert.equal(s.files[0], store.files[0] - 1);
  assert.deepEqual((await q.emptyFolders(s, 0)).map((e) => e.name), ['empty']);
});

test('squarify fills the area exactly without overlaps', () => {
  const v = [50, 30, 10, 5, 3, 2], boxes = [];
  squarify(v, 0, 0, 200, 100, (i, x, y, w, h) => boxes.push({ i, x, y, w, h }));
  assert.equal(boxes.length, 6);
  for (const b of boxes) {
    assert.ok(Math.abs(b.w * b.h - v[b.i] * 200) < 1e-6);
    assert.ok(b.x >= -1e-9 && b.y >= -1e-9 && b.x + b.w <= 200 + 1e-6 && b.y + b.h <= 100 + 1e-6);
    for (const c of boxes) if (c !== b) assert.ok(b.x + b.w <= c.x + 1e-6 || c.x + c.w <= b.x + 1e-6 || b.y + b.h <= c.y + 1e-6 || c.y + c.h <= b.y + 1e-6);
  }
});

test('diagrams describe the tree', () => {
  assert.ok(treemap(store, 0, { width: 800, height: 600 }).boxes.length > 0);
  const p = partition(store, 0, {}).slices;
  for (let i = 0; i < p.length; i += 4) assert.ok(p[i] >= 0 && p[i + 1] <= 1 + 1e-9);
  const b = bubbles(store, 0, {}).circles;
  for (let i = 0; i < b.length; i += 6) assert.ok(Math.hypot(b[i], b[i + 1]) + b[i + 2] <= 1.0001);
  const t = branches(store, 0, { metric: 'size' });
  assert.equal(t.kids[0].name, 'video');
});

test('kinds, ages, largest and search', () => {
  const k = q.kinds(store, 0, { metric: 'size' });
  assert.equal(k.cats.find((c) => c.name === 'video').value, 900000);
  assert.equal(k.cats.reduce((a, c) => a + c.value, 0), store.size[0]);
  assert.equal(q.ages(store, 0, { metric: 'size' }).buckets.reduce((a, b) => a + b.value, 0), store.size[0]);
  assert.equal(q.largest(store, 0, { metric: 'size', limit: 3 }).length, 3);
  assert.equal(q.search(store, 0, { text: 'film *.mp4', metric: 'size' }).found, 2);
  assert.equal(q.search(store, 0, { text: '*.mp4 >1mb', metric: 'size' }).found, 0);
  assert.deepEqual([q.parseQuery('>1.5gb').min, q.parseQuery('<10kb').max], [1.5 * 1024 ** 3, 10240]);
});

test('duplicates compares content, not just size, and ignores hard links', async () => {
  fs.linkSync(path.join(root, 'video/other.mp4'), path.join(root, 'video/hardlink.mp4'));
  const s = (await scan(root).done).store;
  const g = await duplicates(s, 0, { min: 1000 });
  assert.equal(g.length, 1);
  assert.deepEqual(g[0].files.map((f) => f.name).sort(), ['copy of film.mp4', 'film.mp4']);
});

test('removing a folder updates every ancestor', async () => {
  const s = (await scan(root).done).store;
  let id; s.walk(0, (i) => { if (s.name(i) === 'many') id = i; });
  const before = [s.files[0], s.dirs[0], s.size[0]];
  assert.equal(s.remove(id), true);
  assert.equal(s.remove(id), false);
  assert.deepEqual([s.files[0], s.dirs[0], s.size[0]], [before[0] - 3000, before[1] - 1, before[2] - 3000]);
  s.aggregate();
  assert.equal(s.files[0], before[0] - 3000);
});

test('unreadable root is reported, not thrown', () => assert.equal(fsLister(path.join(root, 'nope'), () => {}), 1));

test('protected places', () => {
  const win = (p) => protectedReason(p, { platform: 'win32', home: 'C:\\Users\\ana', env: { SystemRoot: 'C:\\Windows', SystemDrive: 'C:', ProgramFiles: 'C:\\Program Files' } });
  for (const p of ['C:\\', 'D:\\', 'c:\\windows', 'C:\\Windows\\System32\\x.dll', 'C:\\Users', 'C:\\Users\\Ana', 'C:\\Users\\ana\\AppData', 'C:\\Program Files', 'D:\\System Volume Information\\x', 'C:\\pagefile.sys', 'C:\\Windows\\..\\Windows', 'foo']) assert.ok(win(p), p);
  for (const p of ['C:\\Users\\ana\\Downloads\\x.zip', 'D:\\games', 'C:\\Program Files\\Old App', 'C:\\Windows.old2']) assert.equal(win(p), null, p);
  const mac = (p) => protectedReason(p, { platform: 'darwin', home: '/Users/ana', env: {} });
  for (const p of ['/', '/System/Library', '/Users', '/Users/ana', '/Users/ana/Library', '/Applications', '/usr']) assert.ok(mac(p), p);
  for (const p of ['/Users/ana/Movies', '/Applications/Old.app', '/Volumes/USB/x']) assert.equal(mac(p), null, p);
});
test('after a removal, the folders above get their kind and date again', async (t) => {
  const { handle } = await import('../src/engine/process.js');
  const call = async (method, args) => { const r = await handle({ id: 1, method, args }); assert.ok(!r.error, r.error); return r.result; };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cek-kind-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'mix')); fs.writeFileSync(path.join(dir, 'mix', 'v.mp4'), Buffer.alloc(200000)); fs.writeFileSync(path.join(dir, 'mix', 'p.jpg'), Buffer.alloc(20000));
  await call('scan', { root: dir }); const mix = (await call('rows', { id: 0 })).rows[0], video = (await call('rows', { id: mix.id })).rows.find((r) => r.name === 'v.mp4');
  const { root } = await call('remove', { ids: [video.id] }), after = await call('describe', { id: mix.id });
  assert.notEqual(after.cat, mix.cat); assert.equal(root.files, 1);
});
test('a scan set aside comes back as it was after visiting another folder', async (t) => {
  const { handle } = await import('../src/engine/process.js');
  const call = async (method, args) => { const r = await handle({ id: 1, method, args }); assert.ok(!r.error, r.error); return r.result; };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cek-visit-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const d of ['a/in', 'b', 'c']) { fs.mkdirSync(path.join(dir, d), { recursive: true }); fs.writeFileSync(path.join(dir, d, 'x'), 'x'); }
  const at = (d) => path.join(dir, d);
  await call('scan', { root: at('a') }); const id = await call('locate', { path: at('a/in') }); assert.deepEqual(await call('path', { ids: [id] }), [at('a/in')]);
  await call('scan', { root: at('b'), keep: 'put' }); await call('scan', { root: at('c'), keep: 'hold' }); await call('scan', { root: at('c'), keep: 'hold' });
  assert.equal((await call('back')).files, 1); assert.deepEqual(await call('path', { ids: [id] }), [at('a/in')]); assert.equal(await call('back'), null);
  assert.equal(await call('locate', { path: at('a/in/gone') }), id); assert.equal(await call('locate', { path: at('b') }), 0); assert.equal(await call('locate', { path: at('a') + 'in' }), 0, 'a sibling whose name starts the same');
  await call('scan', { root: at('b'), keep: 'put' }); await call('scan', { root: at('c') }); assert.equal(await call('back'), null, 'any other scan drops it');
});

test('a folder made after the scan joins it, also inside another new one', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ceksize-made-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'a')); fs.writeFileSync(path.join(dir, 'a', 'x'), 'x');
  const call = async (method, args) => { const r = await handle({ id: 1, method, args }); if (r.error) throw new Error(r.error); return r.result; };
  const { root } = await call('scan', { root: dir });
  const make = (...p) => { const full = path.join(dir, ...p); fs.mkdirSync(full); return call('made', { path: full }); };
  const one = await make('a', 'nueva ñ'), two = await make('a', 'nueva ñ', 'dos');
  assert.equal(two.root.dirs, root.dirs + 2); assert.equal(two.root.alloc, root.alloc);
  assert.deepEqual(await call('path', { ids: [two.id] }), [path.join(dir, 'a', 'nueva ñ', 'dos')]);
  assert.deepEqual((await call('rows', { id: one.id })).rows.map((r) => r.name), ['dos']);
  assert.ok((await call('empties', { id: 0 })).some((r) => r.id === one.id));
  assert.equal((await call('made', { path: path.join(dir, 'a') })).id, await call('locate', { path: path.join(dir, 'a') }), 'one that the scan has is not added twice');
  assert.equal((await call('made', { path: path.join(dir, 'zz', 'y') })).id, null);
  await call('remove', { ids: [one.id] }); assert.equal((await call('describe', { id: 0 })).dirs, root.dirs);
});
test('a folder made in a very long list is listed', () => {
  const s = new Store('/r', '/'), n = 3050, names = new TextEncoder().encode('f'.repeat(n)), one = () => new Array(n).fill(1);
  s.add({ exts: [], dirs: [0, 1, n, 0], size: one(), alloc: one(), mtime: one(), kind: new Array(n).fill(0), ext: new Array(n).fill(0), nameEnd: one().map((_, i) => i + 1), names }, [0]); s.aggregate();
  const id = s.addDir(0, 'new'), { rows: list, total } = rows(s, 0);
  assert.equal(list.length, 3001); assert.equal(list.at(-1).id, id); assert.equal(total, n + 1);
});
test('a folder made during a scan is there when it ends, once', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ceksize-made-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const job = handle({ id: 1, method: 'scan', args: { root: dir } }); fs.mkdirSync(path.join(dir, 'new'));
  assert.equal((await handle({ id: 2, method: 'made', args: { path: path.join(dir, 'new') } })).result.id, null);
  await job; assert.equal((await handle({ id: 3, method: 'rows', args: { id: 0 } })).result.total, 1);
});
test('what was removed is no longer counted among the contents of its folder', async (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cek-kids-')); t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  fs.writeFileSync(path.join(d, 'big'), Buffer.alloc(4e5)); for (let i = 0; i < 40; i++) fs.writeFileSync(path.join(d, 's' + i), Buffer.alloc(200));
  const { store } = await scan(d).done, few = () => { const m = treemap(store, 0, { width: 300, height: 200, metric: 'size' }); for (let i = 0; i < m.boxes.length; i += m.stride) if (m.boxes[i + 4] < 0) return m.boxes[i + 6]; };
  assert.equal(few(), 40); for (const c of store.children(0).filter((c) => store.name(c) !== 'big').slice(0, 20)) store.remove(c);
  assert.equal(few(), 20); assert.equal(store.kids(0), 21);
});
test('a folder is measured without touching the scan on screen', async (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cek-size-')); t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  fs.mkdirSync(path.join(d, 'a')); fs.mkdirSync(path.join(d, 'b')); for (const n of ['1', '2', '3']) fs.writeFileSync(path.join(d, 'b', n), 'x');
  const call = async (method, args) => { const r = await handle({ id: 1, method, args }); if (r.error) throw new Error(r.error); return r.result; };
  await call('scan', { root: path.join(d, 'a') }); assert.equal((await call('measure', { path: path.join(d, 'b') })).files, 3);
  assert.equal((await call('describe', { id: 0 })).files, 0); await assert.rejects(call('measure', { path: path.join(d, 'no') }));
  const one = call('measure', { path: d }); await call('stopMeasure'); assert.equal(await one, null);
});
test('a place that turns out to be another disk during the scan is left out', async (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cek-skip-')); t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  for (const n of ['usb', 'mine']) { fs.mkdirSync(path.join(d, n)); fs.writeFileSync(path.join(d, n, 'f'), 'x'); }
  const counter = new SharedArrayBuffer(4); new Int32Array(counter)[0] = 1;
  const w = new Worker(new URL('../src/engine/scan-worker.js', import.meta.url), { workerData: { counter, sep: path.sep, skip: [], omit: [], exclude: [] } });
  const next = () => new Promise((r) => w.once('message', r)); await next(); w.postMessage({ skip: [path.join(d, 'usb').toLowerCase()] });
  t.after(() => w.terminate()); let n = 0;   // on a busy computer it comes in several answers
  for (let left = [0, d]; left.length;) { const out = next(); w.postMessage(left); const r = await out; n += r.n; left = r.left; } assert.equal(n, 3); w.postMessage(null);
});
test('disks are listed, and one that comes or goes is told', { timeout: 20000 }, async (t) => {
  const list = await volumes(); assert.ok(list.length > 0 && list.every((v) => v.total > 0 && v.path));
  if (process.platform !== 'win32') return;
  const letter = [...'YXWVU'].find((l) => !fs.existsSync(l + ':\\')), d = fs.mkdtempSync(path.join(os.tmpdir(), 'cek-disk-')), told = []; if (!letter) return;
  const stop = watchDisks((m) => told.push(m), 100), wait = async (n) => { for (let i = 0; i < 80 && told.length < n; i++) await new Promise((r) => setTimeout(r, 100)); };
  t.after(() => { stop(); try { execFileSync('subst.exe', [letter + ':', '/D'], { stdio: 'ignore' }); } catch { /* gone */ } fs.rmSync(d, { recursive: true, force: true }); });
  await new Promise((r) => setTimeout(r, 500)); execFileSync('subst.exe', [letter + ':', d]); await wait(1); assert.deepEqual(told[0]?.added.map((v) => v.path), [letter + ':\\']);
  execFileSync('subst.exe', [letter + ':', '/D']); await wait(2); assert.deepEqual(told[1]?.removed.map((v) => v.path), [letter + ':\\']); assert.equal(told[1].list.length, list.length);
});

test('a disk that does not answer when it appears is asked again', { skip: process.platform !== 'win32', timeout: 20000 }, async () => {
  const { createRequire } = await import('node:module'), define = createRequire(import.meta.url)('koffi').load('kernel32.dll').func('int __stdcall DefineDosDeviceW(uint32_t flags, str16 name, str16 to)');
  const letter = [...'TSRQP'].find((l) => !fs.existsSync(l + ':\\')), d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cek-late-')), 'card'), added = []; if (!letter) return;
  const stop = watchDisks((m) => added.push(...m.added.map((v) => v.path)), 100), at = letter + ':\\';
  try {
    await new Promise((r) => setTimeout(r, 500)); assert.ok(define(0, letter + ':', d)); await new Promise((r) => setTimeout(r, 400)); assert.equal(added.includes(at), false);
    fs.mkdirSync(d); for (let i = 0; i < 40 && !added.includes(at); i++) await new Promise((r) => setTimeout(r, 100)); assert.equal(added.includes(at), true);
  } finally { stop(); define(2, letter + ':', null); fs.rmSync(path.dirname(d), { recursive: true, force: true }); }
});

test('a folder that comes back joins the scan without reading the rest again', async () => {
  const { scan } = await import('../src/engine/scanner.js'), { checkup } = await import('../src/engine/checkup.js'), { treemap } = await import('../src/engine/layouts.js'), { search, kinds } = await import('../src/engine/queries.js');
  const fsx = await import('node:fs'), osx = await import('node:os'), px = await import('node:path'), dir = fsx.mkdtempSync(px.join(osx.tmpdir(), 'ck-graft-')), P = (...n) => px.join(dir, ...n);
  try {
    for (const [p, n] of [['a/x.txt', 9000], ['b/deep/y.mp4', 50000], ['b/z.zzz', 7000], ['c.bin', 12000]]) { fsx.mkdirSync(px.dirname(P(p)), { recursive: true }); fsx.writeFileSync(P(p), Buffer.alloc(n, 1)); } fsx.linkSync(P('b', 'deep', 'y.mp4'), P('b', 'same.mp4')); fsx.mkdirSync(P('b', 'empty'));
    const whole = (await scan(dir).done).store, part = (await scan(dir, { omit: [P('b')] }).done).store, sub = (await scan(P('b')).done).store, sum = (s) => [s.size[0], s.alloc[0], s.files[0], s.dirs[0]];
    assert.notDeepEqual(sum(part), sum(whole)); const id = part.graft(0, 'b', sub); assert.deepEqual(sum(part), sum(whole)); part.aggregate(); assert.deepEqual(sum(part), sum(whole));
    const all = (s) => { const out = []; s.walk(0, (i) => { out.push([s.path(i), s.isDir(i), s.size[i], s.files[i], s.cat[i]].join('|')); }); return out.sort(); }; assert.deepEqual(all(part), all(whole));
    assert.deepEqual(kinds(part, 0).cats.map((c) => c.value), kinds(whole, 0).cats.map((c) => c.value)); assert.equal(search(part, 0, { text: 'y.mp4' }).found, 1); assert.equal(checkup(part, 0).groups.length, checkup(whole, 0).groups.length);
    const boxes = (s) => { const t = treemap(s, 0, { width: 800, height: 500 }); return t.boxes.length; }; assert.equal(boxes(part), boxes(whole));
    part.remove(id); assert.equal(part.files[0], 2); part.aggregate(); assert.equal(part.files[0], 2);
  } finally { fsx.rmSync(dir, { recursive: true, force: true }); }
});
