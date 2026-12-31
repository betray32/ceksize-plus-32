// What only goes wrong on a Mac.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { scan } from '../src/engine/scanner.js';
import { fullAccess, guarded } from '../src/engine/mac-guard.js';
import { findHidden } from '../src/engine/find-hidden.js';
import { search } from '../src/engine/queries.js';
import { Vault, within } from '../src/main/vault.js';
import { protectedReason } from '../src/main/protect.js';

const skip = process.platform !== 'darwin', one = (s) => s.normalize('NFC'), two = (s) => s.normalize('NFD');   // an accent as one character, or as two
const place = (t) => { const r = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'cek-mac-')); t.after(() => fs.rmSync(r, { recursive: true, force: true })); return r; };

test('search and excluded names take an accent written in either way', async (t) => {
  for (const [disk, typed] of [[one, two], [two, one]]) {
    const r = place(t); fs.mkdirSync(path.join(r, disk('Películas'))); fs.writeFileSync(path.join(r, disk('canción.txt')), 'x');
    const { store } = await scan(r).done;
    for (const text of ['canción', 'CANCIÓN', '*ción.txt']) assert.equal(search(store, 0, { text: typed(text) }).found, 1, text);
    assert.equal((await scan(r, { exclude: [typed('Películas')] }).done).store.dirs[0], 0);
  }
});
test('macOS: the vault knows its folder in either way', { skip }, async (t) => {
  const r = place(t), p = path.join(r, one('Música')); fs.mkdirSync(p);
  const v = new Vault({ file: path.join(r, 'v.json'), hider: { hide: async () => ({}), show: async () => {}, cover() {}, uncover() {} } }); await v.setPassword('1234'); await v.add(two(p));
  assert.ok(v.has(p)); assert.ok(v.holds(p)); assert.ok(within(two(p), p + '/x')); assert.ok(!within(two(p), p + 'x'));
  assert.equal((await scan(r, { omit: [two(p)] }).done).store.dirs[0], 0);
});
test('a home folder with an accent is protected in either way', () => assert.equal(protectedReason(two('/Users/josé'), { platform: 'darwin', home: one('/Users/josé') }), 'home'));
test('macOS: scanning /System stays out of the data of the disk', { skip }, async () => {
  const job = scan('/System'); setTimeout(() => job.cancel(), 1500); const { store } = await job.done;
  const v = store.children(0).find((i) => store.name(i) === 'Volumes'); assert.ok(v > 0); assert.equal(store.kids(v), 0);
});
test('macOS: the search for hidden folders finds them, and ends with its process', { skip }, async (t) => {
  const r = place(t), secret = path.join(r, 'secreto ñ'); fs.mkdirSync(secret); fs.mkdirSync(path.join(r, 'normal')); execFileSync('/usr/bin/chflags', ['hidden', secret]);
  assert.deepEqual((await findHidden(r)).map(one), [one(secret)]);
  const file = new URL('../src/engine/find-hidden.js', import.meta.url).href, wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const kid = spawn(process.execPath, ['--input-type=module', '-e', `import { findHidden } from ${JSON.stringify(file)}; findHidden('/System/Library');`], { stdio: 'ignore' });
  const finds = () => execFileSync('/bin/ps', ['-axo', 'command'], { encoding: 'utf8' }).split('\n').filter((l) => l.startsWith('/usr/bin/find -x /System/Library')).length;
  for (let i = 0; i < 40 && !finds(); i++) await wait(50); assert.equal(finds(), 1);
  kid.kill('SIGKILL'); for (let i = 0; i < 40 && finds(); i++) await wait(50); assert.equal(finds(), 0);
});

test('without Full Disk Access, what macOS would ask about is left out and counted, but not what the person chose', { skip }, async (t) => {
  const r = place(t), at = (...p) => path.join(r, ...p); for (const d of ['Documents/a', 'Music/Songs', 'Pictures/My.photoslibrary/x', 'Library/Containers/app']) { fs.mkdirSync(at(d), { recursive: true }); fs.writeFileSync(at(d, 'f.txt'), 'x'.repeat(5000)); }
  const files = async (root, guard) => { const { store } = await scan(root, { guard }).done; return [store.files[0], store.denied]; };
  assert.deepEqual(await files(r, []), [4, 0]); assert.deepEqual(await files(r, guarded(r)), [1, 3]); assert.deepEqual(await files(at('Documents'), guarded(r)), [1, 0]);
  assert.equal(fullAccess({ platform: 'win32' }), true); assert.equal(typeof fullAccess(), 'boolean');
});
