// Every keyboard shortcut, as the settings show them. app.js acts on them.
export const KEYS = [
  ['keyMove', ['↑', '↓']], ['keyOpen', ['→', '←']], ['focus', ['Enter']], ['up', ['Backspace'], ['Alt', '↑']], ['home', ['Alt', 'Home']], ['keyDisk', ['Ctrl', 'L']], ['goTo', ['Ctrl', 'G']], ['keyBack', ['Alt', '←']], ['keyNext', ['Alt', '→']],
  ['preview', ['Space']], ['keyReveal', ['Ctrl', 'Enter']], ['copyPath', ['Ctrl', 'C']], ['keyAll', ['Ctrl', 'A']], ['trash', ['Del']], ['erase', ['Shift', 'Del']],
  ['keyViews', ['1'], ['6']], ['keyLists', ['Ctrl', '1'], ['Ctrl', '6']], ['keyDefault', ['Ctrl', 'D']], ['study', ['Ctrl', 'I']], ['checkup', ['Ctrl', 'E']], ['binTitle', ['Ctrl', 'T']],
  ['keySearch', ['Ctrl', 'F']], ['pick', ['Ctrl', 'O']], ['newWindow', ['Ctrl', 'N']], ['newFolder', ['Ctrl', 'Shift', 'N']], ['rescan', ['F5']], ['keyStop', ['Esc']], ['keyPin', ['Ctrl', 'Shift', 'T']], ['keyFull', ['F11']], ['vault', ['Ctrl', 'B']], ['hideAll', ['Ctrl', 'Shift', 'B']], ['settings', ['Ctrl', ',']], ['keys', ['F1']],
];
// How they are grouped there.
export const KEY_GROUPS = [
  ['keysMove', ['keyMove', 'keyOpen', 'focus', 'up', 'home', 'goTo', 'keyDisk', 'keyBack', 'keyNext']], ['keysVault', ['vault', 'hideAll']], ['keysItems', ['preview', 'keyReveal', 'copyPath', 'keyAll', 'newFolder', 'trash', 'erase']],
  ['keysSee', ['keySearch', 'keyViews', 'keyLists', 'keyDefault']], ['keysApp', ['pick', 'rescan', 'keyStop', 'study', 'checkup', 'binTitle', 'newWindow', 'keyPin', 'keyFull', 'settings', 'keys']],
];
const MAC = { Ctrl: '⌘', Alt: '⌥', Shift: '⇧', Enter: '↩', Backspace: '⌫', Del: '⌘ ⌫', F5: '⌘ R', F11: '⌃ ⌘ F' }, SPANISH = { Space: 'Espacio', Backspace: 'Retroceso', Del: 'Supr', Shift: 'Mayús', Home: 'Inicio' };
// The keyboard that the settings draw, and what each of its keys does: [{ id, mods, keys, n }], n for one of a row of numbers.
export const KEY_ROWS = ['Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Home Del', '1 2 3 4 5 6 7 8 9 0 Backspace', 'Q W E R T Y U I O P', 'A S D F G H J K L Enter', 'Shift Z X C V B N M , ↑', 'Ctrl Alt Space ← ↓ →'].map((r) => r.split(' '));
const MAC_KEYS = { Del: ['Ctrl', 'Backspace'], F5: ['Ctrl', 'R'], F11: ['Control', 'Ctrl', 'F'] }, MODS = ['Control', 'Ctrl', 'Alt', 'Shift'], NUMBERS = ['keyViews', 'keyLists'];
export function keyUses(mac) {
  const uses = new Map(), add = (id, keys, n) => { const all = mac ? [...new Set(keys.flatMap((k) => MAC_KEYS[k] ?? [k]))] : keys, cap = all.at(-1), mods = all.slice(0, -1).sort((a, b) => MODS.indexOf(a) - MODS.indexOf(b)); uses.set(cap, [...(uses.get(cap) ?? []), { id, mods, keys: [...mods, cap], n }]); };
  for (const [id, a, b] of KEYS) if (NUMBERS.includes(id)) for (let n = 1; n <= 6; n++) add(id, [...a.slice(0, -1), String(n)], n); else { add(id, a); if (b) add(id, b); }
  return uses;
}
// The name on the keyboard of the key that was pressed.
export function keyCap(e) {
  const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code ?? ''); if (d && (e.code[0] === 'D' || /^\d$/.test(e.key))) return d[1];   // Shift and a number writes a symbol
  const named = { Escape: 'Esc', Delete: 'Del', ' ': 'Space', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Control: 'Ctrl', Meta: 'Ctrl' }[e.key]; if (named) return named;
  if (/^[a-z]$/i.test(e.key ?? '')) return e.key.toUpperCase();
  return /^Key([A-Z])$/.exec(e.code ?? '')?.[1] ?? (e.code === 'Comma' ? ',' : e.key);   // Option with a letter, and other alphabets
}
export const keyName = (k, mac, spanish) => (mac && MAC[k]) || (spanish && !(mac && k === 'Del') && SPANISH[k]) || k;
