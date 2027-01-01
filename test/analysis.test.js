import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { health, advise, changes } from '../src/shared/advice.js';
import { History } from '../src/main/history.js';

const GB = 1024 ** 3, H = 3600e3;
const disk = (o) => health({ total: 1000 * GB, free: 400 * GB, safe: 0, review: 0, ...o });

test('a disk with room and nothing to clean is at its best, and each problem lowers it', () => {
  assert.deepEqual(disk({}), { score: 100, level: 'good' });
  assert.deepEqual(disk({ free: 0 }), { score: 40, level: 'bad' });
  assert.equal(disk({ safe: 200 * GB }).score, 60);
  assert.ok(disk().score > disk({ safe: 50 * GB }).score); assert.equal(disk({ review: 500 * GB }).score, 100);   // old files of the person are not a fault
  assert.equal(health({ total: 8000 * GB, free: 400 * GB, safe: 0, review: 0 }).score, 100);   // little of a big disk is still a lot
  assert.equal(disk({ free: 20 * GB }).level, 'bad');
  const empty = health({ total: GB, free: GB, safe: 0, review: 0 }); assert.equal(empty.score, 100);
});
test('advice has what gives back the most, the safe ones first as in Optimize', () => {
  const cats = Array.from({ length: 8 }, () => ({ value: 0 }));
  const groups = [['dev', 2, true], ['bin', 5, true], ['old', 9, false], ['caches', 1, true], ['installers', 3, false]].map(([key, g, safe]) => ({ key, total: g * GB, safe }));
  assert.deepEqual(advise({ groups, stale: 0, cats, total: 100 * GB }).map((a) => a.key), ['bin', 'dev', 'old', 'installers']);
  assert.deepEqual(advise({ groups: [], stale: 0, cats, total: 0 }), []);
  cats[1] = { value: 60 * GB };
  assert.deepEqual(advise({ groups: [], stale: 30 * GB, cats, total: 100 * GB }).map((a) => [a.key, a.bytes / GB, a.cat]), [['ages', 30, undefined], ['kind', 60, 1]]);
});
test('changes of each kind, the biggest first', () => {
  assert.deepEqual(changes({ cats: [5 * GB, GB, 0] }, { cats: [GB, 3 * GB, 1000] }), [{ cat: 0, by: -4 * GB }, { cat: 1, by: 2 * GB }]);
});
test('the history keeps one look a day for each disk, and survives a broken file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cek-')), h = new History(path.join(dir, 'history.json')), e = (free, total = 100) => ({ free, total, cats: [1, 2] });
  try {
    const at = (day, hour) => new Date(2026, 0, day, hour).getTime();
    assert.equal(h.add('C:', e(50), at(1, 9)).length, 1); assert.deepEqual(h.add('C:', e(40), at(1, 17)).map((x) => x.free), [40]);
    assert.deepEqual(h.add('C:', e(30), at(2, 1)).map((x) => x.free), [40, 30]); assert.equal(h.add('C:', e(9, 64), at(2, 2)).length, 1);
    for (let i = 0; i < 30; i++) h.add('E:', e(i), at(1, i * 8)); assert.equal(h.read().get('E:|100').length, 10);   // three looks a day
    assert.deepEqual(h.add('E:', e(7), at(3, 12)).map((x) => x.t), [at(1, 16), at(2, 16), at(3, 12)]);   // the clock was set back
    for (let i = 0; i < 80; i++) h.add('D:', e(i), i * 24 * H); assert.equal(h.read().get('D:|100').length, 60);
    assert.throws(() => h.add('C:', { free: 'x', total: 1, cats: [] })); assert.throws(() => h.add('C:', { free: 5, total: 1, cats: [] }));
    fs.writeFileSync(h.file, '{oops'); assert.equal(h.add('C:', e(1), 0).length, 1); fs.writeFileSync(h.file, '{"C:|100":[{"t":1},7,null]}'); assert.equal(h.add('C:', e(1), 0).length, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('the trash of a disk is weighed again without a scan', async () => {
  const { handle } = await import('../src/engine/process.js'), { bins } = await import('../src/engine/trash.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cek-bin-')), bin = async () => { const r = await handle({ id: 1, method: 'bin', args: { root: dir } }); assert.equal(r.error, undefined); return r.result; };
  try {
    assert.equal(await bin(), null); if (process.platform !== 'win32') return;   // elsewhere it is in the home folder
    const other = path.join(dir, '$Recycle.Bin', 'S-1'), inside = bins([dir])[0].at; fs.mkdirSync(other, { recursive: true }); fs.writeFileSync(path.join(other, 'theirs'), Buffer.alloc(1 << 20, 1)); assert.equal(await bin(), 0);   // the trash window does not show that of another account
    fs.mkdirSync(inside); assert.equal(await bin(), 0);
    fs.writeFileSync(path.join(inside, 'a'), Buffer.alloc(3 << 20, 1)); assert.ok(await bin() >= 3 << 20);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
