// The scanned tree, held in flat typed arrays: a few dozen bytes per file, millions of files.
// Children of a directory are consecutive ids and always have a higher id than their parent,
// so totals are one backwards pass and no per-node objects are needed.
// A file with several names (hard links) counts once: one of them carries its weight, and the others are twins (F_TWIN).
// They keep their size, to be shown, but it is not added to their folder.
import { categoryOf, OTHER } from '../shared/categories.js';

export const F_DIR = 1, F_LINK = 2, F_DENIED = 4, F_GONE = 8, F_TWIN = 16, F_SEEN = 128;
const CATS = 8;
const grow = (a, c) => { const b = new a.constructor(c); b.set(a); return b; };

export class Store {
  constructor(rootPath, sep) {
    this.rootPath = rootPath;
    this.sep = sep;
    this.cap = 1 << 16;
    this.n = 1;
    const c = this.cap;
    this.parent = new Int32Array(c);
    this.first = new Int32Array(c);
    this.count = new Int32Array(c);
    this.size = new Float64Array(c);
    this.alloc = new Float64Array(c);
    this.mtime = new Uint32Array(c);
    this.newest = new Uint32Array(c);   // file: its date. directory: the newest file inside, or its own date if it has none
    this.files = new Uint32Array(c);
    this.dirs = new Uint32Array(c);
    this.flags = new Uint8Array(c);
    this.ext = new Uint16Array(c);
    this.cat = new Uint8Array(c);       // file: its kind. directory: the kind that weighs most in it
    this.nameAt = new Uint32Array(c);
    this.nameLen = new Uint16Array(c);
    this.names = new Uint8Array(1 << 20);
    this.namesUsed = 0;
    this.exts = [''];
    this.extIds = new Map([['', 0]]);
    this.extCat = [OTHER];
    this.denied = 0;
    this.extra = new Map(); this.gone = new Map();             // directory: ids of the folders made in it after the scan, which are not next to the others
    this.twin = null;                   // next name of the same file, going round. 0: it has no other
    this.seen = null;                   // while it scans: the ids, and a table to find them
    this.decoder = new TextDecoder();
    this.parent[0] = -1;
    this.flags[0] = F_DIR | F_SEEN;
  }

  reserve(n) {
    if (n <= this.cap) return;
    let c = this.cap;
    while (c < n) c *= 2;
    for (const k of ['parent', 'first', 'count', 'size', 'alloc', 'mtime', 'newest', 'files', 'dirs', 'flags', 'ext', 'cat', 'nameAt', 'nameLen']) this[k] = grow(this[k], c);
    if (this.twin) this.twin = grow(this.twin, c);
    if (this.seen) { this.seen.lo = grow(this.seen.lo, c); this.seen.hi = grow(this.seen.hi, c); }
    this.cap = c;
  }

  internExt(e) {
    let id = this.extIds.get(e);
    if (id === undefined) {
      if (this.exts.length >= 65535) return 0;
      id = this.exts.length;
      this.exts.push(e); this.extIds.set(e, id); this.extCat.push(categoryOf(e));
    }
    return id;
  }

  // extMap translates the sending worker's extension ids to ours.
  add(batch, extMap) {
    for (const e of batch.exts) extMap.push(this.internExt(e));
    const { dirs, size, alloc, mtime, kind, ext, nameEnd, names, idLo, idHi } = batch;
    if (this.namesUsed + names.length > this.names.length) {
      let c = this.names.length;
      while (c < this.namesUsed + names.length) c *= 2;
      this.names = grow(this.names, c);
    }
    this.names.set(names, this.namesUsed);
    let src = 0;
    for (let d = 0; d < dirs.length; d += 4) {
      const id = dirs[d], first = dirs[d + 1], count = dirs[d + 2];
      this.reserve(Math.max(id + 1, first + count));
      if (first + count > this.n) this.n = first + count;
      this.first[id] = first; this.count[id] = count;
      if (dirs[d + 3]) { this.flags[id] |= F_DENIED; this.denied++; }
      for (let i = first; i < first + count; i++, src++) {
        const k = kind[src], e = extMap[ext[src]];
        this.parent[i] = id;
        this.size[i] = size[src]; this.alloc[i] = alloc[src]; this.mtime[i] = mtime[src];
        this.flags[i] = F_SEEN | (k === 1 ? F_DIR : k === 2 ? F_LINK : 0);
        this.ext[i] = e;
        this.cat[i] = this.extCat[e];
        const from = src ? nameEnd[src - 1] : 0;
        this.nameAt[i] = this.namesUsed + from;
        this.nameLen[i] = nameEnd[src] - from;
        if (idLo && (idLo[src] || idHi[src])) this.meet(i, idLo[src], idHi[src]);
      }
    }
    this.namesUsed += names.length;
  }

