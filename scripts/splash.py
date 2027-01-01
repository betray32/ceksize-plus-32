"""Draws the splash art as vectors: the geometry is below, the colours are read from docs/logo.webp.

Run: python scripts/splash.py   (needs Pillow, writes src/ui/assets/splash.svg)
"""
import math, pathlib
from PIL import Image

root = pathlib.Path(__file__).parent.parent
art = Image.open(root / 'docs/logo.webp').convert('RGB')

# Every trace goes from its tip to where it is fed from: (width, points...).
TRACES = [
    (19, (627, 385), (627, 1110)),
    (19.5, (345.5, 498), (445.5, 615), (525, 615), (594.5, 685), (594.5, 1047), (519, 1115.2)),
    (19, (339.5, 777), (383, 831), (493, 831), (561, 895), (561, 1022), (494, 1084)),
    (20, (919.5, 508), (867.5, 568.5), (802, 568.5), (660, 712), (660, 1047), (735.5, 1115.2)),
    (16.5, (898, 846), (748, 846), (693, 901), (693, 1022), (761, 1084)),
    (13.5, (921, 819), (897, 846), (748, 846)),
    (12.5, (499, 1084.5), (417, 1084.5), (394, 1106)), (12.5, (756, 1084.5), (834, 1084.5), (860, 1108)),
    (8.5, (553, 1001), (484, 1057.5), (371, 1057.5), (315, 1108)), (8.5, (701, 1001), (770, 1057.5), (880, 1057.5), (935, 1108)),
    # left side
    (8.5, (610, 125), (610, 136), (639.5, 164), (639.5, 208)), (8, (475.5, 168), (475.5, 181.5), (446, 210), (446, 257.5), (491, 301)),
    (10.5, (374.5, 250), (374.5, 310), (406, 342)), (7.5, (298, 276), (320, 296.5), (374, 296.5)), (8, (206.5, 338), (206.5, 374), (236, 404)),
    (13.5, (450, 328), (450, 462.5), (516.8, 523), (516.8, 612)), (7.5, (505.5, 434), (505.5, 508)), (8.5, (565, 484), (565, 531), (620, 588)), (8, (465, 562), (465, 610)),
    (7, (156, 453), (156, 467.5), (172.5, 484.5), (185, 484.5), (220, 520)), (8, (125, 512.5), (133.5, 512.5), (150.5, 530.5), (172, 530.5), (182, 522.5)),
    (10.5, (180, 522.5), (250, 522.5), (276, 548.5), (276, 616)), (14, (248, 618.5), (342, 618.5)), (12, (335, 618.5), (342, 618.5), (381, 658), (493, 658), (565.5, 727), (565.5, 850)),
    (7.5, (327, 570), (327, 601), (343, 617)), (7, (116, 623), (141.5, 650), (194, 650)), (8.5, (194, 630), (194, 657)),
    (11, (192, 652), (241, 703), (241, 774), (274, 807.5), (358, 807.5)), (8.5, (123, 688.5), (228, 688.5)), (7, (170, 757), (179, 757), (199.5, 777.5), (243, 777.5)), (6.5, (240, 823.5), (260, 823.5), (273, 810.5)),
    (8, (449, 715), (449, 770), (470, 791), (502, 791), (568, 857.5)), (7.5, (501.5, 768), (501.5, 791)),
    # right side
    (7.5, (692, 152), (692, 172.5), (663, 202)), (9, (784, 199), (784, 262.5), (752, 296)), (7.5, (829, 255), (829, 265), (789.5, 304), (789.5, 320)),
    (11, (789.5, 318), (789.5, 501), (755.5, 535), (755.5, 606)), (9.5, (898.5, 249), (898.5, 291.5), (884.5, 305.5), (836.5, 305.5), (790, 352)),
    (7.5, (948, 309), (909, 348)), (8, (1047.5, 349), (1047.5, 391), (1016, 422.5)), (7.5, (1096, 440.5), (1080, 440.5), (1034.5, 484), (1034.5, 533)),
    (8.5, (1131, 529), (1110.5, 550.5), (1096, 550.5), (1078, 533), (1011.5, 533), (993, 551.5), (993, 616)), (12, (1013, 617.5), (904, 617.5), (888, 634), (888, 679), (786, 781), (778, 796)),
    (7, (948, 573), (948, 614)), (7.5, (686.5, 454), (686.5, 470), (633, 524)), (7.5, (756, 469), (756, 534)), (8.5, (690.5, 573), (690.5, 602.5), (633, 660)),
    (8, (832, 659), (832, 735)), (8.5, (743.5, 716), (743.5, 740), (689, 792.5), (689, 823)), (15, (867, 799.5), (741.5, 799.5), (660, 881)), (7.5, (953, 710), (940, 723.5)),
    (9, (1145, 653), (1110, 687), (1072, 687)), (8.5, (1065.5, 643), (1065.5, 694)), (10.5, (1076, 687), (992, 772.5), (983, 772.5)), (8, (1127, 732), (1032, 732)), (7.5, (1033, 811), (1000, 841), (938, 841)),
]

