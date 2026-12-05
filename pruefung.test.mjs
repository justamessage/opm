/**
 * Die Startseite von oneproject.me gegen den Auftrag von DG (19.09.2026).
 *
 *   "Datei: opm.html (schicke ich mit) wird die neue Startseite"
 *   "Der Katalog der vier Programme fällt weg [...] LOoNATIC ist ab jetzt die
 *    Challenge INNERHALB von OPM, LEGACY kommt nicht vor."
 *   "Das Quiz auf oneproject.me fällt komplett weg, samt der Navigation
 *    "Programme" und "Test"." / ""© 2025" fällt weg."
 *   "Der Fuß enthält KEINEN Hinweis auf HIGHERPlan und keinen Claim, nur
 *    Impressum / Datenschutz / AGB. [...] Bitte nicht "wiederherstellen"."
 *   "FORMULAR — harte Bedingung: action="__WARTELISTE_ENDPUNKT__" ist ein
 *    Platzhalter. [...] Wenn das nicht vollständig läuft: Seite OHNE Formular
 *    deployen und den Kasten durch eine Zeile ersetzen, dass die Liste in Kürze
 *    öffnet. Ein Feld, das Adressen annimmt und verliert, deployen wir nicht."
 *   "Der gestrichelte Kasten "Hier fehlt dein Teil" (LOoNATIC-Zahlen) darf nie
 *    in Produktion erscheinen, gleiche Lösung wie auf der anderen Seite."
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { bauen, entwurfAus, PLATZHALTER, VERBOTEN_RECHT, pruefeRechtsseite, ohneKasten, ohneNotizen, pruefeMedien, ohneNypAbschnitt, FAVICON, FAVICON_DATEIEN, faviconSetzen } from './bau.mjs';

const lies_bau = () => readFileSync(new URL('./bau.mjs', import.meta.url), 'utf8');

const QUELLE = readFileSync(new URL('./opm.html', import.meta.url), 'utf8');
const sichtbar = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const LIVE = bauen(QUELLE, { entwurf: false });
const VORSCHAU = bauen(QUELLE, { entwurf: true });

// DG 19.09.2026, zweite Fassung (opm-2.html): <link rel="icon"> als eingebettetes SVG.
// Einzige Aenderung daran, von DG angeordnet: "/agb: Es gibt aktuell keinen Vertrag und keinen
// Verkauf. Bitte den AGB-Link vorerst aus dem Fuß entfernen [...] Er kommt zurück, wenn die
// Mitgliedschaft kostenpflichtig wird."

// DG 05.12.2026: Favicon-Set aus dem OPM-Zeichen fuer /nyp/ UND die Startseite, "das bisherige ersetzen".
test('Favicon: das Set (ICO, SVG, 16/32 PNG, Apple, Manifest) einmal im <head>, kein altes eingebettetes SVG', () => {
  const kopf = LIVE.slice(0, LIVE.indexOf('</head>'));
  assert.ok(kopf.includes(FAVICON), 'das Set steht im <head>');
  assert.equal((LIVE.match(/rel="icon"/g) || []).length, 4);
  assert.doesNotMatch(LIVE, /rel="icon" href="data:/);
  for (const d of FAVICON_DATEIEN) assert.ok(existsSync(new URL(`./favicon/${d}`, import.meta.url)), d);
});

// DG 05.12.2026 spaet: "favicon-32x32.png, favicon.ico (32er und 48er Ebene) und favicon.svg: das ECHTE OPM-Zeichen
// [...] eng beschnitten, rund, auf #09090b, leicht nachgeschaerft und minimal aufgehellt [...] favicon.svg darf das
// Zeichen als eingebettetes PNG enthalten. NUR favicon-16x16.png und die 16er Ebene im .ico bleiben die vereinfachte
// Fassung (Ring + "ME")." Unterscheidungsmerkmal: das echte Zeichen hat Gold und Violett in vielen Toenen, die
// vereinfachte Fassung nur drei Farben plus Kantenglaettung zwischen ihnen.
test('Favicon: 32/48/SVG sind das echte Zeichen, nur 16 bleibt vereinfacht', async () => {
  const svg = readFileSync(new URL('./favicon/favicon.svg', import.meta.url), 'utf8');
  const bild = svg.match(/<image [^>]*href="data:image\/png;base64,([A-Za-z0-9+/=]+)"/);
  assert.ok(bild, 'SVG traegt das Zeichen als eingebettetes PNG');
  assert.doesNotMatch(svg.replace(bild[0], '').replace('url(#k)', ''), /href=|src=|url\(/, 'kein Verweis nach aussen');
  assert.doesNotMatch(svg, /<path /, 'kein ME-Pfad mehr im SVG');
  const ico = readFileSync(new URL('./favicon/favicon.ico', import.meta.url));
  const eintrag = (i) => ico.subarray(ico.readUInt32LE(6 + 16 * i + 12), ico.readUInt32LE(6 + 16 * i + 12) + ico.readUInt32LE(6 + 16 * i + 8));
  const p16 = readFileSync(new URL('./favicon/favicon-16x16.png', import.meta.url));
  const p32 = readFileSync(new URL('./favicon/favicon-32x32.png', import.meta.url));
  assert.ok(eintrag(0).equals(p16), 'ICO 16 = favicon-16x16.png (vereinfacht)');
  assert.ok(eintrag(1).equals(p32), 'ICO 32 = favicon-32x32.png (echtes Zeichen)');
  // Farbvielfalt ueber den Pixelinhalt (zlib-Rohdaten); Positivkontrolle: 16 (vereinfacht) liegt klar darunter.
  const { inflateSync } = await import('node:zlib');
  const farben = (png) => {
    const idat = []; for (let o = 8; o < png.length;) { const n = png.readUInt32BE(o); const t = png.subarray(o + 4, o + 8).toString(); if (t === 'IDAT') idat.push(png.subarray(o + 8, o + 8 + n)); o += 12 + n; }
    const w = png.readUInt32BE(16); const roh = inflateSync(Buffer.concat(idat)); const f = new Set();
    // nur echte RGBA-Bilder ohne Filter-Rueckrechnung: grob, aber als Vielfaltsmass reicht die Menge der Rohbytes-Tripel
    for (let i = 0; i + 2 < roh.length; i += 4) f.add((roh[i] << 16) | (roh[i + 1] << 8) | roh[i + 2]);
    return f.size;
  };
  assert.ok(farben(p32) > 2 * farben(p16), `32 echt (${farben(p32)}) gegen 16 vereinfacht (${farben(p16)})`);
  assert.ok(farben(eintrag(2)) > 2 * farben(p16), `48 echt (${farben(eintrag(2))})`);
});

test('Favicon-Dateien: Groessen stimmen, ICO mit 16/32/48, Manifest mit Name und Farben', () => {
  const masse = (d) => { const b = readFileSync(new URL(`./favicon/${d}`, import.meta.url)); assert.equal(b.subarray(1, 4).toString(), 'PNG', d); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  for (const [d, g] of [['favicon-16x16.png', 16], ['favicon-32x32.png', 32], ['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512]]) assert.deepEqual(masse(d), [g, g], d);
  const ico = readFileSync(new URL('./favicon/favicon.ico', import.meta.url));
  assert.deepEqual([ico.readUInt16LE(2), ico.readUInt16LE(4)], [1, 3], 'ICO mit drei Bildern');
  assert.deepEqual([0, 1, 2].map((i) => ico.readUInt8(6 + 16 * i)), [16, 32, 48]);
  const m = JSON.parse(readFileSync(new URL('./favicon/site.webmanifest', import.meta.url), 'utf8'));
  assert.equal(m.name, 'OPM · One Project Me');
  assert.equal(m.theme_color, '#09090b');
  assert.equal(m.background_color, '#09090b');
  assert.deepEqual(m.icons.map((i) => [i.src, i.sizes, i.purpose || 'any']), [['/icon-192.png', '192x192', 'any'], ['/icon-512.png', '512x512', 'any'], ['/icon-maskable-512.png', '512x512', 'maskable']]);
  assert.match(lies_bau(), /for \(const d of FAVICON_DATEIEN\) cpSync/);
  assert.match(readFileSync(new URL('./netlify.toml', import.meta.url), 'utf8'), /for = "\/site\.webmanifest"\s*\n\s*\[headers\.values\]\s*\n\s*Content-Type = "application\/manifest\+json; charset=utf-8"/);
});



test('Arbeitsnotizen gehen nie live - die Regel gilt weiter, auch ohne Notiz in der Vorlage', () => {
  // v2 bringt keine "Hier fehlt dein Teil"-Kaesten mehr mit. Die Regel bleibt:
  // waere eine da, duerfte sie nur im Deploy-Preview erscheinen.
  assert.doesNotMatch(QUELLE, /<div class="offen">/, 'die neue Vorlage hat keine');
  assert.doesNotMatch(LIVE, /class="offen"|Hier fehlt dein Teil/);
  for (const env of [{}, { CONTEXT: 'production' }, { CONTEXT: 'dev' }]) assert.equal(entwurfAus(env), false, JSON.stringify(env));
  for (const env of [{ CONTEXT: 'deploy-preview' }, { CONTEXT: 'branch-deploy' }]) assert.equal(entwurfAus(env), true, JSON.stringify(env));
  assert.match(readFileSync(new URL('./bau.mjs', import.meta.url), 'utf8'), /entwurf: entwurfAus\(process\.env\)/);
  // Gegenprobe an der Funktion selbst: mit Notiz greift der Schnitt.
  const probe = '<p>a</p><div class="offen">geheim</div><p>b</p>';
  assert.doesNotMatch(ohneNotizen(probe, false), /geheim/);
  assert.match(ohneNotizen(probe, true), /geheim/);
});

test('Kein LEGACY, kein ©, keine Navigation - die Ansagen vom 19.09.2026 gelten weiter', () => {
  // Was sich geaendert hat: die Seite HAT wieder ein Quiz und ein Skript, beides
  // gewollt (DG 20.09.2026). Der Programmkatalog bleibt weg.
  const t = sichtbar(LIVE);
  assert.doesNotMatch(t, /LEGACY|©/);
  assert.doesNotMatch(LIVE, /<nav\b/);
  assert.doesNotMatch(t, /\bProgramme\b/, 'kein Katalog');
});

test('Fuß: kein HIGHERPlan, kein Claim, kein AGB-Link - Ansage vom 19.09.2026', () => {
  // DG 20.09.2026: "Die Ansage vom 19.09. gilt weiter. Die Regel war in meiner
  // Vorlage nur nicht mitgenommen." Also nimmt der Bau sie wieder heraus.
  assert.match(QUELLE, /<span>HIGHERPlan GmbH<\/span>/, 'Positivkontrolle: die Vorlage hat den Hinweis');
  const fuss = LIVE.slice(LIVE.indexOf('<footer>'), LIVE.indexOf('</footer>') + 9);
  assert.equal(sichtbar(fuss), 'OPM / One Project Me Impressum Datenschutz');
  for (const p of ['/impressum', '/datenschutz']) assert.match(fuss, new RegExp(`href="${p}"`), p);
  assert.doesNotMatch(LIVE, /href="\/agb"/, 'kein Vertrag, kein Verkauf');
  assert.doesNotMatch(LIVE, /HIGHERPlan|höheren Plan|class="claim"/i);
});

test('Keine fremden Ressourcen: keine Schrift, kein Bild, kein Film, kein Skript von anderen Servern', () => {
  // rel="alternate" (hreflang, seit 10.10.2026) laedt der Browser nicht - ein Verweis, keine Datei.
  assert.doesNotMatch(LIVE.replace(/<link rel="alternate"[^>]*>/g, ''), /<(link|script|img|iframe|video|source|track)\b[^>]*(src|href|poster)="(https?:)?\/\//i);
  assert.doesNotMatch(LIVE, /fonts\.googleapis|fonts\.gstatic|@import/);
  // Die Datenschutzerklaerung sagt: "Es werden keine Inhalte von fremden
  // Servern nachgeladen." Der Kopffilm liegt deshalb im eigenen dist/.
  assert.match(lies('datenschutz.html'), /keine Inhalte von fremden Servern nachgeladen/);
});

// ---------------------------------------------------------------------------
// Kopffilm (DG 20.09.2026): das OPM-Zeichen als Bewegtbild im Kopf.
// ---------------------------------------------------------------------------

test('Kopffilm: tonlos, in Schleife, ohne Bedienelemente - und aus dem Weg der Tastatur', () => {
  const tag = LIVE.match(/<video\b[^>]*>/);
  assert.ok(tag, 'ein <video> im Kopf');
  for (const a of ['autoplay', 'muted', 'loop', 'playsinline']) assert.match(tag[0], new RegExp(`\\b${a}\\b`), a);
  assert.doesNotMatch(tag[0], /\bcontrols\b/, 'kein Bedienelement - der Film ist Kulisse, nicht Inhalt');
  assert.match(tag[0], /tabindex="-1"/, 'kein Halt beim Durchtabben');
  assert.match(LIVE, /<div class="hero-film" aria-hidden="true">/, 'Kulisse bleibt der Vorlesesoftware verborgen');
  assert.equal((LIVE.match(/<video\b/g) || []).length, 1, 'genau einer');
});

test('Kopffilm: Standbild trägt, wenn der Film nicht läuft - Ladezeit oder abgeschaltete Bewegung', () => {
  assert.match(LIVE, /poster="\/medien\/kopf\.jpg"/);
  assert.match(LIVE, /\.hero-film\{[^}]*url\("\/medien\/kopf\.jpg"\)/, 'Standbild auch als Untergrund');
  assert.match(LIVE, /@media\(prefers-reduced-motion:reduce\)\{\.hero-film video\{display:none\}\}/);
});

test('Kopffilm: jede angeforderte Datei liegt auch in medien/', () => {
  const gefordert = pruefeMedien(LIVE, (d) => existsSync(new URL(`./medien/${d}`, import.meta.url)));
  assert.deepEqual([...gefordert].sort(), ['kopf.jpg', 'kopf.mp4', 'kopf.webm']);
  assert.throws(() => pruefeMedien('<video poster="/medien/gibtsnicht.jpg">', () => false), /gibtsnicht\.jpg/);
  assert.match(readFileSync(new URL('./bau.mjs', import.meta.url), 'utf8'), /cpSync\(new URL\(`\.\/\$\{MEDIEN\}\//, 'der Bau kopiert medien/ nach dist/');
});

test('Kopffilm bleibt im Rahmen: unter 2 MB, damit der Kopf nicht am Netz hängt', () => {
  for (const [d, grenze] of [['kopf.mp4', 2_000_000], ['kopf.webm', 1_500_000], ['kopf.jpg', 150_000]]) {
    const gross = statSync(new URL(`./medien/${d}`, import.meta.url)).size;
    assert.ok(gross <= grenze, `${d}: ${gross} Bytes, erlaubt sind ${grenze}`);
  }
});

// ---------------------------------------------------------------------------
// Rechtsseiten, DG 19.09.2026: "Betreiber [...] HIGHERPlan GmbH, für beide Seiten."
// (a) Impressum aus HIGHERPlan/oneproject site/impressum.html, "Die drei Platzhalter mit den
//     Werten füllen, die auf dennisgoldhammer.me live stehen: contact@higherplan.co, kein
//     Telefon. USt-IdNr.: NICHT als leeres Feld ausliefern [...] Zeile raus [...] Sonst nichts ändern."
// (b) Datenschutz "analog dennisgoldhammer.me: Netlify vollständig, inklusive Rechtsgrundlage
//     und Hinweis zur Übermittlung in die USA. Alles streichen, was die Seite nicht tut".
// HARTE REGEL: "Kein Deploy einer Seite, auf der "Entwurf", "AUSFUELLEN", "Platzhalter" oder
// "wird ergänzt" sichtbar oder im Quelltext steht. [...] für alle Rechtsseiten in beiden Repos."
// ---------------------------------------------------------------------------
const lies = (d) => readFileSync(new URL(`./recht/${d}`, import.meta.url), 'utf8');
const inhalt = (html) => sichtbar(html.slice(html.indexOf('<h1>'), html.indexOf('<div class="fuss">')));

test('Rechtsseiten: kein "Entwurf", "AUSFUELLEN", "Platzhalter", "wird ergänzt" - weder sichtbar noch im Quelltext', () => {
  for (const w of ['Entwurf', 'ENTWURF', '[AUSFUELLEN]', 'Platzhalter', 'data-platzhalter', 'wird ergänzt', 'werden ergänzt']) assert.match(w, VERBOTEN_RECHT, `Positivkontrolle: ${w}`);
  for (const d of ['impressum.html', 'datenschutz.html']) assert.doesNotMatch(lies(d), VERBOTEN_RECHT, d);
  assert.doesNotMatch(LIVE, VERBOTEN_RECHT, 'auch die ausgelieferte Startseite, samt Kommentaren');
  assert.throws(() => pruefeRechtsseite('impressum.html', '<p>E-Mail: [AUSFUELLEN]</p>'), /AUSFUELLEN/);
  assert.match(readFileSync(new URL('./bau.mjs', import.meta.url), 'utf8'), /pruefeRechtsseite\(d, readFileSync/, 'der Bau prüft jede Rechtsseite');
});

test('Impressum: HIGHERPlan GmbH, Text aus HIGHERPlan/oneproject - nur E-Mail gefüllt, Telefon und USt-Zeile raus', () => {
  assert.equal(inhalt(lies('impressum.html')), [
    'Impressum', 'Angaben gemäß § 5 DDG', 'HIGHERPlan GmbH Dorfstr. 43 39539 Havelberg',
    'Vertreten durch die Geschäftsführer', 'Dennis Goldhammer, Tarek Zeidan',
    'Kontakt', 'E-Mail: contact@higherplan.co', 'Registereintrag', 'Amtsgericht Stendal, HRB 37179',
  ].join(' '));
  assert.match(lies('impressum.html'), /<a href="mailto:contact@higherplan\.co">contact@higherplan\.co<\/a>/);
  assert.doesNotMatch(lies('impressum.html').replace(/<!--[\s\S]*?-->/g, ''), /Telefon|Umsatzsteuer|USt-Id/);
});

test('Datenschutz: Netlify vollständig wie auf dennisgoldhammer.me, nichts, was diese Seite nicht tut', () => {
  // Ohne den Abschnitt #nyp (Warteliste NEW YEAR PROMISE, DG 05.12.2026): er gehoert zu /nyp,
  // nicht zur Startseite, und hat eigene Tests (pruefung-nyp.test.mjs).
  const t = inhalt(ohneNypAbschnitt(lies('datenschutz.html')));
  // woertlich aus dennisgoldhammer.me (vorlage/datenschutz.html, Stand 19.09.2026)
  for (const satz of [
    'Die Seite wird von Netlify, Inc., 101 2nd Street, San Francisco, CA 94105, USA ausgeliefert.',
    'Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse ist, die Seite sicher und zuverlässig bereitzustellen.',
    'Netlify speichert diese Zugriffsprotokolle nach eigener Angabe 30 Tage und löscht sie danach.',
    'mit Netlify besteht ein Vertrag über die Auftragsverarbeitung nach Art. 28 DSGVO. Die Daten können dabei in die USA übermittelt werden.',
    'Grundlage dafür ist der Angemessenheitsbeschluss der EU-Kommission zum EU-US Data Privacy Framework',
    'Standardvertragsklauseln der EU-Kommission vor (Art. 46 DSGVO)',
  ]) assert.ok(t.includes(satz), satz);
  for (const art of ['15', '16', '17', '18', '20', '21', '77']) assert.match(t, new RegExp(`Art\\. ${art} DSGVO`), art);
  assert.match(t, /Verantwortlicher HIGHERPlan GmbH Dorfstr\. 43 39539 Havelberg E-Mail: contact@higherplan\.co/);
  assert.doesNotMatch(t, /Warteliste|Newsletter|Checkbox|Double-Opt-In|Brevo|Sendinblue|Cloudflare|Google Workspace|YouTube/i);
  // Was sie ueber die Seite sagt, muss stimmen - und die Seite hat sich geaendert:
  // sie fuehrt jetzt ein Skript aus (der Test), hat aber weiter kein Formular.
  // Seit 10.10.2026 mit Sprach-Cookie (pruefung-zweisprachig.test.mjs); "hat kein Formular" gilt weiter.
  assert.match(t, /Sie setzt nur dann ein Cookie, wenn du selbst die Sprache umschaltest \(siehe „Sprache“\), hat kein Formular und bindet keine Analyse-/);
  assert.match(t, /Der Test läuft vollständig in deinem Browser/);
  assert.doesNotMatch(t, /führt kein Skript aus/, 'das waere jetzt falsch');
  assert.doesNotMatch(LIVE, /<form\b|document\.cookie/i, 'kein Formular, kein Cookie');
  assert.doesNotMatch(LIVE, /@font-face/, 'keine nachgeladene Schrift');
  // Ein Verweis nach aussen laedt nichts - die Zusage der Erklaerung ("keine
  // Inhalte von fremden Servern nachgeladen") bleibt davon unberuehrt. Erlaubt
  // ist deshalb genau eine Adresse: dennisgoldhammer.me, dieselbe Betreiberin,
  // dasselbe Impressum (DG 20.09.2026). Jede andere bricht den Bau-Test.
  const fremd = [...LIVE.matchAll(/<a [^>]*href="(https?:\/\/[^"]+)"/gi)].map((m) => m[1]);
  assert.deepEqual(fremd, ['https://dennisgoldhammer.me'], `fremde Verweise: ${fremd.join(', ')}`);
  assert.match(LIVE, /<a class="wer-link" href="https:\/\/dennisgoldhammer\.me" rel="noopener">/, 'rel="noopener" gehoert dran');
});

test('Fußlinks: Startseite und Rechtsseiten zeigen auf /impressum und /datenschutz, beide ausgeliefert', () => {
  const toml = readFileSync(new URL('./netlify.toml', import.meta.url), 'utf8');
  for (const p of ['impressum', 'datenschutz']) {
    assert.match(toml, new RegExp(`from = "/${p}"\\s*\\n\\s*to = "/${p}\\.html"\\s*\\n\\s*status = 200`), p);
    for (const html of [LIVE, lies('impressum.html'), lies('datenschutz.html')]) assert.match(html, new RegExp(`href="/${p}"`));
  }
  for (const html of [lies('impressum.html'), lies('datenschutz.html')]) {
    assert.doesNotMatch(html, /href="\/agb"|HIGHERPlan GmbH<span>|höheren Plan/);
    assert.match(faviconSetzen(html), /<link rel="icon" type="image\/svg\+xml" href="\/favicon\.svg">/, 'Favicon-Set wie auf der Startseite');
    assert.match(lies_bau(), /let recht = faviconSetzen\(/, 'der Bau setzt es auch auf den Rechtsseiten');
  }
});

// DG 05.12.2026 spaet, zweite Fassung (ersetzt die vorige): "NUR der Kreis, alles ausserhalb des Kreises TRANSPARENT."
// Ausnahme apple-touch-icon und maskable: voller Hintergrund #09090b, Zeichen rund mit Rand (Kreis ca. 80 %).
// Erstes Pixel der ersten Zeile = Rohbytes hinter dem Filterbyte (jeder PNG-Filter hat dort nur Nullen als Nachbarn).
const ecke = (d) => {
  const png = readFileSync(new URL(`./favicon/${d}`, import.meta.url));
  const idat = []; for (let o = 8; o < png.length;) { const n = png.readUInt32BE(o); if (png.subarray(o + 4, o + 8).toString() === 'IDAT') idat.push(png.subarray(o + 8, o + 8 + n)); o += 12 + n; }
  return { typ: png.readUInt8(25), px: [...inflateSyncRoh(Buffer.concat(idat)).subarray(1, 5)] };
};
import { inflateSync as inflateSyncRoh } from 'node:zlib';

test('Favicon: rund, aussen 100 % transparent (16/32/48/192/512); 180 und maskable mit vollem #09090b', () => {
  for (const d of ['favicon-16x16.png', 'favicon-32x32.png', 'icon-192.png', 'icon-512.png']) {
    const { typ, px } = ecke(d);
    assert.equal(typ, 6, `${d}: RGBA`);
    assert.equal(px[3], 0, `${d}: Ecke transparent`);
  }
  const ico = readFileSync(new URL('./favicon/favicon.ico', import.meta.url));
  assert.equal(ico.readUInt8(6 + 32), 48);
  for (const d of ['apple-touch-icon.png', 'icon-maskable-512.png']) {
    const { typ, px } = ecke(d);
    assert.ok(typ === 2 || (typ === 6 && px[3] === 255), `${d}: deckend`);
    assert.deepEqual(px.slice(0, 3), [0x09, 0x09, 0x0b], `${d}: Hintergrund #09090b`);
  }
  const svg = readFileSync(new URL('./favicon/favicon.svg', import.meta.url), 'utf8');
  assert.match(svg, /<clipPath id="k"><circle cx="16" cy="16" r="16"\/><\/clipPath>/);
  assert.match(svg, /<image [^>]*clip-path="url\(#k\)"/);
  assert.doesNotMatch(svg, /<rect/, 'kein Quadrat');
});

// DG 05.12.2026 abends: Logo in den NYP-Mails "geladen von oneproject.me (transparent, Retina 128 px Datei)".
// hp-anmeldung (konfig/shops.json, opm-nyp.logo) verweist auf genau diese Adresse - Datei nicht umbenennen.
test('Mail-Logo: medien/opm-zeichen-mail-128.png, 128 x 128, RGBA, Ecke transparent, wird ausgeliefert', () => {
  const png = readFileSync(new URL('./medien/opm-zeichen-mail-128.png', import.meta.url));
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [128, 128]);
  assert.equal(png.readUInt8(25), 6, 'RGBA');
  assert.equal(ecke('../medien/opm-zeichen-mail-128.png').px[3], 0, 'Ecke transparent');
  assert.match(lies_bau(), /MEDIEN = 'medien'/, 'medien/ wird nach dist/medien kopiert');
});
