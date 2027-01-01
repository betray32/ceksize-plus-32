// One job: list a directory together with every entry's size, as fast as the OS allows.
//
//   Windows  GetFileInformationByHandleEx(FileIdExtdDirectoryInfo): 256 KB of entries per call,
//            each carrying logical size, allocated size, date and file id. No per-file stat.
//   macOS    getattrlistbulk(2), the same idea.
//   other    readdir + lstat. Also the fallback if a native lister cannot be loaded or
//            disagrees with Node about a known directory.
//
// A lister is (path, sink) => 0 when fine, 1 when the directory could not be read.
// sink(name, kind, size, alloc, mtimeSeconds, hidden, lo, hi), kind: 0 file, 1 directory, 2 link (never followed).
// lo and hi are the two halves of what identifies a file that may have more names (hard links). Both are 0 if it cannot.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
export const FILE = 0, DIR = 1, LINK = 2;
// The number of a file is only unique in its volume.
const inVolume = (hi, dev) => (hi ^ Math.imul(dev, 0x9e3779b1)) >>> 0;

export function fsLister(dir, sink) {
  let list;
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return 1; }
  for (const d of list) {
    try {
      const s = fs.lstatSync(path.join(dir, d.name));
      const kind = s.isSymbolicLink() ? LINK : s.isDirectory() ? DIR : FILE;
      const plain = s.isFile();
      const more = plain && s.nlink > 1 && process.platform !== 'win32';   // there the number does not fit in what Node gives
      sink(d.name, kind, plain ? s.size : 0, plain ? (s.blocks ?? 0) * 512 : 0, Math.max(0, Math.floor(s.mtimeMs / 1000)), false, more ? s.ino >>> 0 : 0, more ? inVolume(Math.floor(s.ino / 4294967296), s.dev) : 0);
    } catch { /* vanished between listing and stat */ }
  }
  return 0;
}

// \\?\ lifts the 260 character limit and stops Windows from "fixing" names such as "con" or "a.".
export function longPath(p) {
  if (p.startsWith('\\\\?\\')) return p;
  if (p.startsWith('\\\\')) return '\\\\?\\UNC\\' + p.slice(2);
  return '\\\\?\\' + p;
}

function windowsLister() {
  const koffi = require('koffi');
  const k = koffi.load('kernel32.dll');
  const CreateFileW = k.func('intptr_t __stdcall CreateFileW(str16 name, uint32_t access, uint32_t share, void *sec, uint32_t disp, uint32_t flags, void *tmpl)');
  const CloseHandle = k.func('int __stdcall CloseHandle(intptr_t h)');
  const Query = k.func('int __stdcall GetFileInformationByHandleEx(intptr_t h, int cls, _Out_ uint8_t *buf, uint32_t size)');
  const GetLastError = k.func('uint32_t __stdcall GetLastError()');
  const Volume = k.func('int __stdcall GetVolumeInformationByHandleW(intptr_t h, void *name, uint32_t n, void *serial, void *len, _Out_ uint32_t *flags, void *fs, uint32_t m)');

  const SIZE = 256 * 1024;
  const ab = new ArrayBuffer(SIZE);
  const bytes = new Uint8Array(ab), u16 = new Uint16Array(ab), u32 = new Uint32Array(ab);
  const HARD_LINKS = 0x400000, flags = [0];
  // Without ids (14) for the disks that have no hard links, whose ids may mean nothing, or that do not give them.
  // Of the two questions that give ids, this one (19) does not make Windows work out the old short names, which takes a fifth more time.
  let info = 0, at = 0, tag = 0;   // where the name starts, and where the kind of a reparse point is
  const choose = (ids) => { info = ids ? 19 : 14; at = ids ? 88 : 68; tag = ids ? 17 : 16; };
  const REPARSE = 0x400, DIRECTORY = 0x10, NAME_SURROGATE = 0x20000000;
  const HI = 4294967296, EPOCH = 11644473600;

  return function (dir, sink) {
    const h = CreateFileW(longPath(dir), 1, 7, null, 3, 0x02000000, null);
    if (Number(h) === -1) return 1;
    let status = 0, first = true;
    if (!info) choose(Volume(h, null, 0, null, null, flags, null, 0) && flags[0] & HARD_LINKS);
    try {
      for (;;) {
        if (!Query(h, info, bytes, SIZE)) {
          const e = first ? GetLastError() : 0;
          if (info === 19 && (e === 87 || e === 50 || e === 1)) { choose(false); continue; }   // it does not know that question
          if (first && e !== 18 && e !== 2) status = 1;   // 18: no more files
          break;
        }
        first = false;
        for (let off = 0; ;) {
          const w = off >> 2;
          const attrs = u32[w + 14], len = u32[w + 15] >> 1, n = (off + at) >> 1;
          const dot = u16[n] === 46 && (len === 1 || (len === 2 && u16[n + 1] === 46));
          if (!dot) {
            // For reparse points the tag is in EaSize, or in its own place next to it. Junctions and symlinks are "name surrogates";
            // cloud placeholders and compressed files are not, and count as normal entries.
            const link = (attrs & REPARSE) && (u32[w + tag] & NAME_SURROGATE);
            const kind = link ? LINK : (attrs & DIRECTORY) ? DIR : FILE;
            const mtime = Math.max(0, Math.floor((u32[w + 7] * HI + u32[w + 6]) / 1e7 - EPOCH));
            const name = String.fromCharCode.apply(null, u16.subarray(n, n + len));
            if (kind === FILE) sink(name, FILE, u32[w + 11] * HI + u32[w + 10], u32[w + 13] * HI + u32[w + 12], mtime, false, info === 19 ? u32[w + 18] : 0, info === 19 ? u32[w + 19] : 0);
            else sink(name, kind, 0, 0, mtime, (attrs & 6) === 6);   // hidden and system, as the vault leaves a folder
          }
          const next = u32[w];
          if (!next) break;
          off += next;
        }
      }
    } finally { CloseHandle(h); }
    return status;
  };
}

