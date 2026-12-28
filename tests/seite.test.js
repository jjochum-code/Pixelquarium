'use strict';
/* Alle eingebundenen Dateien sind da, und nichts kommt von fremden Servern. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const lies = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

function eigeneDatei(ref) {
  assert.doesNotMatch(ref, /^([a-z]+:)?\/\//i, `lädt von fremdem Server: ${ref}`);
  if (!ref.startsWith('data:')) assert.ok(fs.existsSync(path.join(ROOT, ref)), `fehlt: ${ref}`);
}

test('index.html bindet nur vorhandene, eigene Dateien ein', () => {
  const refs = [...lies('index.html').matchAll(/<(?:script|link|img|source|audio|video|iframe)\b[^>]*?\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length > 10);
  refs.forEach(eigeneDatei);
});

test('style.css lädt nur vorhandene, eigene Dateien', () => {
  const css = lies('style.css');
  assert.doesNotMatch(css, /@import/);
  const refs = [...css.matchAll(/url\(\s*["']?([^"')]+)/g)].map((m) => m[1]);
  assert.ok(refs.some((r) => r.startsWith('fonts/')));
  refs.forEach(eigeneDatei);
});

test('JavaScript lädt nichts von fremden Servern', () => {
  for (const f of ['fishdata.js', ...fs.readdirSync(path.join(ROOT, 'js')).map((n) => 'js/' + n)]) {
    assert.doesNotMatch(lies(f), /(\bsrc\s*=|\b(?:fetch|import|importScripts|WebSocket|EventSource|sendBeacon)\s*\()\s*["'`](?:(?:https?|wss?):)?\/\//, f);
  }
});
