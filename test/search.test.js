import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scan } from '../src/engine/scanner.js';
import * as q from '../src/engine/queries.js';

test('search syntax', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cek-search-'));
  try {
    for (const p of ['LICENSE', 'repo/.git/config', 'a.tar.gz', 'b.gz', 'Mr. Smith', 'film.mp4']) {
      fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), 'x');
    }
    const { store } = await scan(root).done;
    const names = (text) => q.search(store, 0, { text }).rows.map((r) => r.name).sort();
    assert.deepEqual(names('*.'), ['LICENSE', 'Mr. Smith', 'config']);
    assert.deepEqual(names('.git'), ['.git']);
    assert.deepEqual(names('*.gz'), ['a.tar.gz', 'b.gz']);
    assert.deepEqual(names('*.tar.gz'), ['a.tar.gz']);
    assert.deepEqual(names('*.mp4 *.tar.gz'), ['a.tar.gz', 'film.mp4']);
    assert.deepEqual(names('film *.mp4'), ['film.mp4']);
    // * and ? inside a name, for the whole name; several are alternatives
    assert.deepEqual(names('f*.mp4'), ['film.mp4']); assert.deepEqual(names('fil?.mp4'), ['film.mp4']); assert.deepEqual(names('*.mp?'), ['film.mp4']);
    assert.deepEqual(names('f*.mp4 *.gz'), ['a.tar.gz', 'b.gz', 'film.mp4']); assert.deepEqual(names('i*.mp4'), []); assert.deepEqual(names('r*o'), ['repo']);
    assert.deepEqual(names('*'.repeat(3) + 'a*a*a*a*a*b'), []);
    // quotes keep words together
    assert.deepEqual(names('"mr. smith"'), ['Mr. Smith']); assert.deepEqual(names('"smith mr."'), []); assert.deepEqual(names('smith mr.'), ['Mr. Smith']); assert.deepEqual(names('"mr. s'), ['Mr. Smith']);
    assert.deepEqual(names('"*. smith"'), ['Mr. Smith']);   // an ending with a space is no type
    // sizes with spaces, and with =
    for (const s of ['>2mb', '> 2mb', '>2 mb', '> 2 MB', '>=2mb', '>= 2 mb', '≥2mb', '>2']) assert.deepEqual([q.parseQuery(s).min, q.parseQuery(s).max, q.parseQuery(s).words], [2 * 1024 ** 2, Infinity, []], s);
    assert.deepEqual(q.parseQuery('film > 1 mb <= 2,5 gb *.mp4'), { words: ['film'], ext: new Set(['mp4']), ends: [], globs: [], min: 1024 ** 2, max: 2.5 * 1024 ** 3 });
    assert.deepEqual([q.parseQuery('> 2 informe').min, q.parseQuery('> 2 informe').words], [2 * 1024 ** 2, ['informe']]); assert.deepEqual(q.parseQuery('">2mb" a>2mb').words, ['>2mb', 'a>2mb']);
    assert.equal(q.parseQuery('>1gb').min, 1024 ** 3);
    assert.equal(q.parseQuery('>1gb', 1000).min, 1e9);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
