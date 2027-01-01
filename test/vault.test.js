import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { Vault, within } from '../src/main/vault.js';
import * as hider from '../src/main/hide.js';
import { sealing } from '../src/main/sealing.js';
import * as dot from '../src/main/dot-hidden.js';
import { scan } from '../src/engine/scanner.js';

const temp = (t) => { const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cek-vault-'))); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const fake = () => ({ log: [], async hide(p) { this.log.push('hide ' + path.basename(p)); return { before: 0 }; }, async show(p) { this.log.push('show ' + path.basename(p)); } });

test('password, recovery code and pause after wrong tries', async (t) => {
  const file = path.join(temp(t), 'vault.json'); let clock = 1e6;
  const v = new Vault({ file, hider: fake(), now: () => clock });
  assert.equal(v.exists, false);
  await assert.rejects(v.setPassword('abc'), /short/);
  const code = await v.setPassword('test-only-1');
  assert.match(code, /^([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/);
  assert.ok(!fs.readFileSync(file, 'utf8').includes('test-only-1') && !fs.readFileSync(file, 'utf8').includes(code));
  assert.deepEqual(await v.unlock('test-only-1'), { ok: true, recovery: false });
  assert.deepEqual(await v.unlock(code.toLowerCase().replaceAll('-', ' ')), { ok: true, recovery: true });
  for (let i = 0; i < 4; i++) assert.deepEqual(await v.unlock('nope'), { ok: false });
  assert.equal((await v.unlock('nope')).wait, 30);
  assert.equal((await v.unlock('test-only-1')).ok, false, 'waiting');
  clock += 31_000;
  assert.equal((await v.unlock('test-only-1')).ok, true);
});
test('the list survives a restart, and is never overwritten when unreadable', async (t) => {
  const dir = temp(t), file = path.join(dir, 'vault.json'), h = fake(); fs.mkdirSync(path.join(dir, 'secret'));
  const v = new Vault({ file, hider: h }); await v.setPassword('test-only-1'); await v.add(path.join(dir, 'secret')); await v.add(path.join(dir, 'secret'));
  const again = new Vault({ file, hider: h });
  assert.deepEqual(again.list().map((i) => i.name), ['secret']);
  assert.ok(again.holds(dir) && !again.holds(path.join(dir, 'secre')));
  await again.remove(path.join(dir, 'secret'));
  assert.deepEqual(h.log, ['hide secret', 'show secret']);
  fs.writeFileSync(file, '{ damaged');
  const bad = new Vault({ file, hider: h });
  assert.ok(bad.broken); await assert.rejects(bad.setPassword('test-only-1'), /unreadable/);
  assert.equal(fs.readFileSync(file, 'utf8'), '{ damaged');
});
test('a folder that cannot be hidden is not listed', async (t) => {
  const v = new Vault({ file: path.join(temp(t), 'v.json'), hider: { hide: async () => { throw new Error('denied'); } } });
  await v.setPassword('test-only-1'); await assert.rejects(v.add('/x'), /denied/); assert.equal(v.items.length, 0);
});
test('within', () => {
  const s = path.sep, r = path.parse(process.cwd()).root;
  assert.ok(within(r, r + 'a') && within(r + 'a', r + 'a') && within(r + 'a', r + 'a' + s + 'b'));
  assert.ok(!within(r + 'a', r + 'ab') && !within(r + 'a' + s + 'b', r + 'a'));
});
test('hiding keeps the content and can be undone; scans leave the folder out', { skip: !hider.supported }, async (t) => {
  const dir = temp(t), secret = path.join(dir, 'secret'); fs.mkdirSync(secret); fs.writeFileSync(path.join(secret, 'a.txt'), 'hello'); fs.writeFileSync(path.join(dir, 'b.txt'), 'x');
  const state = await hider.hide(secret);
  assert.equal(fs.readFileSync(path.join(secret, 'a.txt'), 'utf8'), 'hello');
  await assert.rejects(hider.hide(path.join(dir, 'missing')));
  const { store } = await scan(dir, { omit: [secret] }).done;
  assert.deepEqual([store.files[0], store.dirs[0]], [process.platform === 'linux' ? 2 : 1, 0]);   // there, .hidden is a file too
  await hider.show(secret, state);
  assert.equal((await scan(dir).done).store.files[0], 2);
});
test('a folder that was moved or deleted outside the app', async (t) => {
  const dir = temp(t), p = path.join(dir, 'in', 'moved'), shown = []; fs.mkdirSync(p, { recursive: true });
  const v = new Vault({ file: path.join(dir, 'v.json'), hider: { hide: async () => ({}), show: async (x) => { shown.push(x); } } });
  await v.setPassword('test-only-1'); await v.add(p); assert.ok(v.holds(path.join(dir, 'in')));
  fs.rmdirSync(p); assert.ok(!v.holds(path.join(dir, 'in')) && v.list()[0].missing);
  assert.equal(await v.remove(p), false); assert.deepEqual(shown, []);
});
test('after ending while hiding, showing still removes the search rule', async (t) => {
  const dir = temp(t), p = path.join(dir, 'half'), file = path.join(dir, 'v.json'); fs.mkdirSync(p); let state;
  const v = new Vault({ file, hider: { hide: () => new Promise(() => {}) } }); await v.setPassword('test-only-1'); v.add(p);
  assert.equal(await new Vault({ file, hider: { show: async (_, s) => { state = s; } } }).remove(p), true); assert.equal(state.rule, 'rule');
});
test('showing for a while and hiding everything again', async (t) => {
  const dir = temp(t), file = path.join(dir, 'v.json'), a = path.join(dir, 'a'), b = path.join(dir, 'b'), seen = new Set(); fs.mkdirSync(a); fs.mkdirSync(b);
  const h = { hide: async () => ({ before: 0 }), show: async () => {}, uncover: (p) => { if (p === b && h.stuck) throw new Error('denied'); seen.add(p); }, cover: (p) => { if (!fs.existsSync(p)) throw new Error('unreachable'); seen.delete(p); } };
  const v = new Vault({ file, hider: h }); await v.setPassword('test-only-1'); await v.add(a); await v.add(b);
  assert.equal(v.uncover([a, b, path.join(dir, 'other')]), 0); assert.equal(seen.size, 2); assert.equal(v.shown, 2);
  const again = new Vault({ file, hider: h }); assert.equal(again.shown, 2, 'a restart knows what to hide');
  assert.equal(again.cover([a]), 0); assert.deepEqual([...seen], [b]); assert.equal(again.cover(), 0); assert.equal(seen.size, 0); assert.equal(again.shown, 0); assert.equal(again.items.length, 2);
  h.stuck = true; assert.equal(again.uncover([a, b]), 1); assert.equal(again.shown, 1);
  fs.rmdirSync(a); assert.equal(again.cover(), 0); assert.equal(again.shown, 1, 'its disk is away: hidden the next time'); fs.mkdirSync(a); assert.equal(again.cover(), 0); assert.equal(seen.size, 0);
});
test('covering changes only what the file manager shows', { skip: !hider.supported }, async (t) => {
  const p = path.join(temp(t), 'x'); fs.mkdirSync(p); const state = await hider.hide(p);
  hider.uncover(p); hider.cover(p); hider.uncover(p); assert.ok(fs.existsSync(p)); await hider.show(p, state); assert.throws(() => hider.cover(p + 'no'));
});
test('hiding everything leaves alone a folder on its way out', async (t) => {
  const dir = temp(t), p = path.join(dir, 'a'), hidden = new Set(); fs.mkdirSync(p);
  const h = { hide: async (x) => { hidden.add(x); return {}; }, show: async (x) => { hidden.delete(x); await new Promise((r) => setTimeout(r, 10)); if (h.stuck) throw new Error('denied'); }, cover: (x) => hidden.add(x), uncover: (x) => hidden.delete(x) };
  const v = new Vault({ file: path.join(dir, 'v.json'), hider: h }); await v.setPassword('test-only-1'); await v.add(p);
  h.stuck = true; await assert.rejects(v.remove(p), /denied/); assert.equal(v.items.length, 1); assert.equal(v.cover([p]), 0); assert.ok(hidden.has(p), 'can be hidden again after a failure'); h.stuck = false;
  const out = v.remove(p); v.cover([p]); v.cover(); await assert.rejects(v.remove(p), /leaving/); await out;
  assert.deepEqual([hidden.size, v.items.length], [0, 0]);
});
test('when the list cannot be saved, nothing is hidden, shown or changed', async (t) => {
  const d = temp(t), a = path.join(d, 'a'), h = fake(), v = new Vault({ file: path.join(d, 'c', 'vault.json'), hider: h }); fs.mkdirSync(a); await v.setPassword('abcd');
  const save = v.save, full = () => { throw new Error('ENOSPC'); };
  v.save = full; await assert.rejects(v.add(a), /ENOSPC/); assert.equal(v.has(a), false); assert.deepEqual(h.log, []);
  await assert.rejects(v.setPassword('efgh'), /ENOSPC/); assert.equal((await v.unlock('abcd')).ok, true);
  v.save = save; await v.add(a); v.save = full; assert.throws(() => v.uncover([a]), /ENOSPC/); assert.equal(v.shown, 0);
});
test('a folder cannot be taken out while it is being hidden', async (t) => {
  const d = temp(t), a = path.join(d, 'a'); fs.mkdirSync(a); let end; const h = { hide: () => new Promise((r) => { end = r; }), show: async () => {} };
  const v = new Vault({ file: path.join(d, 'vault.json'), hider: h }); await v.setPassword('abcd');
  const adding = v.add(a); await assert.rejects(v.remove(a), /leaving/); end({ before: 0, rule: 'rule' }); await adding; assert.equal(v.has(a), true); assert.equal(await v.remove(a), true);
});
test('an accent written in two ways is the same password', async (t) => {
  const v = new Vault({ file: path.join(temp(t), 'vault.json'), hider: fake() }); await v.setPassword('ñandú'.normalize('NFD')); assert.equal((await v.unlock('ñandú'.normalize('NFC'))).ok, true);
});
test('a folder that was hidden before stays hidden when taken out', { skip: !hider.supported }, async (t) => {
  const p = path.join(temp(t), 'x'); fs.mkdirSync(p); hider.cover(p); const state = await hider.hide(p); assert.ok(state.before); await hider.show(p, state); assert.ok((await hider.hide(p)).before); hider.uncover(p);
});
test('Linux: the .hidden file gets one name, keeps the others, and goes when empty', (t) => {
  const d = temp(t), file = path.join(d, '.hidden'), p = path.join(d, 'Mi carpeta ñ'), text = () => fs.readFileSync(file, 'latin1'); fs.mkdirSync(p); const mine = Buffer.from('Mi carpeta ñ').toString('latin1');
  assert.equal(dot.list(p, true), false); assert.equal(dot.list(p, true), true); assert.equal(text(), mine + '\n'); dot.list(p, false); assert.equal(fs.existsSync(file), false);
  fs.writeFileSync(file, 'snap\nold \xe9', 'latin1'); dot.list(p, true); assert.equal(text(), 'snap\nold \xe9\n' + mine + '\n'); dot.list(p, false); assert.equal(text(), 'snap\nold \xe9\n');
  assert.throws(() => dot.list(path.join(d, 'no'), true)); dot.list(p, true); fs.rmdirSync(p); dot.tidy(p, { before: 1 }); assert.ok(text().includes(mine)); dot.tidy(p, { before: 0 }); assert.ok(!text().includes(mine)); dot.tidy(path.join(d, 'x', 'y'), null);
});
test('Linux: the vault leaves out of a scan only the folder with that exact name', { skip: process.platform !== 'linux' }, async (t) => {
  const d = temp(t); fs.mkdirSync(path.join(d, 'Fotos')); fs.mkdirSync(path.join(d, 'fotos')); assert.equal((await scan(d, { omit: [path.join(d, 'Fotos')] }).done).store.dirs[0], 1);
});
test('another program keeps downloading into a hidden folder', { skip: !hider.supported }, async (t) => {
  const dir = temp(t), p = path.join(dir, 'Descargas ñ'), ready = path.join(dir, 'ready'), go = path.join(dir, 'go'); fs.mkdirSync(p);
  // As download managers do: a partial file kept open while the folder is hidden, then resumed, renamed, moved in and deleted.
  const program = `const fs = require('fs'), [p, ready, go] = process.argv.slice(1), at = (n) => p + '/' + n;
    const f = fs.openSync(at('a.part'), 'w'); fs.ftruncateSync(f, 1 << 20); fs.writeSync(f, 'one', 0); fs.writeFileSync(ready, '');
    const timer = setInterval(() => { if (!fs.existsSync(go)) return; clearInterval(timer);
      fs.writeSync(f, 'two', 3); fs.closeSync(f); const again = fs.openSync(at('a.part'), 'r+'); fs.writeSync(again, 'end', 6); fs.closeSync(again); fs.renameSync(at('a.part'), at('a.mkv'));
      fs.mkdirSync(at('new/sub'), { recursive: true }); fs.writeFileSync(at('new/sub/b'), 'x'); fs.appendFileSync(at('new/sub/b'), 'y'); fs.renameSync(ready, at('moved')); fs.writeFileSync(at('gone'), ''); fs.rmSync(at('gone')); }, 20);`;
  const child = spawn(process.execPath, ['-e', program, p, ready, go], { stdio: 'inherit' }), ended = new Promise((r) => child.on('exit', r)); t.after(() => child.kill());
  for (let i = 0; i < 400 && !fs.existsSync(ready); i++) await new Promise((r) => setTimeout(r, 25));
  const state = await hider.hide(p); fs.writeFileSync(go, ''); assert.equal(await ended, 0);
  assert.deepEqual(fs.readdirSync(p).sort(), ['a.mkv', 'moved', 'new']); assert.equal(fs.readFileSync(path.join(p, 'a.mkv'), 'latin1').slice(0, 9), 'onetwoend'); assert.equal(fs.readFileSync(path.join(p, 'new', 'sub', 'b'), 'utf8'), 'xy');
  // What was written did not make it visible again.
  if (process.platform === 'win32') assert.match(execFileSync('attrib.exe', [p], { encoding: 'latin1' }), /S\s*H\s/);
  if (process.platform === 'linux') assert.equal(dot.list(p, true), true);
  await hider.show(p, state);
});
test('a folder in sight that cannot be shown again is still known to be in sight', async (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cek-sight-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); let fail = false;
  const v = new Vault({ file: path.join(d, 'v.json'), hider: { hide: async () => ({}), cover() {}, uncover() { if (fail) throw new Error('denied'); } } }); await v.setPassword('1234'); await v.add(d);
  v.uncover([d]); fail = true; assert.equal(v.uncover([d]), 1); assert.equal(v.shown, 1); v.cover(); assert.equal(v.shown, 0);
});
test('wrong tries and the pause are remembered after starting again', async (t) => {
  const file = path.join(temp(t), 'vault.json'); let clock = 1e6; const start = () => new Vault({ file, hider: fake(), now: () => clock });
  await start().setPassword('test-only-1'); for (let i = 0; i < 4; i++) assert.deepEqual(await start().unlock('nope'), { ok: false }); assert.equal((await start().unlock('nope')).wait, 30);
  assert.deepEqual(await start().unlock('test-only-1'), { ok: false, wait: 30 }); clock -= 9e6; assert.equal((await start().unlock('test-only-1')).wait, 30, 'the clock was set back');
  clock += 9e6 + 31_000; assert.equal((await start().unlock('test-only-1')).ok, true); assert.ok(!/fails|until/.test(fs.readFileSync(file, 'utf8')));
});
test('the list is encrypted only with a key that is on the disk', async (t) => {
  const dir = temp(t), file = path.join(dir, 'vault.json'), state = path.join(dir, 'Local State'), flip = (b) => Buffer.from(b.map((x) => x ^ 90)); let up = 1;
  const start = () => { const s = sealing({ state, uptime: () => up, encrypt: (x) => flip(Buffer.from(x)), decrypt: (b) => { const x = flip(b).toString(); JSON.parse(x); return x; } }); return [new Vault({ file, hider: fake(), seal: s.seal, unseal: s.unseal }), s]; };
  const [v, s] = start(); await v.setPassword('test-only-1'); await v.add(dir); assert.ok(s.loose && !s.due()); assert.equal(start()[0].items.length, 1, 'ended before the key was written');
  up = 20; assert.equal(s.due(), false); fs.writeFileSync(state, '{"os_crypt":{"encrypted_key":"x"}}'); assert.equal(s.due(), true); v.save(); assert.ok(!s.loose && !s.due() && !JSON.parse(fs.readFileSync(file, 'utf8')).items.startsWith('['));
  up = 1; const [again, s2] = start(); assert.equal(again.items.length, 1); again.save(); assert.equal(s2.loose, false, 'a key that opened the list is good from the start');
});
test('a folder that is gone takes its search rule with it', async (t) => {
  const dir = temp(t), tidied = [], v = new Vault({ file: path.join(dir, 'v.json'), hider: { hide: async () => ({ rule: 'rule' }), tidy: async (p, s) => { tidied.push([path.basename(p), s.rule]); } } });
  await v.setPassword('test-only-1'); const p = path.join(dir, 'x'); fs.mkdirSync(p); await v.add(p); fs.rmdirSync(p); assert.equal(await v.remove(p), false); assert.deepEqual(tidied, [['x', 'rule']]);
});
test('a vault without a password, which can be added and taken off', async (t) => {
  const dir = temp(t), file = path.join(dir, 'vault.json'), P = path.join(dir, 'x'); fs.mkdirSync(P); let v = new Vault({ file, hider: fake() });
  assert.deepEqual([v.exists, v.open], [false, false]); v.setOpen(); await v.add(P);
  v = new Vault({ file, hider: fake() }); assert.deepEqual([v.exists, v.open, v.items.length], [true, true, 1]); assert.equal((await v.unlock('')).ok, true);
  const code = await v.setPassword('test-only-2'); assert.equal(v.open, false); assert.equal((await v.unlock('')).ok, false);
  assert.equal((await v.dropPassword('wrong')).ok, false); assert.equal(v.open, false);
  assert.equal((await v.dropPassword(code)).ok, true); v = new Vault({ file, hider: fake() }); assert.deepEqual([v.open, v.items.length], [true, 1]);
});
