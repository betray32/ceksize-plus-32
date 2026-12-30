import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dictionaries } from '../src/ui/i18n.js';
import { KEYS, KEY_GROUPS } from '../src/ui/keys.js';

test('both languages have the same keys and placeholders', () => {
  const { en, es } = dictionaries;
  assert.deepEqual(Object.keys(es).sort(), Object.keys(en).sort());
  const holes = (s) => [...new Set(s.match(/\{\d\}/g) ?? [])].sort();
  for (const k of Object.keys(en)) assert.deepEqual(holes(es[k]), holes(en[k]), k);
});
test('every text the page asks for exists', () => {
  const src = fs.readFileSync(new URL('../src/ui/app.js', import.meta.url), 'utf8');
  for (const [, k] of src.matchAll(/\bt\('(\w+)'[),]/g)) assert.ok(k in dictionaries.en, k);
});
test('every shortcut has a name', () => { for (const [k] of KEYS) assert.ok(k in dictionaries.en, k); });
test('every shortcut is in one group of the settings', () => { assert.deepEqual(KEY_GROUPS.flatMap(([, ids]) => ids).sort(), KEYS.map(([k]) => k).sort()); for (const [name] of KEY_GROUPS) assert.ok(name in dictionaries.en, name); });
