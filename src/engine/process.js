// Entry point of the engine process: one per window, so a huge scan never blocks the interface.
// Talks to the page over a MessagePort: { id, method, args } in, { id, result | error } or { event } out.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { scan } from './scanner.js';
import * as layouts from './layouts.js';
import * as queries from './queries.js';
import { duplicates } from './duplicates.js';
import { checkup } from './checkup.js';
import { volumes, watchDisks } from './volumes.js';
import { bins, list as listTrash } from './trash.js';
import { suggest, reach, under } from './places.js';
import { fullAccess, guarded } from './mac-guard.js';

let store = null, aside = null, running = null, sizing = null, made = [], later = [], dupes = null, port;
const need = () => { if (!store) throw new Error('nothing scanned'); return store; };
const at = (i) => { const s = need(); if (!s.live(i)) throw new Error('gone'); return s; };
const send = (event, data) => port?.postMessage({ event, ...data });
const totals = (s) => ({ ...queries.describe(s, 0), deniedCount: s.denied, shots: queries.fromCamera(s) });

// The closest folder to a path that the scan knows, and the names still missing to reach it. Null if the path is outside.
function find(s, path) {
  const root = s.path(0), same = s.sep === '\\' ? (a, b) => a.toLowerCase() === b.toLowerCase() : (a, b) => a === b;
  if (!same(path.slice(0, root.length), root) || !(root.endsWith(s.sep) || path.length === root.length || path[root.length] === s.sep)) return null;
  const left = path.slice(root.length).split(s.sep).filter(Boolean); let id = 0;
  while (left.length) { const next = s.children(id).find((c) => s.isDir(c) && same(s.name(c), left[0])); if (next === undefined) break; id = next; left.shift(); }
  return { id, left };
}
// The id of exactly that path, folder or file, or null.
function exact(s, p) { const f = find(s, p); if (!f || f.left.length > 1) return null; return f.left.length ? s.children(f.id).find((c) => s.name(c) === f.left[0]) ?? null : f.id || null; }
// Adds a folder just made on the disk, unless the scan has it. Null if the scan does not know where it goes.
function addMade(s, path) { const f = find(s, path); return !f || f.left.length > 1 ? null : f.left.length ? s.addDir(f.id, f.left[0]) : f.id; }

// Folders that came into sight, or left it, since the scan. Only the new ones are read.
// One at a time: one that is hidden again while it is read has to go after it came.
let turn = Promise.resolve();
const amend = (s, o) => (turn = turn.then(() => change(s, o), () => change(s, o)));
async function change(s, { shown = [], hidden = [], threads, exclude = [], omit }) {
  let changed = false;
  for (const p of hidden) { const i = exact(s, p); if (i !== null && s.remove(i)) changed = true; }
  const place = (p) => { const f = find(s, p); return f?.left.length === 1 && !exclude.some((x) => x.trim().normalize().toLowerCase() === f.left[0].normalize().toLowerCase()) ? f : null; };   // not if the scan has it, or has no folder to put it in
  for (const p of shown) {
    if (!place(p)) continue;
    try { const at = fs.statSync(p); if (!at.isDirectory()) continue; const { store: sub } = await scan(p, { threads, exclude, omit }).done, f = place(p); if (f) { s.graft(f.id, f.left[0], sub, at.mtimeMs / 1000); changed = true; } } catch { /* gone again */ }
  }
  if (changed) s.aggregate();
  return changed;
}

