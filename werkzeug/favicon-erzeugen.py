"""Favicon-Set OPM (Auftrag DG 05.12.2026). Aufruf: venv/bin/python -I erzeuge.py <repo> <zielordner>

- favicon.svg: vereinfachte Fassung fuer 16/32 px - dunkler Kreis #09090b, duenner Ring #9d4eff,
  "ME" in Inter 700 (als Pfade, kein Schriftladen im Favicon), #f2f1ee, optisch zentriert.
- ab 48 px: das echte Zeichen (medien/opm-zeichen-gross.png, rund), auf #09090b.
"""
import json
import sys
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image

repo, ziel = Path(sys.argv[1]), Path(sys.argv[2])
ziel.mkdir(parents=True, exist_ok=True)

GRUND, RING, HELL = '#09090b', '#9d4eff', '#f2f1ee'

# ---------- SVG: ME aus Inter 700 ----------
font = instantiateVariableFont(TTFont(repo / 'schriften/inter.woff2'), {'wght': 700, 'opsz': 14})
gs = font.getGlyphSet()
cmap = font.getBestCmap()
upm = font['head'].unitsPerEm
KAPITAL = 10.5         # Versalhoehe in Einheiten des 32er-Rasters
skala = KAPITAL / font['OS/2'].sCapHeight
LAUFWEITE = -0.02 * upm  # leicht enger, damit ME als Zeichen zusammenhaelt

# Glyphen nebeneinander setzen (in Schrift-Einheiten), Tinte messen
teile, x = [], 0.0
for zeichen in 'ME':
    name = cmap[ord(zeichen)]
    teile.append((name, x))
    x += gs[name].width + LAUFWEITE
bp = BoundsPen(gs)
for name, dx in teile:
    gs[name].draw(TransformPen(bp, (1, 0, 0, 1, dx, 0)))
xmin, ymin, xmax, ymax = bp.bounds
breite, hoehe = (xmax - xmin) * skala, (ymax - ymin) * skala
# Mitte der Tinte auf die Kreismitte; optisch 0,2 nach oben (Versalien wirken sonst tief)
ox = 16 - breite / 2 - xmin * skala
oy = 16 + hoehe / 2 + ymin * skala - 0.2
pfad = SVGPathPen(gs, ntos=lambda v: f'{v:.2f}'.rstrip('0').rstrip('.'))
for name, dx in teile:
    gs[name].draw(TransformPen(pfad, (skala, 0, 0, -skala, ox + dx * skala, oy)))
svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">'
    f'<circle cx="16" cy="16" r="16" fill="{GRUND}"/>'
    f'<circle cx="16" cy="16" r="14.25" fill="none" stroke="{RING}" stroke-width="2"/>'
    f'<path fill="{HELL}" d="{pfad.getCommands()}"/>'
    '</svg>\n'
)
(ziel / 'favicon.svg').write_text(svg, encoding='utf-8')

# ---------- ab 48 px: das echte Zeichen ----------
zeichen = Image.open(repo / 'medien/opm-zeichen-gross.png').convert('RGBA')


def echt(groesse, anteil=1.0):
    """Das runde Zeichen auf #09090b; anteil = Durchmesser im Verhaeltnis zur Kantenlaenge."""
    feld = Image.new('RGBA', (groesse, groesse), GRUND)
    d = round(groesse * anteil)
    klein = zeichen.resize((d, d), Image.LANCZOS)
    feld.alpha_composite(klein, ((groesse - d) // 2, (groesse - d) // 2))
    return feld.convert('RGB')


for name, groesse, anteil in [('apple-touch-icon.png', 180, 1.0), ('icon-192.png', 192, 1.0), ('icon-512.png', 512, 1.0),
                               # maskable: 10 % Rand je Seite (20 % gesamt) -> Zeichen 80 %, genau die sichere Zone (Kreis 80 %)
                               ('icon-maskable-512.png', 512, 0.8)]:
    echt(groesse, anteil).save(ziel / name, optimize=True)
echt(48).save(ziel / 'favicon-48.png', optimize=True)

# ---------- 16 px: von Hand auf das Pixelraster gesetzt ----------
# Inter ist bei 5 px Versalhoehe keine Schrift mehr, nur Kantenglaettung - deshalb "ME" als Pixel
# (1-px-Striche, M 5x5, E 4x5, 1 px Abstand), Kreis und Ring aus achtfacher Aufloesung verkleinert.
from PIL import ImageDraw
gross = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
z = ImageDraw.Draw(gross)
z.ellipse((0, 0, 127, 127), fill=GRUND)
z.ellipse((4, 4, 123, 123), outline=RING, width=9)
p16 = gross.resize((16, 16), Image.LANCZOS)
M = ['X...X', 'XX.XX', 'X.X.X', 'X...X', 'X...X']
E = ['XXXX', 'X...', 'XXX.', 'X...', 'XXXX']
hell = tuple(int(HELL[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
for y, (m, e) in enumerate(zip(M, E)):
    for x, c in enumerate(m + '.' + e):
        if c == 'X':
            p16.putpixel((3 + x, 5 + y), hell)
p16.save(ziel / 'favicon-16x16.png', optimize=True)

manifest = {
    'name': 'OPM · One Project Me', 'short_name': 'OPM',
    'icons': [
        {'src': '/icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
        {'src': '/icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
        {'src': '/icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
    ],
    'theme_color': GRUND, 'background_color': GRUND, 'display': 'browser',
}
(ziel / 'site.webmanifest').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print('svg', len(svg), 'Bytes; Tinte', round(breite, 2), 'x', round(hoehe, 2))
