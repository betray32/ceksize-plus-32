// Deleting a folder but not the hidden ones inside. What may go is worked out first, and nothing is touched if any of the
// hidden ones was not met on the way: then the names on the disk are not the ones that were found.
import fs from 'node:fs';
import path from 'node:path';
import { ambiguous, literal } from './protect.js';
import { within } from './vault.js';

// The largest pieces of p that hold nothing of `keep`. The folders on the way to what stays, stay too.
// On Linux the .hidden file next to a folder is what hides it, so it stays too.
export async function restOf(p, keep, platform = process.platform) {
  const gone = [], kept = [], same = (a, b) => within(a, b) && within(b, a);
  await (async function look(at) {
    if (keep.some((k) => same(k, at))) return kept.push(at); if (!keep.some((k) => within(at, k))) return gone.push(at);
    for (const name of await fs.promises.readdir(ambiguous(at) ? literal(at) : at)) if (platform !== 'linux' || name !== '.hidden' || !keep.some((k) => path.dirname(k) === at)) await look(path.join(at, name));
  })(p);
  if (kept.length !== keep.length) throw new Error('hidden'); return { gone, kept };
}
