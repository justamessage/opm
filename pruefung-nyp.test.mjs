/**
 * NEW YEAR PROMISE by OPM unter /nyp, Auftrag DG 05.12.2026:
 *
 *   "Wartelisten-Seite live bringen" - "in unsere bestehende OPM Seite als /nyp bauen"
 *   2. "Wartelisten-Formular (Dialog #modal, Formular #f) an hp-anmeldung anbinden (Double-Opt-In,
 *       Brevo) [...] Felder: E-Mail (Pflicht), Satz (optional, max 140 Zeichen) [...] Einwilligungstext
 *       unter dem Feld [...] eigene Einwilligungsversion - Erfolgs- und Fehlermeldung im Dialog, keine
 *       Weiterleitung - Den Demo-Hinweis "Vorschau: Es werden keine Daten gesendet ..." und die
 *       Demo-Logik im Submit-Handler entfernen"
 *   3. Datenschutzerklaerung: Warteliste inkl. des optionalen Satzes (Zweck, Rechtsgrundlage
 *      Einwilligung, Brevo als Auftragsverarbeiter, Loeschung bei Abmeldung).
 *   4. "Die Zeile "Hier kommt der Kampagnenfilm aus Gemini (Vorschau-Platzhalter)." entfernen. Den
 *       Play-Button ausblenden, solange kein Video hinterlegt ist."
 *   5. "Footer-Links auf die echten Pfade im Repo (/recht/impressum, /recht/datenschutz) pruefen und
 *       anpassen." - ausgeliefert werden sie unter /impressum und /datenschutz (netlify.toml).
 *   6. "Die Sprachweiche (netlify/edge-functions/sprache.js) darf /new-year-promise/ nicht auf /en/
 *       umleiten." - die Seite liegt jetzt unter /nyp.
 *   7. "Tests laufen lassen (inkl. Klammer-Balance-Test)"
 *   DG 05.12.2026 (Nachtrag): "das Favicon braucht das Logo in klein dann auf der Seite"
 *   DG 05.12.2026 abends, v6: "/nyp/ auf v6 aus dem Paket. /js/ und /schriften/ ausliefern, lange
 *       Cache-Dauer, keine externen Quellen. Lizenzhinweise im Repo ablegen." - Formular "Felder und
 *       Texte exakt aus v6 [...] Version 2026-12-05.2" - "noindex bleibt bis zum Go." (Go DG 05.12.2026 abends: entfernt)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  bauenNyp, FAVICON, pruefeNypDse, ohneNypAbschnitt, pruefeMedien, pruefeNypQuellen, NYP_PLATZHALTER, NYP_ENDPUNKT, NYP_BALD, VERBOTEN_RECHT,
} from './bau.mjs';
import { entscheide, config } from './netlify/edge-functions/sprache.js';

const lies = (d) => readFileSync(new URL(`./${d}`, import.meta.url), 'utf8');
const QUELLE = lies('nyp/index.html');
const DSE = lies('recht/datenschutz.html');
// v6 traegt die echte Adresse (live erst mit dem Go-Merge); OHNE ist die Gegenprobe mit Platzhalter.
const MIT = bauenNyp(QUELLE);
const OHNE = bauenNyp(QUELLE.replace(`action="${NYP_ENDPUNKT}"`, `action="${NYP_PLATZHALTER}"`));
const sichtbar = (html) => html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// Wortgleich mit hp-anmeldung, konfig/shops.json, Mandant opm-nyp (Regel 3 dort: zwei Werte, ein
// Abgleich). Zur Laufzeit weist der Worker jede Abweichung mit 409 ab.
const VERSION = '2026-12-05.2';
const TEXT = 'Ich möchte per E-Mail informiert werden, wenn die Anmeldung öffnet. Mein Ziel darf im Kickoff ohne meinen Namen besprochen werden. Abmelden geht jederzeit, dabei wird mein Ziel gelöscht. Details in der Datenschutzerklärung.';

// --- Bau ------------------------------------------------------------------------------------

test('Bau: /nyp landet in dist/nyp/index.html, zusammen mit Startseite und Rechtsseiten', () => {
  const bau = lies('bau.mjs');
  assert.match(bau, /writeFileSync\(new URL\('\.\/dist\/nyp\/index\.html'/);
  assert.match(bau, /pruefeMedien\(html \+ nyp\.html/, 'Medien von /nyp werden mitgeprüft und mitkopiert');
});

test('Formular mit Platzhalter geht nie live: es weicht einer Zeile, kein <form>, kein Feld', () => {
  assert.ok(QUELLE.includes(`action="${NYP_ENDPUNKT}"`), 'v6: die Quelle trägt die echte Adresse - live erst mit dem Go-Merge');
  assert.equal(OHNE.mitFormular, false);
  assert.doesNotMatch(OHNE.html, /<form\b|<input\b[^>]*type="email"|<textarea\b/);
  assert.ok(OHNE.html.includes(`<p class="bald">${NYP_BALD}</p>`));
  assert.ok(!OHNE.html.includes(NYP_PLATZHALTER));
  assert.match(OHNE.html, /<dialog id="modal">[\s\S]*<p class="bald">[\s\S]*<\/dialog>/, 'die Zeile steht im Dialog');
});

test('Formular schickt nur an hp-anmeldung - jede andere Adresse bricht den Bau', () => {
  assert.equal(MIT.mitFormular, true);
  assert.throws(() => bauenNyp(QUELLE.replace(`action="${NYP_ENDPUNKT}"`, 'action="https://example.com/x"')), /erlaubt ist nur/);
  assert.equal(NYP_ENDPUNKT, 'https://anmeldung.higherplan.workers.dev/anmeldung');
});

test('Felder: E-Mail Pflicht, Ziel optional mit höchstens 140 Zeichen - Beschriftungen wie v6', () => {
  const form = MIT.html.match(/<form id="f"[\s\S]*?<\/form>/)[0];
  assert.match(form, /<label for="mail">E-Mail<\/label>/);
  assert.match(form, /<label for="goal">Dein Ziel bis zum 31\. März<\/label>/);
  assert.match(form, /<div class="hint">Freiwillig\. Ich lese jedes Ziel und spreche im Kickoff darüber, ohne Namen\.<\/div>/);
  assert.match(form, /<input id="mail" name="email" type="email" required/);
  const satz = form.match(/<textarea[^>]*>/)[0];
  assert.match(satz, /name="satz"/);
  assert.match(satz, /maxlength="140"/);
  assert.doesNotMatch(satz, /required/, 'der Satz ist freiwillig');
});

test('Einwilligung: eigene Checkbox, nicht vorausgewählt, Text unter dem Feld, wortgleich mit hp-anmeldung samt Version', () => {
  const form = MIT.html.match(/<form id="f"[\s\S]*?<\/form>/)[0];
  const box = form.match(/<input type="checkbox" id="ok"[^>]*>/)[0];
  assert.match(box, /required/);
  assert.doesNotMatch(box, /checked/);
  // textContent des Spans = das, was das Skript an den Worker schickt (der Link zaehlt als Text mit).
  const span = form.match(/<span id="ok-text">([\s\S]*?)<\/span><\/label>/)[1];
  assert.equal(span.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), TEXT);
  assert.match(form, new RegExp(`data-version="${VERSION}"`));
  assert.ok(form.indexOf('name="satz"') < form.indexOf('id="ok"'), 'unter den Feldern, vor dem Knopf');
  assert.ok(form.indexOf('id="ok"') < form.indexOf('type="submit"'));
  assert.match(form, /<a href="\/datenschutz#nyp">Datenschutzerklärung<\/a>/);
  assert.match(form, /name="hp_bitte_leer"/, 'Honigtopf wie bei den anderen Anmeldungen');
});

test('Abschicken: JSON an den Worker, Mandant opm-nyp, Erfolg nur bei ok vom Worker, Meldungen im Dialog, keine Weiterleitung', () => {
  const js = MIT.html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.match(js, /shop:'opm-nyp'/);
  assert.match(js, /einwilligung_warteliste:el\.einwilligung\.checked/);
  assert.match(js, /einwilligung_warteliste_version:f\.getAttribute\('data-version'\)/);
  assert.match(js, /einwilligung_warteliste_text:document\.getElementById\('ok-text'\)\.textContent/);
  assert.match(js, /satz:el\.satz\.value/);
  assert.match(js, /if\(r\.ok&&d\.ok\)/, 'Erfolg hängt an der Antwort des Empfängers');
  assert.match(js, /fehler\(/);
  assert.doesNotMatch(js, /location\.(href|assign|replace)|window\.open/, 'keine Weiterleitung');
  assert.match(js, /if\(f\)\{/, 'ohne Formular (Platzhalter) läuft das Skript weiter');
});

test('Vorschau-Reste sind weg: kein Demo-Hinweis, keine Demo-Logik, keine Gemini-Zeile', () => {
  for (const html of [QUELLE, OHNE.html, MIT.html]) {
    assert.doesNotMatch(html, /Vorschau:|keine Daten gesendet|In der Live-Version|Gemini|Vorschau-Platzhalter|id="demo"|class="demo"|class="preview"|\.preview\{/);
  }
  assert.throws(() => bauenNyp(QUELLE.replace('</form>', '<p class="demo" id="demo">x</p></form>')), /Vorschau-Rest/);
  assert.throws(() => bauenNyp(QUELLE.replace('</main>', '<p>Vorschau: Test</p></main>')), /Vorschau-Rest/);
});

test('Hero-Film: stumm, Schleife, inline, Poster sofort; Ton-Knopf; reduzierte Bewegung hält an', () => {
  const v = MIT.html.match(/<video id="hv"[^>]*>/)[0];
  for (const a of ['autoplay', 'muted', 'loop', 'playsinline', 'poster="/medien/nyp-film-start.jpg"']) assert.ok(v.includes(a), a);
  assert.match(MIT.html, /<source src="\/medien\/nyp-film\.mp4" type="video\/mp4">/);
  assert.match(MIT.html, /<button class="sound" id="sound" type="button" aria-pressed="false">/);
  const js = MIT.html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.match(js, /hv\.muted=!hv\.muted/);
  assert.match(js, /prefers-reduced-motion: reduce/);
  assert.match(js, /if\(reduce\)hv\.pause\(\)/);
  // Karte und Zitat laden nur Metadaten und spielen nur, wenn sichtbar.
  for (const id of ['kv', 'qv']) assert.match(MIT.html, new RegExp(`<video muted loop playsinline preload="metadata" poster="/medien/nyp-bild-karte\\.jpg" id="${id}">`));
});

test('Skripte und Schrift selbst gehostet: /js/ und /schriften/ liegen da, Lizenzen im Repo', () => {
  assert.deepEqual(pruefeNypQuellen(MIT.html, (d) => existsSync(new URL(`./${d}`, import.meta.url))).sort(), ['js/ScrollTrigger.min.js', 'js/gsap.min.js', 'schriften/inter.woff2']);
  assert.throws(() => pruefeNypQuellen(MIT.html, () => false), /liegt nicht da/);
  assert.throws(() => pruefeNypQuellen('<script src="https://cdn.example.com/gsap.js"></script>', () => true), /externe Quelle/);
  assert.throws(() => pruefeNypQuellen('<style>@font-face{src:url(//fonts.example/x.woff2)}</style>', () => true), /externe Quelle/);
  for (const d of ['js/gsap.min.js', 'js/ScrollTrigger.min.js']) assert.match(lies(d).slice(0, 300), /3\.15\.1[\s\S]*@license[\s\S]*gsap\.com\/standard-license/, `${d}: Lizenzkopf bleibt`);
  assert.match(lies('LIZENZEN/inter-OFL-1.1.txt'), /SIL Open Font License, Version 1\.1/);
  assert.match(lies('LIZENZEN/gsap-standard-license.txt'), /Standard "No Charge" GSAP License/);
  const bau = lies('bau.mjs');
  assert.match(bau, /for \(const o of NYP_ORDNER\) cpSync/);
});

test('Cache: /js/ und /schriften/ ein Jahr, Filme und Standbilder von /nyp 30 Tage', () => {
  const toml = lies('netlify.toml');
  for (const pfad of ['/js/\\*', '/schriften/\\*']) assert.match(toml, new RegExp(`for = "${pfad}"\\s*\\n\\s*\\[headers\\.values\\]\\s*\\n\\s*Cache-Control = "public, max-age=31536000, immutable"`), pfad);
  assert.match(toml, /for = "\/medien\/nyp-\*"\s*\n\s*\[headers\.values\]\s*\n\s*Cache-Control = "public, max-age=2592000, stale-while-revalidate=86400"/);
});

test('Fußlinks: /impressum und /datenschutz, beide ausgeliefert - keine absolute Adresse, kein /recht/', () => {
  const fuss = OHNE.html.slice(OHNE.html.indexOf('<footer>'), OHNE.html.indexOf('</footer>'));
  assert.deepEqual([...fuss.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), ['/impressum', '/datenschutz']);
  const toml = lies('netlify.toml');
  for (const p of ['impressum', 'datenschutz']) assert.match(toml, new RegExp(`from = "/${p}"\\s*\\n\\s*to = "/${p}\\.html"`));
});

test('Favicon: dasselbe Set wie die Startseite, das alte 160-px-Favicon ist weg (DG 05.12.2026)', () => {
  for (const html of [OHNE.html, MIT.html]) {
    assert.ok(html.slice(0, html.indexOf('</head>')).includes(FAVICON));
    assert.equal((html.match(/rel="icon"/g) || []).length, 4);
    assert.doesNotMatch(html, /rel="icon"[^>]*opm-zeichen/);
  }
});

test('Medien: jede Datei, die /nyp anfordert, liegt in medien/', () => {
  const gefordert = pruefeMedien(MIT.html, (d) => existsSync(new URL(`./medien/${d}`, import.meta.url)));
  assert.deepEqual([...gefordert].sort(), ['nyp-bild-karte.jpg', 'nyp-film-karte.mp4', 'nyp-film-start.jpg', 'nyp-film.mp4', 'opm-zeichen-gross.png', 'opm-zeichen.png']);
});

test('Keine fremden Schriften, Bilder oder Skripte - die einzige fremde Adresse ist der Anmelde-Endpunkt', () => {
  for (const html of [OHNE.html, MIT.html]) {
    assert.doesNotMatch(html, /<(link|script|img|iframe|video|source|track)\b[^>]*(src|href|poster)="(https?:)?\/\//i);
    assert.doesNotMatch(html, /url\((["']?)(https?:)?\/\//i);
    assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|@import/);
    assert.deepEqual([...html.matchAll(/@font-face\{[^}]*src:url\("([^"]+)"\)/g)].map((m) => m[1]), ['/schriften/inter.woff2'], 'die eine Schrift, selbst gehostet');
  }
  const fremd = [...MIT.html.matchAll(/https?:\/\/[^"'\s)]+/g)].map((m) => m[0]);
  assert.deepEqual([...new Set(fremd)], [NYP_ENDPUNKT]);
});

test('Sprachweiche leitet /nyp nie um - auch nicht bei englischem Browser ohne Cookie', () => {
  const kopf = { 'accept-language': 'en-US,en;q=0.9', 'user-agent': 'Mozilla/5.0' };
  assert.notEqual(entscheide(new Request('https://oneproject.me/', { headers: kopf })), null, 'Positivkontrolle: / wird umgeleitet');
  for (const pfad of ['/nyp', '/nyp/', '/nyp/index.html']) {
    assert.equal(entscheide(new Request(`https://oneproject.me${pfad}`, { headers: kopf })), null, pfad);
  }
  assert.ok(!config.path.some((p) => p.startsWith('/nyp')), 'die Funktion läuft auf /nyp gar nicht');
});

// --- Klammer-Balance ------------------------------------------------------------------------

/** Prüft {} () [] in CSS bzw. JS - Zeichenketten und Kommentare zählen nicht mit. */
function klammerFehler(code) {
  const ohne = code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1')
    .replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, '""')
    .replace(/\/(?:\\.|[^/\\\n])+\/[gimsuy]*(?=[.,;)\s])/g, '""');
  const paar = { ')': '(', ']': '[', '}': '{' };
  const stapel = [];
  for (const [i, z] of [...ohne].entries()) {
    if ('([{'.includes(z)) stapel.push(z);
    else if (z in paar && stapel.pop() !== paar[z]) return `Stelle ${i}: "${z}" ohne Gegenstück`;
  }
  return stapel.length ? `offen: ${stapel.join('')}` : null;
}

