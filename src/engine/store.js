// The scanned tree, held in flat typed arrays: a few dozen bytes per file, millions of files.
// Children of a directory are consecutive ids and always have a higher id than their parent,
// so totals are one backwards pass and no per-node objects are needed.
import { categoryOf, OTHER } from '../shared/categories.js';

export const F_DIR = 1, F_LINK = 2, F_DENIED = 4, F_GONE = 8, F_SEEN = 128;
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
    this.decoder = new TextDecoder();
    this.parent[0] = -1;
    this.flags[0] = F_DIR | F_SEEN;
  }

  reserve(n) {
    if (n <= this.cap) return;
    let c = this.cap;
    while (c < n) c *= 2;
    for (const k of ['parent', 'first', 'count', 'size', 'alloc', 'mtime', 'newest', 'files', 'dirs', 'flags', 'ext', 'cat', 'nameAt', 'nameLen']) this[k] = grow(this[k], c);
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
    const { dirs, size, alloc, mtime, kind, ext, nameEnd, names } = batch;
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
      }
    }
    this.namesUsed += names.length;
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
  addDir(parent, name) {
    const id = this.n, bytes = new TextEncoder().encode(name);
    this.reserve(id + 1); this.n = id + 1;
    if (this.namesUsed + bytes.length > this.names.length) this.names = grow(this.names, (this.names.length + bytes.length) * 2);
    this.names.set(bytes, this.namesUsed); this.nameAt[id] = this.namesUsed; this.nameLen[id] = bytes.length; this.namesUsed += bytes.length;
    this.parent[id] = parent; this.first[id] = this.count[id] = 0; this.flags[id] = F_SEEN | F_DIR; this.mtime[id] = Date.now() / 1000;
    if (this.extra.has(parent)) this.extra.get(parent).push(id); else this.extra.set(parent, [id]);
    this.aggregate();
    return id;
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
    const files = dir ? this.files[i] : link ? 0 : 1, dirs = dir ? this.dirs[i] + 1 : 0;
    for (let p = this.parent[i]; p >= 0; p = this.parent[p]) {
      this.size[p] -= this.size[i]; this.alloc[p] -= this.alloc[i];
      this.files[p] -= files; this.dirs[p] -= dirs;
    }
    if (dir) this.walk(i, (c) => { this.flags[c] |= F_GONE; });
    this.flags[i] |= F_GONE; this.gone.set(this.parent[i], (this.gone.get(this.parent[i]) ?? 0) + 1);
    return true;
  }
}
