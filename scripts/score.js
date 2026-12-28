'use strict';
/*
 * Berechnet Qualitätsnote und Testabdeckung und zeichnet daraus die Badges fürs README.
 * Aufruf: node scripts/score.js <lcov-Datei> <Ordner mit CodeQL-SARIF> <Zielordner>
 *
 * Note nach den Stufen von GitHub Code Quality, der schwerste CodeQL-Fund zählt:
 * kein Fund = Excellent, Hinweis = Good, Warnung = Fair, Fehler = Poor.
 * Abdeckung: Anteil der Zeilen, die beim Testen laufen. Dateien, die kein Test lädt, zählen als 0 %.
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const STUFEN = { none: 0, note: 1, warning: 2, error: 3 };
const NOTEN = [['Excellent', '#2a7d2e'], ['Good', '#4b7a12'], ['Fair', '#9a6700'], ['Poor', '#b42318']];

/** Alle Funde aus einem SARIF-Bericht: [{ stufe, regel, text, ort }] */
function funde(sarif) {
  return sarif.runs.flatMap((run) => (run.results || []).filter((r) => !(r.suppressions || []).length).map((r) => {
    const teile = [run.tool.driver, ...(run.tool.extensions || [])];
    const id = r.ruleId || (r.rule && r.rule.id);
    const regel = teile.flatMap((t) => t.rules || []).find((x) => x.id === id);
    const stufe = r.level || (regel && regel.defaultConfiguration && regel.defaultConfiguration.level) || 'warning';
    const ort = r.locations && r.locations[0] && r.locations[0].physicalLocation;
    return {
      stufe, regel: id, text: r.message.text.split('\n')[0],
      ort: ort ? `${ort.artifactLocation.uri}:${ort.region ? ort.region.startLine : 1}` : '',
    };
  }));
}

function note(liste) {
  return NOTEN[Math.max(0, ...liste.map((f) => STUFEN[f.stufe]))];
}

/** Liest lcov: Datei → { zeilen, gelaufen } */
function leseLcov(text) {
  const dateien = new Map();
  for (const block of text.split('end_of_record')) {
    const sf = /^SF:(.+)$/m.exec(block);
    if (!sf) continue;
    const laeufe = [...block.matchAll(/^DA:\d+,(\d+)/gm)].map((m) => Number(m[1]));
    const name = path.relative(ROOT, path.resolve(ROOT, sf[1])).split(path.sep).join('/');
    dateien.set(name, { zeilen: laeufe.length, gelaufen: laeufe.filter((n) => n > 0).length });
  }
  return dateien;
}

/** Alle Code-Dateien unter den angegebenen Pfaden */
function codeDateien(pfade) {
  return pfade.flatMap((p) => {
    if (!fs.statSync(path.join(ROOT, p)).isDirectory()) return [p];
    return codeDateien(fs.readdirSync(path.join(ROOT, p)).map((n) => `${p}/${n}`)).filter((f) => f.endsWith('.js'));
  });
}

function codeZeilen(datei) {
  const text = fs.readFileSync(path.join(ROOT, datei), 'utf8');
  const bloecke = datei.endsWith('.html')
    ? [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\b[^>]*>/gi)].map((m) => m[1].trim())
    : [text.trimEnd()];
  return bloecke.reduce((n, b) => n + b.split('\n').length, 0);
}

function abdeckung(dateien, lcov) {
  const tabelle = dateien.map((name) => ({ name, ...(lcov.get(name) || { zeilen: codeZeilen(name), gelaufen: 0 }) }));
  const summe = (k) => tabelle.reduce((n, d) => n + d[k], 0);
  return { tabelle, prozent: Math.floor((100 * summe('gelaufen')) / summe('zeilen')) };
}

function badge(links, rechts, farbe) {
  const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const breite = (s) => Math.round(s.length * 6.6) + 12;
  const a = breite(links), b = breite(rechts);
  const text = (s, x, w) => `<text x="${x + w / 2}" y="14" textLength="${w - 12}">${esc(s)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${a + b}" height="20" role="img" aria-label="${esc(links)}: ${esc(rechts)}">`
    + `<title>${esc(links)}: ${esc(rechts)}</title><clipPath id="r"><rect width="${a + b}" height="20" rx="3"/></clipPath>`
    + `<g clip-path="url(#r)"><path fill="#444" d="M0 0h${a}v20H0z"/><path fill="${farbe}" d="M${a} 0h${b}v20H${a}z"/></g>`
    + `<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">${text(links, 0, a)}${text(rechts, a, b)}</g></svg>\n`;
}

function main([lcovDatei, sarifOrdner, ziel]) {
  const paket = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const berichte = fs.readdirSync(sarifOrdner).filter((f) => f.endsWith('.sarif'));
  if (!berichte.length) throw new Error(`Kein CodeQL-Bericht in ${sarifOrdner}`);
  const liste = berichte.flatMap((f) => funde(JSON.parse(fs.readFileSync(path.join(sarifOrdner, f), 'utf8'))));
  const [name, farbe] = note(liste);
  const { tabelle, prozent } = abdeckung(codeDateien(paket.score.code), leseLcov(fs.readFileSync(lcovDatei, 'utf8')));
  const version = process.env.VERSION || 'noch keine';

  fs.mkdirSync(ziel, { recursive: true });
  const schreibe = (datei, ...rest) => fs.writeFileSync(path.join(ziel, datei), badge(...rest));
  schreibe('qualitaet.svg', 'Codequalität', name, farbe);
  schreibe('abdeckung.svg', 'Testabdeckung', `${prozent} %`, prozent >= 80 ? NOTEN[0][1] : prozent >= 50 ? NOTEN[2][1] : NOTEN[3][1]);
  schreibe('version.svg', 'Version', version, '#0b62a8');
  schreibe('lizenz.svg', 'Lizenz', paket.license, '#0b62a8');

  const bericht = [
    `## Codequalität: ${name}`, '',
    ...(liste.length ? ['| Stufe | Regel | Ort | Meldung |', '|---|---|---|---|',
      ...liste.sort((x, y) => STUFEN[y.stufe] - STUFEN[x.stufe])
        .map((f) => `| ${f.stufe} | ${f.regel} | ${f.ort} | ${f.text.replace(/[\\|]/g, '\\$&')} |`)] : ['Keine Funde.']), '',
    `## Testabdeckung: ${prozent} %`, '', '| Datei | Zeilen | davon getestet |', '|---|---|---|',
    ...tabelle.map((d) => `| ${d.name} | ${d.zeilen} | ${Math.floor((100 * d.gelaufen) / (d.zeilen || 1))} % |`), '',
  ].join('\n');
  console.log(bericht);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, bericht);
}

module.exports = { funde, note, leseLcov, abdeckung, badge };
if (require.main === module) main(process.argv.slice(2));
