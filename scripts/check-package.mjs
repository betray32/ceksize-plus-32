// Runs the engine and the folder hiding from inside the packaged app in dist/. A package can miss a file that
// the source tree has, and the engine would then quietly use its slow lister.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

if (!process.env.ELECTRON_RUN_AS_NODE) {
  const dist = path.resolve(process.argv[2] ?? 'dist'), folder = path.join(dist, process.arch === 'arm64' ? 'mac-arm64' : 'mac');
  const mac = process.platform === 'darwin' && path.join(folder, fs.readdirSync(folder).find((f) => f.endsWith('.app')), 'Contents');
  const [dir, res] = process.platform === 'win32' ? [path.join(dist, 'win-unpacked'), 'resources'] : process.platform === 'linux' ? [path.join(dist, 'linux-unpacked'), 'resources'] : [mac, 'Resources'];
  const exe = process.platform === 'win32' ? path.join(dir, 'CekSizePlus.exe') : process.platform === 'linux' ? path.join(dir, 'CekSizePlus') : path.join(dir, 'MacOS', fs.readdirSync(path.join(dir, 'MacOS'))[0]);
  const r = spawnSync(exe, [import.meta.filename, path.join(dir, res, 'app.asar')], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, stdio: 'inherit', timeout: 90_000 });
  process.exit(r.status ?? 1);
}
const load = (file) => import(pathToFileURL(path.join(process.argv[2], 'src', file)).href);
const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'cek-package-')));
let ok = false;
try {
  const inner = path.join(dir, 'inner'); fs.mkdirSync(inner); fs.writeFileSync(path.join(inner, 'a.txt'), 'hello');
  const { scan } = await load('engine/scanner.js'), hider = await load('main/hide.js');
  const r = await scan(dir).done; console.log('native lister:', r.native, ' files:', r.store.files[0]);
  if (hider.supported) { const state = await hider.hide(inner); await hider.show(inner, state); console.log('hide and show: fine'); }
  ok = r.native === (process.platform !== 'linux') && r.store.files[0] === 1;
} catch (e) { console.error(e); }
fs.rmSync(dir, { recursive: true, force: true });
process.exitCode = ok ? 0 : 1;   // not exit(): leaving while a thread still loads the native library aborts the process
