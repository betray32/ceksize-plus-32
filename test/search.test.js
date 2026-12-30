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
    assert.equal(q.parseQuery('>1gb').min, 1024 ** 3);
    assert.equal(q.parseQuery('>1gb', 1000).min, 1e9);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
