// Pixelquarium — species data & procedural pixel sprite renderer
// Plain script (no modules) so the game works from file:// without a web server.
window.PQ_DATA = (function () {

const RARITIES = [
  { id: 'common',    en: 'Common',    de: 'Gewöhnlich',    color: '#a9b6c6', inc: 0.1,  grow: 480,   size: 1.0 },
  { id: 'uncommon',  en: 'Uncommon',  de: 'Ungewöhnlich',  color: '#5fd068', inc: 0.3,  grow: 1200,  size: 1.1 },
  { id: 'rare',      en: 'Rare',      de: 'Selten',        color: '#4aa8ff', inc: 0.9,  grow: 2400,  size: 1.2 },
  { id: 'epic',      en: 'Epic',      de: 'Episch',        color: '#c05aff', inc: 2.5,  grow: 4800,  size: 1.35 },
  { id: 'legendary', en: 'Legendary', de: 'Legendär',      color: '#ffb63d', inc: 8,    grow: 9600,  size: 1.5 },
  { id: 'mythic',    en: 'Mythic',    de: 'Mythisch',      color: '#ff5db1', inc: 30,   grow: 19200, size: 1.7 },
];
const RARITY_BY_ID = Object.fromEntries(RARITIES.map(r => [r.id, r]));

const PALS = [
  ['#ff5a4e', '#ffd9a0', '#ff9d2e'],
  ['#3f8cff', '#bfe3ff', '#7fd8ff'],
  ['#41c463', '#d8f7a1', '#2e8b57'],
  ['#ffb02e', '#fff1b8', '#ff7a1a'],
  ['#b45cff', '#ffd6f2', '#7a3cff'],
  ['#22c9c9', '#ccfff4', '#0f8f96'],
  ['#ff6fb0', '#ffe3f1', '#d63384'],
  ['#8a97ff', '#e0e4ff', '#5560d6'],
  ['#c9d64f', '#f4ffd0', '#8ba32c'],
  ['#ff8b5e', '#ffe8d1', '#d95a2b'],
  ['#59d9ff', '#e8fbff', '#2a9fd6'],
  ['#a0e060', '#eaffc9', '#5aa832'],
  ['#e05a8a', '#ffd1e0', '#a83262'],
  ['#6fd6a8', '#e3fff2', '#2f9e77'],
];
const MYTHIC_PALS = [
  ['#ffd94a', '#fff7cc', '#ff9d2e'],
  ['#7b6bff', '#ffb8f6', '#3dd9ff'],
  ['#ff4a6b', '#ffd94a', '#7b2bff'],
  ['#2ee6a8', '#fffb9d', '#1a7bff'],
];
const SHINY_PAL = ['#ffd94a', '#fffef0', '#ffa41c'];

const ADJ = [
  ['Ruby', 'Rubin'], ['Azure', 'Azur'], ['Jade', 'Jade'], ['Gold', 'Gold'], ['Neon', 'Neon'],
  ['Coral', 'Korallen'], ['Honey', 'Honig'], ['Frost', 'Frost'], ['Ember', 'Glut'], ['Moss', 'Moos'],
  ['Candy', 'Bonbon'], ['Storm', 'Sturm'], ['Rose', 'Rosen'], ['Night', 'Nacht'], ['Sun', 'Sonnen'],
  ['Ghost', 'Geister'], ['Royal', 'Königs'], ['Lava', 'Lava'], ['Star', 'Sternen'], ['Berry', 'Beeren'],
  ['Pearl', 'Perl'], ['Mint', 'Minz'],
];
// [en, de, shape, pred?] — pred=1: Raubfisch-Art (frisst ausgewachsen andere Fische)
const NOUN = [
  ['Guppy', 'Guppy', 'tiny'], ['Tetra', 'Tetra', 'tiny'], ['Danio', 'Bärbling', 'tiny'],
  ['Minnow', 'Elritze', 'long'], ['Goby', 'Grundel', 'long'], ['Wrasse', 'Lippfisch', 'long'],
  ['Perch', 'Barsch', 'oval'], ['Snapper', 'Schnapper', 'oval', 1], ['Carp', 'Karpfen', 'oval'],
  ['Catfish', 'Wels', 'flat'], ['Flounder', 'Flunder', 'flat'],
  ['Discus', 'Diskus', 'tall'], ['Angelfish', 'Skalar', 'angel'], ['Betta', 'Kampffisch', 'angel', 1],
  ['Puffer', 'Kugelfisch', 'puffer'], ['Blowfish', 'Igelfisch', 'puffer'],
  ['Eel', 'Aal', 'eel', 1], ['Loach', 'Schmerle', 'eel'],
  ['Shark', 'Hai', 'shark', 1], ['Moonfish', 'Mondfisch', 'round'], ['Sunfish', 'Sonnenbarsch', 'round'],
];

const SHAPE_DEF = {
  round:  { rx: 5, ry: 5, tail: 3 },
  oval:   { rx: 6, ry: 4, tail: 3 },
  long:   { rx: 8, ry: 3, tail: 3 },
  flat:   { rx: 7, ry: 2, tail: 3 },
  tall:   { rx: 4, ry: 6, tail: 3 },
  tiny:   { rx: 3, ry: 2, tail: 2 },
  shark:  { rx: 8, ry: 3, tail: 3, dorsal: true },
  angel:  { rx: 4, ry: 5, tail: 2, angel: true },
  angelT: { rx: 4, ry: 7, tail: 2, angel: true }, // hoher Segelflosser: Platz für viele Flaggenbänder
  betta:  { rx: 6, ry: 3, tail: 0, betta: true }, // Halfmoon-Kampffisch: großer Fächerschwanz
  puffer: { rx: 5, ry: 5, tail: 2, spikes: true },
  eel:    { rx: 9, ry: 2, tail: 2 },
  seahorse: { rx: 4, ry: 9, tail: 0, seahorse: true }, // aufrecht, eigener Sprite (makeSeahorse)
};

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const COUNTS = { common: 30, uncommon: 24, rare: 18, epic: 13, legendary: 9, mythic: 6 };

const SPECIES = (() => {
  const rng = mulberry32(20260704);
  const arr = [];
  const usedName = new Set();
  let id = 0;
  for (const r of RARITIES) {
    for (let k = 0; k < COUNTS[r.id]; k++) {
      let a, n, en;
      let guard = 0;
      do {
        a = ADJ[Math.floor(rng() * ADJ.length)];
        n = NOUN[Math.floor(rng() * NOUN.length)];
        en = a[0] + ' ' + n[0];
      } while (usedName.has(en) && ++guard < 500);
      usedName.add(en);
      const pals = r.id === 'mythic' ? MYTHIC_PALS : PALS;
      const pal = pals[Math.floor(rng() * pals.length)];
      const pattern = ['solid', 'stripes', 'dots', 'belly', 'back'][Math.floor(rng() * 5)];
      const inc = Math.round(r.inc * (0.75 + rng() * 0.6) * 100) / 100;
      arr.push({
        id: 's' + (id++),
        en, de: a[1] + '-' + n[1],
        rarity: r.id,
        shape: n[2],
        pred: !!n[3],
        pal, pattern,
        inc,
        sell: Math.round(inc * 600),
        grow: Math.round(r.grow * (0.85 + rng() * 0.3)),
        size: r.size,
      });
    }
  }
  return arr;
})();

// Höhlenbewohner: leben nur im Lochstein (Verhalten in js/fishsim.js, Stein in
// js/renderer.js). Bewusst NACH der prozeduralen Generierung angehängt, damit
// bestehende Spielstände/Arten unverändert bleiben.
[
  { en: 'Cave Goby',        de: 'Höhlengrundel',   rarity: 'uncommon', pal: ['#c9b8e8', '#efe6ff', '#8a7ab8'], pattern: 'belly' },
  { en: 'Pale Cave Loach',  de: 'Bleiche Höhlenschmerle', rarity: 'rare', pal: ['#d8d2c4', '#f5f1e6', '#a89f8a'], pattern: 'stripes' },
  { en: 'Ghost Cavefish',   de: 'Geister-Höhlenfisch', rarity: 'epic', pal: ['#bfe6ef', '#f0fcff', '#7fb0c0'], pattern: 'solid' },
].forEach((cs, ci) => {
  const r = RARITY_BY_ID[cs.rarity];
  const inc = Math.round(r.inc * 1.2 * 100) / 100; // kleiner Bonus — schwerer zu füttern
  SPECIES.push({
    id: 's' + (SPECIES.length),
    en: cs.en, de: cs.de,
    rarity: cs.rarity,
    shape: ci === 0 ? 'tiny' : 'eel',
    pred: false,
    cave: true, // lebt nur im Lochstein
    pal: cs.pal, pattern: cs.pattern,
    inc,
    sell: Math.round(inc * 600),
    grow: r.grow,
    size: r.size * 0.85,
  });
});
const SPECIES_BY_ID = Object.fromEntries(SPECIES.map(s => [s.id, s]));

// Siamesischer Kampffisch — Raubfisch, der im Raubfischbecken besonders
// prachtvoll wird (fancy: Glitzern + Einkommens-Bonus ab PRED_TANKS.fancyG)
(function () {
  const r = RARITY_BY_ID.legendary;
  const inc = Math.round(r.inc * 1.5 * 100) / 100;
  const sp = {
    id: 's' + SPECIES.length,
    en: 'Siamese Fighting Fish', de: 'Siamesischer Kampffisch',
    rarity: 'legendary', shape: 'betta', pred: true, fancy: true,
    pal: ['#c9d2e6', '#26397f', '#d8263a'], pattern: 'back',
    inc, sell: Math.round(inc * 600), grow: r.grow, size: r.size * 1.05,
  };
  SPECIES.push(sp);
  SPECIES_BY_ID[sp.id] = sp;
})();

// Sonder-Arten mit Flaggenfarben (pattern 'flag' -> waagerechte Bänder aus `bands`).
// Bewusst ans Ende gehängt, damit bestehende Spielstände unverändert bleiben.
[
  {
    en: 'Pride Rainbowfish', de: 'Regenbogen-Pride-Fisch', rarity: 'legendary', shape: 'angelT',
    bands: ['#e40303', '#ff8c00', '#ffed00', '#008026', '#004dff', '#750787'],
    fin: '#dfe9f5', // zarte Flossen — das grüne Mittelband wirkte als Stängel
  },
  {
    en: 'Trans Pride Fish', de: 'Trans-Pride-Fisch', rarity: 'legendary', shape: 'tall',
    bands: ['#5bcefa', '#f5a9b8', '#ffffff', '#f5a9b8', '#5bcefa'],
  },
  {
    en: 'Saarbrücken Blue-Black', de: 'Saarbrücker Blau-Schwarz', rarity: 'epic', shape: 'oval',
    bands: ['#0b1e4b', '#12142b', '#1b3f8f', '#12142b', '#0b1e4b'],
    pect: true, finCol: ['#ffd23f', '#fff2a8', '#c99a12'], // gelbe Brustflossen
  },
].forEach((fs) => {
  const r = RARITY_BY_ID[fs.rarity];
  const inc = Math.round(r.inc * 1.3 * 100) / 100;
  const sp = {
    id: 's' + SPECIES.length,
    en: fs.en, de: fs.de,
    rarity: fs.rarity, shape: fs.shape, pred: false,
    pal: [fs.bands[0], fs.bands[fs.bands.length - 1], fs.fin || fs.bands[Math.floor(fs.bands.length / 2)]],
    pattern: 'flag', bands: fs.bands,
    pect: !!fs.pect, finCol: fs.finCol || null,
    inc, sell: Math.round(inc * 600), grow: r.grow, size: r.size,
  };
  SPECIES.push(sp);
  SPECIES_BY_ID[sp.id] = sp;
});

// Farbvarianten des Kampffischs (Halfmoon-Form, gleiche Eigenschaften wie das
// Original — nur andere Palette). Ans Ende gehängt: alte Spielstände bleiben gültig.
[
  { en: 'Siamese Fighting Fish "Royal Blue"', de: 'Siamesischer Kampffisch »Königsblau«', pal: ['#3a74e6', '#0e2a72', '#1f9bd8'], pattern: 'back' },
  { en: 'Siamese Fighting Fish "Turquoise"', de: 'Siamesischer Kampffisch »Türkis«', pal: ['#25c0a3', '#0a5f57', '#37dcb4'], pattern: 'back' },
  { en: 'Siamese Fighting Fish "Koi"', de: 'Siamesischer Kampffisch »Koi«', pal: ['#f4eee2', '#e0472a', '#ef8a1e'], pattern: 'back' },
  { en: 'Siamese Fighting Fish "Butterfly"', de: 'Siamesischer Kampffisch »Schmetterling«', pal: ['#9a55e0', '#f0dcff', '#efe4ff'], pattern: 'back' },
  { en: 'Siamese Fighting Fish "Black Orchid"', de: 'Siamesischer Kampffisch »Schwarze Orchidee«', pal: ['#2c2545', '#584bb0', '#1b1730'], pattern: 'back' },
  { en: 'Siamese Fighting Fish "Mustard Gas"', de: 'Siamesischer Kampffisch »Senfgas«', pal: ['#1d3f8c', '#0d1f4d', '#e2b418'], pattern: 'back' },
  { en: 'Siamese Fighting Fish "Green Gold"', de: 'Siamesischer Kampffisch »Grün-Gold«', pal: ['#1f9c86', '#f2c414', '#e8b81c'], pattern: 'belly' },
].forEach((bv) => {
  const r = RARITY_BY_ID.legendary;
  const inc = Math.round(r.inc * 1.5 * 100) / 100;
  const sp = {
    id: 's' + SPECIES.length,
    en: bv.en, de: bv.de,
    rarity: 'legendary', shape: 'betta', pred: true, fancy: true,
    pal: bv.pal, pattern: bv.pattern,
    inc, sell: Math.round(inc * 600), grow: r.grow, size: r.size * 1.05,
  };
  SPECIES.push(sp);
  SPECIES_BY_ID[sp.id] = sp;
});

// Seepferdchen: niedliche Chibi-Variante mit eigenem Sprite (makeSeahorse) und
// gemächlichem, aufrechtem Schweben (js/fishsim.js, js/renderer.js). Normale
// Pack-Arten jeder Seltenheit. pal = [Körper, Muster, Flosse]. Ans Ende
// gehängt: bestehende Arten-IDs und Spielstände bleiben unverändert.
[
  { en: 'Buttercup Seahorse',   de: 'Butterblumen-Seepferdchen', rarity: 'common',    pal: ['#ffd45e', '#fff3c4', '#ffe9a8'], pattern: 'solid' },
  { en: 'Peach Seahorse',       de: 'Pfirsich-Seepferdchen',     rarity: 'common',    pal: ['#ffa77c', '#ffe2cf', '#ffd0b5'], pattern: 'dots' },
  { en: 'Mint Seahorse',        de: 'Minz-Seepferdchen',         rarity: 'uncommon',  pal: ['#86e0c3', '#e3fff5', '#c4f5e4'], pattern: 'dots' },
  { en: 'Sky Seahorse',         de: 'Himmel-Seepferdchen',       rarity: 'uncommon',  pal: ['#87c4ff', '#e2f1ff', '#d4ebff'], pattern: 'solid' },
  { en: 'Lavender Seahorse',    de: 'Lavendel-Seepferdchen',     rarity: 'rare',      pal: ['#bba3ff', '#ece4ff', '#e3d6ff'], pattern: 'stripes' },
  { en: 'Cotton Candy Seahorse', de: 'Zuckerwatte-Seepferdchen', rarity: 'epic',      pal: ['#ff9cc6', '#ffe0ef', '#ffd3e6'], pattern: 'hearts' },
  { en: 'Starlight Seahorse',   de: 'Sternenlicht-Seepferdchen', rarity: 'legendary', pal: ['#6f7ee0', '#fff4a8', '#c9d0ff'], pattern: 'dots' },
  { en: 'Rainbow Seahorse',     de: 'Regenbogen-Seepferdchen',   rarity: 'mythic',    pal: ['#ffc2e6', '#fff4a8', '#b9f3ff'], pattern: 'rainbow' },
].forEach((hs) => {
  const r = RARITY_BY_ID[hs.rarity];
  const inc = Math.round(r.inc * 1.1 * 100) / 100;
  const sp = {
    id: 's' + SPECIES.length,
    en: hs.en, de: hs.de,
    rarity: hs.rarity, shape: 'seahorse', pred: false, seahorse: true,
    pal: hs.pal, pattern: hs.pattern,
    inc, sell: Math.round(inc * 600), grow: r.grow, size: r.size * 0.62, // füllt den Rahmen in der Höhe
    diel: 'day',
  };
  SPECIES.push(sp);
  SPECIES_BY_ID[sp.id] = sp;
});

// Tag/Nacht-Rhythmus: aus dem Artnamen abgeleitet (KEIN rng-Aufruf, sonst
// verschiebt sich die prozedurale Generierung und alte Spielstände brechen).
// 'day' = tagaktiv, 'night' = nachtaktiv, 'crep' = dämmerungsaktiv.
// Vorbereitung für den Tag/Nacht-Zyklus: der Renderer/die Ökonomie können
// später sp.diel gegen die Tageszeit prüfen.
const DIEL = ['day', 'night', 'crep'];
SPECIES.forEach((sp) => {
  if (sp.diel) return;
  if (sp.cave) { sp.diel = 'night'; return; }      // Höhlenbewohner meiden Licht
  let hash = 0;
  for (let i = 0; i < sp.en.length; i++) hash = (hash * 31 + sp.en.charCodeAt(i)) % 9973;
  sp.diel = sp.pred ? DIEL[hash % 2 === 0 ? 2 : 1]  // Räuber jagen dämmerungs- oder nachtaktiv
    : DIEL[hash % 3 === 0 ? 2 : (hash % 3 === 1 ? 0 : (hash % 7 < 4 ? 0 : 1))];
});

// ---- pixel sprite rendering ----
const SPR_W = 32, SPR_H = 24;
const OUTLINE = '#20264a';

function hex2rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function rgb2hex(r, g, b) { return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
function shade(hex, f) { // f<1 darker, f>1 lighter (mixes toward white)
  const [r, g, b] = hex2rgb(hex);
  if (f <= 1) return rgb2hex(r * f, g * f, b * f);
  const k = f - 1;
  return rgb2hex(r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k);
}

// ---- Seepferdchen: Chibi-Proportionen (großer Kopf, Kulleraugen, Bäckchen,
// runder Bauch, Ringelschwänzchen), aufrecht im selben 32×24-Rahmen wie die
// Fische, Blick nach rechts. frame: 0–2 Flossenschlag, +3 = blinzeln.
// Mittellinie [x, y, Radius]: Kopf oben, Bauch wölbt sich nach vorn, Schwanz rollt sich ein.
const HS_SPINE = [
  [13.6, 6.6, 4.9], [13.3, 10.4, 2.6], [14.1, 12.9, 3.7], [13.9, 15.6, 3.3], [13.1, 17.6, 2.4],
  [12.4, 19.3, 1.8], [12.4, 20.8, 1.5], [13.4, 22, 1.25], [14.9, 22.1, 1.1], [15.9, 21.1, 0.95],
  [15.7, 19.8, 0.85], [14.8, 19.6, 0.8],
];
const HS_PTS = (() => {
  const out = [];
  for (let i = 0; i < HS_SPINE.length - 1; i++) {
    const a = HS_SPINE[i], b = HS_SPINE[i + 1];
    for (let t = 0; t < 1; t += 0.1) out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, i + t]);
  }
  return out;
})();
const HS_RAINBOW = ['#ff9cb8', '#ffc58a', '#fff08f', '#a8eda0', '#9ad6ff', '#c7a8ff'];
function mixHex(a, b, k) {
  const x = hex2rgb(a), y = hex2rgb(b);
  return rgb2hex(x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k);
}
function makeSeahorse(sp, shiny, dmg, frame) {
  const W = SPR_W, H = SPR_H;
  frame = frame || 0;
  const finPh = (frame % 3) * 2.1, blink = frame >= 3;
  const g = new Array(W * H).fill(null);
  const set = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) g[y * W + x] = c; };
  const pal = shiny ? ['#ffd94a', '#fffef0', '#fff1a8'] : sp.pal;
  const base = pal[0], light = mixHex(base, '#ffffff', 0.35), dark = shade(base, 0.82);
  const belly = mixHex(base, '#fff6e6', 0.62), bellyRing = mixHex(base, '#fff6e6', 0.4);
  const finC = mixHex(pal[2], '#ffffff', 0.35), finD = pal[2];
  const line = shade(base, 0.55);
  // Rückenflosse: klein und rund, flattert
  for (let y = 11; y <= 16; y++) {
    const len = 2.2 * Math.sin((y - 10.5) / 6 * Math.PI) + 0.5 + Math.sin(finPh + y * 1.1) * 0.6;
    for (let k = 1; k <= len; k++) set(Math.round(10.4 - k), y, k > len - 1 ? finC : finD);
  }
  // Körper: weiche Schattierung, heller Bauch mit zarten Ringen, Muster auf dem Rücken
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let best = null, bd = 9;
    for (const p of HS_PTS) { const d = Math.hypot(x - p[0], y - p[1]) / p[2]; if (d < bd) { bd = d; best = p; } }
    if (bd > 1) continue;
    const side = (x - best[0]) / best[2];               // + vorn (Bauch), - Rücken
    let c = base;
    if (sp.pattern === 'rainbow' && !shiny) c = HS_RAINBOW[Math.min(5, Math.max(0, Math.floor((y - 2) / 3.4)))];
    if (best[3] < 1) {                                   // Kopf: Glanz oben-links, Schatten unten
      if (Math.hypot(x - (best[0] - 2), y - (best[1] - 2.2)) < 1.9) c = sp.pattern === 'rainbow' && !shiny ? mixHex(c, '#ffffff', 0.4) : light;
      else if (Math.hypot(x - best[0], y - best[1]) > best[2] * 0.72 && (y > best[1] + 1.5 || x < best[0] - 2.5)) c = shade(c, 0.82);
    } else if (side < -0.55) c = shade(c, 0.82);
    else if (side > 0.05 && best[3] < 5.2) c = (y % 2 === 0 && best[3] > 1.6) ? bellyRing : belly;
    else if (side > 0.25) c = mixHex(c, '#ffffff', 0.35);
    if (side < 0 && best[3] >= 1.2) {                    // Muster auf dem Rücken
      if (sp.pattern === 'dots' && (x * 5 + y * 7) % 9 === 0) c = pal[1];
      else if (sp.pattern === 'stripes' && best[3] < 6 && y % 3 === 0) c = pal[1];
      else if (sp.pattern === 'hearts' && best[3] < 5 && (x + y * 3) % 7 === 0) c = pal[1];
    }
    g[y * W + x] = c;
  }
  // kurze, runde Schnauze
  for (let x = 18; x <= 20; x++) { set(x, 7, x > 19 ? light : base); set(x, 8, dark); }
  set(21, 7, light); set(21, 8, base);
  // Krönchen: drei runde Knubbel
  set(12, 1, light); set(14, 1, light); set(13, 1, base);
  // Brustflösschen
  set(11, 10, finC); set(10, 11, finD); set(11, 11, finC);
  // Bissspuren: dunkle Kerben am Rücken
  if (dmg > 0) {
    const wound = '#8a1a2b', woundD = '#5c1020';
    [[10, 14], [11, 17]].slice(0, dmg).forEach(([x, y]) => {
      set(x, y, woundD); set(x + 1, y, wound); set(x, y + 1, wound); set(x + 1, y - 1, '#b03042');
    });
  }
  // weiche Kontur in der Körperfarbe
  const out = g.slice();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y * W + x]) continue;
    const has = (dx, dy) => { const xx = x + dx, yy = y + dy; return xx >= 0 && xx < W && yy >= 0 && yy < H && g[yy * W + xx]; };
    if (has(1, 0) || has(-1, 0) || has(0, 1) || has(0, -1)) out[y * W + x] = line;
  }
  // großes Kulleraugen-Auge mit Glanzpunkten, oder Lach-Blinzeln ^
  const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) out[y * W + x] = c; };
  const EYE = '#2a1f33';
  if (blink) { put(14, 6, EYE); put(15, 5, EYE); put(16, 6, EYE); }
  else {
    for (let y = 4; y <= 7; y++) for (let x = 14; x <= 16; x++) {
      if ((y === 4 || y === 7) && (x === 14 || x === 16)) continue;
      put(x, y, EYE);
    }
    put(14, 5, '#ffffff'); put(15, 5, '#ffffff'); put(16, 6, '#8f86a8');
  }
  // Bäckchen
  put(13, 8, '#ff8fa8'); put(14, 8, '#ff8fa8');
  if (shiny || sp.pattern === 'rainbow') {             // Glitzer
    [[7, 4], [22, 3], [19, 15]].forEach(([x, y]) => { put(x, y, '#ffffff'); put(x - 1, y, '#fff6b0'); put(x + 1, y, '#fff6b0'); put(x, y - 1, '#fff6b0'); put(x, y + 1, '#fff6b0'); });
  }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  for (let i = 0; i < out.length; i++) if (out[i]) { ctx.fillStyle = out[i]; ctx.fillRect(i % W, Math.floor(i / W), 1, 1); }
  return c;
}

