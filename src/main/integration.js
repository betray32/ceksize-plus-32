// "Scan with CekSize+" in the file manager.
//   Windows: three per-user registry keys (folders, the empty area inside a folder, drives).
//   macOS:   a Finder Quick Action in ~/Library/Services.
//   Linux:   a script for Files (Nautilus), the file manager of Ubuntu, or a service menu for Dolphin on KDE.
import { app, nativeImage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { quickAction, LABELS } from './quick-action.js';
import { filesScript, serviceMenu, isKde } from './files-script.js';
import { mentions, menuLabel } from './args.js';

const run = promisify(execFile);
const KEYS = ['Directory', 'Directory\\Background', 'Drive'].map((k) => `HKCU\\Software\\Classes\\${k}\\shell\\CekSizePlus`);
const service = () => path.join(app.getPath('home'), 'Library', 'Services', 'CekSize+.workflow');
const shared = () => process.env.XDG_DATA_HOME || path.join(app.getPath('home'), '.local', 'share');
const scripts = () => path.join(shared(), 'nautilus', 'scripts'), menuFile = () => path.join(shared(), 'kio', 'servicemenus', 'ceksizeplus.desktop');
// Kept next to the user's own icons: an AppImage installs none.
const menuIcon = () => path.join(shared(), 'icons', 'hicolor', '64x64', 'apps', 'ceksizeplus-menu.png');
const scriptFiles = () => Object.values(LABELS).map((l) => path.join(scripts(), l));
// An AppImage runs from a temporary mount; the file the user keeps is in APPIMAGE.
const command = () => (app.isPackaged ? [process.env.APPIMAGE || process.execPath] : [process.execPath, app.getAppPath()]), script = () => filesScript(command());
const same = (f, texts) => { try { return texts.includes(fs.readFileSync(f, 'utf8')); } catch { return false; } };

export async function status() {
  if (process.platform === 'win32') {
    try { const { stdout } = await run('reg.exe', ['query', KEYS[0] + '\\command', '/ve']); return { supported: true, enabled: mentions(stdout, process.execPath) }; } catch { return { supported: true, enabled: false }; }
  }
  if (process.platform === 'darwin') return { supported: true, enabled: fs.existsSync(service()) };
  if (process.platform === 'linux') return { supported: true, enabled: isKde() ? same(menuFile(), Object.values(LABELS).map((l) => serviceMenu(command(), l, menuIcon()))) : scriptFiles().some((f) => same(f, [script()])) };
  return { supported: false, enabled: false };
}

// The installer of Windows names the entry in the language of the system. The one chosen in the app wins.
export async function rename(lang) {
  if (process.platform !== 'win32' || !(await status()).enabled) return;
  const { stdout } = await run('reg.exe', ['query', KEYS[0], '/ve']);
  if (Object.entries(LABELS).some(([l, name]) => l !== lang && name === menuLabel(stdout))) await set(true, lang);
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
  } else if (process.platform === 'linux' && isKde()) {
    for (const f of [menuFile(), menuIcon()]) fs.rmSync(f, { force: true });
    // Dolphin leaves out the ones in the home folder that are not marked as executable.
    if (enable) { for (const f of [menuFile(), menuIcon()]) fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(menuIcon(), nativeImage.createFromPath(path.join(import.meta.dirname, '..', 'ui', 'assets', 'icon.png')).resize({ width: 64, quality: 'best' }).toPNG()); fs.writeFileSync(menuFile(), serviceMenu(command(), LABELS[lang], menuIcon()), { mode: 0o755 }); }
  } else if (process.platform === 'linux') {
    for (const f of scriptFiles()) fs.rmSync(f, { force: true });
    if (enable) {
      fs.mkdirSync(scripts(), { recursive: true });
      fs.writeFileSync(path.join(scripts(), LABELS[lang]), script(), { mode: 0o755 });
    }
  }
}
