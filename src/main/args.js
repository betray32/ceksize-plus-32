import fs from 'node:fs';
import path from 'node:path';

// The folder to open, from the command line. Explorer passes "%V"; for a drive that is "C:\", and the
// backslash escapes the closing quote, which then arrives as part of the argument.
export function folderFromArgs(argv, appPath, cwd = process.cwd()) {
  for (const raw of argv.slice(1)) {
    if (raw.startsWith('-')) continue;
    let p = raw.replace(/"+$/, '');
    if (/^[a-z]:$/i.test(p)) p += '\\';
    try {
      p = path.resolve(cwd, p); if (p === path.resolve(appPath)) continue;
      if (fs.statSync(p).isDirectory()) return p;
    } catch { /* not a path */ }
  }
  return null;
}

// The name of a menu entry in the output of reg.exe, whatever Windows calls the default value.
export const menuLabel = (text) => /REG_SZ\s+(.*?)\s*$/m.exec(text)?.[1] ?? '';
// Whether the output of reg.exe names this program. It writes letters with accents in the console's own code page, so those are not compared.
export const mentions = (text, exe) => { const plain = (s) => s.toLowerCase().replace(/[^\x20-\x7e]+/g, '?').replace(/\?+/g, '?'); return plain(text).includes(plain(exe)); };