test('Klammer-Balance: CSS und Skript von /nyp, mit und ohne Formular', () => {
  assert.ok(klammerFehler('a{b:c(d)'), 'Positivkontrolle: offene Klammer');
  assert.ok(klammerFehler('f(a]);'), 'Positivkontrolle: falsches Gegenstück');
  assert.equal(klammerFehler("x('(' + \"[\")"), null, 'Klammern in Zeichenketten zählen nicht');
  for (const [name, html] of [['ohne', OHNE.html], ['mit', MIT.html], ['Quelle', QUELLE]]) {
    for (const [art, re] of [['style', /<style>([\s\S]*?)<\/style>/g], ['script', /<script>([\s\S]*?)<\/script>/g]]) {
      const teile = [...html.matchAll(re)].map((m) => m[1]);
      assert.ok(teile.length, `${name}: kein <${art}>`);
      for (const t of teile) assert.equal(klammerFehler(t), null, `${name} <${art}>`);
    }
  }
});

test('Tag-Balance: div, section, form, dialog, details öffnen und schließen gleich oft', () => {
  for (const [name, html] of [['ohne', OHNE.html], ['mit', MIT.html]]) {
    for (const t of ['div', 'section', 'form', 'dialog', 'details', 'main', 'footer', 'header']) {
      const auf = (html.match(new RegExp(`<${t}\\b`, 'g')) || []).length;
      const zu = (html.match(new RegExp(`</${t}>`, 'g')) || []).length;
      assert.equal(auf, zu, `${name}: <${t}> ${auf}x auf, ${zu}x zu`);
    }
  }
});

