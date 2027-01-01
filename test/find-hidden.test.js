import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findHidden, hiddenIn } from '../src/engine/find-hidden.js';
import { cover, uncover } from '../src/main/hide.js';
import { Vault } from '../src/main/vault.js';

const place = () => fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cek-')));

test('finds the folders that the vault hid, on this system', async () => {
  const dir = place(), secret = path.join(dir, 'a', 'ñandú secreto'), other = path.join(dir, 'b', 'c', 'two');
  try {
    for (const p of [path.join(secret, 'inside'), other, path.join(dir, 'plain')]) fs.mkdirSync(p, { recursive: true });
    assert.deepEqual(await findHidden(dir), []);
    cover(secret); cover(other); cover(path.join(secret, 'inside'));
    let told = null; assert.deepEqual((await findHidden(dir, { tell: (m) => { told = m; } })).sort(), [secret, other].sort());   // not what is inside
    assert.equal(told.found.length, 2);
    uncover(other); assert.deepEqual(await findHidden(dir), [secret]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a folder found again comes out visible, though it was hidden when it went in', async () => {
  const dir = place(), calls = [], file = path.join(dir, 'vault.json');
  const hider = { hide: async () => ({ before: 6, rule: 'already', findable: false }), show: async (p, s) => { calls.push(s); }, cover() {}, uncover() {} };
  try {
    const v = new Vault({ file, hider }); await v.setPassword('abcd'); fs.mkdirSync(path.join(dir, 'x'));
    await v.add(path.join(dir, 'x'), true); assert.deepEqual(v.items[0].state, { before: 0, rule: 'rule', findable: false });
    await v.remove(path.join(dir, 'x')); assert.equal(calls[0].before, 0);
    await v.reveal(path.join(dir, 'x')); assert.deepEqual(calls[1], { before: 0, rule: 'rule' }); assert.equal(v.items.length, 0);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a vault that cannot be read can start again, and the old list is kept', async () => {
  const dir = place(), file = path.join(dir, 'vault.json');
  try {
    fs.writeFileSync(file, 'not a list'); const v = new Vault({ file, hider: {} }); assert.ok(v.broken);
    v.restart(); assert.ok(!v.broken && !v.exists); await v.setPassword('abcd');
    assert.ok(!new Vault({ file, hider: {} }).broken); assert.ok(fs.readdirSync(dir).some((n) => fs.readFileSync(path.join(dir, n), 'utf8') === 'not a list'));
    assert.throws(() => v.restart());   // never on one that works
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('what would go with a folder that is deleted: itself, or the hidden ones inside', async () => {
  const dir = place(), inner = path.join(dir, 'old', 'AppData', 'x', 'secret'), plain = path.join(dir, 'plain');
  try {
    for (const p of [inner, path.join(plain, 'deep')]) fs.mkdirSync(p, { recursive: true }); fs.writeFileSync(path.join(dir, 'file'), 'x'); fs.symlinkSync(path.join(dir, 'old'), path.join(plain, 'link'), 'junction');
    cover(inner); assert.deepEqual(await hiddenIn(path.join(dir, 'old')), [inner]); assert.deepEqual(await hiddenIn(inner), [inner]);
    for (const p of [plain, path.join(plain, 'link'), path.join(dir, 'file')]) assert.deepEqual(await hiddenIn(p), [], p);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