  // Looks for another name of the same file among those already read.
  meet(i, lo, hi) {
    const s = this.seen ??= { lo: new Uint32Array(this.cap), hi: new Uint32Array(this.cap), table: new Int32Array(1 << 20), used: 0 };
    s.lo[i] = lo; s.hi[i] = hi;
    const spot = (a, b, mask) => { const h = Math.imul(a ^ Math.imul(b, 0x85ebca6b), 0x9e3779b1); return (h ^ (h >>> 15)) & mask; };
    if (++s.used * 2 > s.table.length) {
      const old = s.table, mask = old.length * 2 - 1; s.table = new Int32Array(old.length * 2);
      for (const j of old) if (j) { let k = spot(s.lo[j], s.hi[j], mask); while (s.table[k]) k = (k + 1) & mask; s.table[k] = j; }
    }
    const mask = s.table.length - 1; let k = spot(lo, hi, mask), j;
    while ((j = s.table[k]) && (s.lo[j] !== lo || s.hi[j] !== hi)) k = (k + 1) & mask;
    if (!j) { s.table[k] = i; return; }
    s.used--; this.twin ??= new Int32Array(this.cap);
    this.twin[i] = this.twin[j] || j; this.twin[j] = i; this.flags[i] |= F_TWIN;
  }

  // The names of the file of i that are still there, i among them.
  *others(i) { let c = i; do { if (this.live(c)) yield c; c = this.twin[c]; } while (c !== i); }

  // Which of them carries the weight: the one closest to the top, and then the first by path. -1 if none is left.
  lead(i) {
    let best = -1, far = Infinity, at = null, c = i;
    do {
      c = this.twin[c]; if (!this.live(c)) continue;
      let d = 0; for (let p = c; p > 0; p = this.parent[p]) d++;
      if (d > far) continue;
      if (d < far) { best = c; far = d; at = null; continue; }
      const p = this.path(c); at ??= this.path(best); if (p < at) { best = c; at = p; }
    } while (c !== i);
    return best;
  }

  // The threads find the names in any order. This way two scans say the same.
  settle() {
    this.seen = null;
    if (this.gone.size) for (let i = 1; i < this.n; i++) if (this.flags[this.parent[i]] & F_GONE) this.flags[i] |= F_GONE;   // taken off while the threads were still inside
    if (!this.twin) return;
    for (let i = 1, n = this.n; i < n; i++) {
      if (!this.twin[i] || this.flags[i] & F_TWIN) continue;
      const best = this.lead(i); if (best !== i) { this.flags[i] |= F_TWIN; this.flags[best] &= ~F_TWIN; }
    }
  }

  // What each of these gives back if all of them go: a file that keeps a name somewhere else gives back nothing. None may be inside another.
  frees(ids, metric = 'alloc') {
    const w = metric === 'size' ? this.size : this.alloc, out = new Map(ids.map((i) => [i, this.flags[i] & F_TWIN ? 0 : w[i]])); if (!this.twin) return out;
    const top = (i) => { for (; i >= 0; i = this.parent[i]) if (out.has(i)) return i; return -1; };
    for (let i = 1, n = this.n; i < n; i++) {
      if (!this.twin[i] || this.flags[i] & F_TWIN || !this.live(i)) continue;
      const from = top(i); if (from < 0) continue;
      for (const c of this.others(i)) if (top(c) < 0) { out.set(from, out.get(from) - w[i]); break; }
    }
    return out;
  }