NODES = [(584, 92, 621, 129), (459, 134, 497, 172), (344, 201, 396.5, 253.5), (270, 251.5, 300, 280.5), (187, 307, 222.5, 342), (426, 298, 459, 331.5), (127, 414.5, 170, 457), (90, 489, 128.5, 526.5),
         (489, 408, 518.5, 437.5), (541, 448, 580, 487.5), (446.5, 531, 482, 566), (311.5, 544, 341.5, 574), (88.5, 596, 119.5, 626.5), (677.5, 126, 708, 156), (754, 154, 802.5, 202.5), (817, 228.5, 846.5, 258),
         (876.5, 215, 914, 252.5), (943, 280, 974.5, 311), (1022.5, 311, 1065, 352.5), (1092, 410, 1127.5, 445), (1121.5, 489, 1163.5, 530.5), (672.5, 421.5, 709, 457), (741, 442, 771.5, 472), (674, 538, 713, 576.5),
         (933.5, 547.5, 962.5, 576.5), (814, 626.5, 850, 662), (1140, 623, 1173.5, 656), (732, 681, 770.5, 719.5), (947.5, 676, 984, 712), (1123.5, 711.5, 1164.5, 752.5), (1030, 788.5, 1059.5, 818),
         (853, 1104, 885.5, 1136), (930, 1096, 972.5, 1137.5), (760.5, 1119.5, 796, 1156.5), (596, 1105, 659, 1159), (85, 669, 126.5, 709.5), (140.5, 733, 174, 765.5), (214.5, 813.5, 243, 841),
         (432, 686.5, 464, 718.5), (485, 740.5, 515.5, 771), (276, 1096, 319.5, 1137.5), (370, 1104, 403, 1136.5), (460.5, 1119.5, 497.5, 1157)]

# left, top, right, bottom, top of the body, end of the tab, where the body starts, outline
FOLDERS = [(506.5, 173.5, 742.5, 389.5, 210, 592, 618.5, 12), (247.5, 333, 424, 501, 358, 322, 341, 10.5), (832.5, 352.5, 1005.5, 510, 376.5, 908, 926, 10.5), (151.5, 552.5, 237.5, 633, 565, 190, 199.5, 6.5),
           (1022.5, 564, 1109.5, 646, 576.5, 1061, 1070, 6.5), (274, 667, 397.5, 780.5, 684.5, 326, 338.5, 8), (876.5, 723, 983.5, 821.5, 738, 924, 935, 7.5)]

# Everything upright or level sits on even numbers, and every line is an even number of pixels wide at half size:
# at 586 px, the size in the usual window, no edge falls between two pixels.
even = lambda v: round(v / 2) * 2
def snap(points):
    out = [list(p) for p in points]
    for a, b in zip(points, points[1:]):
        for k in (0, 1):
            if a[k] == b[k]: out[points.index(a)][k] = out[points.index(b)][k] = even(a[k])
    return tuple(map(tuple, out))
TRACES = [(max(8, round(w / 4) * 4), *snap(p)) for w, *p in TRACES]
NODES = [tuple(map(even, b)) for b in NODES]
FOLDERS = [(*map(even, f[:7]), round(f[7] / 4) * 4) for f in FOLDERS]

TIME = 1.15   # seconds until the last tip is lit
n = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')


