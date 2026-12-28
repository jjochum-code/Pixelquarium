'use strict';
/* Spielstand: Import, Migrationen und Laden – ohne Browser, mit nachgebautem localStorage. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const KEY = 'pixelquarium.save';

function start(store = {}) {
  const ctx = {
    console, setTimeout, clearTimeout, setInterval() {}, clearInterval() {},
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ['fishdata.js', 'js/config.js', 'js/events.js', 'js/i18n.js', 'js/state.js', 'js/economy.js', 'js/shrimp.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  return { PQ: ctx.PQ, species: ctx.PQ_DATA.SPECIES[0].id, store };
}
const plain = (v) => JSON.parse(JSON.stringify(v));

function withProgress() {
  const g = start();
  g.PQ.state.S.coins = 4242;
  g.PQ.state.S.fish = [{ id: 'f1', sp: g.species, g: 0.5, hp: 1, tank: 0, hu: 0, lb: 0 }];
  g.PQ.state.save();
  return g;
}

const BAD = {
  'kein JSON': '{abc',
  'null': 'null',
  'ohne Fischliste': '{"v":17}',
  'Fisch ist null': '{"v":17,"coins":1,"plants":[1],"fish":[null]}',
  'ohne Pflanzen': '{"v":17,"coins":1,"fish":[],"last":1}',
  'ohne Pflanzen und ohne Zeitstempel': '{"v":17,"coins":1,"fish":[]}',
  'ohne Münzen': '{"v":17,"plants":[1],"fish":[]}',
};
for (const [name, text] of Object.entries(BAD)) {
  test(`Import abgelehnt (${name}): alter Spielstand bleibt`, () => {
    const g = withProgress();
    const raw = g.store[KEY], state = plain(g.PQ.state.S), nextId = 'f1';
    assert.equal(g.PQ.state.importJSON(text), false);
    assert.equal(g.store[KEY], raw);
    assert.deepEqual(plain(g.PQ.state.S), state);
    assert.equal(g.PQ.state.nextId(), nextId);
    // auch nach automatischem Speichern und Neustart
    g.PQ.state.save();
    const again = start(g.store);
    assert.equal(again.PQ.state.load(), true);
    assert.ok(again.PQ.state.S.coins >= 4242);
    assert.equal(again.PQ.state.S.fish.length, 1);
  });
}

test('Abgelehnter Import ohne bisherigen Spielstand hinterlässt nichts', () => {
  const g = start();
  assert.equal(g.PQ.state.importJSON('{"v":17,"fish":[null]}'), false);
  assert.equal(KEY in g.store, false);
});

test('Exportierter Spielstand lässt sich wieder importieren', () => {
  const text = withProgress().store[KEY];
  const g = start();
  assert.equal(g.PQ.state.importJSON(text), true);
  assert.ok(g.PQ.state.S.coins >= 4242);
  assert.equal(g.PQ.state.S.fish[0].id, 'f1');
});

test('Uralter Spielstand ohne Version wird bis zur aktuellen Version gehoben', () => {
  const g = start();
  assert.equal(g.PQ.state.importJSON(JSON.stringify({ coins: 5, fish: [{ id: 'f1', sp: g.species, g: 1 }] })), true);
  const saved = JSON.parse(g.store[KEY]);
  assert.equal(saved.v, g.PQ.config.SAVE_VERSION);
  assert.equal(saved.fish[0].hp, 1);
  assert.equal(saved.dex[g.species], true);
  assert.equal(start(g.store).PQ.state.load(), true);
});

test('Von jeder älteren Version führt ein Weg zur aktuellen', () => {
  const { SAVE_VERSION } = start().PQ.config;
  for (let v = 0; v < SAVE_VERSION; v++) {
    const g = start();
    const old = { v, coins: 5, plants: [1, 1, 1], lang: 'de', fish: [{ id: 'f1', sp: g.species, g: 0.5, hp: 1, tank: 0, hu: 0 }] };
    assert.equal(g.PQ.state.importJSON(JSON.stringify(old)), true, `v${v}`);
    assert.equal(g.PQ.state.S.fish.length, 1, `v${v}`);
    assert.equal(start(g.store).PQ.state.load(), true, `v${v}`);
  }
});

test('index.html bindet nur vorhandene Skripte ein', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const files = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(files.length > 10);
  for (const f of files) assert.ok(fs.existsSync(path.join(ROOT, f)), f);
});
