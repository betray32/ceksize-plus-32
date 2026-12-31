// Every keyboard shortcut, as the settings show them. app.js acts on them.
export const KEYS = [
  ['keyMove', ['↑', '↓']], ['keyOpen', ['→', '←']], ['focus', ['Enter']], ['up', ['Backspace'], ['Alt', '↑']], ['home', ['Alt', 'Home']], ['keyDisk', ['Ctrl', 'L']], ['keyBack', ['Alt', '←']], ['keyNext', ['Alt', '→']],
  ['preview', ['Space']], ['keyReveal', ['Ctrl', 'Enter']], ['copyPath', ['Ctrl', 'C']], ['keyAll', ['Ctrl', 'A']], ['trash', ['Del']], ['erase', ['Shift', 'Del']],
  ['keyViews', ['1'], ['6']], ['keyLists', ['Ctrl', '1'], ['Ctrl', '6']], ['keyDefault', ['Ctrl', 'D']], ['study', ['Ctrl', 'I']], ['checkup', ['Ctrl', 'E']], ['binTitle', ['Ctrl', 'T']],
  ['keySearch', ['Ctrl', 'F']], ['pick', ['Ctrl', 'O']], ['newWindow', ['Ctrl', 'N']], ['newFolder', ['Ctrl', 'Shift', 'N']], ['rescan', ['F5']], ['keyStop', ['Esc']], ['vault', ['Ctrl', 'B']], ['hideAll', ['Ctrl', 'Shift', 'B']], ['settings', ['Ctrl', ',']], ['keys', ['F1']],
];
// How they are grouped there.
export const KEY_GROUPS = [
  ['keysMove', ['keyMove', 'keyOpen', 'focus', 'up', 'home', 'keyDisk', 'keyBack', 'keyNext']], ['keysItems', ['preview', 'keyReveal', 'copyPath', 'keyAll', 'newFolder', 'trash', 'erase']],
  ['keysSee', ['keySearch', 'keyViews', 'keyLists', 'keyDefault', 'study', 'checkup', 'binTitle']], ['keysApp', ['pick', 'rescan', 'keyStop', 'newWindow', 'settings', 'keys']], ['keysVault', ['vault', 'hideAll']],
];
const MAC = { Ctrl: '⌘', Alt: '⌥', Shift: '⇧', Enter: '↩', Backspace: '⌫', Del: '⌘ ⌫', F5: '⌘ R' }, SPANISH = { Space: 'Espacio', Backspace: 'Retroceso', Del: 'Supr', Shift: 'Mayús', Home: 'Inicio' };
export const keyName = (k, mac, spanish) => (mac && MAC[k]) || (spanish && !(mac && k === 'Del') && SPANISH[k]) || k;