def colour(x, y, r=1):
    px = [art.getpixel((min(1253, max(0, round(x) + i)), min(1253, max(0, round(y) + j)))) for i in range(-r, r + 1) for j in range(-r, r + 1)]
    return '#%02x%02x%02x' % tuple(round(sum(p[c] for p in px) / len(px)) for c in range(3))


def length(p): return sum(math.dist(a, b) for a, b in zip(p, p[1:]))


def at(p, d):
    for a, b in zip(p, p[1:]):
        s = math.dist(a, b)
        if d <= s: return (a[0] + (b[0] - a[0]) * d / s, a[1] + (b[1] - a[1]) * d / s)
        d -= s
    return p[-1]


def reach(p, x, y):
    """How far along the trace the point nearest to x, y is, and its distance."""
    steps = max(2, int(length(p) / 3))
    return min(((math.dist(at(p, length(p) * i / steps), (x, y)), length(p) * i / steps) for i in range(steps + 1)))


# Light travels from the roots: a trace starts when the one that feeds it gets there.
lit = [(w, p[::-1]) for w, *p in TRACES]
start = {i: 0 for i, (w, p) in enumerate(lit) if p[0][1] > 1075}
while len(start) < len(lit):
    best = {}
    for i, (w, p) in enumerate(lit):
        if i in start: continue
        for j, t in start.items():
            gap, along = reach(lit[j][1], *p[0])
            if gap < 14 and t + along < best.get(i, 1e9): best[i] = t + along
    if not best:   # not joined to anything in the drawing: light it with what is at its height
        i = max((i for i in range(len(lit)) if i not in start), key=lambda i: lit[i][1][0][1]); best[i] = 1120 - lit[i][1][0][1]
    i = min(best, key=best.get); start[i] = best[i]
pace = TIME / max(start[i] + length(p) for i, (w, p) in enumerate(lit))


def when(x, y):
    return min(((gap > 30, start[i] + along if gap <= 30 else gap) for i, (w, p) in enumerate(lit) for gap, along in [reach(p, x, y)]))


defs, traces = [], []
for i, (w, p) in sorted(enumerate(lit), key=lambda t: t[1][0]):
    size, a, b = length(p), p[0], p[-1]; axis = math.dist(a, b) ** 2; stops, last = [], 0
    for k in range(7):
        q = at(p, 5 + (size - 10) * k / 6); f = ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / axis; last = max(last, min(1, f)); stops.append(f'<stop offset="{last:.2f}" stop-color="{colour(*q)}"/>')
    defs.append(f'<linearGradient id="t{i}" gradientUnits="userSpaceOnUse" x1="{n(a[0])}" y1="{n(a[1])}" x2="{n(b[0] + (.1 if a[0] == b[0] else 0))}" y2="{n(b[1] + (.1 if a[1] == b[1] else 0))}">{"".join(stops)}</linearGradient>')
    traces.append(f'<path class="t" pathLength="1" stroke="url(#t{i})" stroke-width="{n(w)}" style="animation-delay:{start[i] * pace:.2f}s;animation-duration:{max(.05, size * pace):.2f}s" d="M{"L".join(n(x) + " " + n(y) for x, y in p)}"/>')

# The two middle roots bend into their square with a rounded corner.
BEND = 'M513 1108.4L502 1119.5H490V1127.5H511Q518 1127.5 525.5 1122.4L528 1112Z'
nodes, outlines = [f'<path class="n" fill="{colour(510, 1121)}" d="{BEND}"/>', f'<g transform="translate(1254.5 0) scale(-1 1)"><path class="n" fill="{colour(744, 1121)}" d="{BEND}"/></g>'], []
for x0, y0, x1, y1 in NODES:
    s, edge = min(x1 - x0, y1 - y0), 0; edge = max(4, even(s * .15)); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    rim = colour(cx, y0 + edge * .55); far, d = when(cx, cy)
    if far: d = when(cx, y1)[1] if not when(cx, y1)[0] else 1120 - cy
    nodes.append(f'<g class="n" style="animation-delay:{min(TIME, d * pace):.2f}s"><rect x="{n(x0)}" y="{n(y0)}" width="{n(x1 - x0)}" height="{n(y1 - y0)}" rx="{n(s * .085)}" fill="{rim}"/><rect x="{n(x0 + edge)}" y="{n(y0 + edge)}" width="{n(x1 - x0 - 2 * edge)}" height="{n(y1 - y0 - 2 * edge)}" rx="{n(s * .03)}" fill="{colour(cx, cy, 3)}"/></g>')

