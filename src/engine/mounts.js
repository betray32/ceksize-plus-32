// What Linux has mounted, read from /proc/self/mounts.
import fs from 'node:fs';

const unescape = (s) => s.replace(/\\([0-7]{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)));
const NETWORK = new Set(['nfs', 'nfs4', 'cifs', 'smb3', 'fuse.sshfs', '9p']);
const INTERNAL = /^\/(boot|snap|proc|sys|dev|etc|usr|tmp|run(?!\/media\/)|var\/(snap|lib))(\/|$)/;

export const parseMounts = (text) => text.split('\n').filter(Boolean).map((line) => { const [source, path, type] = line.split(' '); return { source: unescape(source), path: unescape(path), type }; });
export function readMounts() { try { return parseMounts(fs.readFileSync('/proc/self/mounts', 'utf8')); } catch { return []; } }

// The disks a person would recognise: the system, a separate /home, USB drives and network folders. Not the
// images that snaps mount, nor the same disk a second time.
export function disks(mounts) {
  const seen = new Set(mounts.filter((m) => m.path === '/').map((m) => m.source)), out = ['/'];
  for (const m of mounts) {
    if (!(m.source.startsWith('/dev/') && !m.source.startsWith('/dev/loop')) && !NETWORK.has(m.type)) continue;
    if (m.path === '/' || INTERNAL.test(m.path) || seen.has(m.source)) continue;
    seen.add(m.source); out.push(m.path);
  }
  return out;
}

// Scanning "/" stays on that disk; every other one is listed by itself. Parts of the same disk are still read:
// on Btrfs, /home is usually one.
export function elsewhere(mounts) {
  const root = mounts.findLast((m) => m.path === '/')?.source;
  return mounts.filter((m) => m.path !== '/' && m.source !== root).map((m) => m.path);
}

// What to call the disk where a folder is: the name of a USB drive, or where another disk is mounted. One that is
// not connected now is still told by its usual place. Null for the disk of the system.
export function diskName(p, mounts) {
  const inside = (d) => p === d || p.startsWith(d + '/'), usual = p.match(/^(?:\/run)?\/media\/[^/]+\/([^/]+)|^\/mnt\/([^/]+)/);
  const at = disks(mounts).filter((d) => d !== '/' && inside(d)).sort((a, b) => b.length - a.length)[0];
  return at && !/^(\/run)?\/media\/|^\/mnt\//.test(at) ? at : usual ? usual[1] ?? usual[2] : null;
}