function macLister() {
  const koffi = require('koffi');
  const lib = koffi.load('/usr/lib/libSystem.B.dylib');
  const open = lib.func('int open(const char *path, int flags, ...)');
  const close = lib.func('int close(int fd)');
  const bulk = lib.func('int getattrlistbulk(int fd, void *attrs, _Out_ uint8_t *buf, size_t size, uint64_t options)');

  const NAME = 0x1, DEV = 0x2, TYPE = 0x8, MTIME = 0x400, FILEID = 0x2000000, NAMES = 0x1, ERROR = 0x20000000, RETURNED = 0x80000000;
  const TOTAL = 0x2, ALLOC = 0x4;
  const want = Buffer.alloc(24);
  want.writeUInt16LE(5, 0);
  want.writeUInt32LE((RETURNED | NAME | DEV | TYPE | MTIME | FILEID | ERROR) >>> 0, 4);
  want.writeUInt32LE(NAMES | TOTAL | ALLOC, 16);
  const SIZE = 256 * 1024;
  const buf = Buffer.alloc(SIZE);
  const O_DIRECTORY = 0x100000, O_CLOEXEC = 0x1000000;

  return function (dir, sink) {
    const fd = open(dir, O_DIRECTORY | O_CLOEXEC);
    if (fd < 0) return 1;
    try {
      for (;;) {
        const n = bulk(fd, want, buf, SIZE, 0);
        if (n < 0) return 1;
        if (n === 0) return 0;
        let off = 0;
        for (let i = 0; i < n; i++) {
          const len = buf.readUInt32LE(off);
          const common = buf.readUInt32LE(off + 4), file = buf.readUInt32LE(off + 16);
          let p = off + 24, name = '', type = 0, mtime = 0, size = 0, alloc = 0, failed = false, dev = 0, lo = 0, hi = 0, names = 1;
          if (common & ERROR) { failed = buf.readUInt32LE(p) !== 0; p += 4; }
          if (common & NAME) {
            const at = p + buf.readInt32LE(p), l = buf.readUInt32LE(p + 4);
            name = buf.toString('utf8', at, at + l - 1);
            p += 8;
          }
          if (common & DEV) { dev = buf.readInt32LE(p); p += 4; }
          if (common & TYPE) { type = buf.readUInt32LE(p); p += 4; }
          if (common & MTIME) { mtime = Math.max(0, Number(buf.readBigInt64LE(p))); p += 16; }
          if (common & FILEID) { lo = buf.readUInt32LE(p); hi = buf.readUInt32LE(p + 4); p += 8; }
          if (file & NAMES) { names = buf.readUInt32LE(p); p += 4; }
          if (file & TOTAL) { size = Number(buf.readBigInt64LE(p)); p += 8; }
          if (file & ALLOC) { alloc = Number(buf.readBigInt64LE(p)); p += 8; }
          if (name && !failed) {
            const kind = type === 2 ? DIR : type === 5 ? LINK : FILE;
            sink(name, kind, kind === FILE ? size : 0, kind === FILE ? alloc : 0, mtime, false, kind === FILE && names > 1 ? lo : 0, kind === FILE && names > 1 ? inVolume(hi, dev) : 0);
          }
          off += len;
        }
      }
    } finally { close(fd); }
  };
}

// Compare against Node on a directory that is certain to exist: this one.
export function agrees(lister, dir = import.meta.dirname) {
  const read = (l) => { const m = new Map(); if (l(dir, (n, k, s) => m.set(n, k + ':' + s))) return null; return m; };
  const a = read(lister), b = read(fsLister);
  return !!a && !!b && a.size === b.size && [...b].every(([n, v]) => a.get(n) === v);
}

let chosen;
export function getLister() {
  if (chosen) return chosen;
  chosen = { list: fsLister, native: false };
  const make = { win32: windowsLister, darwin: macLister }[process.platform];
  if (make && !process.env.CEKSIZE_PORTABLE) {   // set it to compare against the portable lister
    try {
      const list = make();
      // Inside app.asar the check directory is virtual; use the folder holding the executable instead.
      const dir = import.meta.dirname.includes('app.asar') ? path.dirname(process.execPath) : import.meta.dirname;
      if (agrees(list, dir)) chosen = { list, native: true };
    } catch { /* stay on the portable lister */ }
  }
  return chosen;
}