function makeSprite(sp, shiny, dmg, frame) {
  if (sp.shape === 'seahorse') return makeSeahorse(sp, shiny, dmg, frame);
  const W = SPR_W, H = SPR_H, cx = 18, cy = 12;
  const d = SHAPE_DEF[sp.shape] || SHAPE_DEF.oval;
  const g = new Array(W * H).fill(null);
  const set = (x, y, c) => {
    x = Math.round(x); y = Math.round(y);
    if (x >= 0 && x < W && y >= 0 && y < H) g[y * W + x] = c;
  };
  const pal = shiny ? SHINY_PAL : sp.pal;
  const c1 = pal[0], c2 = pal[1], c3 = pal[2];
  const c1d = shade(c1, 0.72), c1l = shade(c1, 1.35);   // body shadow / highlight
  const c2d = shade(c2, 0.8);
  const c3d = shade(c3, 0.7), c3l = shade(c3, 1.3);     // fin shadow / highlight
  const inB = (x, y) => {
    const nx = (x - cx) / d.rx, ny = (y - cy) / d.ry;
    return nx * nx + ny * ny <= 1.05;
  };
  // forked tail (left side) with ray detail
  const bx = cx - d.rx;
  if (d.betta) {
    // Halfmoon-Schwanzflosse: großer Halbkreis-Fächer mit Flossenstrahlen und
    // leicht gewellter Außenkante; dunkler Ansatz, hellere Spitzen.
    const R = 9;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = x - bx, dy = y - cy;
      if (dx > 0.5) continue;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 1) continue;
      const ang = Math.atan2(dy, dx);
      const sweep = Math.PI - Math.abs(ang);            // 0 = gerade nach hinten
      if (sweep > 1.28) continue;                       // Fächer öffnet ~145°
      const edge = R * (0.95 + 0.05 * Math.sin(sweep * 6)); // leicht gewellte Kante
      if (dist > edge) continue;
      const ray = Math.round(sweep * 4);                // breite Flossenstrahlen
      const t = dist / edge;
      let c = ray % 2 ? c3 : shade(c3, 0.85);
      if (t > 0.82) c = ray % 2 ? c3l : c3;             // hellere Spitzen
      else if (t < 0.28) c = c3d;                       // dunkler Ansatz
      set(x, y, c);
    }
  } else for (let i = 0; i <= d.tail + 1; i++) {
    const half = Math.min(i, d.ry);
    for (let y = cy - half; y <= cy + half; y++) {
      if (i >= 2 && Math.abs(y - cy) < half - 1 && i === d.tail + 1) continue; // fork notch
      set(bx - i, y, (y - cy + i) % 2 ? c3 : c3d); // alternating fin rays
    }
  }
  // body + pattern + shading
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inB(x, y)) continue;
    let c = c1;
    if (sp.pattern === 'flag' && sp.bands) {
      // Flaggen-Fisch: Körperhöhe in gleich hohe Streifen teilen (oben = erstes Band)
      const k = (y - (cy - d.ry * 0.92)) / Math.max(1, d.ry * 1.84);
      c = sp.bands[Math.min(sp.bands.length - 1, Math.max(0, Math.floor(k * sp.bands.length)))];
    }
    else if (sp.pattern === 'belly' && y > cy + d.ry * 0.25) c = c2;
    else if (sp.pattern === 'back' && y < cy - d.ry * 0.25) c = c2;
    else if (sp.pattern === 'stripes' && ((x + 100) % 4) < 2) c = c2;
    else if (sp.pattern === 'dots' && (x % 4 === 1 && y % 3 === 1)) c = c2;
    // shading: light along back, dark along belly edge
    const ny = (y - cy) / d.ry;
    if (sp.pattern === 'flag') {
      // nur zart modellieren, damit die Flaggenfarben erkennbar bleiben
      if (ny < -0.72) c = shade(c, 1.15);
      else if (ny > 0.75) c = shade(c, 0.86);
    } else if (ny < -0.55) c = c === c2 ? shade(c2, 1.25) : c1l;
    else if (ny > 0.62) c = c === c2 ? c2d : c1d;
    set(x, y, c);
  }
  // gill line (vertical curve near head)
  const gx = cx + Math.round(d.rx * 0.42);
  const flag = sp.pattern === 'flag' && sp.bands;
  for (let y = cy - Math.round(d.ry * 0.55); y <= cy + Math.round(d.ry * 0.55); y++) {
    if (!inB(gx, y)) continue;
    set(gx, y, flag ? shade(g[y * W + gx] || c1, 0.78) : c1d);
  }
  // dorsal fin — all fish get one; shark gets a big one
  if (d.dorsal) {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j <= i; j++)
        set(cx - 1 - j, cy - d.ry - 4 + i, j % 2 ? c3 : c3d);
  } else if (d.betta) {
    // lange Rückenflosse (nach hinten gefegt) + noch längere Afterflosse
    for (let i = 0; i <= 6; i++) {
      const xx = cx + 1 - i;
      const hh = Math.round(1 + 3 * Math.min(1, i / 5));
      for (let j = 1; j <= hh; j++) set(xx, cy - d.ry - j + 1, (i + j) % 2 ? c3 : c3d);
      set(xx, cy - d.ry - hh + 1, c3l);
    }
    for (let i = 0; i <= 7; i++) {
      const xx = cx - i;
      const hh = Math.round(1 + 4 * Math.min(1, i / 6));
      for (let j = 1; j <= hh; j++) set(xx, cy + d.ry + j - 1, (i + j) % 2 ? c3 : c3d);
      set(xx, cy + d.ry + hh - 1, c3l);
    }
  } else if (!d.angel && !d.spikes) {
    const dw = Math.max(3, Math.round(d.rx * 0.6));
    for (let i = 0; i < dw; i++) {
      const fh2 = i < dw / 2 ? 2 : 1;
      for (let j = 1; j <= fh2; j++) set(cx - 1 - i + Math.round(dw / 2), cy - d.ry - j, i % 2 ? c3 : c3l);
    }
    // small anal fin
    set(cx - 2, cy + d.ry, c3d); set(cx - 3, cy + d.ry + 1, c3); set(cx - 2, cy + d.ry + 1, c3d);
  }
  // angel fins (top+bottom swept, layered colors)
  if (d.angel) {
    for (let i = 1; i <= 4; i++) {
      set(cx - i, cy - d.ry - i + 1, i % 2 ? c3 : c3l); set(cx - i - 1, cy - d.ry - i + 1, c3d);
      set(cx - i, cy + d.ry + i - 1, i % 2 ? c3 : c3l); set(cx - i - 1, cy + d.ry + i - 1, c3d);
    }
  }
  // puffer spikes
  if (d.spikes) {
    for (let k = 0; k < 10; k++) {
      const ang = k * Math.PI / 5;
      set(cx + Math.cos(ang) * (d.rx + 1.4), cy + Math.sin(ang) * (d.ry + 1.4), k % 2 ? c3 : c3d);
    }
  }
  // pectoral fin (bigger, two-tone)
  set(cx, cy + 1, c3l); set(cx, cy + 2, c3); set(cx - 1, cy + 2, c3); set(cx - 1, cy + 3, c3d);
  if (inB(cx - 2, cy + 3)) set(cx - 2, cy + 3, c3d);
  // mouth
  const mx = cx + d.rx - 1, my = cy + Math.max(1, Math.round(d.ry * 0.3));
  if (inB(mx, my)) {
    const mc = flag ? shade(g[my * W + mx] || c1, 0.7) : c1d;
    set(mx, my, mc); if (inB(mx - 1, my)) set(mx - 1, my, mc);
  }
  // eye (2x2 white + pupil + tiny highlight)
  const ex = cx + d.rx - 3, ey = cy - Math.max(1, Math.round(d.ry * 0.35));
  set(ex, ey, '#ffffff'); set(ex + 1, ey, '#ffffff'); set(ex, ey + 1, '#ffffff');
  // Raubfische haben eine subtil rötliche Pupille — frühes Erkennungszeichen
  set(ex + 1, ey + 1, sp.pred ? '#5c1020' : '#101425');
  set(ex + 1, ey - 1, flag ? shade(g[(ey - 1) * W + ex + 1] || c1, 1.3) : c1l);
  // shiny sparkles
  if (shiny) {
    set(cx - 2, cy - 2, '#ffffff'); set(cx + 2, cy + 1, '#ffffff'); set(cx - 4, cy + 2, '#ffffff');
  }
  // Bissspuren: sichtbarer Schaden (dmg 0/1/2, siehe economy.dmgLevel).
  // Kleine fehlende Kerbe + dunkelroter Wundrand + Kratzspuren, damit es
  // wie eine echte Verletzung wirkt statt wie ein fehlendes Sprite-Stück.
  if (dmg > 0) {
    const woundD = '#5c1020', wound = '#8a1a2b', woundL = '#b03042';
    const bites = [
      { x: cx - d.rx * 0.35, y: cy - d.ry + 0.6, r: 2.6 }, // Rücken
      { x: cx - d.rx * 0.05, y: cy + d.ry - 0.6, r: 2.3 }, // Bauch
    ];
    for (let bi = 0; bi < Math.min(dmg, bites.length); bi++) {
      const b = bites[bi];
      const rIn = b.r - 1.3; // nur ein kleiner Kern fehlt wirklich
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (!g[i]) continue;
        const dx = x - b.x, dy = y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 <= rIn * rIn) g[i] = null;
        else if (d2 <= b.r * b.r) g[i] = (x + y) % 2 ? wound : woundD; // Wundrand
        else if (d2 <= (b.r + 1.2) * (b.r + 1.2) && (x + y) % 3 === 0) g[i] = woundL; // gereizter Rand
      }
      // Kratzspuren, die von der Wunde wegziehen
      for (let s = 1; s <= 3; s++) {
        const sx = Math.round(b.x - 1 - s), sy = Math.round(b.y + (bi ? -1 : 1) * Math.ceil(s / 2));
        if (sx >= 0 && sx < W && sy >= 0 && sy < H && g[sy * W + sx]) g[sy * W + sx] = s % 2 ? wound : woundD;
      }
    }
  }
  // outline pass
  const g2 = g.slice();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (g[i]) continue;
    if ((x > 0 && g[i - 1]) || (x < W - 1 && g[i + 1]) || (y > 0 && g[i - W]) || (y < H - 1 && g[i + W]))
      g2[i] = OUTLINE;
  }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const col = g2[y * W + x];
    if (col) { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }
  }
  return c;
}

const urlCache = new Map();
function spriteDataUrl(sp, shiny, scale, dmg) {
  scale = scale || 5;
  dmg = dmg || 0;
  const key = sp.id + (shiny ? '!' : '') + scale + ':' + dmg;
  if (urlCache.has(key)) return urlCache.get(key);
  const s = makeSprite(sp, shiny, dmg);
  const c = document.createElement('canvas');
  c.width = SPR_W * scale; c.height = SPR_H * scale;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s, 0, 0, c.width, c.height);
  const u = c.toDataURL();
  urlCache.set(key, u);
  return u;
}

return { RARITIES, RARITY_BY_ID, SPECIES, SPECIES_BY_ID, SHINY_PAL, SHAPE_DEF, DIEL, SPR_W, SPR_H, makeSprite, spriteDataUrl };
})();
