// Looks through a disk for folders hidden the way the vault hides them, for when its list was lost.
//   Windows: folders with both the hidden and the system attribute. Outside the system's own folders hardly anything else has both.
//   macOS:   folders with the hidden flag.
//   Linux:   folders listed in a .hidden file next to them.
// What is inside a hidden folder is not looked at. Started as a program of its own, one for each disk.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { getLister, DIR } from './listers.js';

const WINDOWS = new Set(['windows', 'windows.old', 'program files', 'program files (x86)', 'programdata', 'recovery', 'config.msi', 'msocache', 'boot', 'efi', 'perflogs', 'windowsapps', 'wpsystem', 'wudownloadcache', 'msdownld.tmp']);
const LINUX = new Set(['bin', 'boot', 'dev', 'etc', 'lib', 'lib32', 'lib64', 'proc', 'run', 'sbin', 'snap', 'sys', 'usr', 'var', 'lost+found']);
const systemName = (n) => n.startsWith('$') || n === 'system volume information' || /^found\.\d+$/.test(n);

// tell({ dirs, found }) is called now and then. `skip` holds folders that belong to another disk.
export async function findHidden(root, { platform = process.platform, skip = new Set(), tell = () => {} } = {}) {
  if (platform === 'darwin') return onMac(root, tell);
  const found = [], isDrive = path.dirname(root) === root, todo = [[root, 0]]; let dirs = 0, last = Date.now();
  const list = platform === 'win32' ? getLister().list : null;
  while (todo.length) {
    const [dir, depth] = todo.pop(); dirs++;
    if (list) list(dir, (name, kind, _s, _a, _t, both) => {
      const n = name.toLowerCase();
      if (kind !== DIR || systemName(n) || (isDrive && depth === 0 && WINDOWS.has(n)) || (n === 'appdata' && depth === 2)) return;
      const full = path.join(dir, name); if (both) found.push(full); else todo.push([full, depth + 1]);
    });
    else {
      let names; try { names = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
      let hidden = new Set(); if (names.some((d) => d.name === '.hidden' && d.isFile())) try { hidden = new Set(fs.readFileSync(path.join(dir, '.hidden'), 'utf8').split('\n')); } catch { /* not ours to read */ }
      for (const d of names) {
        const full = path.join(dir, d.name); if (!d.isDirectory() || skip.has(full) || (dir === '/' && LINUX.has(d.name))) continue;
        if (hidden.has(d.name)) found.push(full); else if (!d.name.startsWith('.')) todo.push([full, depth + 1]);
      }
    }
    if (Date.now() - last > 120) { last = Date.now(); tell({ dirs, found: found.slice() }); await new Promise((r) => setImmediate(r)); }
  }
  tell({ dirs, found }); return found;
}
function onMac(root, tell) {
  // Nothing a person keeps is outside /Users on the startup disk. Each Library there is hidden by the system.
  // The shell waits next to find and ends it when this process does: when stopped, it gets no chance to do so itself.
  const watch = 'exec 3<&0; /usr/bin/find "$@" 3<&- & p=$!; (cat <&3; kill $p) >/dev/null 2>&1 & exec 3<&-; wait $p';
  return new Promise((done) => execFile('/bin/sh', ['-c', watch, 'find', '-x', root === '/' ? '/Users' : root, '-mindepth', '1', '-type', 'd', '-flags', '+hidden', '-prune', '-print0'], { maxBuffer: 64 << 20 }, (_, out) => {
    const found = out.split('\0').filter((p) => p && !/^\/Users\/[^/]+\/Library$/.test(p) && !path.basename(p).startsWith('.')); tell({ dirs: 0, found }); done(found);   // it also reports folders it may not read as an error
  }));
}

if (process.parentPort) process.parentPort.once('message', async ({ data }) => {
  const send = (m) => process.parentPort.postMessage(m);
  try { await findHidden(data.root, { skip: new Set(data.skip), tell: send }); send({ done: true }); } catch (e) { send({ done: true, error: e.message }); }
});