  // Recompute every directory total. Safe to call while a scan is running.
  aggregate(metric = 'alloc') {
    const { n, parent, size, alloc, mtime, newest, files, dirs, flags, cat } = this;
    if (!this.slot || this.slot.length < n) this.slot = new Int32Array(this.cap);
    const slot = this.slot;
    let nd = 0;
    for (let i = 0; i < n; i++) if (flags[i] & F_DIR) { size[i] = alloc[i] = 0; newest[i] = 0; files[i] = dirs[i] = 0; slot[i] = nd++; }
    const by = new Float64Array(nd * CATS);
    const weight = metric === 'size' ? size : alloc;
    for (let i = n - 1; i >= 0; i--) {
      const f = flags[i];
      if (!(f & F_SEEN) || (f & F_GONE)) continue;
      const p = parent[i];
      if (f & F_DIR) {
        const s = slot[i] * CATS;
        let best = OTHER, most = 0;
        for (let c = 0; c < CATS; c++) {
          const v = by[s + c];
          if (v > most) { most = v; best = c; }
          if (p >= 0) by[slot[p] * CATS + c] += v;
        }
        cat[i] = best;
        if (!newest[i]) newest[i] = mtime[i];
        if (p < 0) continue;
        files[p] += files[i]; dirs[p] += dirs[i] + 1;
      } else {
        if (f & F_LINK) { newest[i] = mtime[i]; continue; }
        files[p]++;
        newest[i] = mtime[i];
        if (f & F_TWIN) { if (newest[i] > newest[p]) newest[p] = newest[i]; continue; }
        by[slot[p] * CATS + cat[i]] += weight[i];
      }
      size[p] += size[i]; alloc[p] += alloc[i];
      if ((!(f & F_DIR) || files[i]) && newest[i] > newest[p]) newest[p] = newest[i];
    }
  }

  name(i) {
    if (i === 0) return this.rootPath;
    const a = this.nameAt[i];
    return this.decoder.decode(this.names.subarray(a, a + this.nameLen[i]));
  }

  path(i) {
    if (i === 0) return this.rootPath;
    const parts = [];
    for (; i > 0; i = this.parent[i]) parts.push(this.name(i));
    const root = this.rootPath.endsWith(this.sep) ? this.rootPath : this.rootPath + this.sep;
    return root + parts.reverse().join(this.sep);
  }

  isDir(i) { return (this.flags[i] & F_DIR) !== 0; }
  live(i) { return i >= 0 && i < this.n && (this.flags[i] & (F_SEEN | F_GONE)) === F_SEEN; }

  // How many of them there are. What was removed keeps its place, so it is taken off here.
  kids(i) { return this.count[i] + (this.extra.get(i)?.length ?? 0) - (this.gone.get(i) ?? 0); }

  children(i) {
    const out = [];
    for (let c = this.first[i], e = c + this.count[i]; c < e; c++) if (this.live(c)) out.push(c);
    for (const c of this.extra.get(i) ?? []) if (this.live(c)) out.push(c);
    return out;
  }

  // A new, empty folder. Only for a finished scan: while one runs, its threads hand out the ids.
  addDir(parent, name, mtime = Date.now() / 1000) {
    const id = this.n, bytes = new TextEncoder().encode(name);
    this.reserve(id + 1); this.n = id + 1;
    if (this.namesUsed + bytes.length > this.names.length) this.names = grow(this.names, (this.names.length + bytes.length) * 2);
    this.names.set(bytes, this.namesUsed); this.nameAt[id] = this.namesUsed; this.nameLen[id] = bytes.length; this.namesUsed += bytes.length;
    this.parent[id] = parent; this.first[id] = this.count[id] = 0; this.flags[id] = F_SEEN | F_DIR; this.mtime[id] = mtime;
    if (this.extra.has(parent)) this.extra.get(parent).push(id); else this.extra.set(parent, [id]);
    this.aggregate();
    return id;
  }

