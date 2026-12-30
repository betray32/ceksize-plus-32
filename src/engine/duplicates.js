// Files with identical content: group by size, then by a hash of the start, then by the whole file.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { F_DIR, F_LINK } from './store.js';

const HEAD = 64 * 1024, PARALLEL = 6;

async function hash(file, bytes) {
  const h = createHash(bytes ? 'md5' : 'sha256');
  const stream = fs.createReadStream(file, { highWaterMark: 1 << 20, ...(bytes && { end: bytes - 1 }) });
  for await (const chunk of stream) h.update(chunk);
  return h.digest('base64');
}

async function pool(items, work) {
  let i = 0;
  await Promise.all(Array.from({ length: PARALLEL }, async () => { while (i < items.length) await work(items[i++]); }));
}

export async function duplicates(store, dir, { min = 1024 * 1024, onProgress = () => {}, signal = {} } = {}) {
  const bySize = new Map();
  store.walk(dir, (i) => {
    // alloc 0 on a non-empty file means a cloud placeholder: reading it would trigger a download.
    if (store.flags[i] & (F_DIR | F_LINK) || store.size[i] < min || store.alloc[i] === 0) return;
    const l = bySize.get(store.size[i]);
    if (l) l.push(i); else bySize.set(store.size[i], [i]);
  });
  let groups = [...bySize.values()].filter((g) => g.length > 1);

  // Hard links are one file with several names: deleting one frees nothing.
  const single = [];
  for (const g of groups) {
    if (signal.cancelled) return [];
    const seen = new Set(), keep = [];
    await Promise.all(g.map(async (i) => {
      try {
        const s = await fs.promises.stat(store.path(i), { bigint: true });
        if (Number(s.size) !== store.size[i]) return;
        const key = s.dev + ':' + s.ino;
        if (!seen.has(key)) { seen.add(key); keep.push(i); }
      } catch { /* gone */ }
    }));
    if (keep.length > 1) single.push(keep);
  }
  groups = single;

  for (const bytes of [HEAD, 0]) {
    const jobs = groups.flatMap((g, k) => g.map((i) => ({ i, k, cost: bytes ? Math.min(bytes, store.size[i]) : store.size[i] })));
    const total = jobs.reduce((a, j) => a + j.cost, 0);
    let read = 0;
    const next = new Map();
    await pool(jobs, async ({ i, k, cost }) => {
      if (signal.cancelled) return;
      try {
        const key = k + ':' + await hash(store.path(i), bytes);
        const l = next.get(key);
        if (l) l.push(i); else next.set(key, [i]);
      } catch { /* unreadable: never report as a duplicate */ }
      read += cost;
      onProgress({ stage: bytes ? 1 : 2, read, total });
    });
    if (signal.cancelled) return [];
    groups = [...next.values()].filter((g) => g.length > 1);
  }
  return groups
    .map((g) => {
      const files = g.map((i) => ({ id: i, name: store.name(i), path: store.path(i), size: store.size[i], alloc: store.alloc[i], mtime: store.mtime[i], cat: store.cat[i], dir: false }));
      files.sort((a, b) => a.mtime - b.mtime || a.path.length - b.path.length);
      return { size: files[0].size, wasted: files[0].size * (files.length - 1), files };
    })
    .sort((a, b) => b.wasted - a.wasted).slice(0, 1000);
}
