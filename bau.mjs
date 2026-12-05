/**
 * Baut die Startseite von oneproject.me aus opm.html (DGs Datei) nach dist/index.html,
 * die englische Fassung aus en/opm.html nach dist/en/index.html (DG 10.10.2026;
 * en/opm.html erzeugt werkzeug/englisch.mjs aus opm.html).
 * Netlify ruft das bei jedem Push auf (netlify.toml). Keine Abhaengigkeiten.
 *
 * Rechtsseiten: recht/impressum.html, recht/datenschutz.html -> dist/ (ohne "Entwurf",
 * "AUSFUELLEN", "Platzhalter", "wird ergaenzt" - sonst bricht der Bau ab).
 *
 * Medien: medien/ -> dist/medien/ (Kopffilm). dist/ wird bei jedem Bau geleert,
 * also muss der Ordner mitkopiert werden; jede im HTML genannte Datei muss es
 * auch wirklich geben - sonst bricht der Bau ab (siehe pruefeMedien).
 *
 * Zwei Regeln fuer die Startseite (DG 19.09.2026):
 *  - Formular: Solange die Adresse der Platzhalter ist, geht kein Formular live -
 *    der Kasten wird durch eine Zeile ersetzt, dass die Liste in Kuerze oeffnet.
 *    "Ein Feld, das Adressen annimmt und verliert, deployen wir nicht."
 *  - Arbeitsnotizen ("Hier fehlt dein Teil", Klasse "offen") nur in Deploy-Previews
 *    und Branch-Deploys, nie in der Produktion.
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';

/** Rechtsseiten und was auf ihnen nie stehen darf (DG 19.09.2026, harte Regel fuer beide Repos). */
export const RECHTSSEITEN = ['impressum.html', 'datenschutz.html'];
export const VERBOTEN_RECHT = /entwurf|ausfuellen|ausfüllen|platzhalter|wird ergänzt|werden ergänzt|wird ergaenzt|werden ergaenzt/i;

export function pruefeRechtsseite(name, html) {
  const m = html.match(VERBOTEN_RECHT);
  if (m) throw new Error(`${name}: enthält "${m[0]}" - eine Rechtsseite geht so nicht live`);
  return html;
}
import { fileURLToPath } from 'node:url';

export const PLATZHALTER = '__WARTELISTE_ENDPUNKT__';

/** Der Ordner mit dem Kopffilm und seinem Standbild. Wandert unveraendert nach dist/. */
export const MEDIEN = 'medien';

/**
 * Jede Datei, die die Seite unter /medien/ anfordert, muss im Ordner liegen.
 * Ein Kopf, der ins Leere laedt, zeigt ein schwarzes Loch statt eines Films -
 * das faellt erst live auf. Also faellt es hier auf.
 */
