#!/bin/sh
# Makes lpx64's brand pictures with Chrome (headless):
#   brand/word-mark.svg     the name in Montserrat, the numbers in the brand colour, font built in,
#                           dark text on light backgrounds and light text on dark ones (e.g. in the README)
#   icons/*.png             the app icons, from brand/logo-mark.svg
# Run it again after changing logo-mark.svg, the name below, or --brand in src/editor.html.

# ---- settings -------------------------------------------------------------
WORDMARK="lpx<b>64</b>"   # lowercase, no spaces; the parts in <b> (the numbers) get the brand colour
# ---------------------------------------------------------------------------

cd "$(dirname "$(readlink -f "$0")")/.." || exit 1   # the app folder
CHROME=""
for c in google-chrome google-chrome-stable chromium chromium-browser; do
  command -v "$c" >/dev/null 2>&1 && { CHROME="$c"; break; }
done
[ -n "$CHROME" ] || { echo "make-brand.sh needs Google Chrome or Chromium" >&2; exit 1; }
export CHROME WORDMARK

exec python3 - <<'PY'
import base64, html, os, re, subprocess, tempfile
APP = os.getcwd()
CHROME, WM = os.environ["CHROME"], os.environ["WORDMARK"]
brand = (re.search(r"--brand:\s*(#[0-9a-fA-F]{3,8})", open("src/editor.html").read()) or [None, "#e0843a"])[1]
work = tempfile.mkdtemp(prefix="brand-")
font = os.path.join(APP, "fonts", "montserrat.woff")
mark = os.path.join(APP, "brand", "logo-mark.svg")

def chrome(*args, out=False):
    r = subprocess.run([CHROME, "--headless", "--disable-gpu", "--hide-scrollbars", "--no-first-run", *args],
                       stdout=subprocess.PIPE if out else subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, text=True)
    return r.stdout

# ---- the word mark: measure the name in Montserrat, then write the SVG with the font built in
STYLE = "text { font: 800 48px M, Montserrat, sans-serif; letter-spacing: -0.7px; fill: #1d2126; } .accent { font-weight: 700; fill: %s; }" % brand
# <b>12</b>card -> <tspan class="accent">12</tspan>card
parts = re.split(r"(<b>.*?</b>)", WM)
TEXT = '<text x="4" y="48">' + "".join(f'<tspan class="accent">{html.escape(p[3:-4])}</tspan>' if p.startswith("<b>") else html.escape(p) for p in parts) + "</text>"
page = os.path.join(work, "measure.html")
open(page, "w").write(f"""<!DOCTYPE html><html><head><style>@font-face {{ font-family: M; src: url("file://{font}"); font-weight: 100 900; }}</style></head>
<body><svg xmlns="http://www.w3.org/2000/svg" width="2000" height="64"><style>{STYLE}</style>{TEXT}</svg><pre id="out"></pre>
<script>document.fonts.load('800 48px M').then(() => document.fonts.ready).then(() => {{
  const b = document.querySelector('text').getBBox(); document.getElementById('out').textContent = 'W=' + Math.ceil(b.x + b.width + 4); }});</script></body></html>""")
w = int(re.search(r"W=(\d+)", chrome("--virtual-time-budget=3000", "--dump-dom", "file://" + page, out=True)).group(1))
b64 = base64.b64encode(open(font, "rb").read()).decode()
open(os.path.join(APP, "brand", "word-mark.svg"), "w").write(f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} 64" width="{w}" height="64">
  <!-- word mark, made by brand/make-brand.sh: do not edit by hand. Montserrat (SIL OFL, see fonts/OFL-Montserrat.txt) is built in. -->
  <style>
    @font-face {{ font-family: M; src: url(data:font/woff;base64,{b64}) format("woff"); font-weight: 100 900; }}
    {STYLE}
    @media (prefers-color-scheme: dark) {{ text {{ fill: #e7e9ec; }} }}
  </style>
  {TEXT}
</svg>
""")
print(f"brand/word-mark.svg  {w}×64")

# ---- the icons, from the logo mark
os.makedirs("icons", exist_ok=True)
def icon(name, size, bg="transparent", scale=1.0):
    inner = round(size * scale); pad = (size - inner) // 2
    p = os.path.join(work, name + ".html")
    open(p, "w").write(f'<html><body style="margin:0;background:{bg}"><img src="file://{mark}" style="display:block;width:{inner}px;height:{inner}px;margin:{pad}px"></body></html>')
    chrome(f"--window-size={size},{size}", "--default-background-color=00000000", "--virtual-time-budget=1000",
           "--screenshot=" + os.path.join(APP, "icons", name + ".png"), "file://" + p)
    print(f"icons/{name}.png  {size}×{size}")
icon("icon-192", 192)
icon("icon-512", 512)
tile = (re.search(r'<rect[^>]*fill="(#[0-9a-fA-F]+)"', open(mark).read()) or [None, "#3a3f46"])[1]
icon("icon-maskable-512", 512, bg=tile, scale=0.8)      # maskable: the system cuts its own shape, so fill the square
icon("apple-touch-icon", 180, bg=tile, scale=0.86)      # iOS rounds the corners itself and wants no transparency
icon("favicon-32", 32)
PY