test('Skript lässt sich parsen (mit und ohne Formular)', () => {
  for (const html of [OHNE.html, MIT.html]) {
    const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];
    assert.doesNotThrow(() => new Function(js));
  }
});

// --- Datenschutzerklärung -------------------------------------------------------------------

test('Datenschutz #nyp: Zweck, Einwilligung, Satz, Double-Opt-In, Cloudflare und Brevo als Auftragsverarbeiter, Widerruf, Löschung', () => {
  const t = sichtbar(DSE.match(/<!--NYP-ANFANG[\s\S]*?<!--NYP-ENDE-->/)[0].replace(/<!--[\s\S]*?-->/g, ''));
  for (const satz of [
    'Warteliste New Year Promise',
    'Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO).',
    'dein Ziel bis zum 31. März (höchstens 140 Zeichen)',
    'Das Ziel ist freiwillig',
    'im Kickoff, einer Live-Veranstaltung am 1. März 2027',
    'keine Namen und keine E-Mail-Adressen',
    'dass niemand auf eine bestimmte Person schließen kann',
    'Wird das Kickoff aufgezeichnet, gilt das ebenso für die Aufzeichnung.',
    'ohne E-Mail-Adresse ausgelesen',
    'Double-Opt-In-Verfahren',
    'Dein Ziel speichern wir bei uns höchstens 7 Tage.',
    'Brevo GmbH, Köpenicker Str. 126, 10179 Berlin',
    'Cloudflare, Inc.',
    'Auftragsverarbeitung nach Art. 28 DSGVO',
    'EU-US Data Privacy Framework',
    '(Art. 7 Abs. 3 DSGVO)',
    'Mit der Abmeldung löschen wir dein Ziel, bei uns und bei Brevo',
    'Den Kontakt bei Brevo löschen wir dabei ganz',
    'drei Jahre',
    // DG 05.12.2026 abends (Entscheidung A, Weg 3): Brevo zaehlt beim Versand, nicht abschaltbar - ehrlich sagen.
    'Brevo erfasst beim Versand technisch, ob eine Mail geöffnet und ob ein Link darin angeklickt wurde.',
    'Links führen zuerst über eine Adresse von Brevo, die sofort zur eigentlichen Zielseite weiterleitet.',
    'Öffnungen und Klicks werden keiner Person und keiner E-Mail-Adresse zugeordnet, und wir werten sie nicht personenbezogen aus.',
    'unser berechtigtes Interesse ist, die Zustellung unserer Mails zu sichern und Missbrauch zu erkennen und abzuwehren',
  ]) assert.ok(t.includes(satz), satz);
  assert.doesNotMatch(t, /Sendinblue|\bSatz\b|NEW YEAR PROMISE/, 'Brevo GmbH; v6 sagt Ziel, nicht Satz');
  assert.doesNotMatch(DSE, VERBOTEN_RECHT);
});

