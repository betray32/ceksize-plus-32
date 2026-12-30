import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { folderFromArgs } from '../src/main/args.js';
import { ambiguous, literal } from '../src/main/protect.js';
import { badName } from '../src/shared/names.js';
import { quickAction } from '../src/main/quick-action.js';

test('folder from the command line', () => {
  const here = import.meta.dirname, app = path.dirname(here);
  assert.equal(folderFromArgs(['app', here], app), here);
  assert.equal(folderFromArgs(['app', app, '--flag', here], app), here);
  assert.equal(folderFromArgs(['app', path.join(here, 'nope')], app), null);
  assert.equal(folderFromArgs(['app', import.meta.filename], app), null);
  if (process.platform === 'win32') for (const a of ['C:"', 'C:\\', 'C:']) assert.equal(folderFromArgs(['app', a], app), 'C:\\', a);
});
test('the Finder action quotes awkward app paths', () => {
  const w = quickAction('A & B', "/Applications/It's here.app")['document.wflow'];
  assert.ok(w.includes(`open -a '/Applications/It'\\''s here.app' &quot;$f&quot;`));
});
test('names the Windows shell would alter are recognised', () => {
  for (const p of ['D:\\x\\report.', 'D:\\x\\report ', 'D:\\odd.\\file.txt']) assert.ok(ambiguous(p, 'win32'), p);
  for (const p of ['D:\\x\\report', 'C:\\', 'D:\\x\\.git', 'D:\\a.b\\c d.txt']) assert.ok(!ambiguous(p, 'win32'), p);
  assert.ok(!ambiguous('/x/report.', 'darwin'));
  assert.equal(literal('D:\\x\\report.'), '\\\\?\\D:\\x\\report.');
  assert.equal(literal('\\\\nas\\share\\a.'), '\\\\?\\UNC\\nas\\share\\a.');
});
test('names a new folder cannot have', () => {
  const cases = { win32: { '': 'empty', ' ': 'empty', '..': 'dots', 'a/b': 'chars', 'a\\b': 'chars', 'a:b': 'chars', nul: 'reserved', 'COM1.txt': 'reserved', 'a.': 'end', ['x'.repeat(256)]: 'long', console: null, 'año 1.2': null, '.git': null }, linux: { 'a/b': 'chars', 'a:b': null, nul: null, ['ñ'.repeat(128)]: 'long' }, darwin: { 'a:b': 'chars', 'a?': null } };
  for (const [os, names] of Object.entries(cases)) for (const [name, bad] of Object.entries(names)) assert.equal(badName(name, os), bad, `${os} "${name.slice(0, 20)}"`);
});
