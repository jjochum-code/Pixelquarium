'use strict';
/* Berechnung von Qualitätsnote und Testabdeckung */
const test = require('node:test');
const assert = require('node:assert/strict');
const { funde, note, leseLcov, abdeckung, badge } = require('../scripts/score.js');

const sarif = (results) => ({ runs: [{
  tool: { driver: { rules: [] }, extensions: [{ rules: [
    { id: 'hinweis', defaultConfiguration: { level: 'note' } },
    { id: 'fehler', defaultConfiguration: { level: 'error' } },
  ] }] },
  results: results.map((r) => ({ message: { text: 'x' }, ...r })),
}] });
const notenName = (...r) => note(funde(sarif(r)))[0];

test('Note richtet sich nach dem schwersten Fund', () => {
  assert.equal(notenName(), 'Excellent');
  assert.equal(notenName({ ruleId: 'hinweis' }), 'Good');
  assert.equal(notenName({ ruleId: 'hinweis' }, { ruleId: 'unbekannt' }), 'Fair');
  assert.equal(notenName({ ruleId: 'fehler' }, { ruleId: 'hinweis' }), 'Poor');
  assert.equal(notenName({ rule: { id: 'fehler' } }), 'Poor');
  assert.equal(notenName({ ruleId: 'fehler', level: 'note' }), 'Good');
  assert.equal(notenName({ ruleId: 'fehler', suppressions: [{ kind: 'inSource' }] }), 'Excellent');
});

test('Dateien ohne Test zählen bei der Abdeckung als 0 %', () => {
  const lcov = leseLcov('SF:scripts/score.js\nDA:1,3\nDA:2,0\nend_of_record\n');
  assert.equal(abdeckung(['scripts/score.js'], lcov).prozent, 50);
  const mit = abdeckung(['scripts/score.js', 'eslint.config.js'], lcov);
  assert.ok(mit.prozent < 50);
  assert.equal(mit.tabelle[1].gelaufen, 0);
});

test('Badge maskiert Sonderzeichen', () => {
  assert.doesNotMatch(badge('a<b', '"&', '#000'), /a<b|"&"/);
});
