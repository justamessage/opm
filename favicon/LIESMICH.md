# Favicon-Set OPM (DG 05.12.2026)

Ausgeliefert unter `/` (bau.mjs, `FAVICON_DATEIEN`) und auf allen Seiten eingebunden (`FAVICON`).

- **16/32 px:** vereinfacht – dunkler Kreis `#09090b`, Ring `#9d4eff`, „ME“ in Inter 700 als Pfad, `#f2f1ee`.
  `favicon.svg` (Vektor) und `favicon-32x32.png` daraus; `favicon-16x16.png` ist auf das Pixelraster
  gesetzt (bei 5 px Versalhöhe ist Inter keine lesbare Schrift mehr).
- **ab 48 px:** das echte Zeichen aus `medien/opm-zeichen-gross.png`, rund, auf `#09090b`
  (`favicon.ico` 48er-Eintrag, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`).
- **maskable:** Zeichen auf 80 % (10 % Rand je Seite = sichere Zone).

Neu erzeugen (Python mit `pillow fonttools brotli`, Node mit `playwright`):

    python3 werkzeug/favicon-erzeugen.py . favicon
    node werkzeug/favicon-klein.mjs favicon
