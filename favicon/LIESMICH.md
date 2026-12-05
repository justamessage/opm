# Favicon-Set OPM (DG 05.12.2026, zweite Fassung)

Ausgeliefert unter `/` (bau.mjs, `FAVICON_DATEIEN`) und auf allen Seiten eingebunden (`FAVICON`).

Grundregel (DG): **nur der Kreis, alles außerhalb 100 % transparent.**

- **favicon.svg, favicon-32x32.png, ICO-Ebenen 32 und 48, icon-192.png, icon-512.png:** das echte Zeichen aus
  `medien/opm-zeichen-gross.png`, rund freigestellt am äußeren Ring, kantengeglättet, außen transparent;
  leicht nachgeschärft und minimal aufgehellt. Das SVG trägt das Zeichen als eingebettetes PNG (64 px) mit
  kreisförmigem clipPath.
- **favicon-16x16.png und ICO-Ebene 16:** vereinfacht – dunkler Kreis `#09090b`, Ring `#9d4eff`, „ME“ `#f2f1ee`
  auf das Pixelraster gesetzt; außen transparent.
- **apple-touch-icon.png (180) und icon-maskable-512.png:** voller Hintergrund `#09090b` (verlangt das System),
  Zeichen rund in der Mitte – 80 % bei apple-touch, 76 % bei maskable (innerhalb der Sicherheitszone von 80 %).

Neu erzeugen (Python mit `pillow`):

    python3 werkzeug/favicon-erzeugen.py . favicon
    node werkzeug/favicon-klein.mjs favicon
