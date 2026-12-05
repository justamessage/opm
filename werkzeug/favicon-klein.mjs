// 16/32 px aus favicon.svg rendern (Chromium, transparent) und favicon.ico (16/32 aus SVG, 48 echtes Zeichen) bauen.
// Aufruf: node klein.mjs <ordner>
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';

const ordner = process.argv[2];
const svg = readFileSync(`${ordner}/favicon.svg`, 'utf8');
const b = await chromium.launch();
const p = await (await b.newContext({ deviceScaleFactor: 1 })).newPage();
const png = {};
png[16] = readFileSync(`${ordner}/favicon-16x16.png`);
for (const g of [32]) {
  await p.setContent(`<html><body style="margin:0;background:transparent"><img id="i" width="${g}" height="${g}" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body></html>`);
  await p.waitForFunction(() => document.getElementById('i').complete);
  png[g] = await p.locator('#i').screenshot({ omitBackground: true });
  writeFileSync(`${ordner}/favicon-${g}x${g}.png`, png[g]);
}
await b.close();
png[48] = readFileSync(`${ordner}/favicon-48.png`);
unlinkSync(`${ordner}/favicon-48.png`);

// ICO mit PNG-Eintraegen (seit Windows Vista und in allen Browsern gelesen)
const groessen = [16, 32, 48];
const kopf = Buffer.alloc(6 + 16 * groessen.length);
kopf.writeUInt16LE(0, 0); kopf.writeUInt16LE(1, 2); kopf.writeUInt16LE(groessen.length, 4);
let versatz = kopf.length;
groessen.forEach((g, i) => {
  const e = 6 + 16 * i;
  kopf.writeUInt8(g, e); kopf.writeUInt8(g, e + 1); kopf.writeUInt8(0, e + 2); kopf.writeUInt8(0, e + 3);
  kopf.writeUInt16LE(1, e + 4); kopf.writeUInt16LE(32, e + 6);
  kopf.writeUInt32LE(png[g].length, e + 8); kopf.writeUInt32LE(versatz, e + 12);
  versatz += png[g].length;
});
writeFileSync(`${ordner}/favicon.ico`, Buffer.concat([kopf, ...groessen.map((g) => png[g])]));
console.log('ico', groessen.map((g) => `${g}:${png[g].length}`).join(' '));