test('Datenschutz #nyp steht genau dann in der ausgelieferten Erklärung, wenn das Formular live ist', () => {
  assert.throws(() => pruefeNypDse(DSE, false), /nicht live/);
  assert.doesNotThrow(() => pruefeNypDse(DSE, true));
  assert.throws(() => pruefeNypDse(ohneNypAbschnitt(DSE), true), /fehlt/);
  assert.doesNotThrow(() => pruefeNypDse(ohneNypAbschnitt(DSE), false));
  assert.match(lies('bau.mjs'), /if \(!nyp\.mitFormular\) recht = ohneNypAbschnitt\(recht\);/);
  // Die Fristen in der Erklärung sind die von hp-anmeldung (opm-nyp): Link 7 + unbestätigt 7 Tage, Satz 7 Tage.
  assert.match(DSE, /spätestens 15 Tage nach der Eingabe/);
});

// --- DG 05.12.2026, Antworten zum Bericht -----------------------------------------------------

test('Fuß von /nyp: kein HIGHERPlan - gleiche Regel wie auf der Startseite (seit 19.09.2026)', () => {
  const fuss = OHNE.html.slice(OHNE.html.indexOf('<footer>'), OHNE.html.indexOf('</footer>') + 9);
  assert.ok(fuss.length > 50, 'Positivkontrolle: Fuß gefunden');
  assert.doesNotMatch(fuss, /HIGHERPlan|höheren Plan|class="claim"/i);
  assert.equal(sichtbar(fuss), 'OPM · One Project Me Impressum Datenschutz');
});

