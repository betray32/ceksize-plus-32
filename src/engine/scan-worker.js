// A scanning thread. Receives directories, walks them depth first for a short time slice, and
// returns what it found plus the directories it did not get to, so the pool can share them out.
import { parentPort, workerData } from 'node:worker_threads';
import { getLister, DIR, LINK } from './listers.js';
import { fold } from '../shared/names.js';
import { isLibrary } from './mac-guard.js';

const counter = new Int32Array(workerData.counter);
const sep = workerData.sep;
const skip = new Set(workerData.skip);           // absolute paths, lower case
const guard = new Set(workerData.guard);         // absolute paths, lower case
const omit = new Set(workerData.omit);           // absolute paths, folded
const exclude = new Set(workerData.exclude);     // names, lower case
const { list, native } = getLister();
const encoder = new TextEncoder();
const SLICE_MS = 25;

// Growable output, reused between slices. Each directory's entries get consecutive ids.
let cap = 1 << 14, n = 0;
let size = new Float64Array(cap), alloc = new Float64Array(cap), mtime = new Uint32Array(cap);
let kind = new Uint8Array(cap), ext = new Uint16Array(cap), nameEnd = new Uint32Array(cap);
let names = new Uint8Array(1 << 19), nameLen = 0;
let idLo = new Uint32Array(cap), idHi = new Uint32Array(cap), ids = false;   // of the files that may have more names
let dirs = [];      // [id, firstChild, count, status, ...]
let subdirs = [];   // [index, path, ...] found in the directory being read

const extIds = new Map([['', 0]]);
let newExts = [];

const grow = (a, c) => { const b = new a.constructor(c); b.set(a); return b; };

function extensionId(name) {
  const dot = name.lastIndexOf('.');
  if (dot < 1 || name.length - dot > 13 || dot === name.length - 1) return 0;
  const e = name.slice(dot + 1).toLowerCase();
  if (/\s/.test(e)) return 0;      // "Mr. Smith" has no extension
  let id = extIds.get(e);
  if (id === undefined) {
    if (extIds.size >= 65535) return 0;
    id = extIds.size; extIds.set(e, id); newExts.push(e);
  }
  return id;
}

let base = '';
function sink(name, k, s, a, t, _hidden, lo = 0, hi = 0) {
  if (exclude.size && exclude.has(name.normalize().toLowerCase())) return;
  if (k === DIR && omit.size && omit.has(fold(base + name, process.platform))) return;
  if (n === cap) {
    cap *= 2;
    size = grow(size, cap); alloc = grow(alloc, cap); mtime = grow(mtime, cap);
    kind = grow(kind, cap); ext = grow(ext, cap); nameEnd = grow(nameEnd, cap); idLo = grow(idLo, cap); idHi = grow(idHi, cap);
  }
  if (nameLen + name.length * 3 > names.length) names = grow(names, names.length * 2);
  nameLen += encoder.encodeInto(name, names.subarray(nameLen)).written;
  nameEnd[n] = nameLen;
  size[n] = s; alloc[n] = a; mtime[n] = t; kind[n] = k; idLo[n] = lo; idHi[n] = hi; if (lo || hi) ids = true;
  ext[n] = k === DIR || k === LINK ? 0 : extensionId(name);
  if (k === DIR) {
    const p = base + name;
    if (!skip.size || !skip.has(p.toLowerCase())) subdirs.push(n, p);
  }
  n++;
}

parentPort.on('message', (stack) => {
  if (!stack) { parentPort.close(); return; }
  if (stack.skip) { for (const p of stack.skip) skip.add(p); return; }
  // stack: [id, path, id, path, ...]
  n = 0; nameLen = 0; ids = false; dirs = []; newExts = [];
  const until = performance.now() + SLICE_MS;
  while (stack.length) {
    const dir = stack.pop(), id = stack.pop();
    const start = n;
    subdirs = [];
    base = dir.endsWith(sep) ? dir : dir + sep;
    const low = guard.size && id !== 0 ? dir.toLowerCase() : '';   // the folder that was asked for is always read
    const status = low && (guard.has(low) || isLibrary(low)) ? 1 : skip.size && id !== 0 && skip.has(dir.toLowerCase()) ? 0 : list(dir, sink);   // it may have become another disk since it was found
    const count = n - start;
    const first = count ? Atomics.add(counter, 0, count) : 0;
    dirs.push(id, first, count, status);
    for (let i = 0; i < subdirs.length; i += 2) stack.push(first + subdirs[i] - start, subdirs[i + 1]);
    if (performance.now() > until || n > 200000) break;
  }
  const out = {
    n, dirs: Int32Array.from(dirs), left: stack, exts: newExts,
    size: size.slice(0, n), alloc: alloc.slice(0, n), mtime: mtime.slice(0, n), kind: kind.slice(0, n),
    ext: ext.slice(0, n), nameEnd: nameEnd.slice(0, n), names: names.slice(0, nameLen),
    ...(ids && { idLo: idLo.slice(0, n), idHi: idHi.slice(0, n) }),
  };
  parentPort.postMessage(out, [out.dirs.buffer, out.size.buffer, out.alloc.buffer, out.mtime.buffer,
    out.kind.buffer, out.ext.buffer, out.nameEnd.buffer, out.names.buffer, ...(ids ? [out.idLo.buffer, out.idHi.buffer] : [])]);
});
parentPort.postMessage({ ready: true, native });
