// What a USB device says of itself, turned into the name on the camera. The numbers are those of each maker of cameras.
const MAKERS = { '054c': 'Sony', '04a9': 'Canon', '04b0': 'Nikon', '04cb': 'Fujifilm', '04da': 'Panasonic', '07b4': 'Olympus', '33a2': 'OM System', '1a98': 'Leica', '25fb': 'Pentax', '05ca': 'Ricoh', '1003': 'Sigma', '2672': 'GoPro', '2ca3': 'DJI', '2e1a': 'Insta360' };
const ROMAN = ['', '', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const SONY = /^(ILCE|ILME|ILCA|SLT|DSLR|NEX|DSC|ZV|HDR|FDR)-?/i;
// Folders that a camera makes on its cards.
export const CARD_FOLDERS = ['DCIM', 'PRIVATE', 'AVF_INFO'];
export const maker = (vid) => MAKERS[String(vid).toLowerCase()] ?? null;
// ILCE-7M4 is sold as α7 IV, ILCE-7RM5 as α7R V, and ILCE-7CM2 as α7C II.
export function cameraName(vid, product) {
  const by = maker(vid), p = String(product ?? '').trim(), m = /^ILCE-(\d+)([A-Z]*?)(?:M(\d))?$/i.exec(p);
  const model = m && by === 'Sony' ? `α${m[1]}${m[2].toUpperCase()}${m[3] && ROMAN[m[3]] ? ' ' + ROMAN[m[3]] : ''}` : p.replace(new RegExp(`^${by}\\s*`, 'i'), '');
  return [by, model].filter(Boolean).join(' ');
}
// A maker of cameras may also make memory sticks: either the name is that of a camera, or its folders are there.
export const isCamera = (vid, product, folders) => !!maker(vid) && (folders || (maker(vid) === 'Sony' && SONY.test(String(product ?? ''))));
// A card reader stays plugged in: only the card comes out of it. Known by what it says of itself, or by the numbers of the common ones.
export const isReader = (id, ...says) => /^(SD|SDA|MMC)\\/i.test(id) || /VID_(0BDA&PID_0[13]|05E3&PID_07(2[67]|3[26]|4[3589]|51|6[014]))/i.test(id) || says.some((s) => /\b(multi-?card|card|reader|crw|sd\/?mmc|sdxc|microsd)\b|\bMRW-/i.test(String(s ?? '')));
// What a camera needs to find its own photos and videos. Without these folders it asks to repair the card, or to format it.
// `has` tells whether a path exists: a folder called DCIM on a common disk is like any other.
const NEEDS = [/^(dcim|private|avf_info)$/, /^avf_info\//, /^private\/(database|sony|m4root|avchd|xdroot)$/, /^private\/(database|sony)\//, /^private\/m4root\/(clip|general|sub|take|thmbnl|mediapro\.xml)$/];
export function neededByCamera(p, platform, has) {
  const t = p.replaceAll('\\', '/').replace(/\/+$/, ''), m = (platform === 'win32' ? /^([a-z]:)\/(.+)$/i : platform === 'darwin' ? /^(\/Volumes\/[^/]+)\/(.+)$/i : /^((?:\/run)?\/media\/[^/]+\/[^/]+)\/(.+)$/).exec(t);
  if (!m || !NEEDS.some((r) => r.test(m[2].toLowerCase()))) return false;
  return has(m[1] + '/AVF_INFO') || has(m[1] + '/PRIVATE/M4ROOT');
}
