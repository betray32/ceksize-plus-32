import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dictionaries, languageOf } from '../src/ui/i18n.js';
import { macMenu } from '../src/main/menu.js';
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
test('the language follows the system unless one is chosen', () => {
  for (const [lang, locale, is] of [['auto', 'es-CL', 'es'], ['auto', 'en-US', 'en'], ['auto', 'fr', 'en'], ['en', 'es-CL', 'en'], ['es', 'en-US', 'es'], ['xx', 'es', 'es']]) assert.equal(languageOf({ lang }, locale), is, lang + ' ' + locale);
});
test('the menu bar of macOS is all in Spanish, and keeps the names of the system in English', () => {
  const items = (lang) => macMenu(lang).flatMap((m) => [m, ...m.submenu]).filter((i) => i.role);
  for (const i of items('es')) assert.ok(i.label, i.role);
  for (const i of items('en')) assert.equal(i.label, undefined, i.role);
});
