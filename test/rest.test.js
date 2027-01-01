import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { restOf } from '../src/main/rest.js';

test('all but the hidden folders goes, in the largest pieces, and nothing if one of them is not met', async (t) => {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cek-rest-'))), P = (...a) => path.join(dir, ...a); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const d of ['a/b/Secreta/in', 'a/b/other/deep', 'a/c', 'Ñandú', 'Secreta 2']) fs.mkdirSync(P(d), { recursive: true }); fs.writeFileSync(P('a/b/f.txt'), 'x'); fs.symlinkSync(P('a/b/Secreta'), P('link'), 'junction');
  const r = await restOf(dir, [P('a', 'b', 'Secreta')]); assert.deepEqual(r.kept, [P('a', 'b', 'Secreta')]); assert.deepEqual(r.gone.sort(), [P('a', 'b', 'f.txt'), P('a', 'b', 'other'), P('a', 'c'), P('link'), P('Secreta 2'), P('Ñandú')].sort());
  assert.deepEqual(await restOf(P('a', 'c'), [P('a', 'c')]), { gone: [], kept: [P('a', 'c')] }); await assert.rejects(restOf(dir, [P('a', 'b', 'Secreta'), P('a', 'missing')]), /hidden/);
});
test('on Linux the file that hides a folder stays with it, and only there', async (t) => {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cek-rest-'))), P = (...a) => path.join(dir, ...a); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const d of ['Secret', 'other']) fs.mkdirSync(P(d)); for (const d of ['.hidden', 'other/.hidden']) fs.writeFileSync(P(d), 'Secret\n');
  assert.deepEqual(await restOf(dir, [P('Secret')], 'linux'), { gone: [P('other')], kept: [P('Secret')] });
});