// DG 05.12.2026 abends, Go: "noindex für /nyp/ entfernen (eigener kleiner PR) [...] prüfen, dass Meta-robots und
// X-Robots-Tag weg sind." Positivkontrolle: dieselbe Suche findet den Kopf noch fuer /nyp/* nicht, aber /js/* weiter.
test('/nyp ist indexierbar: kein Meta-robots im Kopf, kein X-Robots-Tag in netlify.toml', () => {
  for (const html of [OHNE.html, MIT.html]) assert.doesNotMatch(html, /<meta name="robots"/i);
  const toml = lies('netlify.toml');
  assert.doesNotMatch(toml, /X-Robots-Tag/i);
  assert.match(toml, /for = "\/js\/\*"/, 'Positivkontrolle: die Kopfregeln selbst werden gelesen');
});

test('/nyp ist nirgends verlinkt: nicht auf der Startseite, nicht auf /en/, keine Sitemap', () => {
  for (const d of ['opm.html', 'en/opm.html']) assert.doesNotMatch(lies(d), /\/nyp/, d);
  assert.equal(existsSync(new URL('./sitemap.xml', import.meta.url)), false);
  assert.doesNotMatch(lies('bau.mjs'), /sitemap/i);
});

// --- DG 05.12.2026, Korrekturen in #16: Texte (exakt) und Kontrast ---------------------------------

