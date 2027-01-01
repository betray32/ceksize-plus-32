// Hides one folder from the file manager and from the system's search, and undoes it.
//   Windows: the hidden and system attributes, which Explorer leaves out even with "Hidden items" on,
//            plus a rule for Windows Search, which otherwise still finds the files inside. No administrator needed.
//   macOS:   the hidden flag. Spotlight may still find what is inside, unless the folder is also buried: Spotlight leaves
//            out every folder whose name ends in .noindex. There is no other way to tell it that a program can use.
//   Linux:   its name in a .hidden file next to it (dot-hidden.js).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { literal } from './protect.js';
import * as dot from './dot-hidden.js';

const run = promisify(execFile), require = createRequire(import.meta.url);
export const supported = ['win32', 'darwin', 'linux'].includes(process.platform);

const UF_HIDDEN = 0x8000;   // macOS
const HIDDEN = 2, SYSTEM = 4, SETTABLE = 0x31a7, NORMAL = 0x80, NONE = 0xffffffff;
let api;
function win() {
  if (api) return api;
  const k = require('koffi').load('kernel32.dll');
  return api = { get: k.func('uint32_t __stdcall GetFileAttributesW(str16 name)'), set: k.func('int __stdcall SetFileAttributesW(str16 name, uint32_t attrs)') };
}
function mark(p, on) {
  const { get, set } = win(), name = literal(p), before = get(name);
  if (before === NONE) throw new Error('unreachable');
  const after = (before & SETTABLE & ~(HIDDEN | SYSTEM)) | on;
  if (!set(name, after || NORMAL) || (get(name) & (HIDDEN | SYSTEM)) !== on) throw new Error('denied');
  return before & (HIDDEN | SYSTEM);
}

// Windows Search has no command line, only COM interfaces. The path travels in the environment, so it is never parsed as code.
const SEARCH = `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
[ComImport, Guid("AB310581-AC80-11D1-8DF3-00C04FB6EF69"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] public interface IManager { ${skip(7)} ICatalog GetCatalog([MarshalAs(UnmanagedType.LPWStr)] string n); }
[ComImport, Guid("AB310581-AC80-11D1-8DF3-00C04FB6EF50"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] public interface ICatalog { ${skip(25)} IScope GetCrawlScopeManager(); }
[ComImport, Guid("AB310581-AC80-11D1-8DF3-00C04FB6EF55"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] public interface IScope { ${skip(5)} void AddUserScopeRule([MarshalAs(UnmanagedType.LPWStr)] string u, int include, int children, uint follow); void RemoveScopeRule([MarshalAs(UnmanagedType.LPWStr)] string u); ${skip(3, 5)} int IncludedInCrawlScope([MarshalAs(UnmanagedType.LPWStr)] string u); ${skip(2, 8)} void SaveAll(); }
public static class Search {
  public static string Run(bool leaveOut, string u) {
    var s = ((IManager)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("7D096C5F-AC08-4F1F-BEB7-5C22C517CE39")))).GetCatalog("SystemIndex").GetCrawlScopeManager();
    if (leaveOut && s.IncludedInCrawlScope(u) == 0) return "already";
    if (leaveOut) s.AddUserScopeRule(u, 0, 1, 0); else s.RemoveScopeRule(u);
    s.SaveAll();
    return leaveOut ? (s.IncludedInCrawlScope(u) == 0 ? "rule" : "failed") : "removed";
  }
}
'@
[Search]::Run($env:CEK_OUT -eq '1', 'file:///' + $env:CEK_DIR + '\\')
`;
function skip(n, from = 0) { return Array.from({ length: n }, (_, i) => `void m${from + i}();`).join(' '); }
// One at a time: each saves all the rules, and two at once would undo each other.
let last = Promise.resolve();
const search = (p, out) => (last = last.then(() => searchNow(p, out)));
async function searchNow(p, out) {
  try {
    const { stdout } = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SEARCH], { env: { ...process.env, CEK_DIR: p, CEK_OUT: out ? '1' : '0' }, windowsHide: true, timeout: 20_000 });
    return stdout.trim();
  } catch { return 'failed'; }
}

export async function hide(p) {
  if (process.platform === 'linux') return { before: dot.list(p, true) ? 1 : 0, findable: true };
  if (process.platform === 'darwin') { const { stdout } = await run('/usr/bin/stat', ['-f', '%f', p]), before = +stdout & UF_HIDDEN; await run('/usr/bin/chflags', ['-h', 'hidden', p]); return { before, findable: true }; }
  const before = mark(p, HIDDEN | SYSTEM), rule = await search(p, true);
  return { before, rule, findable: rule === 'failed' };
}
export async function show(p, state) {
  if (process.platform === 'linux') { dot.list(p, !!state?.before); return; }
  if (process.platform === 'darwin') { await run('/usr/bin/chflags', ['-h', state?.before ? 'hidden' : 'nohidden', p]); return; }
  mark(p, state?.before ?? 0);
  if (state?.rule === 'rule') await search(p, false);
}
// For a while, without leaving the vault. Only the file manager is told, so it is instant; the search rule stays.
const flip = (p, hidden) => { if (process.platform === 'linux') dot.list(p, hidden); else if (process.platform === 'darwin') execFileSync('/usr/bin/chflags', ['-h', hidden ? 'hidden' : 'nohidden', p], { stdio: 'ignore' }); else mark(p, hidden ? HIDDEN | SYSTEM : 0); };
export const cover = (p) => flip(p, true);
export const uncover = (p) => flip(p, false);
// macOS only: gives a folder the name that Spotlight leaves out, and its own name back. The name it had is also kept on
// the folder itself, so that it is not lost with the list of the vault. Not every disk can keep it.
export const BURIED = '.noindex';
const NAME = 'com.betray32.ceksize.name', mac = process.platform === 'darwin';
const label = (p, ...args) => run('/usr/bin/xattr', [...args, p]).then((r) => r.stdout.replace(/\n$/, ''), () => null);
export const bury = mac ? async (from, to) => { await label(from, '-w', NAME, path.basename(from)); try { fs.renameSync(from, to); } catch (e) { await label(from, '-d', NAME); throw e; } } : undefined;
export const unbury = mac ? async (from, to) => { fs.renameSync(from, to); await label(to, '-d', NAME); } : undefined;
// Where a buried folder was before, or null if it is not one.
export const origin = async (p) => { if (!mac || !p.endsWith(BURIED)) return null; const name = await label(p, '-p', NAME); return name && name + BURIED === path.basename(p) ? path.join(path.dirname(p), name) : null; };
// For a folder that is gone and leaves the vault.
// With its disk away it may still be there, hidden, so its rule stays.
export const tidy = async (p, state) => {
  if (process.platform === 'linux') dot.tidy(p, state);
  else if (process.platform === 'win32' && state?.rule === 'rule' && fs.existsSync(path.parse(p).root)) await search(p, false);
};
