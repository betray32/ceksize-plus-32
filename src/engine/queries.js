// Lists and summaries over a Store.
import fs from 'node:fs';
import path from 'node:path';
import { F_DIR, F_LINK, F_DENIED } from './store.js';
import { weigher } from './layouts.js';
import { CATEGORIES } from '../shared/categories.js';

export function describe(store, i) {
  return {
    id: i, name: store.name(i), dir: store.isDir(i), link: !!(store.flags[i] & F_LINK), denied: !!(store.flags[i] & F_DENIED),
    size: store.size[i], alloc: store.alloc[i], files: store.files[i], dirs: store.dirs[i], mtime: store.newest[i],
    cat: store.cat[i], kids: store.kids(i),
  };
}

const LIMIT = 3000;
export function rows(store, dir, { sort = 'alloc', desc = true } = {}) {
  let ids = store.children(dir);
  const total = ids.length;
  if (sort === 'name') {
    const c = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    const n = new Map(ids.map((i) => [i, store.name(i)]));
    ids.sort((a, b) => c.compare(n.get(a), n.get(b)));
    if (desc) ids.reverse();
  } else {
    const k = store[sort === 'mtime' ? 'newest' : sort] ?? store.alloc;
    ids.sort((a, b) => (desc ? k[b] - k[a] : k[a] - k[b]) || a - b);
  }
  const shown = ids.slice(0, LIMIT);
  // One made since the scan is always listed: being empty, it would be the first to be left out.
  if (total > LIMIT) { const late = new Set(store.extra.get(dir)); for (const i of ids.slice(LIMIT)) if (late.has(i)) shown.push(i); }
  return { rows: shown.map((i) => describe(store, i)), total };
}

// Keep the n heaviest ids seen, without sorting everything.
function heaviest(n, weigh) {
  let list = [], floor = -1;
  const trim = () => { list.sort((a, b) => weigh(b) - weigh(a)); list.length = Math.min(list.length, n); if (list.length === n) floor = weigh(list[n - 1]); };
  return { add(i) { if (weigh(i) > floor) { list.push(i); if (list.length >= n * 4) trim(); } }, take() { trim(); return list; } };
}

const withPath = (store, i) => ({ ...describe(store, i), path: store.path(i) });

export function largest(store, dir, { metric = 'alloc', limit = 500, cat = -1 } = {}) {
  const top = heaviest(limit, weigher(store, metric === 'count' ? 'alloc' : metric));
  store.walk(dir, (i) => { if (!(store.flags[i] & (F_DIR | F_LINK)) && (cat < 0 || store.cat[i] === cat)) top.add(i); });
  return top.take().map((i) => withPath(store, i));
}

export function kinds(store, dir, { metric = 'alloc' } = {}) {
  const w = weigher(store, metric);
  const cats = CATEGORIES.map((name) => ({ name, value: 0, files: 0 }));
  const exts = [];
  store.walk(dir, (i) => {
    if (store.flags[i] & (F_DIR | F_LINK)) return;
    const v = w(i), c = cats[store.cat[i]];
    c.value += v; c.files++;
    const e = store.ext[i];
    const x = exts[e];
    if (x) { x.value += v; x.files++; } else exts[e] = { ext: store.exts[e], cat: store.cat[i], value: v, files: 1 };
  });
  return { cats, exts: exts.filter(Boolean).sort((a, b) => b.value - a.value).slice(0, 300) };
}

const MONTH = 30.44 * 86400;
export const AGE_LIMITS = [1, 6, 12, 24, 60, Infinity].map((m) => m * MONTH);
export function ages(store, dir, { metric = 'alloc', now = Date.now() / 1000 } = {}) {
  const w = weigher(store, metric);
  const out = AGE_LIMITS.map(() => ({ value: 0, files: 0 }));
  const old = heaviest(200, w);
  store.walk(dir, (i) => {
    if (store.flags[i] & (F_DIR | F_LINK)) return;
    const age = now - store.newest[i]; let at = 0; while (age >= AGE_LIMITS[at]) at++;
    const b = out[at];
    b.value += w(i); b.files++;
    if (age >= AGE_LIMITS[2]) old.add(i);
  });
  return { buckets: out, old: old.take().map((i) => withPath(store, i)) };
}

