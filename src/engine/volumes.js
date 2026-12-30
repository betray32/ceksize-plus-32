// Disks and other mounted places, for the start screen.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { readMounts, disks } from './mounts.js';

const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(no, ms, new Error('timeout')))]);

let label = () => '';
if (process.platform === 'win32') {
  try {
    const k = createRequire(import.meta.url)('koffi').load('kernel32.dll');
    const f = k.func('int __stdcall GetVolumeInformationW(str16 root, _Out_ uint8_t *name, uint32_t len, void *a, void *b, void *c, void *d, uint32_t e)');
    label = (root) => { const b = Buffer.alloc(522); return f(root, b, 261, null, null, null, null, 0) ? b.toString('utf16le').split('\0')[0] : ''; };
  } catch { /* names are optional */ }
}

export async function volumes() {
  let roots;
  if (process.platform === 'win32') roots = Array.from({ length: 24 }, (_, i) => String.fromCharCode(67 + i) + ':\\');
  else if (process.platform === 'linux') roots = disks(readMounts());
  else {
    const dir = '/Volumes';
    let list = [];
    try { list = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(dir, d.name)); } catch { /* none */ }
    roots = ['/', ...list];
  }
  const found = await Promise.all(roots.map(async (root) => {
    try {
      const s = await soon(fs.promises.statfs(root), 1500);
      const total = s.blocks * s.bsize;
      return total ? { path: root, name: process.platform === 'win32' ? label(root) : root === '/' ? '' : path.basename(root), total, free: s.bavail * s.bsize } : null;
    } catch { return null; }
  }));
  return found.filter(Boolean);
}
