import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { folderFromArgs, mentions, menuLabel } from '../src/main/args.js';
import fs from 'node:fs';
import os from 'node:os';
import { ambiguous, literal, protectedReason, realPlace } from '../src/main/protect.js';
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
test('the name of the entry in Explorer is read whatever the language of Windows', () => {
  for (const name of ['(Default)', '(Predeterminado)']) assert.equal(menuLabel(`\r\nHKEY_CURRENT_USER\\Software\\Classes\\Directory\\shell\\CekSizePlus\r\n    ${name}    REG_SZ    Analizar con CekSize+\r\n\r\n`), 'Analizar con CekSize+');
  assert.equal(menuLabel(''), '');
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
test('a relative folder on the command line, and a program path with accents in the registry', () => {
  const here = import.meta.dirname; assert.equal(folderFromArgs(['app', path.basename(here)], path.join(here, '..'), path.join(here, '..')), here); assert.equal(folderFromArgs(['app', '.'], path.join(here, '..'), path.join(here, '..')), null);
  assert.ok(mentions('REG_SZ "C:\\Users\\Jos\ufffd \ufffdand\ufffd\\CekSizePlus.exe" "%V"', 'C:\\Users\\José Ñandú\\CekSizePlus.exe')); assert.ok(!mentions('"C:\\Users\\Ana\\CekSizePlus.exe"', 'C:\\Users\\José\\CekSizePlus.exe'));
});

test('an item is judged by where it really is, not by the link that leads to it', () => {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cek-'))), link = path.join(dir, 'link');
  try {
    fs.mkdirSync(path.join(dir, 'home', 'inside'), { recursive: true }); fs.symlinkSync(path.join(dir, 'home'), link, 'junction');
    assert.equal(realPlace(path.join(link, 'inside')), path.join(dir, 'home', 'inside'));
    assert.equal(realPlace(link), link);   // the link itself can be deleted
    assert.equal(protectedReason(realPlace(path.join(dir, 'link', 'inside')), { home: path.join(dir, 'home', 'inside') }), 'home');
    assert.equal(realPlace(path.join(dir, 'gone', 'x')), path.join(dir, 'gone', 'x'));
  } finally { fs.rmSync(dir, { recursive: true }); }
});