// "photo", "*.mp4", "*.tar.gz", "*." (no extension), ">500mb", "<2gb" and any combination.
export function parseQuery(text, step = 1024) {
  const q = { words: [], ext: null, ends: [], min: 0, max: Infinity };
  for (const t of text.normalize().toLowerCase().split(/\s+/).filter(Boolean)) {
    const s = /^([<>])(\d+(?:[.,]\d+)?)(b|kb|mb|gb|tb)?$/.exec(t);
    const e = /^\*\.([^*]*)$/.exec(t);
    if (s) {
      const v = parseFloat(s[2].replace(',', '.')) * step ** ['b', 'kb', 'mb', 'gb', 'tb'].indexOf(s[3] ?? 'mb');
      if (s[1] === '>') q.min = v; else q.max = v;
    } else if (e && e[1].length <= 12 && !e[1].includes('.')) (q.ext ??= new Set()).add(e[1]);
    else if (e) q.ends.push('.' + e[1]);
    else if (t.replaceAll('*', '')) q.words.push(t.replaceAll('*', ''));
  }
  return q;
}

// Looks for plain lower case words in a name as it is stored, without making a string of it, which is most of the
// cost of a search. Null if the name has other letters: those need the whole comparison.
const LOW = Uint8Array.from({ length: 256 }, (_, b) => (b >= 65 && b <= 90 ? b + 32 : b));
function hasWords(bytes, from, to, words) {
  for (let i = from; i < to; i++) if (bytes[i] > 127) return null;
  next: for (const w of words) {
    const first = w[0], len = w.length;
    for (let i = from, last = to - len; i <= last; i++) {
      if (LOW[bytes[i]] !== first) continue;
      let k = 1; while (k < len && LOW[bytes[i + k]] === w[k]) k++;
      if (k === len) continue next;
    }
    return false;
  }
  return true;
}

export function search(store, dir, { text, metric = 'alloc', limit = 1000, step = 1024 }) {
  const q = parseQuery(text, step);
  const w = weigher(store, metric === 'count' ? 'alloc' : metric);
  const top = heaviest(limit, w);
  const extOk = q.ext && store.exts.map((e) => q.ext.has(e));
  const typed = q.ext || q.ends.length;
  // A word with other letters is in no name of plain ones: byte 0 is in none either.
  const words = q.words.map((x) => (/^[\x00-\x7f]*$/.test(x) ? new TextEncoder().encode(x) : Uint8Array.of(0)));
  let found = 0;
  store.walk(dir, (i) => {
    const isDir = store.flags[i] & F_DIR, v = w(i);
    if (v < q.min || v > q.max || (typed && isDir)) return;
    const byExt = extOk && extOk[store.ext[i]];
    if (typed && !byExt && !q.ends.length) return;
    if (q.words.length || (typed && !byExt)) {
      const quick = hasWords(store.names, store.nameAt[i], store.nameAt[i] + store.nameLen[i], words);
      if (quick === false) return;
      if (quick && !typed) { found++; top.add(i); return; }
      const n = store.name(i).normalize().toLowerCase();   // an accent may be stored as one character or as two
      if (!q.words.every((x) => n.includes(x)) || (typed && !byExt && !q.ends.some((x) => n.endsWith(x)))) return;
    }
    found++; top.add(i);
  });
  return { found, rows: top.take().map((i) => withPath(store, i)) };
}

// True only if disk confirms that p holds nothing but directories. The scan alone is not enough
// to offer deletion: names may have been excluded, or a folder may have been unreadable.
async function holdsNothing(p) {
  let list;
  try { list = await fs.promises.readdir(p, { withFileTypes: true }); } catch { return false; }
  if (!list.every((d) => d.isDirectory())) return false;
  for (const d of list) if (!await holdsNothing(path.join(p, d.name))) return false;
  return true;
}

// Asks the disk about a few at a time, so that a slow one does not hold up the rest of the engine.
export async function emptyFolders(store, dir, { limit = 5000, atOnce = 8 } = {}) {
  const queue = [], out = [], bare = (i) => store.isDir(i) && !store.files[i];
  store.walk(dir, (i) => { if (!bare(i)) return; queue.push(i); return false; });
  const look = async () => {
    while (queue.length && out.length < limit) {
      const i = queue.pop();
      if (await holdsNothing(store.path(i))) out.push(i);
      else queue.push(...store.children(i).filter(bare));   // part of it may still be empty
    }
  };
  // One that runs out of work ends, but another may still find more: look again until there is none.
  while (queue.length && out.length < limit) await Promise.all(Array.from({ length: atOnce }, look));
  return out.slice(0, limit).filter((i) => store.live(i)).sort((a, b) => a - b).map((i) => withPath(store, i));
}