const csv = (v) => (/[",\n\r]/.test(v) ? '"' + v.replaceAll('"', '""') + '"' : v);

const methods = {
  volumes,
  // `keep` is for a visit to another folder: 'put' sets the finished scan aside for back(), 'hold' leaves what is there.
  async scan({ root, threads, exclude, omit, keep, asks }) {
    const closed = !fullAccess(), guard = closed && !asks ? guarded() : [];
    const whole = running ? null : store;
    running?.cancel();
    if (dupes) dupes.cancelled = true;
    if (keep !== 'hold') aside = keep === 'put' ? whole : null;
    if (!fs.statSync(root).isDirectory()) throw new Error('not a folder');
    const job = scan(root, { threads, exclude, omit, guard, onProgress: (s, ms) => { if (running === job) { store = s; send('progress', { root: totals(s), ms }); } } });
    running = job; store = job.store; made = []; later = [];
    const r = await job.done;
    if (running === job) { running = null; store = r.store; for (const p of made) if (fs.existsSync(p)) addMade(store, p); made = []; const todo = later; later = []; for (const x of todo) await amend(r.store, x); }
    return { root: totals(r.store), ms: r.ms, cancelled: r.cancelled, native: r.native, closed };
  },
  // What a folder holds, without touching the scan on screen. One at a time; null if it was told to stop.
  async measure({ path, exclude }) {
    sizing?.cancel();
    if (!fs.statSync(path).isDirectory()) throw new Error('not a folder');
    const job = sizing = scan(path, { threads: 4, exclude }), r = await job.done;
    if (sizing === job) sizing = null;
    return r.cancelled ? null : totals(r.store);
  },
  // What is in the trash of every disk.
  trash: async () => listTrash((await volumes()).map((v) => v.path)),
  // What the trash of a disk weighs now: it changes without a scan. Null if that disk keeps none here.
  async bin({ root }) {
    const home = os.homedir(), win = process.platform === 'win32', at = win ? bins([root])[0]?.at : path.join(home, process.platform === 'darwin' ? '.Trash' : '.local/share/Trash');
    if (!at || (!win && path.resolve(root) !== '/')) return null;
    try { fs.readdirSync(at); } catch (e) { return win && e.code === 'ENOENT' && fs.existsSync(path.dirname(at)) ? 0 : null; }   // this account has thrown nothing away on that disk
    return (await scan(at, { threads: 2 }).done).store.alloc[0];
  },
  stopMeasure() { sizing?.cancel(); sizing = null; },
  stop() { running?.cancel(); },
  forget() { aside = null; },
  // The scan set aside is current again, with the same ids. Null if there is none.
  back() {
    if (!aside) return null;
    running?.cancel(); running = null; made = []; later = [];
    if (dupes) dupes.cancelled = true;
    store = aside; aside = null;
    return totals(store);
  },
  // The id of a path, or of its closest folder that is still there.
  locate: ({ path }) => find(need(), path)?.id ?? 0,
  // A folder was made on the disk. During a scan it waits until the end: `id` is null then.
  made({ path }) { const s = need(); if (running) { made.push(path); return { id: null }; } return { id: addMade(s, path), root: totals(s) }; },
  // The same without a scan of everything. `focus` is the folder on screen, or the closest one left. During a scan it waits until the end.
  async amend({ focus = 0, ...o }) {
    const s = need(); if (running) { later.push(o); return { later: true }; }
    const changed = await amend(s, o); while (focus > 0 && !s.live(focus)) focus = s.parent[focus];
    return { changed, focus, root: totals(s) };
  },
  suggest: (o) => suggest(need(), o),
  // Where what was written is. `go`: a folder that is new since the scan is read and put in it. During a scan it says so instead: it may still come.
  async reach({ go, threads, exclude, ...o }) {
    const s = need(), r = await reach(s, { ...o, go }); if (!r?.fresh) return running && r?.other && under(s.path(0), r.other) ? { later: r.other } : r; if (running) return { later: r.fresh }; if (!go) return r;
    const changed = await amend(s, { shown: [r.top], omit: o.omit, exclude, threads }), now = await reach(s, { ...o, go, text: r.fresh });
    return now.fresh ? { other: now.fresh } : { ...now, root: totals(s), changed };   // left out of the scan by the settings
  },
  rows: ({ id, ...o }) => queries.rows(at(id), id, o),
  describe: ({ id }) => queries.describe(at(id), id),
  trail({ id }) {
    const s = at(id), out = [];
    for (let i = id; i >= 0; i = s.parent[i]) out.push({ id: i, name: s.name(i) });
    return out.reverse();
  },
  path: ({ ids }) => ids.map((i) => at(i).path(i)),
  treemap: ({ id, ...o }) => layouts.treemap(at(id), id, o),
  partition: ({ id, ...o }) => layouts.partition(at(id), id, o),
  bubbles: ({ id, ...o }) => layouts.bubbles(at(id), id, o),
  branches: ({ id, ...o }) => ({ tree: layouts.branches(at(id), id, o), kinds: queries.kinds(store, id, o).cats }),
  largest: ({ id, ...o }) => queries.largest(at(id), id, o),
  kinds: ({ id, ...o }) => queries.kinds(at(id), id, o),
  ages: ({ id, ...o }) => queries.ages(at(id), id, o),
  search: ({ id, ...o }) => queries.search(at(id), id, o),
  checkup: ({ id }) => checkup(at(id), id),
  study: ({ id }) => { const s = at(id); return { cats: queries.kinds(s, id).cats, buckets: queries.ages(s, id).buckets }; },
  shots: ({ id }) => queries.shots(at(id), id),
  empties: ({ id }) => queries.emptyFolders(at(id), id),
  async duplicates({ id, min }) {
    if (dupes) dupes.cancelled = true;
    const signal = dupes = { cancelled: false };
    let last = 0;
    const onProgress = (p) => { const t = Date.now(); if (t - last > 120) { last = t; send('dupes', p); } };
    const groups = await duplicates(at(id), id, { min, signal, onProgress });
    return { groups, cancelled: signal.cancelled };
  },
  stopDuplicates() { if (dupes) dupes.cancelled = true; },
  // What these weigh together, and taking them off the list. A path that the scan does not have counts for nothing.
  weigh({ paths }) { const s = need(); return [...s.frees(paths.map((p) => exact(s, p)).filter((i) => i !== null)).values()].reduce((a, v) => a + v, 0); },
  // What the disk gets back if these go. None of them is inside another.
  frees({ ids }) { const s = need(); return [...s.frees(ids.filter((i) => s.live(i))).values()].reduce((a, v) => a + v, 0); },
  removePaths({ paths }) { const s = need(); for (const i of paths.map((p) => exact(s, p))) if (i !== null) s.remove(i); s.aggregate(); return { root: totals(s) }; },
  remove({ ids }) { const s = need(), removed = ids.filter((i) => s.remove(i)).length; if (removed) s.aggregate(); return { removed, root: totals(s) }; },
  async exportCsv({ id, file, filesToo }) {
    const s = at(id), out = fs.createWriteStream(file);
    const failed = once(out, 'error').then(([e]) => { throw e; });
    failed.catch(() => {});
    out.write('\ufeffpath,type,size_bytes,allocated_bytes,files,folders,modified\r\n');
    const list = [id];
    s.walk(id, (i) => { if (filesToo || s.isDir(i)) list.push(i); });
    let chunk = '';
    for (const i of list) {
      const d = s.isDir(i);
      chunk += [csv(s.path(i)), d ? 'folder' : 'file', s.size[i], s.alloc[i], d ? s.files[i] : '', d ? s.dirs[i] : '', s.mtime[i] ? new Date(s.mtime[i] * 1000).toISOString() : ''].join(',') + '\r\n';
      if (chunk.length > 1 << 20) { if (!out.write(chunk)) await Promise.race([once(out, 'drain'), failed]); chunk = ''; }
    }
    out.end(chunk);
    await Promise.race([once(out, 'finish'), failed]);
    return list.length;
  },
};

export async function handle({ id, method, args }) {
  try { return { id, result: await methods[method](args ?? {}) }; } catch (e) { return { id, error: e.message }; }
}

process.parentPort?.once('message', (e) => {
  port = e.ports[0];
  port.on('message', async (m) => port.postMessage(await handle(m.data)));
  port.start(); watchDisks((d) => send('disks', d));
});
