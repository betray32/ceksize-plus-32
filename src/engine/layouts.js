// Geometry for the diagrams. Pure functions over a Store.
import { packSiblings, packEnclose } from 'd3-hierarchy';
import { F_DIR, F_TWIN } from './store.js';

const weightOf = (store, metric) => (metric === 'size' ? store.size : metric === 'count' ? null : store.alloc);
export function weigher(store, metric) {
  const w = weightOf(store, metric);
  return w ? (i) => (store.flags[i] & F_TWIN ? 0 : w[i]) : (i) => (store.flags[i] & F_DIR ? store.files[i] : 1);
}

export function sortedChildren(store, dir, weigh, min = 0) {
  const out = [];
  const put = (c) => { if (store.live(c) && weigh(c) > min) out.push(c); };
  for (let c = store.first[dir], e = c + store.count[dir]; c < e; c++) put(c);
  for (const c of store.extra.get(dir) ?? []) put(c);
  return out.sort((a, b) => weigh(b) - weigh(a));
}

// Squarified treemap (Bruls, Huizing, van Wijk). items sorted by descending value.
export function squarify(values, x, y, w, h, place) {
  let total = 0;
  for (const v of values) total += v;
  let i = 0;
  while (i < values.length && total > 0 && w > 0 && h > 0) {
    const scale = (w * h) / total, side = Math.min(w, h);
    let sum = 0, worst = Infinity, j = i;
    const max = values[i];
    for (; j < values.length; j++) {
      const s = sum + values[j], strip = (s * scale) / side;
      const r = Math.max((max * scale) / strip / strip, strip / ((values[j] * scale) / strip));
      if (r > worst) break;
      worst = r; sum = s;
    }
    const strip = (sum * scale) / side;
    let at = 0;
    for (; i < j; i++) {
      const len = (values[i] * scale) / strip;
      if (w >= h) place(i, x, y + at, strip, len); else place(i, x + at, y, len, strip);
      at += len;
    }
    if (w >= h) { x += strip; w -= strip; } else { y += strip; h -= strip; }
    total -= sum;
  }
}

// x, y, w, h, id, depth, extra. A negative id groups the small items of folder -1 - id, and extra is
// how many. For a folder, extra is 1 when its contents are drawn inside it.
const BOX = 7;
export function treemap(store, dir, { width, height, metric = 'alloc', depth = 6, header = 20, minArea = 40 }) {
  const weigh = weigher(store, metric);
  const out = [], names = {};
  const fill = (d, x, y, w, h, level) => {
    const total = weigh(d), area = w * h;
    if (total <= 0 || area < minArea) return;
    const min = (minArea * total) / area;
    const kids = sortedChildren(store, d, weigh, min);
    const values = kids.map(weigh);
    const rest = total - values.reduce((a, b) => a + b, 0);
    if (rest > min) { values.push(rest); kids.push(-1 - d); }
    squarify(values, x, y, w, h, (i, bx, by, bw, bh) => {
      const id = kids[i];
      out.push(bx, by, bw, bh, id, level, id < 0 ? store.kids(d) - kids.length + 1 : 0);
      if (id < 0) return;
      if (bw > 34 && bh > 13) names[id] = store.name(id);
      if (!store.isDir(id) || level >= depth || bw < 14 || bh < 14) return;
      out[out.length - 1] = 1;
      const head = bw > 46 && bh > header + 16 ? header : 2;
      fill(id, bx + 3, by + head, bw - 6, bh - head - 3, level + 1);
    });
  };
  fill(dir, 0, 0, width, height, 1);
  return { boxes: Float64Array.from(out), stride: BOX, names, ...meta(store, out, BOX, 4) };
}

// Shared by the sunburst and the layers view: [from, to) in 0..1, one row per depth.
export function partition(store, dir, { metric = 'alloc', depth = 6, min = 0.0016 }) {
  const weigh = weigher(store, metric);
  const out = [], names = {}, total = weigh(dir);
  const fill = (d, from, level) => {
    let at = from;
    for (const c of sortedChildren(store, d, weigh, min * total)) {
      const share = weigh(c) / total;
      out.push(at, at + share, c, level);
      if (share > 0.006) names[c] = store.name(c);
      if (store.isDir(c) && level < depth) fill(c, at, level + 1);
      at += share;
    }
  };
  if (total > 0) fill(dir, 0, 1);
  return { slices: Float64Array.from(out), stride: 4, names, ...meta(store, out, 4, 2) };
}

export function bubbles(store, dir, { metric = 'alloc', depth = 3, breadth = 70 }) {
  const weigh = weigher(store, metric);
  const total = weigh(dir), names = {}, out = [];
  if (total <= 0) return { circles: new Float64Array(0), stride: 6, names, cats: [], ages: [], values: [], dirs: [] };
  const build = (id, level) => {
    const node = { id, level, x: 0, y: 0 };
    const kids = store.isDir(id) && level < depth ? sortedChildren(store, id, weigh, total * 0.0004).slice(0, breadth) : [];
    if (kids.length) {
      node.kids = kids.map((c) => build(c, level + 1));
      for (const k of node.kids) k.r += total ** 0.5 * 0.0025;
      packSiblings(node.kids);
      const e = packEnclose(node.kids);
      for (const k of node.kids) { k.x -= e.x; k.y -= e.y; }
      // Children that were left out still count towards the folder's area.
      node.r = Math.max(e.r + total ** 0.5 * 0.004, Math.sqrt(weigh(id)));
    } else node.r = Math.sqrt(weigh(id));
    return node;
  };
  const root = build(dir, 0);
  const place = (n, x, y) => {
    if (n.level) { out.push((x + n.x) / root.r, (y + n.y) / root.r, n.r / root.r, n.id, n.level, n.kids ? 1 : 0); names[n.id] = store.name(n.id); }
    for (const k of n.kids ?? []) place(k, n.level ? x + n.x : 0, n.level ? y + n.y : 0);
  };
  place(root, 0, 0);
  return { circles: Float64Array.from(out), stride: 6, names, ...meta(store, out, 6, 3) };
}

// The heaviest branches as a nested object, for the circuit tree.
export function branches(store, dir, { metric = 'alloc', breadth = [9, 6] }) {
  const weigh = weigher(store, metric);
  const node = (id, level) => {
    const kids = store.isDir(id) && level < breadth.length ? sortedChildren(store, id, weigh) : [];
    return {
      id, name: store.name(id), value: weigh(id), dir: store.isDir(id), cat: store.cat[id], mtime: store.newest[id],
      hidden: Math.max(0, kids.length - breadth[level]), kids: kids.slice(0, breadth[level]).map((c) => node(c, level + 1)),
    };
  };
  return node(dir, 0);
}

// Parallel facts for each drawn item: kind, date, and what the tooltip shows.
function meta(store, out, stride, idAt) {
  const n = out.length / stride;
  const cats = new Uint8Array(n), ages = new Uint32Array(n), dirs = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const id = out[i * stride + idAt];
    if (id < 0) { cats[i] = store.cat[-1 - id]; ages[i] = store.newest[-1 - id]; continue; }
    cats[i] = store.cat[id]; ages[i] = store.newest[id]; dirs[i] = store.isDir(id) ? 1 : 0;
    if (stride === BOX && dirs[i] && !out[i * stride + 6]) dirs[i] = 0;   // a closed folder is drawn like a file
  }
  return { cats, ages, dirs };
}
