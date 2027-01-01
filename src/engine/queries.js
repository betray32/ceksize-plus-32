// Lists and summaries over a Store.
import fs from 'node:fs';
import path from 'node:path';
import { F_DIR, F_LINK, F_DENIED, F_TWIN } from './store.js';
import { weigher } from './layouts.js';
import { neededByCamera } from './cameras.js';
import { CATEGORIES } from '../shared/categories.js';

export function describe(store, i) {
  return {
    id: i, name: store.name(i), dir: store.isDir(i), link: !!(store.flags[i] & F_LINK), twin: !!(store.flags[i] & F_TWIN), denied: !!(store.flags[i] & F_DENIED),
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

// ---------- what a camera took ----------
const PHOTO = /\.(jpe?g|hif|heic|heif)$/i, RAWS = /\.(arw|sr2|srf|nef|nrw|dng|cr2|cr3|orf|pef|raf|rw2|srw)$/i, FILM = /\.(mp4|mov|mxf|mts|m2ts|avi)$/i;
// A disk, or a copy of one, with the folders where cameras put what they take.
export function fromCamera(store) {
  for (const i of store.children(0)) { if (!store.isDir(i)) continue; const n = store.name(i).toUpperCase(); if (n === 'DCIM') return true; if (n === 'PRIVATE' && store.children(i).some((c) => store.isDir(c) && store.name(c).toUpperCase() === 'M4ROOT')) return true; }
  return false;
}
// Each shot once, the newest first: the RAW and the JPG of a photo go together, and a video goes with its small picture.
export function shots(store, dir, { limit = 20000 } = {}) {
  const by = new Map(), covers = new Map(), key = (i, n) => store.parent[i] + '|' + n.replace(/\.[^.]*$/, '').toLowerCase();
  store.walk(dir, (i) => {
    if (store.flags[i] & F_LINK) return false;
    const n = store.name(i); if (store.isDir(i)) return !/^sub$/i.test(n) || !/^m4root$/i.test(store.name(store.parent[i])) ? undefined : false;   // the small copies of the videos
    if (/^thmbnl$/i.test(store.name(store.parent[i]))) { covers.set(n.replace(/T\d\d\.[^.]*$/i, '').toLowerCase(), i); return; }
    const kind = PHOTO.test(n) ? 'photo' : RAWS.test(n) ? 'raw' : FILM.test(n) ? 'video' : null; if (!kind || n.startsWith('._')) return;
    const k = key(i, n) + (kind === 'video' ? '|v' : ''), s = by.get(k) ?? {}; s[s[kind] === undefined ? kind : kind + i] = i; by.set(k, s);
  });
  const out = [], sums = { raw: 0, photo: 0, video: 0 };   // what each kind takes
  for (const s of by.values()) { for (const [k, i] of Object.entries(s)) sums[k.replace(/\d+$/, '')] += store.alloc[i]; const ids = Object.values(s), main = s.photo ?? s.raw ?? s.video, d = withPath(store, main), raw = s.raw === undefined ? null : store.path(s.raw), cover = s.video === undefined ? undefined : covers.get(d.name.replace(/\.[^.]*$/, '').toLowerCase());
    out.push({ ...d, video: s.video !== undefined, raw, pair: s.photo !== undefined && !!raw, both: ids.reduce((a, i) => a + store.alloc[i], 0), small: cover === undefined ? raw ?? d.path : store.path(cover) }); }
  return { total: out.length, sums, list: out.sort((a, b) => b.mtime - a.mtime || (a.name < b.name ? 1 : -1)).slice(0, limit) };
}

export function largest(store, dir, { metric = 'alloc', limit = 500, cat = -1 } = {}) {
  const top = heaviest(limit, weigher(store, metric === 'count' ? 'alloc' : metric));
  store.walk(dir, (i) => { if (!(store.flags[i] & (F_DIR | F_LINK | F_TWIN)) && (cat < 0 || store.cat[i] === cat)) top.add(i); });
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
    if (age >= AGE_LIMITS[2] && !(store.flags[i] & F_TWIN)) old.add(i);
  });
  return { buckets: out, old: old.take().map((i) => withPath(store, i)) };
}