test('Texte: die fünf Ersetzungen stehen wortgleich, "dein Wort" kommt auf /nyp/ nicht mehr vor', () => {
  for (const neu of [
    '<meta name="description" content="Du weißt längst, was zu tun ist. Dir fehlt etwas, das dich dranbleiben lässt. 31 Tage Rahmen, der hält. New Year Promise by OPM, 01.–31. März 2027.">',
    '<p class="hl">Dir fehlt nicht das Wissen. Dir fehlt etwas, das dich dranbleiben lässt, wenn die Lust weg ist. <b>Genau das bekommst du hier: 31 Tage, die halten.</b></p>',
    'Kein Kurs. <span style="color:var(--soft)">Ein Rahmen, der dich hält.</span>',
    '<p>Ein Mensch aus deinem Leben weiß davon und fragt am 31. März nach. Allein gibt man leise auf, so nicht.</p>',
    'Damit es diesmal <span class="g">hält.</span>',
  ]) assert.ok(MIT.html.includes(neu), neu);
  for (const html of [QUELLE, MIT.html, OHNE.html]) assert.doesNotMatch(html, /dein\s+Wort/i);
  for (const alt of ['Dir fehlt nur, was dich hält', 'Ein Versprechen.', 'Du gibst dein Wort', 'Halt dein']) assert.ok(!MIT.html.includes(alt), alt);
});

