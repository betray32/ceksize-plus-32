// Finding a folder by what the person writes: a whole path, the beginning of one, or only a name.
// What is in the scan comes from the scan. The disk is asked only for what the scan does not have.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { F_LINK } from './store.js';
import { describe } from './queries.js';
import { fold, looksPath } from '../shared/names.js';

const same = (a, b, platform) => fold(a, platform) === fold(b, platform);
// A disk that went away, or a network folder, may never answer.
const soon = (promise, ms) => Promise.race([promise.catch(() => null), new Promise((r) => setTimeout(r, ms, null))]);

// The path that was meant: with or without quotes, from the folder on screen if it does not say where it starts.
// `slash`: it ends after a folder, so what comes next is inside. `bare`: only a name, which may be anywhere. Null if there is nothing.
export function typed(text, { from, platform = process.platform, home = os.homedir(), env = process.env } = {}) {
  const win = platform === 'win32', P = win ? path.win32 : path.posix;
  let s = text.trim().replace(/^(['"])(.*)\1$/, '$2').trim(); if (win) s = s.replaceAll('"', ''); if (!s) return null;   // an apostrophe may be part of a name
  if (win) s = s.replace(/^\\\\\?\\(?=[a-z]:)/i, '').replace(/%([^%\\/]+)%/g, (all, k) => env[k] ?? env[Object.keys(env).find((x) => x.toLowerCase() === k.toLowerCase())] ?? all).replaceAll('/', '\\');
  s = s.replace(/^~(?=$|[\\/])/, () => home);
  const bare = !looksPath(s, platform) && s !== '.' && s !== '..';
  if (win) s = s.replace(/^([a-z]:)(?!\\)/i, '$1\\');   // D: alone would be the last folder used there
  return { path: P.resolve(from, s).replace(/^[a-z]:/, (d) => d.toUpperCase()), slash: s.endsWith(P.sep), bare, name: s };
}

// True if p is that folder or is inside it.
export function under(dir, p, platform = process.platform) {
  const sep = platform === 'win32' ? '\\' : '/', d = fold(dir, platform), q = fold(p, platform); return q === d || q.startsWith(d.endsWith(sep) ? d : d + sep);
}

// The closest folder to a path that the scan knows, and the names still missing. `item`: what has the first of them, if it is there and is no folder.
export function follow(s, p, platform = process.platform) {
  const root = s.path(0); if (!under(root, p, platform)) return null;
  const left = p.slice(root.length).split(s.sep).filter(Boolean); let id = 0;
  while (left.length) {
    // On a disk that tells capitals apart there may be two: the one written the same way goes first.
    const kids = s.children(id).filter((c) => same(s.name(c), left[0], platform)), next = kids.find((c) => s.name(c) === left[0]) ?? kids[0];
    if (next === undefined) break; if (!s.isDir(next)) return { id, left, item: next }; id = next; left.shift();
  }
  return { id, left };
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const rank = (name, part) => (name === part ? 0 : name.startsWith(part) ? 1 : name.includes(part) ? 2 : 3);

// Folders that what is written so far could be, the likeliest first. Those of the scan have an id.
// Nothing in `omit`, the folders of the vault, is ever named.
export async function suggest(s, { text, focus = 0, omit = [], limit = 50, platform = process.platform }) {
  const q = typed(text, { from: s.path(focus), platform }), none = { rows: [], more: 0 }; if (!q) return none;
  const kept = (p) => omit.some((o) => under(o, p, platform)), known = (i) => ({ ...describe(s, i), path: s.path(i) });
  let found = [];
  if (q.bare) {
    const part = fold(q.name, platform), all = [];
    s.walk(0, (i) => { if (!s.isDir(i)) return; const r = rank(fold(s.name(i), platform), part); if (r < 3) all.push([r, i, s.parent[i] === focus]); });
    all.sort((a, b) => a[0] - b[0] || b[2] - a[2] || s.alloc[b[1]] - s.alloc[a[1]] || a[1] - b[1]);
    return { rows: all.slice(0, limit).map(([, i]) => known(i)), more: Math.max(0, all.length - limit) };
  }
  const P = platform === 'win32' ? path.win32 : path.posix, dir = q.slash ? q.path : P.dirname(q.path), part = q.slash ? '' : fold(P.basename(q.path), platform), f = follow(s, dir, platform);
  if (f && !f.left.length) found = s.children(f.id).filter((i) => s.isDir(i)).map((i) => ({ name: s.name(i), i }));
  // Half of the name of a server is the name of another one: nothing on the network is looked for while it is written.
  else if (!dir.startsWith('\\\\') && !kept(dir)) found = ((await soon(fs.promises.readdir(dir, { withFileTypes: true }), 1500)) ?? []).filter((d) => d.isDirectory() && !kept(P.join(dir, d.name))).map((d) => ({ name: d.name, path: P.join(dir, d.name) }));
  found = found.map((d) => ({ ...d, r: rank(fold(d.name, platform), part) })).filter((d) => d.r < 3).sort((a, b) => a.r - b.r || collator.compare(a.name, b.name));
  return { rows: found.slice(0, limit).map((d) => (d.i !== undefined ? known(d.i) : { name: d.name, path: d.path })), more: Math.max(0, found.length - limit) };
}

// Where that is. One of these:
//   { id, item }        in the scan; `item` is the file in it, if it was one
//   { fresh, top }      on the disk, in a folder of the scan, which does not have it: `top` is what has to be read
//   { other }           a folder that the scan does not reach
//   { missing, near }   not there, or in the vault, which looks the same. `near` is the closest folder: { path, id }, without id outside the scan
export async function reach(s, { text, focus = 0, omit = [], go = false, platform = process.platform }, again = null) {
  const q = again ?? typed(text, { from: s.path(focus), platform }); if (!q) return null;
  const P = platform === 'win32' ? path.win32 : path.posix, p = q.path, f = follow(s, p, platform), kept = (x) => omit.some((o) => under(o, x, platform));
  const stat = (x) => soon(fs.promises.stat(x), 6000), real = async (x) => (await soon(fs.promises.realpath(x), 6000)) ?? x;
  const lost = async () => {
    if (f) return { missing: q.first ?? p, near: { id: f.id, path: s.path(f.id) } };
    for (let d = P.dirname(p), last = p; d !== last; last = d, d = P.dirname(d)) if (!d.startsWith('\\\\') && !kept(d) && (await stat(d))?.isDirectory()) return { missing: q.first ?? p, near: { path: d } };
    return { missing: q.first ?? p };
  };
  if (kept(p)) return lost();
  if (f && !f.left.length) return { id: f.id };
  const link = f && f.item !== undefined && s.flags[f.item] & F_LINK;
  if (f && f.item !== undefined && f.left.length === 1 && !link) return { id: f.id, item: f.item };
  if (!f && !go && p.startsWith('\\\\')) return { other: p };   // still being written: see suggest
  const at = await stat(p); if (!at) return lost();
  const true_ = await real(p); if (kept(true_)) return lost();   // a link, or a short name, that leads to the vault
  const dir = at.isDirectory() ? p : P.dirname(p);
  if (!f) return { other: dir };
  const names = (await soon(fs.promises.readdir(s.path(f.id)), 6000)) ?? [], name = names.find((n) => n === f.left[0]) ?? names.find((n) => same(n, f.left[0], platform));
  // By a link or a short name. The scan has it under the real one, or nowhere.
  if (link || !name) return !again && !same(true_, p, platform) ? reach(s, { text, focus, omit, go, platform }, { path: true_, first: p }) : { other: dir };
  if (f.left.length === 1 && !at.isDirectory()) return { id: f.id };   // a new file: its folder is as close as it gets
  const top = P.join(s.path(f.id), name), [a, b] = await Promise.all([stat(top), stat(s.path(0))]);
  return !a?.isDirectory() || (b && a.dev !== b.dev) ? { other: dir } : { fresh: P.join(top, ...f.left.slice(1)), top };   // another disk is another scan
}
