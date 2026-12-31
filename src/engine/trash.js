// The trash of each disk: where it is, what it holds, where each thing came from and when it was thrown away.
// The engine reads it with list(); the main process acts on it with restore() and erase().
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { scan } from './scanner.js';
import { kinds } from './queries.js';
import { CATEGORIES } from '../shared/categories.js';

// Windows names the trash of each person after their account.
let sid;
function account() {
  if (sid === undefined) { try { sid = /S-1-[\d-]+/.exec(execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'whoami.exe'), ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8', windowsHide: true, timeout: 5000 }))?.[0] ?? null; } catch { sid = null; } }
  return sid;
}

// Every place where the trash of this person may be: the disk, the folder with the things, and for Linux the one with their notes.
export function bins(roots, { platform = process.platform, home = os.homedir(), id = platform === 'win32' ? account() : process.getuid?.(), data = process.env.XDG_DATA_HOME } = {}) {
  if (platform === 'win32') return id ? roots.map((r) => ({ disk: r, at: path.win32.join(r, '$Recycle.Bin', id) })) : [];
  const P = path.posix, others = roots.filter((r) => r !== '/');
  if (platform === 'darwin') return [{ disk: '/', at: P.join(home, '.Trash') }, ...others.map((r) => ({ disk: r, at: P.join(r, '.Trashes', String(id)) }))];
  const one = (disk, dir, top) => ({ disk, at: P.join(dir, 'files'), notes: P.join(dir, 'info'), top });
  return [one('/', P.join(data && P.isAbsolute(data) ? data : P.join(home, '.local/share'), 'Trash'), '/'), ...others.flatMap((r) => [one(r, P.join(r, '.Trash', String(id)), r), one(r, P.join(r, '.Trash-' + id), r)])];
}

// The note that Windows keeps for each thing: version, size, date and the path it had.
export function readNote(b) {
  if (b.length < 28) return null; const version = b.readBigInt64LE(0); if (version !== 1n && version !== 2n) return null;
  const from = version === 1n ? b.toString('utf16le', 24, Math.min(b.length, 24 + 520)) : b.toString('utf16le', 28, Math.min(b.length, 28 + b.readUInt32LE(24) * 2));
  return { from: from.split('\0')[0] || null, when: Math.max(0, Number(b.readBigInt64LE(16) / 10000000n) - 11644473600) };
}
export function readInfo(text, top) {
  const from = /^Path=(.*)$/m.exec(text)?.[1], when = Date.parse(/^DeletionDate=(.*)$/m.exec(text)?.[1]?.trim()); let p = null;
  try { p = from ? path.posix.resolve(top, decodeURIComponent(from.trim())) : null; } catch { /* not written as it should */ }
  return { from: p, when: when > 0 ? when / 1000 : 0 };
}
const WIN = process.platform === 'win32', noted = (name) => /^\$R/i.test(name);
const noteOf = (bin, name) => (WIN ? (noted(name) ? path.join(bin.at, '$I' + name.slice(2)) : null) : bin.notes ? path.join(bin.notes, name + '.trashinfo') : null);
// Programs also leave things there without a note: Git for Windows moves what it erases while it is in use. Explorer does not show them, but they weigh.
const isThing = (name) => (WIN ? !/^(\$I.*|desktop\.ini)$/i.test(name) : name !== '.DS_Store' && name !== '.localized');
// They have letters that no font can draw, in place of the plain ones.
const readable = (name) => name.replace(/[\uf700-\uf77f]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xf700)).replace(/[\0-\x1f\x7f]/g, '');
async function about(bin, name) {
  const at = noteOf(bin, name); if (!at) return { from: null, when: 0 };
  try { return (process.platform === 'win32' ? readNote(await fs.promises.readFile(at)) : readInfo(await fs.promises.readFile(at, 'utf8'), bin.top)) ?? { from: null, when: 0 }; } catch { return { from: null, when: 0 }; }
}

export async function list(roots, places = bins(roots)) {
  const items = [], denied = [], errors = { EACCES: 1, EPERM: 1 };
  await Promise.all(places.map(async (bin) => {
    try { if (!(await fs.promises.readdir(bin.at)).some(isThing)) return; } catch (e) { if (errors[e.code]) denied.push(bin.disk); return; }
    let s; try { ({ store: s } = await scan(bin.at, { threads: 2 }).done); } catch { return; }   // a disk that left meanwhile does not hide the others
    const things = s.children(0).filter((i) => isThing(s.name(i))), notes = [];
    for (let k = 0; k < things.length; k += 64) notes.push(...await Promise.all(things.slice(k, k + 64).map((i) => about(bin, s.name(i)))));
    for (const [k, i] of things.entries()) {
      const name = s.name(i), note = notes[k]; if (process.platform === 'win32' && !note.from && !s.alloc[i]) continue;   // what is left of one already emptied
      const dir = s.isDir(i), cats = dir ? kinds(s, i).cats.map((c) => c.value) : CATEGORIES.map((_, c) => (c === s.cat[i] ? s.alloc[i] : 0));
      items.push({ path: path.join(bin.at, name), disk: bin.disk, name: note.from ? path.basename(note.from) : WIN ? readable(name) : name, stray: WIN && !noted(name), from: note.from, when: note.when, dir, files: dir ? s.files[i] : 1, size: s.size[i], alloc: s.alloc[i], cat: s.cat[i], cats });
    }
  }));
  return { items: items.sort((a, b) => b.alloc - a.alloc || a.path.localeCompare(b.path)), denied };
}

// The trash that holds a path directly, or an error: nothing else may be touched from here.
function owner(p, places) {
  const full = path.resolve(p), bin = places.find((b) => path.dirname(full) === path.resolve(b.at)), name = path.basename(full);
  if (!bin || full !== p || !isThing(name)) throw new Error('not in the trash'); return { bin, name };
}
// Emptied or put back by the system since the list was read.
const here = async (p) => { if (!(await there(p))) throw new Error('gone'); };
const there = (p) => fs.promises.lstat(p).then(() => true, () => false);

// Back to where it was. If something else took its place, it gets another name. Resolves with the path it has now.
export async function restore(p, from, places) {
  const { bin, name } = owner(p, places); await here(p); const note = await about(bin, name);
  if (!note.from || note.from !== from) throw new Error('no place');
  const root = process.platform === 'win32' ? path.parse(path.resolve(bin.disk)).root.toLowerCase() : null; if (root && path.parse(note.from).root.toLowerCase() !== root) throw new Error('no place');
  const dir = path.dirname(note.from), { name: stem, ext } = path.parse(note.from), isDir = (await fs.promises.lstat(p)).isDirectory();
  await fs.promises.mkdir(dir, { recursive: true });
  let to = note.from; for (let n = 2; await there(to); n++) to = path.join(dir, isDir ? `${stem}${ext} (${n})` : `${stem} (${n})${ext}`);
  await fs.promises.rename(p, to); await fs.promises.rm(noteOf(bin, name), { force: true }); return to;
}
export async function erase(p, from, places) {
  const { bin, name } = owner(p, places), at = noteOf(bin, name); await here(p); if ((await about(bin, name)).from !== from) throw new Error('changed');
  await fs.promises.rm(p, { recursive: true, maxRetries: 2 }); if (at) await fs.promises.rm(at, { force: true });
}