folders = []
for i, (x0, y0, x1, y1, body, tab, notch, w) in enumerate(FOLDERS):
    h = w / 2; l, t, r, b, m = x0 + h, y0 + h, x1 - h, y1 - h, body + h; R = (x1 - x0) * .115 - h * .4; tip = tab - h * .5; low = notch - h * .1; c = R * .55
    d = f'M{n(l)} {n(t + R)}Q{n(l)} {n(t)} {n(l + R)} {n(t)}H{n(tip - c)}Q{n(tip)} {n(t)} {n(tip + c * .6)} {n(t + c * .75)}L{n(low)} {n(m)}H{n(r - R)}Q{n(r)} {n(m)} {n(r)} {n(m + R)}V{n(b - R)}Q{n(r)} {n(b)} {n(r - R)} {n(b)}H{n(l + R)}Q{n(l)} {n(b)} {n(l)} {n(b - R)}Z'
    outlines.append(f'<path fill="#1ac4ff" stroke="#1ac4ff" d="{d}"/>')
    cx = (x0 + x1) / 2; inside = lambda f: y0 + w + (y1 - y0 - 2 * w) * f
    defs.append(f'<linearGradient id="f{i}" x2="0" y2="1">' + ''.join(f'<stop offset="{f}" stop-color="{colour(cx - (cx - x0) * .35, inside(f if f else .03))}"/>' for f in (0, .2, .35, .5, .65, .8, .92)) + f'<stop offset="1" stop-color="{colour(cx, y1 - w * 1.5)}"/></linearGradient>')
    defs.append(f'<linearGradient id="e{i}" x2="0" y2="1"><stop stop-color="{colour(x0 + (tab - x0) * .5, y0 + h)}"/><stop offset=".45" stop-color="{colour(x0 + h, (y0 + y1) / 2)}"/><stop offset="1" stop-color="{colour(cx, y1 - h)}"/></linearGradient><clipPath id="c{i}"><path d="{d}"/></clipPath>')
    far, s = when(cx, y1); s = s if not far else 1120 - y1
    folders.append(f'<g class="n" style="animation-delay:{min(TIME, s * pace):.2f}s"><path fill="url(#f{i})" d="{d}"/><g clip-path="url(#c{i})"><path filter="url(#in)" fill="none" stroke="{colour(x0 + h, y1 - R * 2)}" stroke-width="{n(w * 1.7)}" stroke-opacity=".6" d="{d}"/></g><path fill="none" stroke="url(#e{i})" stroke-width="{n(w)}" stroke-linejoin="round" d="{d}"/></g>')

shapes = ''.join(f'<path stroke-width="{n(w)}" d="M{"L".join(n(x) + " " + n(y) for x, y in p)}"/>' for w, p in lit)
glow = f'<g class="g" filter="url(#glow)"><g fill="none" stroke="#0a5ce0">{shapes}</g>' + ''.join(f'<rect x="{n(a)}" y="{n(b)}" width="{n(c - a)}" height="{n(d - b)}" fill="#0a94f0"/>' for a, b, c, d in NODES) + ''.join(outlines) + '</g>'
css = '.t{fill:none;stroke-linejoin:miter;stroke-dasharray:1 2;animation:t linear both}.n{transform-box:fill-box;transform-origin:center;animation:n .3s cubic-bezier(.2,1.3,.4,1) both}.g{animation:g .6s 1s ease-out both}@keyframes t{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes n{from{transform:scale(0)}}@keyframes g{from{opacity:0}}'
svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="42 42 1172 1172"><style>{css}</style><defs><filter id="glow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="12"/></filter><filter id="in" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.5"/></filter>{"".join(defs)}</defs>{glow}{"".join(traces)}{"".join(nodes)}{"".join(folders)}</svg>\n'
(root / 'src/ui/assets/splash.svg').write_text(svg, encoding='utf8', newline='\n')
print(len(svg), 'bytes; last tip at', TIME, 's')
