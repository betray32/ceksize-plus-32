// The loading animation: a small circuit tree. Light climbs from the roots and switches on each folder it reaches.
const NS = 'http://www.w3.org/2000/svg';
// [path from the root up, delay, end x, end y, end size, folder?]
const BRANCHES = [
  ['M100 184V44', 0, 100, 36, 34, 1],
  ['M92 184V104L64 76V66', .16, 64, 56, 25, 1], ['M108 184V104L136 76V66', .3, 136, 56, 25, 1],
  ['M84 184V128L68 112H42L30 100V92', .44, 30, 84, 18, 1], ['M116 184V128L132 112H158L170 100V92', .58, 170, 84, 18, 1],
  ['M92 118L78 104V94', .7, 78, 90, 8], ['M108 118L122 104V94', .8, 122, 90, 8],
  ['M68 112H50L20 124', .9, 18, 125, 8], ['M132 112H150L180 124', 1, 182, 125, 8], ['M64 46L48 30V24', 1.06, 48, 21, 8], ['M136 46L152 30V24', 1.14, 152, 21, 8],
];
const make = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
export function loader(size = 150) {
  const svg = make('svg', { viewBox: '0 0 200 200', width: size, height: size, class: 'loader', 'aria-hidden': 'true' });
  const lines = make('g', {}), sparks = make('g', {}), ends = make('g', {});
  for (const [d, delay, x, y, s, folder] of BRANCHES) {
    lines.append(make('path', { d, class: 'wire' }));
    sparks.append(make('path', { d, class: 'spark', pathLength: 1, style: `animation-delay:${delay}s` }));
    const h = s * .78, l = x - s / 2, t = y - h / 2;
    ends.append(make('path', { class: 'end', style: `animation-delay:${delay}s`, d: folder ? `M${l} ${t}h${s * .4}l${s * .12} ${s * .13}H${l + s}v${h - s * .13}H${l}z` : `M${l} ${t}h${s}v${s}h${-s}z` }));
  }
  for (const x of [84, 92, 100, 108, 116]) lines.append(make('path', { d: `M${x} 184v4`, class: 'wire' }));
  svg.append(lines, sparks, ends);
  return svg;
}

// The same tree being searched: a magnifying glass goes from folder to folder. What is under the lens is drawn
// larger and lit. The lens and the enlarged tree inside it follow the same route (see "seek" in style.css).
let lenses = 0;
export function seeker(size = 150) {
  const svg = loader(size), id = 'lens' + ++lenses;
  svg.classList.add('seeker');
  const clip = make('clipPath', { id }); clip.append(make('circle', { r: 31 }));
  const glass = make('g', { class: 'glass' }), view = make('g', { 'clip-path': `url(#${id})` }), big = make('g', { class: 'big' });
  for (const [d, , x, y, s, folder] of BRANCHES) {
    const h = s * .78, l = x - s / 2, t = y - h / 2;
    big.append(make('path', { d, class: 'live' }), make('path', { class: 'found', d: folder ? `M${l} ${t}h${s * .4}l${s * .12} ${s * .13}H${l + s}v${h - s * .13}H${l}z` : `M${l} ${t}h${s}v${s}h${-s}z` }));
  }
  view.append(make('circle', { r: 31, class: 'pane' }), big);
  glass.append(make('path', { d: 'M24 24L46 46', class: 'grip' }), view, make('circle', { r: 31, class: 'rim' }), make('path', { d: 'M-20 -9A22 22 0 0 1 -7 -21', class: 'shine' }));
  svg.append(clip, glass);
  return svg;
}

// The vault: a folder with a padlock on it. Adding the class "open" lifts the shackle.
export function chest(open) {
  const svg = make('svg', { viewBox: '0 0 120 100', width: 132, height: 110, class: 'chest' + (open ? ' open' : ''), 'aria-hidden': 'true' });
  svg.append(make('path', { class: 'body', d: 'M10 18a7 7 0 0 1 7-7h26l10 11h50a7 7 0 0 1 7 7v55a7 7 0 0 1-7 7H17a7 7 0 0 1-7-7z' }), make('path', { class: 'shackle', d: 'M49 54V44a11 11 0 0 1 22 0v10' }), make('rect', { class: 'lock', x: 42, y: 52, width: 36, height: 27, rx: 6 }), make('path', { class: 'hole', d: 'M60 62v7' }));
  return svg;
}
