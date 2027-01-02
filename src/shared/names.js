// For comparing paths and names as the system does. A Mac takes an accent written as one character or as two for the
// same name, and may give either. On Linux every difference counts.
export const fold = (s, platform) => (platform === 'linux' ? s : platform === 'darwin' ? s.normalize().toLowerCase() : s.toLowerCase());

// Whether what was written is a place on the disk and not a name. No name has these characters.
export const looksPath = (s, platform) => (platform === 'win32' ? /[\\/]|^["']*[a-z]:/i : /\//).test(s);

// Why a name cannot be used for a new folder: 'empty', 'dots', 'chars', 'reserved', 'end' or 'long'. Null if it can.
export function badName(name, platform) {
  if (!name.trim()) return 'empty';
  if (name === '.' || name === '..') return 'dots';
  if ((platform === 'win32' ? /[<>:"/\\|?*\u0000-\u001f]/ : platform === 'darwin' ? /[/:\u0000]/ : /[/\u0000]/).test(name)) return 'chars';
  if (platform === 'win32' && /^(con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])\s*(\.|$)/i.test(name)) return 'reserved';
  if (platform === 'win32' && /[. ]$/.test(name)) return 'end';
  if ((platform === 'linux' ? new TextEncoder().encode(name).length : name.length) > 255) return 'long';
  return null;
}
