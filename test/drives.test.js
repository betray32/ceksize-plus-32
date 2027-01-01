import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { cameraName, isCamera, isReader, neededByCamera } from '../src/engine/cameras.js';
import { scan } from '../src/engine/scanner.js';
import { fromCamera, shots } from '../src/engine/queries.js';
import { protectedReason } from '../src/main/protect.js';
import { inner, upright } from '../src/main/pictures.js';
import { devices, eject } from '../src/engine/drives.js';
import { volumes } from '../src/engine/volumes.js';

test('a camera is called as on its body', () => {
  for (const [says, name] of [['ILCE-7M4', 'Sony α7 IV'], ['ILCE-7RM5', 'Sony α7R V'], ['ILCE-7CM2', 'Sony α7C II'], ['ILCE-6700', 'Sony α6700'], ['ILCE-1', 'Sony α1'], ['ZV-E10', 'Sony ZV-E10']]) assert.equal(cameraName('054C', says), name);
  assert.equal(cameraName('04a9', 'Canon EOS R5'), 'Canon EOS R5'); assert.equal(cameraName('0781', 'Cruzer Blade'), 'Cruzer Blade');
});
test('a memory stick of a maker of cameras is not a camera, unless it has the folders of one', () => {
  assert.equal(isCamera('054c', 'Storage Media', false), false); assert.equal(isCamera('054c', 'ILCE-7M4', false), true); assert.equal(isCamera('04b0', 'D750', true), true); assert.equal(isCamera('0781', 'Cruzer Blade', true), false);
});
test('a card reader is told from a camera and from a memory stick', () => {
  const USB = (n) => `USB\\VID_${n}\\1`;
  for (const [id, ...says] of [[USB('0BDA&PID_0309'), 'USB3.0-CRW', 'Generic- Multi-Card'], [USB('05E3&PID_0749'), 'USB3.0 Card Reader'], [USB('054C&PID_0D1E'), 'MRW-G2'], ['SD\\VID_03&OID_5344\\5', ''], ['disk4', 'Built In SDXC Reader']]) assert.equal(isReader(id, ...says), true, says[0]);
  for (const [id, ...says] of [[USB('054C&PID_0DA5'), 'ILCE-7M4', 'Sony DSC'], [USB('0781&PID_5567'), 'Cruzer Blade', 'SanDisk Cruzer Blade'], [USB('054C&PID_09C2'), 'Storage Media'], [USB('05E3&PID_0610'), 'USB2.0 Hub'], ['disk4', 'Discard SSD']]) assert.equal(isReader(id, ...says), false, says[0]);
});
test('the disk of the system is never something to eject', async () => {
  const home = path.parse(os.homedir()).root, list = await volumes(), v = list.find((x) => x.path === (process.platform === 'win32' ? home : '/'));
  assert.ok(v && !v.device); assert.equal((await devices([v.path])).size, 0);
  let told = false; assert.equal(await eject('USB\\NOTHING', [v.path], () => { told = true; }), 'failed'); assert.equal(told, false);
});
test('a disk image is let go, and not while something on it is open', { skip: process.platform !== 'darwin' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ceksize-eject-')), name = 'CekEject' + process.pid, at = '/Volumes/' + name;
  try {
    execFileSync('hdiutil', ['create', '-size', '8m', '-fs', 'HFS+', '-volname', name, '-attach', path.join(dir, 'a.dmg')]); const d = (await devices([at])).get(at); assert.ok(d?.image); assert.equal(d.name, name);
    fs.writeFileSync(at + '/a', 'x'); const f = fs.openSync(at + '/a', 'r+'); try { assert.equal(await eject(d.id, [at]), 'busy'); } finally { fs.closeSync(f); }
    let seen = null; assert.equal(await eject(d.id, [at], (l) => { seen = l; }), null); assert.deepEqual(seen, [at]); assert.equal(fs.existsSync(at), false);
  } finally { try { execFileSync('hdiutil', ['detach', '-force', at], { stdio: 'ignore' }); } catch { /* gone */ } fs.rmSync(dir, { recursive: true, force: true }); }
});
test('the folders a camera needs stay on its card, and only there', () => {
  const has = (p) => p.toUpperCase() === 'I:/AVF_INFO' || p === '/Volumes/Untitled/PRIVATE/M4ROOT', win = (p) => neededByCamera(p, 'win32', has);
  for (const p of ['I:\\DCIM', 'I:\\PRIVATE\\M4ROOT\\GENERAL', 'i:\\private\\database\\x.bin', 'I:\\AVF_INFO\\AVIN0001.INT']) assert.equal(win(p), true, p);
  for (const p of ['I:\\DCIM\\100MSDCF', 'I:\\DCIM\\100MSDCF\\A.ARW', 'I:\\PRIVATE\\M4ROOT\\CLIP\\C0001.MP4', 'D:\\DCIM', 'D:\\Photos\\DCIM', 'I:\\']) assert.equal(win(p), false, p);
  assert.equal(neededByCamera('/Volumes/Untitled/DCIM', 'darwin', has), true); assert.equal(neededByCamera('/Users/ana/DCIM', 'darwin', has), false);
  assert.equal(protectedReason('I:\\DCIM', { platform: 'win32', home: 'C:\\Users\\ana', env: {}, has }), 'camera');
});
test('each shot is counted once, with its RAW and its small picture', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ceksize-card-')), put = (p, n = 10) => { const f = path.join(root, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.alloc(n)); };
  try {
    for (const p of ['DCIM/100MSDCF/A1.JPG', 'DCIM/100MSDCF/A1.ARW', 'DCIM/100MSDCF/A2.ARW', 'DCIM/101MSDCF/A1.JPG', 'DCIM/100MSDCF/._A1.JPG', 'PRIVATE/M4ROOT/CLIP/C1.MP4', 'PRIVATE/M4ROOT/CLIP/C1M01.XML', 'PRIVATE/M4ROOT/THMBNL/C1T01.JPG', 'PRIVATE/M4ROOT/SUB/C1S03.MP4']) put(p);
    const { store } = await scan(root, { threads: 2 }).done; assert.equal(fromCamera(store), true); const { total, list, sums } = shots(store, 0); assert.equal(total, 4); assert.equal(sums.raw + sums.photo + sums.video, list.reduce((a, d) => a + d.both, 0));
    const at = (n, dir) => list.find((d) => d.name === n && d.path.includes(dir)); assert.ok(at('A1.JPG', '100').pair && at('A1.JPG', '100').small.endsWith('A1.ARW')); assert.ok(!at('A1.JPG', '101').pair); assert.ok(at('A2.ARW', '100').raw); assert.ok(at('C1.MP4', 'CLIP').video && at('C1.MP4', 'CLIP').small.endsWith('C1T01.JPG'));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('the pictures inside a RAW are found, and broken files do no harm', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ceksize-raw-')), file = path.join(dir, 'a.arw'), read = async (b) => { fs.writeFileSync(file, b); const f = await fs.promises.open(file); try { return await inner(f); } finally { await f.close(); } };
  const jpeg = (n, sof) => { const b = Buffer.alloc(n); b.set([0xff, 0xd8, 0xff, sof, 0, 17]); return b; }, b = Buffer.alloc(9000), tag = (o, k, v) => { b.writeUInt16LE(k, o); b.writeUInt16LE(4, o + 2); b.writeUInt32LE(1, o + 4); b.writeUInt32LE(v, o + 8); };
  try {
    b.write('II*\0', 'latin1'); b.writeUInt32LE(8, 4); b.writeUInt16LE(3, 8); tag(10, 274, 6); tag(22, 513, 1000); tag(34, 514, 2000); b.writeUInt32LE(100, 46); b.writeUInt16LE(2, 100); tag(102, 513, 4000); tag(114, 514, 3000); b.writeUInt32LE(8, 126);
    b.set(jpeg(2000, 0xc0), 1000); b.set(jpeg(3000, 0xc3), 4000); let r = await read(b); assert.deepEqual(r, { jpegs: [{ at: 1000, size: 2000 }], turned: 6 });   // the second is not for browsers, and the chain bites its tail
    for (const bad of [Buffer.alloc(0), Buffer.from('II'), b.subarray(0, 20), Buffer.alloc(300, 0xff), Buffer.concat([Buffer.from('II*\0', 'latin1'), Buffer.alloc(64, 0xff)])]) { r = await read(bad); assert.equal(r.jpegs.length, 0); }
    const up = upright(jpeg(50, 0xc0), 6); assert.equal(up.readUInt16BE(0), 0xffd8); assert.equal(up.readUInt16BE(2), 0xffe1); assert.equal(up.readUInt16BE(2 + 2 + up.readUInt16BE(4)), 0xffc0);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
