// node scripts/demo-tree.js <new folder>   Creates invented content for screenshots and manual testing.
import fs from 'node:fs';
import path from 'node:path';
const root = process.argv[2];
if (!root || fs.existsSync(root)) { console.error('Give a folder that does not exist yet.'); process.exit(1); }
let seed = 7; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const spec = {
  'Films/Holidays': ['mp4', 9, 900], 'Films/Short films': ['mkv', 6, 1300], 'Films/Drone': ['mov', 14, 420],
  'Photos/2024 Coast': ['jpg', 160, 14], 'Photos/2025 Mountains': ['raw', 70, 55], 'Photos/2026 City': ['jpg', 120, 16], 'Photos/Edited': ['psd', 12, 180],
  'Music/Albums': ['flac', 90, 32], 'Music/Sessions': ['wav', 30, 95], 'Projects/website/node_modules': ['js', 700, 0.3], 'Projects/website/assets': ['png', 60, 6], 'Projects/game/build': ['dll', 40, 22], 'Projects/game/source': ['cpp', 200, 0.5],
  'Backups/Laptop': ['zip', 7, 700], 'Backups/Phone': ['tar', 4, 520], 'Documents/Books': ['pdf', 60, 14], 'Documents/Work': ['docx', 80, 2], 'Games/Racer': ['pak', 9, 610], 'Downloads': ['exe', 14, 130],
};
const now = Date.now() / 1000;
for (const [dir, [ext, n, kb]] of Object.entries(spec)) {
  fs.mkdirSync(path.join(root, dir), { recursive: true });
  for (let i = 1; i <= n; i++) {
    const f = path.join(root, dir, `${path.basename(dir).toLowerCase().replaceAll(' ', '-')}-${String(i).padStart(3, '0')}.${ext}`);
    const b = Buffer.alloc(Math.max(64, Math.round(kb * 1024 * (0.3 + rnd() * 1.6)))); b.writeUInt32LE(i * 7919 + dir.length, 0); fs.writeFileSync(f, b);
    const when = now - rnd() ** 2 * 7 * 365 * 86400; fs.utimesSync(f, when, when);
  }
}
for (const n of ['a', 'b']) fs.writeFileSync(path.join(root, 'Downloads', `installer (${n}).exe`), Buffer.alloc(1500000, 9));
fs.mkdirSync(path.join(root, 'Old folder/Untitled'), { recursive: true });
