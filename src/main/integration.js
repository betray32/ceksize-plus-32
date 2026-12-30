// "Scan with CekSize+" in the file manager.
//   Windows: three per-user registry keys (folders, the empty area inside a folder, drives).
//   macOS:   a Finder Quick Action in ~/Library/Services.
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { quickAction, LABELS } from './quick-action.js';

const run = promisify(execFile);
const KEYS = ['Directory', 'Directory\\Background', 'Drive'].map((k) => `HKCU\\Software\\Classes\\${k}\\shell\\CekSizePlus`);
const service = () => path.join(app.getPath('home'), 'Library', 'Services', 'CekSize+.workflow');

export async function status() {
  if (process.platform === 'win32') {
    try { const { stdout } = await run('reg.exe', ['query', KEYS[0] + '\\command', '/ve']); return { supported: true, enabled: stdout.toLowerCase().includes(process.execPath.toLowerCase()) }; } catch { return { supported: true, enabled: false }; }
  }
  if (process.platform === 'darwin') return { supported: true, enabled: fs.existsSync(service()) };
  return { supported: false, enabled: false };
}

export async function set(enable, lang) {
  if (process.platform === 'win32') {
    const exe = process.execPath;
    const command = `"${exe}" ${app.isPackaged ? '' : `"${app.getAppPath()}" `}"%V"`;
    for (const k of KEYS) {
      if (enable) {
        await run('reg.exe', ['add', k, '/ve', '/d', LABELS[lang], '/f']);
        await run('reg.exe', ['add', k, '/v', 'Icon', '/d', exe, '/f']);
        await run('reg.exe', ['add', k + '\\command', '/ve', '/d', command, '/f']);
      } else await run('reg.exe', ['delete', k, '/f']).catch(() => {});
    }
  } else if (process.platform === 'darwin') {
    fs.rmSync(service(), { recursive: true, force: true });
    if (enable) {
      const bundle = path.resolve(process.execPath, '..', '..', '..');
      for (const [name, text] of Object.entries(quickAction(LABELS[lang], bundle))) {
        const file = path.join(service(), 'Contents', name);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, text);
      }
    }
    await run('/System/Library/CoreServices/pbs', ['-update']).catch(() => {});
  }
}