test('Kontrast: --faint #808087 (AA für Kleinschrift auf #09090b), .g bleibt bewusst dunkler', () => {
  const kontrast = (a, b) => {
    const L = (h) => { const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
    const [x, y] = [L(a), L(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  assert.match(MIT.html, /--faint:#808087;/);
  assert.ok(kontrast('#808087', '#09090b') >= 4.5, `faint ${kontrast('#808087', '#09090b').toFixed(2)}`);
  const g = MIT.html.match(/\.g\{color:(#[0-9a-f]{6})\}/)[1];
  assert.ok(kontrast(g, '#09090b') < kontrast('#808087', '#09090b'), '.g dunkler als --faint');
  assert.ok(['#5c5c62', '#6e6e75'].includes(g), `.g ${g}: nur #5c5c62 oder (falls Lighthouse meckert) #6e6e75`);
});

// DG 05.12.2026 (Rest von "Wort"): "Wort" auf /nyp/ nur noch in Wörtern wie "Antwort", nirgends als Versprechens-Formel.
test('Kickoff-Satz neu, und "Wort" nur noch in Wörtern wie "Antwort" (sichtbar, Meta, Attribute)', () => {
  assert.ok(MIT.html.includes('<span>Wir starten gemeinsam. Ich spreche über eure Ziele, und du legst deins fest.</span>'));
  assert.ok(!MIT.html.includes('unser Wort'));
  const ERLAUBT = new Set(['antwort', 'antworten', 'antwortet', 'beantworten', 'verantwortlich', 'verantwortliche', 'verantwortlicher', 'verantwortung']);
  for (const html of [QUELLE, MIT.html, OHNE.html]) {
    // Kommentare und Skript zählen nicht (nie sichtbar); Text, Meta-Inhalte und Attribute schon.
    const geprueft = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ');
    const treffer = geprueft.match(/[\p{L}]*wort[\p{L}]*/giu) || [];
    const verboten = treffer.filter((w) => !ERLAUBT.has(w.toLowerCase()));
    assert.deepEqual(verboten, [], `Versprechens-Formel mit "Wort": ${verboten.join(', ')}`);
  }
  // Positivkontrolle: dieselbe Prüfung schlägt bei der alten Formel an, und lässt "Antwort" durch.
  const probe = '<p>Wir geben unser Wort. Deine Antwort zählt.</p>'.match(/[\p{L}]*wort[\p{L}]*/giu).filter((w) => !ERLAUBT.has(w.toLowerCase()));
  assert.deepEqual(probe, ['Wort']);
});
