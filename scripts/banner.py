"""Builds docs/banner.svg: one self-contained animated file (GitHub does not load external assets inside an SVG)."""
import base64, io, pathlib
from PIL import Image
root = pathlib.Path(__file__).parent.parent
buf = io.BytesIO(); Image.open(root / 'docs/logo.webp').convert('RGB').resize((720, 720), Image.LANCZOS).save(buf, 'WEBP', quality=86)
art = base64.b64encode(buf.getvalue()).decode()
font = base64.b64encode((root / 'node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-wdth-normal.woff2').read_bytes()).decode()
colors = [('#338ced', 21), ('#e76624', 30), ('#00a888', 6), ('#d28e05', 20), ('#e24d8b', 11), ('#0aac23', 4), ('#9887ef', 8)]
x, bars = 0, ''
for i, (c, w) in enumerate(colors):
    px = w * 6.1; bars += f'<rect class="b" style="animation-delay:{1.0 + i * .09:.2f}s" x="{x:.1f}" width="{px - 4:.1f}" height="14" rx="3" fill="{c}"/>'; x += px
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 420" role="img" aria-label="CekSize+. See what fills your disk.">
<defs>
<linearGradient id="w" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".44" stop-color="#fff"/><stop offset=".56" stop-color="#000"/></linearGradient>
<linearGradient id="s" x1="0" y1="1" x2="0" y2="0"><stop offset=".42" stop-color="#000"/><stop offset=".5" stop-color="#fff"/><stop offset=".58" stop-color="#000"/></linearGradient>
<radialGradient id="e"><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>
<mask id="grow"><rect class="g" x="70" y="-440" width="420" height="920" fill="url(#w)"/></mask>
<mask id="surge"><rect class="u" x="70" y="-440" width="420" height="920" fill="url(#s)"/></mask>
<mask id="round"><circle cx="280" cy="210" r="206" fill="url(#e)"/></mask>
<filter id="hot" color-interpolation-filters="sRGB"><feColorMatrix values="1.5 .35 0 0 0  0 1.6 0 0 0  0 0 1 0 0  0 0 0 1 0"/><feGaussianBlur stdDeviation="1.2"/></filter>
<clipPath id="c"><rect width="1280" height="420" rx="18"/></clipPath>
</defs>
<style>
@font-face {{ font-family: Mona; src: url(data:font/woff2;base64,{font}) format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; }}
text {{ font-family: Mona, system-ui, sans-serif; fill: #e9fbff; }}
.g {{ animation: g 1.6s cubic-bezier(.35,0,.2,1) both; }} @keyframes g {{ from {{ transform: translateY(445px); }} to {{ transform: translateY(-20px); }} }}
.u {{ animation: u 5s 1.8s linear infinite both; }} @keyframes u {{ from {{ transform: translateY(260px); }} 60%, to {{ transform: translateY(-260px); }} }}
.t {{ animation: t .9s .5s cubic-bezier(.2,.8,.2,1) both; }} .t2 {{ animation-delay: .75s; }} @keyframes t {{ from {{ opacity: 0; transform: translateX(-22px); }} }}
.b {{ transform-box: fill-box; transform-origin: left; animation: b .7s cubic-bezier(.2,.8,.2,1) both; }} @keyframes b {{ from {{ transform: scaleX(0); }} }}
@media (prefers-reduced-motion: reduce) {{ .g, .t, .b {{ animation: none; }} .u {{ display: none; }} }}
</style>
<g clip-path="url(#c)"><rect width="1280" height="420" fill="#01002e"/>
<g mask="url(#round)"><image id="i" mask="url(#grow)" x="70" y="0" width="420" height="420" href="data:image/webp;base64,{art}"/><g mask="url(#surge)"><use href="#i" filter="url(#hot)"/></g></g>
<text class="t" x="562" y="196" font-size="96" style="font-weight:780;font-stretch:122%;letter-spacing:-.02em">CekSize+</text>
<text class="t t2" x="566" y="246" font-size="28" style="font-weight:450;fill:#a0abdf">See what fills your disk.</text>
<g transform="translate(566 288)">{bars}</g></g></svg>'''
(root / 'docs/banner.svg').write_text(svg, encoding='utf8'); print(len(svg) // 1024, 'KB')
