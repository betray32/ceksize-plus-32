import test from 'node:test';
import assert from 'node:assert/strict';
import { scan } from '../src/engine/scanner.js';

// Regression: small scans finish before every thread has started, which used to abort the process.
test('many tiny scans and cancelled scans in a row', async () => {
  const dir = import.meta.dirname;
  for (let i = 0; i < 12; i++) {
    const jobs = [scan(dir), scan(dir), scan(process.cwd())];
    jobs[2].cancel();
    const r = await Promise.all(jobs.map((j) => j.done));
    assert.equal(r[0].store.files[0], r[1].store.files[0]);
    assert.equal(r[2].cancelled, true);
  }
});
