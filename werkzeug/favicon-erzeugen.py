"""Favicon-Set OPM (Auftrag DG 05.12.2026, Aenderung spaet am selben Tag). Aufruf: venv/bin/python -I erzeuge.py <repo> <zielordner>

DG: 32er, 48er und favicon.svg = das ECHTE Zeichen (eng beschnitten, rund, auf #09090b, leicht nachgeschaerft,
minimal aufgehellt); NUR 16 px bleibt die vereinfachte Fassung (Ring + ME). Grosse Icons unveraendert.

- favicon.svg: vereinfachte Fassung fuer 16/32 px - dunkler Kreis #09090b, duenner Ring #9d4eff,
  "ME" in Inter 700 (als Pfade, kein Schriftladen im Favicon), #f2f1ee, optisch zentriert.
- ab 48 px: das echte Zeichen (medien/opm-zeichen-gross.png, rund), auf #09090b.
"""
import json
import sys
from pathlib import Path

from PIL import Image

repo, ziel = Path(sys.argv[1]), Path(sys.argv[2])
ziel.mkdir(parents=True, exist_ok=True)

GRUND, RING, HELL = '#09090b', '#9d4eff', '#f2f1ee'

# ---------- ab 48 px: das echte Zeichen ----------
zeichen = Image.open(repo / 'medien/opm-zeichen-gross.png').convert('RGBA')


from PIL import ImageDraw, ImageEnhance, ImageFilter
import base64, io


def kreismaske(groesse):
    """Exakter Kreis ueber die ganze Flaeche, kantengeglaettet (achtfach gezeichnet, dann verkleinert)."""
    m = Image.new('L', (groesse * 8, groesse * 8), 0)
    ImageDraw.Draw(m).ellipse((0, 0, groesse * 8 - 1, groesse * 8 - 1), fill=255)
    return m.resize((groesse, groesse), Image.LANCZOS)


def rund(groesse, schaerfen=True):
    """DG 05.12.2026, zweite Fassung: NUR der Kreis, aussen 100 % transparent. Das Zeichen ist schon eng am aeusseren
    Ring beschnitten (Ring beginnt am Rand, gemessen); innen dunkel #09090b, wo die Vorlage durchscheint.
    Fuer die Tab-Groessen leicht nachgeschaerft und minimal aufgehellt, damit es im dunklen Tab nicht absaeuft."""
    z = zeichen.resize((groesse, groesse), Image.LANCZOS)
    rgb = Image.new('RGB', (groesse, groesse), GRUND)
    rgb.paste(z, (0, 0), z)
    if schaerfen:
        rgb = ImageEnhance.Brightness(rgb).enhance(1.10)
        rgb = rgb.filter(ImageFilter.UnsharpMask(radius=0.6, percent=70, threshold=0))
    rgb.putalpha(kreismaske(groesse))
    return rgb


def mit_grund(groesse, anteil):
    """apple-touch und maskable: das System verlangt vollen Hintergrund - #09090b, Zeichen rund in der Mitte."""
    feld = Image.new('RGBA', (groesse, groesse), GRUND)
    d = round(groesse * anteil)
    feld.alpha_composite(rund(d, schaerfen=False), ((groesse - d) // 2, (groesse - d) // 2))
    return feld.convert('RGB')


for name, groesse in [('favicon-32x32.png', 32), ('favicon-48.png', 48), ('icon-192.png', 192), ('icon-512.png', 512)]:
    rund(groesse).save(ziel / name, optimize=True)
# apple-touch: Kreis 80 % der Kantenlaenge (DG: "ca. 80 %"); maskable: 76 %, also innerhalb der Sicherheitszone
# (Kreis mit 80 % Durchmesser), nicht auf ihrer Kante.
mit_grund(180, 0.80).save(ziel / 'apple-touch-icon.png', optimize=True)
mit_grund(512, 0.76).save(ziel / 'icon-maskable-512.png', optimize=True)

puffer = io.BytesIO()
rund(64).save(puffer, format='PNG', optimize=True)
svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">'
    '<defs><clipPath id="k"><circle cx="16" cy="16" r="16"/></clipPath></defs>'
    f'<image width="32" height="32" clip-path="url(#k)" href="data:image/png;base64,{base64.b64encode(puffer.getvalue()).decode()}"/>'
    '</svg>\n'
)
(ziel / 'favicon.svg').write_text(svg, encoding='utf-8')

# ---------- 16 px: von Hand auf das Pixelraster gesetzt ----------
# Inter ist bei 5 px Versalhoehe keine Schrift mehr, nur Kantenglaettung - deshalb "ME" als Pixel
# (1-px-Striche, M 5x5, E 4x5, 1 px Abstand), Kreis und Ring aus achtfacher Aufloesung verkleinert.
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
print('svg', len(svg), 'Bytes')
