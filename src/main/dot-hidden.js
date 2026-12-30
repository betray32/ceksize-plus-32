// Linux has no hidden attribute. File managers leave out the names listed in a file called .hidden, one per
// line, in the folder that holds them. Nothing is renamed, so other programs keep finding the folder.
import fs from 'node:fs';
import path from 'node:path';

// Read as bytes: a name written by someone else in another encoding must come back as it was.
const raw = (s) => Buffer.from(s, 'utf8').toString('latin1');
const fileFor = (p) => path.join(path.dirname(p), '.hidden');
const read = (file) => { try { return fs.readFileSync(file, 'latin1'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };

// Lists the folder, or takes it off, and says whether it was listed before. The file goes when nothing is left in it.
export function list(p, on) {
  if (!fs.lstatSync(p).isDirectory()) throw new Error('unreachable');
  return write(p, on);
}
function write(p, on) {
  const name = raw(path.basename(p)), file = fileFor(p), text = read(file); if (name.includes('\n')) throw new Error('name');
  const lines = (text ?? '').split('\n'), was = lines.includes(name);
  if (was === on) return was;
  if (on) fs.writeFileSync(file, (text && !text.endsWith('\n') ? text + '\n' : text ?? '') + name + '\n', 'latin1');
  else { const rest = lines.filter((l) => l !== name).join('\n'); if (rest.trim()) fs.writeFileSync(file, rest, 'latin1'); else fs.rmSync(file); }
  return was;
}
// The folder is no longer there: without this, a new one with its name would be hidden.
export const tidy = (p, state) => { if (!state?.before) try { write(p, false); } catch { /* its disk is away, or it may not be written */ } };