// "photo", "*.mp4", "*.tar.gz", "*." (no extension), "img*.jpg", "\"exact words\"", ">500mb", "<= 2 gb" and any combination.
// Case and accents make no difference, and an accent may be stored as one character or as two.
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize();
const TOKEN = /(?:([<>])=?|([≤≥]))\s*(\d+(?:[.,]\d+)?)\s*(b|kb|mb|gb|tb)?(?=\s|$)|["“”]([^"“”]*)(?:["“”]|$)|\S+/gi;

export function parseQuery(text, step = 1024) {
  const q = { words: [], ext: null, ends: [], globs: [], min: 0, max: Infinity };
  for (const m of text.matchAll(TOKEN)) {
    if (m[3]) {
      const v = parseFloat(m[3].replace(',', '.')) * step ** ['b', 'kb', 'mb', 'gb', 'tb'].indexOf(m[4]?.toLowerCase() ?? 'mb');
      if ((m[1] ?? m[2]) === '>' || m[2] === '≥') q.min = v; else q.max = v;
      continue;
    }
    const raw = (m[5] ?? m[0]).trim(), t = fold(raw), e = /^\*\.([^*?]*)$/.exec(t), inner = t.replace(/^\*+|\*+$/g, '');
    if (e && e[1].length <= 12 && !e[1].includes('.') && !/[^\x21-\x7e]/.test(raw)) (q.ext ??= new Set()).add(e[1]);
    else if (e) q.ends.push('.' + e[1]);
    else if (/[*?]/.test(inner)) q.globs.push(t);
    else if (inner) q.words.push(inner);
  }
  return q;
}

// Whether the whole name fits a pattern, where * is anything and ? is one character. It goes back only to the last *,
// so no pattern makes it slow.
function fits(n, p) {
  let i = 0, k = 0, star = -1, from = 0;
  while (i < n.length) {
    if (p[k] === '*') { star = k++; from = i; } else if (k < p.length && (p[k] === '?' || p[k] === n[i])) { i++; k++; } else if (star >= 0) { k = star + 1; i = ++from; } else return false;
  }
  while (p[k] === '*') k++;
  return k === p.length;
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
  const of = metric === 'size' ? store.size : store.alloc, w = (i) => of[i];   // also the other names of a file
  const top = heaviest(limit, w);
  const extOk = q.ext && store.exts.map((e) => q.ext.has(e));
  const typed = q.ext || q.ends.length, kinds = typed || q.globs.length;   // any of these will do; the words must all be there
  // A word with other letters is in no name of plain ones: byte 0 is in none either.
  const encoded = (list) => list.map((x) => (/^[\x00-\x7f]*$/.test(x) ? new TextEncoder().encode(x) : Uint8Array.of(0)));
  const words = encoded(q.words), parts = q.globs.map((g) => encoded(g.split(/[*?]+/).filter(Boolean)));
  let found = 0;
  store.walk(dir, (i) => {
    const isDir = store.flags[i] & F_DIR, v = w(i);
    if (v < q.min || v > q.max || (typed && isDir && !parts.length)) return;
    const byExt = extOk && !isDir && extOk[store.ext[i]], byName = kinds && !byExt;
    if (byName && !q.ends.length && !parts.length) return;
    if (words.length || byName) {
      const from = store.nameAt[i], to = from + store.nameLen[i], quick = hasWords(store.names, from, to, words);
      if (quick === false || (quick && byName && !q.ends.length && !parts.some((p) => hasWords(store.names, from, to, p)))) return;
      if (!quick || byName) {
        const n = fold(store.name(i));
        if (!q.words.every((x) => n.includes(x))) return;
        if (byName && !(!isDir && q.ends.some((x) => n.endsWith(x))) && !q.globs.some((g) => fits(n, g))) return;
      }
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
  // What the scan was told to leave closed stays closed, and so does all that holds it: on macOS, opening it would ask for permission.
  const shut = new Set(); store.walk(dir, (i) => { if (store.flags[i] & F_DENIED) for (let p = i; p >= 0 && !shut.has(p); p = store.parent[p]) shut.add(p); });
  const queue = [], out = [], bare = (i) => store.isDir(i) && !store.files[i];
  store.walk(dir, (i) => { if (!bare(i)) return; queue.push(i); return false; });
  const look = async () => {
    while (queue.length && out.length < limit) {
      const i = queue.pop();
      if (neededByCamera(store.path(i), process.platform, fs.existsSync)) queue.push(...store.children(i).filter(bare));   // empty, but the camera wants it there
      else if (!shut.has(i) && await holdsNothing(store.path(i))) out.push(i);
      else queue.push(...store.children(i).filter(bare));   // part of it may still be empty
    }
  };
  // One that runs out of work ends, but another may still find more: look again until there is none.
  while (queue.length && out.length < limit) await Promise.all(Array.from({ length: atOnce }, look));
  return out.slice(0, limit).filter((i) => store.live(i)).sort((a, b) => a - b).map((i) => withPath(store, i));
}