export function pruefeMedien(html, hatDatei) {
  const gefordert = [...new Set([...html.matchAll(/["'(]\/medien\/([A-Za-z0-9._-]+)/g)].map((m) => m[1]))];
  const fehlt = gefordert.filter((d) => !hatDatei(d));
  if (fehlt.length) throw new Error(`medien/: die Seite fordert ${fehlt.join(', ')} an - liegt nicht da, kein Bau`);
  return gefordert;
}

export const entwurfAus = (env) => ['deploy-preview', 'branch-deploy'].includes(env.CONTEXT);

const BALD_CSS = '.bald{font-size:18px;font-weight:500;color:var(--haus);margin:0;}\n';

/** Die Hauptadresse - hreflang verlangt volle Adressen. */
export const BASIS = 'https://oneproject.me';

/**
 * Was der Bau je Sprache einsetzt (DG 10.10.2026). Deutsch ist der Standard;
 * die Woerter im Fuss sind die, die in der jeweiligen Datei stehen.
 */
export const SPRACHEN = {
  de: {
    pfad: '/', bald: 'Die Warteliste öffnet in Kürze.', wahl: 'Sprache',
    recht: [['Impressum', '/impressum'], ['Datenschutz', '/datenschutz']], hinweis: null,
  },
  en: {
    pfad: '/en/', bald: 'The waiting list opens soon.', wahl: 'Language',
    recht: [['Legal notice', '/impressum'], ['Privacy policy', '/datenschutz']],
    hinweis: 'Legal notice and privacy policy are provided in German (legally binding version).',
  },
};

/** hreflang: de, en, x-default -> deutsch. Rechtsseiten (ohne englisches Gegenstueck) nur de + x-default. */
export function hreflang(dePfad, enPfad) {
  return [
    `<link rel="alternate" hreflang="de" href="${BASIS}${dePfad}">`,
    ...(enPfad ? [`<link rel="alternate" hreflang="en" href="${BASIS}${enPfad}">`] : []),
    `<link rel="alternate" hreflang="x-default" href="${BASIS}${dePfad}">`,
  ].join('\n');
}

/**
 * Umschalter DE / EN: normale Links auf /sprache (Edge Function setzt opm_lang).
 * Kein <nav> - die Seite hat keine Navigation (DG 19.09.2026), das hier ist
 * nur die Wahl der Sprache. OPM-Farbwelt: Violett auf Schwarz.
 */
export function sprachwahl(sprache) {
  const link = (code) => `<a href="/sprache?zu=${SPRACHEN[code].pfad}" lang="${code}" hreflang="${code}"${code === sprache ? ' aria-current="page"' : ''}>${code.toUpperCase()}</a>`;
  return `<div class="sprachwahl" role="group" aria-label="${SPRACHEN[sprache].wahl}">${link('de')}<span aria-hidden="true">/</span>${link('en')}</div>`;
}

export const SPRACHWAHL_CSS = `/* Sprachwahl DE / EN (DG 10.10.2026): OPM-Violett auf Schwarz, rechtwinklig */
.sprachwahl{position:absolute;top:max(16px,env(safe-area-inset-top));right:16px;z-index:5;display:flex;align-items:center;background:#0a0a0a;border:1px solid var(--line);padding:0 6px;font-family:var(--inter);font-size:11px;font-weight:600;letter-spacing:.2em;}
.sprachwahl a{color:var(--ink-faint);text-decoration:none;padding:8px 4px;}
.sprachwahl a[aria-current]{color:var(--haus);}
.sprachwahl a:hover,.sprachwahl a:focus-visible{color:var(--ink);outline:none;text-decoration:underline;text-underline-offset:3px;}
.sprachwahl span{color:var(--ink-faint);opacity:.6;margin:0 2px;}
#hero{position:relative;}
.recht-hinweis{margin:10px 0 0;font-size:12px;color:var(--ink-faint);}
`;

/** Die Klasse, deren Kasten weichen muss, solange kein Formular live geht. */
export const KASTEN = 'wl';

/**
 * Schneidet den Wartelisten-Kasten heraus und setzt eine Zeile an seine Stelle.
 *
 * Nicht mit einem Muster ueber verschachtelte <div>: das erste </div> gehoert
 * einem Kind, und man schnitte mitten im Kasten. Gezaehlt wird stattdessen, wie
 * es ein Parser tut.
 */
export function ohneKasten(html, bald = SPRACHEN.de.bald) {
  const ab = html.search(new RegExp(`<div class="${KASTEN}"[ >]`));
  if (ab < 0) return html;
  const auf = /<div\b/g;
  const zu = /<\/div>/g;
  let tiefe = 0;
  let i = ab;
  for (;;) {
    auf.lastIndex = i;
    zu.lastIndex = i;
    const a = auf.exec(html);
    const z = zu.exec(html);
    if (!z) return html; // nie geschlossen - dann lieber nichts anfassen
    if (a && a.index < z.index) { tiefe += 1; i = a.index + 1; continue; }
    tiefe -= 1;
    i = z.index + z[0].length;
    if (tiefe === 0) return `${html.slice(0, ab)}<p class="bald">${bald}</p>${html.slice(i)}`;
  }
}

/**
 * Favicon-Set (DG 05.12.2026): fuer die ganze Domain - Startseite, /en/, /nyp/ und Rechtsseiten.
 * 16/32 px vereinfacht (Kreis, Ring #9d4eff, "ME" Inter 700; 16 px auf das Pixelraster gesetzt),
 * ab 48 px das echte OPM-Zeichen. Dateien in favicon/, ausgeliefert unter /. Erzeugt aus
 * medien/opm-zeichen-gross.png und schriften/inter.woff2 (Erzeugung: favicon/LIESMICH.md).
 */
export const FAVICON_ORDNER = 'favicon';
export const FAVICON_DATEIEN = ['favicon.ico', 'favicon.svg', 'favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'site.webmanifest'];
export const FAVICON = [
  '<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">',
  '<link rel="icon" type="image/svg+xml" href="/favicon.svg">',
  '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
  '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
  '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
  '<link rel="manifest" href="/site.webmanifest">',
].join('\n');

/**
 * Zwei Stellen, an denen DGs Vorlage etwas offen laesst und der Bau sie schliesst.
 * Beides meldet sich, wenn es nicht mehr noetig ist: die Funktionen werfen dann.
 */
export function rechtVerlinken(html, woerter = SPRACHEN.de.recht) {
  let neu = html;
  for (const [wort, ziel] of woerter) {
    const vorher = neu;
    neu = neu.replace(new RegExp(`(^|\\n)(\\s*)<span>${wort}</span>`), `$1$2<a href="${ziel}">${wort}</a>`);
    if (neu === vorher) throw new Error(`Fuss: <span>${wort}</span> nicht gefunden - steht der Link schon da, gehoert diese Zeile weg`);
  }
  return neu;
}

/**
 * DG, 19.09.2026: "Der Fuss enthaelt KEINEN Hinweis auf HIGHERPlan und keinen
 * Claim, nur Impressum / Datenschutz. Bitte nicht wiederherstellen."
 * Die Vorlage v2 hat die Regel nicht mitgenommen (DG 20.09.2026: "war in meiner
 * Vorlage nur nicht mitgenommen"), also nimmt der Bau sie wieder heraus.
 */
export function fussOhneHigherplan(html) {
  const vorher = html;
  // Die ganze Zeile, samt Einrueckung und Umbruch - sonst bleibt Leerraum
  // stehen und die naechste Zeile rutscht ein.
  const neu = html.replace(/\n[^\S\n]*<span>HIGHERPlan GmbH<\/span>/, '');
  if (neu === vorher) throw new Error('Fuss: <span>HIGHERPlan GmbH</span> nicht gefunden - ist die Regel schon in der Vorlage, gehoert diese Zeile weg');
  return neu;
}

/**
 * Der Abschnitt zur Warteliste in der Datenschutzerklaerung. Er steht dort NUR,
 * wenn das Formular auch wirklich live ist - sonst beschriebe sie etwas, das es
 * nicht gibt. Wortlaut wie auf dennisgoldhammer.me.
 *
 * ACHTUNG, noch nicht einsetzbar: die Loeschfristen des Mandanten opm stehen in
 * hp-anmeldung auf AUSFUELLEN. Eine Erklaerung, die eine Loeschung zusagt,
 * waehrend der Loeschlauf in diesen Klassen nichts tut, waere ein Versprechen
 * ohne Deckung. Erst entscheiden, dann hier einsetzen.
 */
export const WARTELISTE_DSE = `<h2>Warteliste</h2>
<p>Wenn du dich auf die Warteliste einträgst, verarbeiten wir deine E-Mail-Adresse, um dir die Bestätigungsmail und danach die Nachricht zum Start zu schicken. Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO).</p>
<p>Wir verwenden das Double-Opt-In-Verfahren: Nach der Eingabe bekommst du eine E-Mail mit einem Bestätigungslink. Erst wenn du darauf klickst, stehst du auf der Liste.</p>
<p>Als Nachweis der Einwilligung speichern wir den Zeitpunkt der Eingabe, die IP-Adresse, den Wortlaut und die Version des Einwilligungstextes sowie Zeitpunkt und IP-Adresse deines Bestätigungsklicks.</p>
<p>Die Anmeldung läuft über einen Dienst bei Cloudflare (Cloudflare Germany GmbH, Rosenheimer Str. 116, 81669 München); die Daten liegen in einer Datenbank in Westeuropa. Den Versand übernimmt Brevo (Sendinblue GmbH, Köpenicker Str. 126, 10179 Berlin). Beide verarbeiten die Daten in unserem Auftrag; mit beiden bestehen Verträge nach Art. 28 DSGVO.</p>
<p>Du kannst deine Einwilligung jederzeit widerrufen. In jeder E-Mail steht dafür ein Abmeldelink; darüber kannst du dich auch vollständig löschen lassen.</p>
`;

/**
 * Geht ein Formular live, muss die Erklaerung im selben Bau mitziehen - und der
 * Satz "hat kein Formular" muss weg. Ohne Formular gilt das Umgekehrte.
 */
export function pruefeDseZumFormular(roh, mitFormular) {
  // Ohne Kommentare: dort steht dokumentiert, was NICHT auf der Seite passiert
  // ("gestrichen, was diese Seite nicht tut: Warteliste, Brevo ..."). Das ist
  // das Gegenteil einer falschen Zusage und darf den Riegel nicht ausloesen.
  // Ohne den Abschnitt zu /nyp: der gehoert zur Warteliste NEW YEAR PROMISE,
  // nicht zur Startseite, und hat seinen eigenen Riegel (pruefeNypDse).
  const html = ohneNypAbschnitt(roh).replace(/<!--[\s\S]*?-->/g, '');
  if (!mitFormular) {
    if (!html.includes('hat kein Formular')) throw new Error('datenschutz.html: ohne Formular muss der Satz "hat kein Formular" dastehen');
    if (/Brevo|Cloudflare|Double-Opt-In/.test(html)) throw new Error('datenschutz.html: beschreibt eine Warteliste, die es nicht gibt');
    return;
  }
  if (html.includes('hat kein Formular')) throw new Error('datenschutz.html: das Formular geht live, der Satz "hat kein Formular" steht aber noch da');
  const fehlt = [['Brevo', /Brevo/], ['Cloudflare', /Cloudflare/], ['Double-Opt-In', /Double-Opt-In/], ['Einwilligung', /Art\. 6 Abs\. 1 lit\. a/]]
    .filter(([, m]) => !m.test(html)).map(([n]) => n);
  if (fehlt.length) throw new Error(`datenschutz.html: das Formular geht live, es fehlen aber: ${fehlt.join(', ')} - kein Bau`);
}

// ---------------------------------------------------------------------------
// NEW YEAR PROMISE by OPM unter /nyp (Auftrag DG 05.12.2026)
// ---------------------------------------------------------------------------

/** DGs Seite (nyp/index.html) -> dist/nyp/index.html. */
export const NYP_QUELLE = 'nyp/index.html';
/** Solange das Formular diese Adresse traegt, geht es nicht live (wie die Startseite). */
export const NYP_PLATZHALTER = '__NYP_ENDPUNKT__';
/** Die einzige Adresse, an die das Formular schicken darf: hp-anmeldung, Mandant opm-nyp. */
export const NYP_ENDPUNKT = 'https://anmeldung.higherplan.workers.dev/anmeldung';
export const NYP_BALD = 'Die Warteliste öffnet in Kürze.';

/** Der Abschnitt zur Warteliste in recht/datenschutz.html, zwischen zwei Marken. */
export const NYP_DSE = /\n?<!--NYP-ANFANG[\s\S]*?<!--NYP-ENDE-->\n?/;
export const ohneNypAbschnitt = (html) => html.replace(NYP_DSE, '\n');

/** Was aus der Vorschau nie live gehen darf (Auftrag DG 05.12.2026, Punkte 2 und 4). */
const NYP_VORSCHAU = /Vorschau:|Gemini|Vorschau-Platzhalter|In der Live-Version|keine Daten gesendet|class="preview"|id="demo"/;

/**
 * Baut /nyp. Mit Platzhalter-Adresse weicht das Formular einer Zeile; mit jeder
 * anderen Adresse als NYP_ENDPUNKT bricht der Bau ab.
 */
export function bauenNyp(quelle) {
  let html = quelle;
  html = faviconSetzen(html);
  const m = html.match(/<form id="f"[^>]*action="([^"]+)"/);
  if (!m) throw new Error('nyp: Formular #f ohne action - kein Bau');
  let mitFormular = true;
  if (m[1] === NYP_PLATZHALTER) {
    const vorher = html;
    html = html.replace(/<form id="f"[\s\S]*?<\/form>/, `<p class="bald">${NYP_BALD}</p>`);
    if (html === vorher) throw new Error('nyp: Formular mit Platzhalter nicht ersetzt - kein Bau');
    mitFormular = false;
  } else if (m[1] !== NYP_ENDPUNKT) {
    throw new Error(`nyp: das Formular schickt an ${m[1]} - erlaubt ist nur ${NYP_ENDPUNKT}`);
  }
  if (html.includes(NYP_PLATZHALTER)) throw new Error('nyp: Platzhalter-Adresse im Ergebnis - kein Bau');
  const v = html.match(NYP_VORSCHAU);
  if (v) throw new Error(`nyp: Vorschau-Rest "${v[0]}" - kein Bau`);
  return { html, mitFormular };
}

/** Selbst gehostete Skripte und Schriften fuer /nyp v6 (DG 05.12.2026: keine externen Quellen). */
export const NYP_ORDNER = ['js', 'schriften'];

/**
 * Wie pruefeMedien fuer /js/ und /schriften/: jede angeforderte Datei muss da sein.
 * Dazu: kein src/href nach aussen - ausser der einen Formular-Adresse (action, kein Laden).
 */
export function pruefeNypQuellen(html, hatDatei) {
  const gefordert = [...new Set([...html.matchAll(/["'(]\/(js|schriften)\/([A-Za-z0-9._-]+)/g)].map((m) => `${m[1]}/${m[2]}`))];
  const fehlt = gefordert.filter((d) => !hatDatei(d));
  if (fehlt.length) throw new Error(`nyp: die Seite fordert ${fehlt.join(', ')} an - liegt nicht da, kein Bau`);
  const fremd = [...html.matchAll(/(?:src|href|poster)\s*=\s*["'](https?:)?\/\/[^"']+/gi), ...html.matchAll(/url\(\s*["']?(https?:)?\/\/[^)"']+/gi), ...html.matchAll(/@import/gi)].map((m) => m[0]);
  if (fremd.length) throw new Error(`nyp: externe Quelle ${fremd[0]} - kein Bau`);
  return gefordert;
}

/** Der Abschnitt #nyp steht in der Erklaerung genau dann, wenn das Formular live ist. */
export function pruefeNypDse(html, mitFormular) {
  const da = /<h2 id="nyp">/.test(html);
  if (mitFormular && !da) throw new Error('datenschutz.html: /nyp nimmt Anmeldungen an, der Abschnitt #nyp fehlt - kein Bau');
  if (!mitFormular && da) throw new Error('datenschutz.html: Abschnitt #nyp beschreibt ein Formular, das nicht live ist - kein Bau');
  if (mitFormular) {
    const fehlt = [['Brevo', /Brevo GmbH/], ['Cloudflare', /Cloudflare/], ['Double-Opt-In', /Double-Opt-In/], ['Einwilligung', /Art\. 6 Abs\. 1 lit\. a/], ['Ziel', /140 Zeichen/], ['Kickoff', /Kickoff/], ['Widerruf', /Art\. 7 Abs\. 3/]]
      .filter(([, r]) => !r.test(html)).map(([n]) => n);
    if (fehlt.length) throw new Error(`datenschutz.html: Abschnitt #nyp ohne ${fehlt.join(', ')} - kein Bau`);
  }
}

/**
 * Arbeitsnotizen ("Hier fehlt dein Teil") nur im Entwurf. Eigene Funktion,
 * damit sie sich einzeln pruefen laesst - durch bauen() ginge das nicht, weil
 * dort die anderen Korrekturen an einem Schnipsel scheitern wuerden.
 */
export function ohneNotizen(html, entwurf) {
  return entwurf ? html : html.replace(/\s*<div class="offen">[\s\S]*?<\/div>\n?/g, '\n');
}

export function faviconEinsetzen(html) {
  if (html.includes('rel="icon"')) throw new Error('Die Vorlage bringt jetzt ein Favicon mit - diese Zeile gehoert weg');
  return faviconSetzen(html);
}

/** Jedes mitgebrachte Favicon raus, das Set hinein (/nyp/ und Rechtsseiten bringen eines mit). */
export function faviconSetzen(html) {
  const ohne = html.replace(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*>\n?/g, '');
  if (!ohne.includes('</head>')) throw new Error('Favicon: kein </head> - kein Bau');
  return ohne.replace('</head>', `${FAVICON}\n</head>`);
}

/** hreflang, Umschalter, Rechtshinweis (nur englisch) und ihr Stil - je Sprache. */
export function spracheEinsetzen(html, sprache) {
  const s = SPRACHEN[sprache];
  let neu = html.replace('</head>', `${hreflang('/', '/en/')}\n</head>`);
  neu = neu.replace('</style>', `${SPRACHWAHL_CSS}</style>`);
  const vorher = neu;
  neu = neu.replace('<div id="hero">', `<div id="hero">\n  ${sprachwahl(sprache)}`);
  if (neu === vorher) throw new Error('<div id="hero"> nicht gefunden - kein Platz für den Umschalter');
  if (s.hinweis) {
    const ohne = neu;
    neu = neu.replace(/(<div class="fuss-recht">[\s\S]*?<\/div>)/, `$1\n    <p class="recht-hinweis">${s.hinweis}</p>`);
    if (neu === ohne) throw new Error('Fuss: fuss-recht nicht gefunden - der Hinweis auf die deutschen Rechtstexte fehlte');
  }
  return neu;
}

export function bauen(quelle, { entwurf, sprache = 'de' }) {
  let html = spracheEinsetzen(fussOhneHigherplan(rechtVerlinken(faviconEinsetzen(quelle), SPRACHEN[sprache].recht)), sprache);
  if (html.includes(`action="${PLATZHALTER}"`)) {
    const vorher = html;
    html = ohneKasten(html, SPRACHEN[sprache].bald);
    if (html === vorher) throw new Error('Kasten mit Platzhalter-Formular nicht gefunden - nichts ersetzt, Bau abgebrochen');
    html = html.replace('/* ───────────── Warteliste ───────────── */', `/* Warteliste: noch kein Formular - eine Zeile statt des Kastens */\n${BALD_CSS}/* ───────────── Warteliste ───────────── */`);
  }
  html = ohneNotizen(html, entwurf);
  // Riegel: nie ein Formular mit Platzhalter-Adresse, nie eine Notiz in der Produktion.
  if (html.includes(PLATZHALTER)) throw new Error('Platzhalter-Adresse im Ergebnis - Bau abgebrochen');
  if (!entwurf && /class="offen"|Hier fehlt dein Teil/.test(html)) throw new Error('Arbeitsnotiz im Produktionsbau - Bau abgebrochen');
  return html;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const html = bauen(readFileSync(new URL('./opm.html', import.meta.url), 'utf8'), { entwurf: entwurfAus(process.env) });
    const htmlEn = bauen(readFileSync(new URL('./en/opm.html', import.meta.url), 'utf8'), { entwurf: entwurfAus(process.env), sprache: 'en' });
    rmSync(new URL('./dist/', import.meta.url), { recursive: true, force: true });
    mkdirSync(new URL('./dist/en/', import.meta.url), { recursive: true });
    writeFileSync(new URL('./dist/index.html', import.meta.url), html);
    writeFileSync(new URL('./dist/en/index.html', import.meta.url), htmlEn);
    // Das Formular geht in beiden Sprachen gemeinsam live oder gar nicht.
    if (html.includes('<p class="bald">') !== htmlEn.includes('<p class="bald">')) throw new Error('Warteliste: deutsch und englisch verschieden - kein Bau');
    const mitFormular = !html.includes('<p class="bald">');
    const nyp = bauenNyp(readFileSync(new URL(`./${NYP_QUELLE}`, import.meta.url), 'utf8'));
    mkdirSync(new URL('./dist/nyp/', import.meta.url), { recursive: true });
    writeFileSync(new URL('./dist/nyp/index.html', import.meta.url), nyp.html);
    for (const d of RECHTSSEITEN) {
      let recht = faviconSetzen(pruefeRechtsseite(d, readFileSync(new URL(`./recht/${d}`, import.meta.url), 'utf8'))
        .replace('</head>', `${hreflang(`/${d.replace('.html', '')}`, null)}\n</head>`));
      if (d === 'datenschutz.html') {
        if (mitFormular) recht = recht.replace('<h2>Hosting bei Netlify</h2>', `${WARTELISTE_DSE}<h2>Hosting bei Netlify</h2>`);
        if (!nyp.mitFormular) recht = ohneNypAbschnitt(recht);
        pruefeDseZumFormular(recht, mitFormular);
        pruefeNypDse(recht, nyp.mitFormular);
      }
      writeFileSync(new URL(`./dist/${d}`, import.meta.url), recht);
    }
    const medien = pruefeMedien(html + nyp.html, (d) => existsSync(new URL(`./${MEDIEN}/${d}`, import.meta.url)));
    pruefeNypQuellen(nyp.html, (d) => existsSync(new URL(`./${d}`, import.meta.url)));
    for (const d of FAVICON_DATEIEN) cpSync(new URL(`./${FAVICON_ORDNER}/${d}`, import.meta.url), new URL(`./dist/${d}`, import.meta.url));
    for (const o of NYP_ORDNER) cpSync(new URL(`./${o}/`, import.meta.url), new URL(`./dist/${o}/`, import.meta.url), { recursive: true });
    if (medien.length) cpSync(new URL(`./${MEDIEN}/`, import.meta.url), new URL(`./dist/${MEDIEN}/`, import.meta.url), { recursive: true });
    console.log(`Gebaut: dist/index.html, dist/en/index.html, dist/nyp/index.html (/nyp ${nyp.mitFormular ? 'mit' : 'ohne'} Formular, CONTEXT=${process.env.CONTEXT || '-'}, ${entwurfAus(process.env) ? 'mit' : 'ohne'} Arbeitsnotizen, ${medien.length} Medien)`);
  } catch (f) {
    console.error(f.message);
    process.exit(1);
  }
}