  // Puts another finished scan in as a folder of this one. Names of one file that are in both count twice, until the next scan.
  graft(parent, name, sub, mtime = Date.now() / 1000) {
    const base = this.addDir(parent, name, mtime), n = sub.n, bytes = this.namesUsed, exts = sub.exts.map((e) => this.internExt(e));
    this.reserve(base + n); this.n = base + n;
    if (bytes + sub.namesUsed > this.names.length) this.names = grow(this.names, Math.max(this.names.length * 2, bytes + sub.namesUsed));
    this.names.set(sub.names.subarray(0, sub.namesUsed), bytes); this.namesUsed += sub.namesUsed; if (sub.twin) this.twin ??= new Int32Array(this.cap);
    this.first[base] = base + sub.first[0]; this.count[base] = sub.count[0]; this.flags[base] |= sub.flags[0]; this.denied += sub.denied;
    for (const k of ['size', 'alloc', 'mtime', 'flags', 'cat', 'nameLen']) this[k].set(sub[k].subarray(1, n), base + 1);
    for (let i = 1, o = base + 1; i < n; i++, o++) {
      this.parent[o] = base + sub.parent[i]; this.first[o] = base + sub.first[i]; this.count[o] = sub.count[i]; this.nameAt[o] = bytes + sub.nameAt[i]; this.ext[o] = exts[sub.ext[i]];
      if (sub.twin?.[i]) this.twin[o] = base + sub.twin[i];
    }
    this.aggregate();
    return base;
  }

  // Call visit(id) for everything below dir. Returning false skips a subtree.
  walk(dir, visit) {
    const stack = [dir];
    while (stack.length) {
      const d = stack.pop();
      for (let c = this.first[d], e = c + this.count[d]; c < e; c++) {
        if (!this.live(c)) continue;
        if (visit(c) !== false && this.flags[c] & F_DIR) stack.push(c);
      }
      if (this.extra.size) for (const c of this.extra.get(d) ?? []) if (this.live(c) && visit(c) !== false) stack.push(c);
    }
  }

  remove(i) {
    if (i <= 0 || !this.live(i)) return false;
    const dir = this.isDir(i), link = this.flags[i] & F_LINK;
    const files = dir ? this.files[i] : link ? 0 : 1, dirs = dir ? this.dirs[i] + 1 : 0, twin = this.flags[i] & F_TWIN;
    for (let p = this.parent[i]; p >= 0; p = this.parent[p]) {
      if (!twin) { this.size[p] -= this.size[i]; this.alloc[p] -= this.alloc[i]; }
      this.files[p] -= files; this.dirs[p] -= dirs;
    }
    if (dir) this.walk(i, (c) => { this.flags[c] |= F_GONE; });
    this.flags[i] |= F_GONE; this.gone.set(this.parent[i], (this.gone.get(this.parent[i]) ?? 0) + 1);
    if (this.twin) { if (dir) this.walkGone(i); else this.pass(i); }
    return true;
  }

  // One that is gone leaves its weight to another name of the same file.
  pass(i) {
    if (!this.twin[i] || this.flags[i] & F_TWIN) return;
    const next = this.lead(i); if (next < 0) return;
    this.flags[i] |= F_TWIN; this.flags[next] &= ~F_TWIN;
    for (let p = this.parent[next]; p >= 0; p = this.parent[p]) { this.size[p] += this.size[next]; this.alloc[p] += this.alloc[next]; }
  }
  walkGone(i) { const stack = [i]; while (stack.length) { const d = stack.pop(); for (let c = this.first[d], e = c + this.count[d]; c < e; c++) if (this.flags[c] & F_DIR) stack.push(c); else this.pass(c); stack.push(...this.extra.get(d) ?? []); } }
}
