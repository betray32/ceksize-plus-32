import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bins, list, readInfo, readNote, restore, erase } from '../src/engine/trash.js';

const WIN = process.platform === 'win32', MAC = process.platform === 'darwin', WHEN = 1767225600;
function note(from, version = 2) {
  const text = Buffer.from(from + '\0', 'utf16le'), b = Buffer.alloc(version === 2 ? 28 : 24);
  b.writeBigInt64LE(BigInt(version), 0); b.writeBigInt64LE(5n, 8); b.writeBigInt64LE((BigInt(WHEN) + 11644473600n) * 10000000n, 16); if (version === 2) b.writeUInt32LE(from.length + 1, 24);
  return Buffer.concat([b, version === 2 ? text : Buffer.concat([text, Buffer.alloc(520 - text.length)])]);
}
function setup(t) {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cek-trash-'))); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const at = path.join(dir, 'bin', 'files'), notes = path.join(dir, 'bin', 'info'), home = path.join(dir, 'home'); for (const d of [at, notes, home]) fs.mkdirSync(d, { recursive: true });
  const place = WIN ? { disk: path.parse(dir).root, at } : MAC ? { disk: '/', at } : { disk: '/', at, notes, top: '/' };
  const put = (id, name, make) => {
    const p = path.join(at, WIN ? '$R' + id : id), from = path.join(home, name); make(p);
    if (WIN) fs.writeFileSync(path.join(at, '$I' + id), note(from)); else if (!MAC) fs.writeFileSync(path.join(notes, id + '.trashinfo'), `[Trash Info]\nPath=${from.split('/').map(encodeURIComponent).join('/')}\nDeletionDate=2026-01-01T00:00:00\n`);
    return { p, from: MAC ? null : from };
  };
  return { dir, at, home, places: [place], put };
}
const file = (n) => (p) => fs.writeFileSync(p, Buffer.alloc(n, 1));

test('where the trash is on each system', () => {
  assert.deepEqual(bins(['C:\\', 'D:\\'], { platform: 'win32', id: 'S-1-5' }).map((b) => b.at), ['C:\\$Recycle.Bin\\S-1-5', 'D:\\$Recycle.Bin\\S-1-5']);
  assert.deepEqual(bins(['C:\\'], { platform: 'win32', id: null }), []);
  assert.deepEqual(bins(['/', '/Volumes/X'], { platform: 'darwin', home: '/Users/a', id: 501 }).map((b) => b.at), ['/Users/a/.Trash', '/Volumes/X/.Trashes/501']);
  assert.deepEqual(bins(['/', '/mnt/x'], { platform: 'linux', home: '/home/a', id: 1000, data: '' }).map((b) => b.at), ['/home/a/.local/share/Trash/files', '/mnt/x/.Trash/1000/files', '/mnt/x/.Trash-1000/files']);
});
test('the notes of Windows and Linux, also when they are broken', () => {
  for (const v of [1, 2]) assert.deepEqual(readNote(note('C:\\Fotos\\año.jpg', v)), { from: 'C:\\Fotos\\año.jpg', when: WHEN });
  assert.equal(readNote(Buffer.alloc(10)), null); assert.equal(readNote(Buffer.alloc(40, 9)), null);
  assert.deepEqual(readInfo('[Trash Info]\nPath=docs/a%20b.txt\nDeletionDate=nope', '/mnt/x'), { from: '/mnt/x/docs/a b.txt', when: 0 });
  assert.deepEqual(readInfo('Path=%E0%A4%A', '/'), { from: null, when: 0 }); assert.deepEqual(readInfo('', '/'), { from: null, when: 0 });
});
test('lists what is in the trash, heaviest first, with what a folder holds', async (t) => {
  const { places, put, at } = setup(t); put('AAA.txt', 'notes.txt', file(20000)); put('BBB', 'Trip', (p) => { fs.mkdirSync(p); file(300000)(path.join(p, 'a.mp4')); file(50000)(path.join(p, 'b.jpg')); }); if (WIN) file(9)(path.join(at, 'desktop.ini'));
  const { items, denied } = await list([], places); assert.deepEqual(denied, []); assert.equal(items.length, 2);
  assert.deepEqual(items.map((i) => [i.dir, i.files]), [[true, 2], [false, 1]]); assert.ok(items[0].size === 350000 && items[1].size === 20000);
  assert.equal(items[0].cats.reduce((a, b) => a + b), items[0].alloc); if (!MAC) assert.deepEqual(items.map((i) => i.name), ['Trip', 'notes.txt']);
  assert.deepEqual(await list([], [{ disk: 'x', at: path.join(at, 'missing') }]), { items: [], denied: [] });
});
test('puts things back where they were, without covering what is there now', { skip: MAC }, async (t) => {
  const { places, put, home, at } = setup(t), a = put('AAA.txt', path.join('gone', 'n.txt'), file(3)), b = put('BBB.txt', 'n.txt', file(4)), c = put('CCC', 'v1.2', (p) => fs.mkdirSync(p)); file(1)(path.join(home, 'n.txt')); fs.mkdirSync(path.join(home, 'v1.2'));
  assert.equal(await restore(a.p, a.from, places), a.from); assert.equal(fs.statSync(a.from).size, 3);
  assert.equal(await restore(b.p, b.from, places), path.join(home, 'n (2).txt')); assert.equal(fs.statSync(path.join(home, 'n.txt')).size, 1);
  assert.equal(await restore(c.p, c.from, places), path.join(home, 'v1.2 (2)')); assert.deepEqual(fs.readdirSync(at), []);
  await assert.rejects(restore(a.p, a.from, places));
});
test('erases only what is in the trash, and never what a link points to', async (t) => {
  const { places, put, home, at, dir } = setup(t), keep = path.join(home, 'keep'); fs.mkdirSync(keep); file(5)(path.join(keep, 'mine.txt'));
  const a = put('AAA', 'Trip', (p) => { fs.mkdirSync(p); fs.symlinkSync(keep, path.join(p, 'link'), 'junction'); });
  for (const p of [keep, path.join(at, '..', '..', 'home', 'keep'), path.join(a.p, 'link'), at, dir, path.join(at, WIN ? 'desktop.ini' : '.DS_Store'), 'AAA']) await assert.rejects(erase(p, a.from, places), p);
  await assert.rejects(erase(a.p, '/other', places)); assert.ok(fs.existsSync(a.p));
  await erase(a.p, a.from, places); assert.deepEqual(fs.readdirSync(at), []); await assert.rejects(erase(a.p, a.from, places), /gone/); assert.ok(fs.existsSync(path.join(keep, 'mine.txt')));
});
test('shows and erases what a program left there without a note, and never the files of the system', { skip: !WIN }, async (t) => {
  const { places, put, at } = setup(t), a = put('AAA.txt', 'notes.txt', file(9000)), odd = path.join(at, '.\uf76d\uf773\uf779\uf7730001'); file(20000)(odd); for (const n of ['desktop.ini', '$IZZZ.txt']) file(9)(path.join(at, n));
  const { items } = await list([], places); assert.deepEqual(items.map((i) => [i.name, i.stray, i.from]), [['.msys0001', true, null], ['notes.txt', false, a.from]]);
  await assert.rejects(restore(odd, null, places), /no place/); await assert.rejects(erase(path.join(at, '$IZZZ.txt'), null, places), /not in the trash/);
  await erase(odd, null, places); assert.deepEqual(fs.readdirSync(at).sort(), ['$IAAA.txt', '$IZZZ.txt', '$RAAA.txt', 'desktop.ini']);
});
