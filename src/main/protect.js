// Folders the app refuses to delete, whatever the user clicks. Their contents can still be deleted,
// except for the ones that belong to the operating system.
import fs from 'node:fs';
import path from 'node:path';
import { readMounts } from '../engine/mounts.js';
import { fold } from '../shared/names.js';
import { neededByCamera } from '../engine/cameras.js';

export function protectedReason(target, { platform = process.platform, home, env = process.env, mounts = platform === 'linux' ? readMounts().map((m) => m.path) : [], has = fs.existsSync } = {}) {
  const P = platform === 'win32' ? path.win32 : path.posix;
  if (!P.isAbsolute(target)) return 'relative';
  const norm = (p) => fold(P.resolve(p), platform);
  const t = norm(target);
  if (t === norm(P.parse(t).root)) return 'drive';
  // Where other disks appear: deleting one of these would empty the whole disk.
  if (platform === 'darwin' && /^\/volumes\/[^/]+$/.test(t)) return 'drive';
  if (mounts.some((m) => m === t || m.startsWith(t + '/'))) return 'drive';
  if (neededByCamera(P.resolve(target), platform, has)) return 'camera';
  const within = (dir) => t === norm(dir) || t.startsWith(norm(dir) + P.sep);
  const contains = (dir) => norm(dir).startsWith(t + P.sep);

  let system, exact;
  if (platform === 'win32') {
    const drive = env.SystemDrive ?? 'C:';
    system = [env.SystemRoot ?? drive + '\\Windows', drive + '\\Recovery', drive + '\\Boot', drive + '\\EFI'];
    exact = [env.ProgramFiles ?? drive + '\\Program Files', env['ProgramFiles(x86)'] ?? drive + '\\Program Files (x86)', env.ProgramData ?? drive + '\\ProgramData', drive + '\\Users'];
    if (['system volume information', '$recycle.bin'].includes(t.split('\\')[1])) return 'system';
    if (/^[a-z]:\\(pagefile|hiberfil|swapfile)\.sys$/.test(t)) return 'system';
  } else if (platform === 'darwin') {
    system = ['/System', '/bin', '/sbin', '/usr/bin', '/usr/lib', '/usr/sbin', '/usr/libexec', '/usr/share', '/private/etc', '/private/var/db', '/dev'];
    exact = ['/Applications', '/Library', '/Users', '/Volumes', '/private', '/private/var', '/usr', '/opt'];
  } else {
    system = ['/bin', '/boot', '/dev', '/etc', '/lib', '/lib64', '/proc', '/sbin', '/snap', '/sys', '/usr'];
    exact = ['/home', '/opt', '/root', '/run', '/var', '/mnt', '/media'];
  }
  if (system.some((d) => within(d) || contains(d))) return 'system';
  if (exact.some((d) => t === norm(d) || contains(d))) return 'system';
  if (home) {
    if (t === norm(home) || contains(home)) return 'home';
    const inHome = platform === 'win32' ? ['AppData', 'AppData\\Local', 'AppData\\Roaming'] : platform === 'darwin' ? ['Library', 'Library/Application Support'] : ['.config', '.local'];
    if (inHome.some((d) => t === norm(P.join(home, d)))) return 'home';
  }
  return null;
}

// Windows shell calls drop dots and spaces at the end of a name, so "report." would act on "report".
// Only a literal \\?\ path reaches such an item.
export const ambiguous = (p, platform = process.platform) => platform === 'win32' && p.split(/[\\/]/).some((s) => /[. ]$/.test(s));
export const literal = (p) => (p.startsWith('\\\\') ? '\\\\?\\UNC' + p.slice(1) : '\\\\?\\' + p);

// Where an item really is, when the way to it goes through a link or a drive letter made with subst.
// The last name is left alone: deleting a link does not touch what it points to.
export function realPlace(p, known = new Map()) {
  const dir = path.dirname(p); if (dir === p) { try { return fs.realpathSync.native(p); } catch { return p; } }
  if (!known.has(dir)) { let real = dir; try { real = fs.realpathSync.native(dir); } catch { /* as given */ } known.set(dir, real); }
  return path.join(known.get(dir), path.basename(p));
}
