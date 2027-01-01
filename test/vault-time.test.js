import test from 'node:test';
import assert from 'node:assert/strict';
import { MINUTES, openFor, USUAL } from '../src/shared/vault-time.js';

test('how long the vault stays open: one of the choices, or the usual one', () => {
  assert.deepEqual(MINUTES.map(openFor), [60_000, 300_000, 900_000, 1_800_000]); assert.ok(MINUTES.includes(USUAL));
  for (const odd of [0, -1, 1e9, NaN, '30', null, undefined]) assert.equal(openFor(odd), 300_000);
});
