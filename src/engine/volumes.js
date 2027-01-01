// Disks and other mounted places, for the start screen.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { readMounts, disks } from './mounts.js';
import { devices, filled } from './drives.js';

let label = () => '', kind = () => 0, letters = null;
if (process.platform === 'win32') {
  try {
    const k = createRequire(import.meta.url)('koffi').load('kernel32.dll');
    const f = k.func('int __stdcall GetVolumeInformationW(str16 root, _Out_ uint8_t *name, uint32_t len, void *a, void *b, void *c, void *d, uint32_t e)');
    const drives = k.func('uint32_t __stdcall GetLogicalDrives()'); letters = () => { const bits = drives(); return Array.from({ length: 24 }, (_, i) => i + 2).filter((i) => bits >>> i & 1).map((i) => String.fromCharCode(65 + i) + ':\\'); };
    const type = k.func('uint32_t __stdcall GetDriveTypeW(str16 root)'); kind = (root) => type(root);   // 2 removable, 3 fixed, 4 network, 5 disc
    label = (root) => { const b = Buffer.alloc(522); return f(root, b, 261, null, null, null, null, 0) ? b.toString('utf16le').split('\0')[0] : ''; };
  } catch { /* names are optional */ }
}

// Where the disks are, without touching any of them.
function places() {
  let roots;
  if (process.platform === 'win32') roots = letters?.() ?? Array.from({ length: 24 }, (_, i) => String.fromCharCode(67 + i) + ':\\');
  else if (process.platform === 'linux') roots = disks(readMounts());
  else {
    const dir = '/Volumes';
    let list = [];
    try { list = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(dir, d.name)); } catch { /* none */ }
    roots = ['/', ...list];
  }
  return roots;
}

// A disk that does not answer is left out, and asked only once until it does: each question keeps a thread waiting.
const asked = new Map(); let late = false;
function space(root, ms) {
  let q = asked.get(root);
  if (!q) { q = { slow: false }; q.answer = fs.promises.statfs(root).finally(() => { asked.delete(root); if (q.slow) late = true; }); q.answer.catch(() => {}); asked.set(root, q); }
  return Promise.race([q.answer, new Promise((_, no) => setTimeout(() => { q.slow = true; no(new Error('timeout')); }, ms))]);
}

export async function volumes() {
  const found = await Promise.all(places().map(async (root) => {
    try {
      const s = await space(root, 1500);
      const total = s.blocks * s.bsize;
      return total ? { path: root, name: process.platform === 'win32' ? label(root) : root === '/' ? '' : path.basename(root), ...(process.platform === 'win32' && { kind: kind(root) }), total, free: s.bavail * s.bsize } : null;
    } catch { return null; }
  }));
  const list = found.filter(Boolean), held = await devices(list.map((v) => v.path)).catch(() => new Map());
  for (const v of list) { const d = held.get(v.path); if (d) v.device = { id: d.id, name: d.name, camera: d.camera, reader: d.reader, apart: d.apart, slot: d.slot, image: d.image }; }
  return list;
}

// Tells when a disk appears or goes. Only the list of places is looked at, and whether there is a card in the readers, so sleeping disks are left alone.
export function watchDisks(tell, every = 2000) {
  // On Linux a disk may be plugged in without being mounted; that only shows here.
  const plugged = () => { try { return process.platform === 'linux' ? fs.readdirSync('/sys/class/block').filter((n) => !/^(loop|ram|zram)/.test(n)).join() : ''; } catch { return ''; } };
  const look = async () => { try { return (await filled(places())).join('\n') + '\0' + plugged(); } catch { return was; } };
  let was = '\0', known = null, busy = false; const fresh = new Map();   // a card just put in may not answer yet: how many times more to ask
  const first = Promise.all([look(), volumes()]).then(([w, l]) => { was = w; known ??= l; });
  const timer = setInterval(async () => {
    if (busy) return; busy = true;
    try {
      await first; const is = await look(); if (is === was && !late) return;
      if (is !== was) { const before = was.split('\0')[0].split('\n'); for (const p of is.split('\0')[0].split('\n')) if (p && !before.includes(p)) fresh.set(p, 15); }
      const others = is.split('\0')[1] !== was.split('\0')[1]; was = is; late = false; const list = await volumes(), there = is.split('\0')[0].split('\n'), has = (l, v) => l.some((x) => x.path === v.path);
      for (const [p, n] of fresh) if (!n || !there.includes(p) || has(list, { path: p })) fresh.delete(p); else { fresh.set(p, n - 1); late = true; }
      const added = list.filter((v) => !has(known, v)), removed = known.filter((v) => !there.includes(v.path));
      known = [...list, ...known.filter((v) => there.includes(v.path) && !has(list, v))];   // one that is only slow has not gone
      if (added.length || removed.length || others) tell({ list: known, added, removed });
    } finally { busy = false; }
  }, every);
  timer.unref(); return () => clearInterval(timer);
}
