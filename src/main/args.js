import fs from 'node:fs';
import path from 'node:path';

// The folder to open, from the command line. Explorer passes "%V"; for a drive that is "C:\", and the
// backslash escapes the closing quote, which then arrives as part of the argument.
export function folderFromArgs(argv, appPath) {
  for (const raw of argv.slice(1)) {
    if (raw.startsWith('-')) continue;
    let p = raw.replace(/"+$/, '');
    if (/^[a-z]:$/i.test(p)) p += '\\';
    try {
      if (!path.isAbsolute(p) || path.resolve(p) === path.resolve(appPath)) continue;
      if (fs.statSync(p).isDirectory()) return path.resolve(p);
    } catch { /* not a path */ }
  }
  return null;
}
