// Pixelquarium — Canvas-Renderer mit Layer-System
// Jede sichtbare Ebene ist eine registrierte Layer-Funktion (ctx, env).
// Neue Deko (Wetter, Schatztruhe, Tag/Nacht): PQ.renderer.registerLayer(
//   'name', drawFn, 'vorDiesemLayer') — bestehender Code bleibt unberührt.
// env = { w, h, sandY, dt, tsec, pastel }
window.PQ = window.PQ || {};

PQ.renderer = (function () {
  const S = PQ.state.S, session = PQ.state.session;
  const C = PQ.config;
  const FS = PQ.fishsim, sim = FS.sim;
  const D = () => window.PQ_DATA;

  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const spriteCache = new Map();

  // frame: nur Seepferdchen (Flossenschlag 0–2, +3 = blinzeln)
  function sprite(spId, sh, dmg, frame, pastel) {
    const key = spId + (sh ? '!' : '') + (dmg || 0) + (frame ? '#' + frame : '') + (pastel ? '~' : '');
    if (!spriteCache.has(key)) {
      spriteCache.set(key, pastel
        ? pastelize(sprite(spId, sh, dmg, frame, false))
        : D().makeSprite(D().SPECIES_BY_ID[spId], sh, dmg || 0, frame || 0));
    }
    return spriteCache.get(key);
  }

  // Pastell-Palette für Fische: Die Farben werden EINMAL je Sprite (bzw. je
  // Flossenfarbe) umgerechnet. Früher lief jeder einzelne Zeichenbefehl jedes
  // Fisches durch ctx.filter — das kostete ohne GPU Sekunden pro Bild.
  const PASTEL_FILTER = 'saturate(0.75) brightness(1.05)';
  function pastelize(img) {
    const cv2 = document.createElement('canvas');
    cv2.width = img.width; cv2.height = img.height;
    const x = cv2.getContext('2d');
    x.filter = PASTEL_FILTER;
    x.drawImage(img, 0, 0);
    return cv2;
  }
  const pastelColMemo = new Map();
  let pastelProbe = null;
  function pastelCol(col) {
    let v = pastelColMemo.get(col);
    if (v) return v;
    if (!pastelProbe) { pastelProbe = document.createElement('canvas'); pastelProbe.width = pastelProbe.height = 1; }
    const src = document.createElement('canvas');
    src.width = src.height = 1;
    const sc = src.getContext('2d');
    sc.fillStyle = col; sc.fillRect(0, 0, 1, 1);
    const pc = pastelProbe.getContext('2d', { willReadFrequently: true });
    pc.clearRect(0, 0, 1, 1);
    pc.filter = PASTEL_FILTER;
    pc.drawImage(src, 0, 0);
    pc.filter = 'none';
    const d = pc.getImageData(0, 0, 1, 1).data;
    v = 'rgba(' + d[0] + ',' + d[1] + ',' + d[2] + ',' + (d[3] / 255) + ')';
    pastelColMemo.set(col, v);
    return v;
  }
  let fishPastel = false; // gilt während drawFish (Brustflossen-Farben)

  function resize() {
    const p = cv.parentElement;
    cv.width = p.clientWidth;
    cv.height = p.clientHeight;
  }
  window.addEventListener('resize', resize);

  // ---------- Layer ----------
  const layers = [];
  function registerLayer(name, draw, before) {
    const layer = { name, draw };
    const i = before ? layers.findIndex((l) => l.name === before) : -1;
    if (i >= 0) layers.splice(i, 0, layer);
    else layers.push(layer);
  }

  function drawWater(c, env) {
    let top = env.pastel ? [143, 196, 232] : [47, 127, 224];
    let bot = env.pastel ? [91, 134, 201] : [16, 55, 140];
    // Zugewachsenes Becken: das Wasser wird zunehmend grünlich-trüb
    const og = PQ.economy.overgrownLevel ? PQ.economy.overgrownLevel() : 0;
    if (og > 0) {
      const gTop = env.pastel ? [150, 205, 150] : [56, 152, 96];
      const gBot = env.pastel ? [104, 150, 112] : [22, 88, 54];
      const k = og * 0.7;
      top = top.map((v, i) => v + (gTop[i] - v) * k);
      bot = bot.map((v, i) => v + (gBot[i] - v) * k);
    }
    const bands = 14;
    for (let i = 0; i < bands; i++) {
      const k = i / (bands - 1);
      c.fillStyle = 'rgb(' + Math.round(top[0] + (bot[0] - top[0]) * k) + ',' + Math.round(top[1] + (bot[1] - top[1]) * k) + ',' + Math.round(top[2] + (bot[2] - top[2]) * k) + ')';
      c.fillRect(0, Math.floor(env.h * i / bands), env.w, Math.ceil(env.h / bands) + 1);
    }
  }

  function drawSand(c, env) {
    const { w, sandY, pastel } = env;
    const s1 = pastel ? '#f2e3b8' : '#e8c97a';
    const s2 = pastel ? '#e3d0a0' : '#d4b25e';
    const s3 = pastel ? '#d6c294' : '#c2a052';
    // unregelmäßige Oberkante: sanfte Dünen statt gerader Linie
    for (let x = 0; x < w; x += 6) {
      const yo = Math.round(Math.sin(x * 0.013) * 5 + Math.sin(x * 0.031 + 1.7) * 3);
      c.fillStyle = s1;
      c.fillRect(x, sandY - 8 + yo, 6, 44 - yo);
      c.fillStyle = s2;
      c.fillRect(x, sandY - 8 + yo, 6, 3);
    }
    // Körnung und kleine Steinchen (deterministisch, kein Flackern)
    c.fillStyle = s3;
    for (let x = 0; x < w; x += 14) {
      const j = (x * 7919) % 13;
      c.fillRect(x + (j % 5), sandY + 4 + (j % 3) * 8, 5, 4);
      if (j % 4 === 0) c.fillRect(x + 8, sandY - 2 + (j % 2) * 3, 4, 3);
    }
  }

  function drawRocks(c, env) {
    c.fillStyle = env.pastel ? '#b8bfd0' : '#7a86a3';
    c.fillRect(env.w * 0.72, env.sandY - 14, 34, 14);
    c.fillRect(env.w * 0.72 + 6, env.sandY - 20, 22, 8);
  }

  // Pflanzen: wuchern voll ausgewachsen das ganze Becken zu (Seitentriebe!)
  // und müssen aktiv segmentweise zurückgeschnitten werden.
  function drawPlants(c, env) {
    const { w, sandY, tsec, pastel } = env;
    const plantC = pastel ? '#8fd4a8' : '#2fae5d';
    const plantD = pastel ? '#6fb98d' : '#1f8a45';
    sim.plantRects = [];
    const maxSegs = Math.max(4, Math.floor((sandY - 14) / 10));
    function stalk(px, segs, ph) {
      for (let sgi = 0; sgi < segs; sgi++) {
        const sway = Math.sin(tsec * 1.4 + ph + sgi * 0.5) * (sgi * 1.6);
        c.fillStyle = sgi % 2 ? plantC : plantD;
        c.fillRect(px + sway, sandY - 10 - sgi * 10, 12, 11);
        if (sgi > 1 && sgi % 2 === 0) {
          c.fillStyle = plantC;
          c.fillRect(px + sway - 11, sandY - 8 - sgi * 10, 11, 7);
          c.fillRect(px + sway + 12, sandY - 12 - sgi * 10, 11, 7);
        }
      }
    }
    [0.12, 0.2, 0.55, 0.88].forEach((fx, pi) => {
      const px = Math.floor(w * fx);
      const g0 = S.plants[pi] !== undefined ? S.plants[pi] : 0.4;
      // voll ausgewachsen reichen die Stiele bis zur Wasseroberfläche
      const segs = Math.max(2, Math.round(2 + g0 * (maxSegs - 2)) - (pi % 3));
      // ab ~50 % Wachstum treiben Seitentriebe aus (bis zu 4 pro Pflanze)
      const shoots = g0 > 0.5 ? 1 + Math.floor((g0 - 0.5) * 6) : 0;
      let minX = px - 18, maxX = px + 30;
      stalk(px, segs, pi * 2);
      for (let sh = 1; sh <= shoots; sh++) {
        const dir = sh % 2 ? 1 : -1;
        const ox = px + dir * (26 + Math.ceil(sh / 2) * 30);
        const osegs = Math.max(2, Math.round(segs * (0.92 - sh * 0.13)));
        stalk(ox, osegs, pi * 2 + sh * 1.3);
        minX = Math.min(minX, ox - 18);
        maxX = Math.max(maxX, ox + 30);
      }
      sim.plantRects.push({ i: pi, x: minX, y: sandY - 12 - segs * 10, w: maxX - minX, h: segs * 10 + 12 });
    });
    // Breitblatt-Pflanze (dunkleres Grün) — Pflanze #5, wird mit Wachstum
    // deutlich breiter und dichter
    const px5 = Math.floor(w * 0.38);
    const g5 = S.plants[4] !== undefined ? S.plants[4] : 0.4;
    const hseg = Math.max(2, Math.round(2 + g5 * (Math.max(4, Math.floor((sandY - 40) / 9)) - 2)));
    const bC = pastel ? '#79b48e' : '#1f7a3d';
    const bD = pastel ? '#5f9a77' : '#14572a';
    const nl = 5 + Math.floor(g5 * 4); // 5–9 Hauptzweige
    // je Hauptzweig eine eigene, enge Trefferfläche
    const noteHit = (x, y, w2, h2) => {
      sim.plantRects.push({ i: 4, x: Math.round(x), y: Math.round(y), w: Math.round(w2), h: Math.round(h2) });
    };

    // Die Zweig-Geometrie hängt nur an Wuchsstufe und Beckenmaßen, nicht an
    // der Zeit — sie wird einmal je Stufe berechnet (broadleafGeom). Pro Bild
    // kommt nur noch das Wiegen dazu: ein Sinus je Segment statt sieben.
    const G = broadleafGeom(px5, sandY, hseg, nl);
    const segs = G.segs, n = segs.length / BL_F, off = G.off;
    const bbs = [];
    for (let k = 0; k < nl; k++) bbs.push({ x0: G.bx[k], x1: G.bx[k], y0: sandY - 8, y1: sandY - 8 });
    let col = -1;
    for (let q = 0; q < n; q++) {
      const o = q * BL_F;
      const prev = segs[o + 7];
      off[q] = (prev >= 0 ? off[prev] : 0) + Math.sin(tsec * 1.1 + segs[o + 4]) * segs[o + 5];
      const lx = segs[o] + off[q], ly = segs[o + 1], wd = segs[o + 2], hh = segs[o + 3];
      if (segs[o + 6] !== col) { col = segs[o + 6]; c.fillStyle = col ? bC : bD; }
      c.fillRect(Math.round(lx - wd / 2), Math.round(ly), wd, hh);
      const bb = bbs[segs[o + 8]]; // Ausdehnung des Hauptzweigs mitschreiben
      bb.x0 = Math.min(bb.x0, lx - wd / 2); bb.x1 = Math.max(bb.x1, lx + wd / 2);
      bb.y0 = Math.min(bb.y0, ly); bb.y1 = Math.max(bb.y1, ly + hh);
    }
    for (const bb of bbs) noteHit(bb.x0 - 6, bb.y0 - 4, bb.x1 - bb.x0 + 12, bb.y1 - bb.y0 + 12);
  }

  // Geometrie der Breitblatt-Pflanze als flaches Array, je Segment BL_F Werte:
  // [x ohne Wiegen, y, Breite, Höhe, Wiegephase, Wiegeamplitude, Farbe,
  //  Vorgänger-Segment (dessen Wiegen sich aufsummiert, -1 = Zweigfuß), Hauptzweig].
  // Reihenfolge = Zeichenreihenfolge des rekursiven Wachstums.
  const BL_F = 9;
  let blCache = null, blKey = '';
  function broadleafGeom(px5, sandY, hseg, nl) {
    const key = px5 + '|' + sandY + '|' + hseg + '|' + nl;
    if (blCache && blKey === key) return blCache;
    // Deterministisches Rauschen: gleiche Pflanze wächst über Frames hinweg
    // identisch, sieht aber von Zweig zu Zweig unterschiedlich aus.
    const nz = (i) => {
      const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    const out = [], bxs = [];
    let main = 0;
    // Zweig wächst richtungsgeführt (Winkel statt fester Fächer-Achse), krümmt
    // sich unterwegs und gabelt sich in der oberen Hälfte nach beiden Seiten.
    function branch(bx, by, ang, len, wd0, seed, depth, parent) {
      let lx = bx, ly = by, a = ang, prev = parent;
      const segH = 9 - depth * 2;
      // Krümmung über die Zweiglänge verteilt, damit sie sich nicht aufsummiert
      const curve = ((nz(seed) - 0.5) * 1.1) / Math.max(4, len);
      for (let s2 = 0; s2 < len; s2++) {
        // Gravitropismus: leichte Rückstellkraft zur Startrichtung, dazu Rauschen
        a += curve + (nz(seed + s2 * 3.1) - 0.5) * 0.06 + (ang - a) * 0.12;
        a = Math.max(ang - 0.75, Math.min(ang + 0.75, a)); // Zweig kippt nie nach unten
        lx += Math.sin(a) * segH;
        ly -= Math.cos(a) * segH;
        const taper = 1 - (s2 / len) * 0.45;
        const wd = Math.max(4, Math.round(wd0 * taper));
        const idx = out.length / BL_F;
        out.push(lx, ly, wd, segH + 1, seed + s2 * 0.35,
          (1.5 + depth) * (s2 / Math.max(1, len)) * 0.35, s2 % 2, prev, main);
        prev = idx;
        // Nebentriebe ab der oberen Hälfte, Seite und Winkel gestreut
        const forkFrom = Math.ceil(len * 0.45);
        if (depth < 2 && len >= 4 && s2 >= forkFrom && nz(seed + s2 * 7.7) > 0.55) {
          const side = nz(seed + s2 * 2.3) > 0.5 ? 1 : -1;
          const sub = Math.max(2, Math.round((len - s2) * (0.6 + nz(seed + s2) * 0.5)));
          branch(lx, ly, a + side * (0.5 + nz(seed + s2 * 5.5) * 0.5),
            sub, Math.max(6, wd0 - 6), seed + s2 * 4.3 + 11, depth + 1, idx);
        }
      }
    }
    for (let k = 0; k < nl; k++) {
      const t0 = nl === 1 ? 0 : (k / (nl - 1)) * 2 - 1;         // -1 .. 1
      const ang = t0 * 0.7 + (nz(k * 3.7) - 0.5) * 0.35;        // gestreute Startrichtung
      const len = Math.max(3, Math.round(hseg * (0.55 + nz(k * 9.1) * 0.35)));
      const bx = px5 + (nz(k * 5.3) - 0.5) * 14;
      main = k; bxs.push(bx);
      branch(bx, sandY - 8, ang, len, 19, k * 6.1, 0, -1);
    }
    const segs = new Float64Array(out);
    blCache = { segs, bx: bxs, off: new Float64Array(segs.length / BL_F) };
    blKey = key;
    return blCache;
  }

  // Lochstein: massiver Felsblock — Zuhause der Höhlenbewohner-Arten.
  // Kein Plattenstapel, sondern wenige große Quader mit ebenen Flächen: jeder
  // Block hat eine belichtete linke Flanke, eine dunkle rechte Flanke, eine
  // scharfe Kante dazwischen und eine sichtbare, nach hinten gekippte Deckfläche.
  // Große ungebrochene Flächen sind das, was den Fels schwer wirken lässt.
  // Die Loch-Positionen landen in sim.holes (liest js/fishsim.js).
  const ROCK_BLOCKS = [
    // bl/br = Kanten am Fuß, tl/tr = Kanten an der Oberkante (x relativ zur
    // Fußmitte), h = Höhe an der Kante tl, tilt = Höhenunterschied bis tr
    // (schräge Deckfläche), corner = Lichtkante, td = Tiefe der Deckfläche,
    // tone = Grundhelligkeit. Die Blöcke greifen weit ineinander und stehen auf
    // einem durchgehenden Sockel — so wirkt es wie ein Massiv, nicht wie Säulen.
    { bl: -177, br: 169, tl: -163, tr: 157, h: 73, tilt: 14, corner: -17, td: 17, tone: 1, back: true },
    { bl: 60, br: 171, tl: 84, tr: 152, h: 204, tilt: 19, corner: 123, td: 15, tone: 1, back: true },
    { bl: -103, br: 79, tl: -63, tr: 30, h: 315, tilt: -41, corner: 0, td: 21, tone: 0 },
    { bl: -173, br: -8, tl: -144, tr: -54, h: 173, tilt: 25, corner: -96, td: 18, tone: 0 },
    { bl: 17, br: 157, tl: 46, tr: 133, h: 142, tilt: -21, corner: 87, td: 15, tone: 0 },
  ];
  const ROCK = { HW: 180, PAD: 20, H: 315 + 22 + 14 };
  let rockCache = null;

  function buildRock(pastel) {
    const { H, HW, PAD } = ROCK;
    const cv = document.createElement('canvas');
    cv.width = HW * 2 + PAD * 2; cv.height = H + PAD;
    const c = cv.getContext('2d');
    const ox = HW + PAD, oy = H; // Ursprung: Fußmitte im Cache
    // Steinfarben, Licht von oben links: [Deckfläche, links hell, links, rechts,
    // rechts dunkel, Kernschatten]
    // Granit: neutrales Grau, oben belichtet bis Kernschatten
    const P = pastel
      ? ['#e2e3e3', '#c9cacb', '#b1b3b5', '#93959a', '#7a7c81', '#616368']
      : ['#a0a2a6', '#8b8d92', '#76787e', '#5b5d63', '#474950', '#33353b'];
    const moss = pastel ? '#9cbf9a' : '#4c7350';
    const mossD = pastel ? '#7ea37f' : '#35563a';
    const nz = (i) => { const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
    const lerp = (a, b, t) => a + (b - a) * t;

    function drawBlock(b, bi) {
      const t0 = b.tone;                       // 0 = vorn/klar, 1 = hinten/flacher
      const cL = P[t0 + 1], cLl = P[t0], cR = P[t0 + 3], cRd = P[t0 + 4];
      const cTop = P[t0], cEdge = P[t0 + 5];
      // Höhe einer Spalte: begrenzt durch die geneigte Deckfläche und die beiden
      // schrägen Flanken. Die Grenzen werden weich verrechnet (smooth min), damit
      // die Schultern gerundet sind und keine spitzen Ecken entstehen.
      const smin = (a, b, k) => {
        const hh = Math.max(0, Math.min(1, 0.5 + (b - a) / (2 * k)));
        return b * (1 - hh) + a * hh - k * hh * (1 - hh);
      };
      const topAt = (x) => b.h + b.tilt * ((x - b.tl) / (b.tr - b.tl));
      function colH(x) {
        let hc = topAt(Math.max(b.tl, Math.min(b.tr, x)));
        if (b.tl > b.bl) hc = smin(hc, b.h * ((x - b.bl) / (b.tl - b.bl)), 16);
        if (b.br > b.tr) hc = smin(hc, b.h * ((b.br - x) / (b.br - b.tr)), 16);
        // Kantenausbrüche in zwei Größenordnungen: breite Abschläge und feine
        // Zacken — verwitterte Kanten statt gerader Schnitte
        hc -= nz(Math.floor(x / 27) * 2.9 + bi * 1.3) * 9;
        hc -= nz(Math.floor(x / 7) * 4.3 + bi * 2.7) * 3;
        return Math.max(0, Math.round(hc));
      }
      // --- Frontflächen: zwei große Ebenen, am Grat weich ineinander laufend ---
      // Der Tonwert folgt einer Rampe um die Lichtkante (statt eines harten
      // Sprungs) und hellt zusätzlich zur linken Außenkante hin auf.
      const BAND = 22;                              // Breite des weichen Grats
      const toneAt = (x) => {
        const d = (x - b.corner) / BAND;            // <0 = Lichtseite
        const ramp = Math.max(-1, Math.min(1, d));
        const edgeL = Math.max(0, 1 - (x - b.bl) / 14);   // Streiflicht links
        const edgeR = Math.max(0, 1 - (b.br - x) / 12);   // Schatten rechts
        return t0 + 2 + ramp * 1.35 - edgeL * 1.6 + edgeR * 1.4;
      };
      for (let x = b.bl; x <= b.br; x++) {
        const hc = colH(x);
        if (hc < 2) continue;
        const py = oy - hc;
        // Grundton der Spalte, dazu eine dezente Aufhellung nach oben hin
        const base = toneAt(x);
        const seg = Math.max(3, Math.round(hc / 5));
        for (let yy0 = 0; yy0 < hc; yy0 += seg) {
          const up = 1 - yy0 / hc;                  // oben heller, unten dunkler
          const tone = Math.max(0, Math.min(5, Math.round(base - up * 0.55 + 0.35)));
          c.fillStyle = P[tone];
          c.fillRect(ox + x, py + yy0, 1, Math.min(seg, hc - yy0));
        }
        // Fuß im Sandschatten, weich auslaufend
        for (let k = 0; k < 8; k++) {
          const tone = Math.max(0, Math.min(5, Math.round(base + 0.5 + k * 0.22)));
          c.fillStyle = P[tone];
          c.fillRect(ox + x, oy - 8 + k, 1, 1);
        }
      }
      // --- Deckfläche: belichtetes Band entlang der schrägen Oberkante ---
      // Spaltenweise als geschlossener Streifen (kein Versatz, sonst entstehen
      // Lücken und es sieht aus wie eine schwebende Platte).
      for (let x = b.tl - 6; x <= b.tr + 6; x++) {
        const hc = colH(x);
        if (hc < 2) continue;
        // Tiefe läuft an den Rändern der Deckfläche aus, damit die Kanten
        // gerundet statt abgeschnitten wirken
        const fade = Math.min(1, Math.min(x - (b.tl - 6), (b.tr + 6) - x) / 12);
        const dep = Math.max(0, Math.round((b.td - nz(Math.floor(x / 9) * 6.1 + bi) * 3) * fade));
        for (let k = 0; k < dep; k++) {
          const q = k / Math.max(1, dep);           // 0 = vorn/hell, 1 = hinten
          const tone = Math.max(0, Math.min(5, Math.round(t0 + q * 1.8)));
          c.fillStyle = P[tone];
          c.fillRect(ox + x, oy - hc - k - 1, 1, 1);
        }
        if (dep > 2 && nz(Math.floor(x / 7) * 5.9 + bi) > 0.4) { // gebrochene Lichtkante
          c.fillStyle = pastel ? '#f0f1f2' : '#b6b8bd';
          c.fillRect(ox + x, oy - hc - 1, 1, 2);
        }
      }

      // --- Charakter: wenige große Elemente statt vieler kleiner ---
      // lange Risse, die der Neigung der Flanken folgen
      for (let i = 0; i < 2; i++) {
        const sd = bi * 13.7 + i * 5.1;
        const h0 = Math.round(b.h * (0.1 + nz(sd) * 0.5));
        const len = Math.round(b.h * (0.18 + nz(sd + 1) * 0.32));
        let cx = b.bl + 12 + nz(sd + 2) * (b.br - b.bl - 26);
        const drift = (b.tl - b.bl) / b.h + (nz(sd + 3) - 0.5) * 0.14; // fast gerade
        c.fillStyle = P[t0 + 5];
        for (let s = 0; s < len; s++) {
          cx += drift;
          c.fillRect(ox + Math.round(cx), oy - h0 - s, 2, 1);
        }
      }
      // abgeplatzte Ecken: helle Bruchflächen an den Deckkanten
      for (let i = 0; i < 2; i++) {
        const sd = bi * 7.3 + i * 3.9;
        const cw = 8 + Math.round(nz(sd) * 16), ch = 4 + Math.round(nz(sd + 1) * 6);
        const cx = Math.round(lerp(b.tl + 4, b.tr - cw - 4, nz(sd + 2)));
        const ct = b.h + b.tilt * ((cx - b.tl) / (b.tr - b.tl));
        for (let dy = 0; dy < ch; dy++) {             // nach unten schmaler werdend
          const q = dy / ch, inset = Math.round(cw * 0.28 * q);
          c.globalAlpha = 0.55 * (1 - q * 0.7);
          c.fillStyle = P[Math.max(0, t0 + Math.round(q * 2))];
          c.fillRect(ox + cx + inset, oy - ct + 3 + dy, Math.max(2, cw - inset * 2), 1);
          c.globalAlpha = 1;
        }
      }
      // großflächige Fleckung: wenige breite Aufhellungen, keine Körnung
      for (let i = 0; i < 5; i++) {
        const sd = bi * 21.1 + i * 4.3;
        const h0 = Math.round(b.h * nz(sd) * 0.85);
        const t = h0 / b.h;
        const xl = lerp(b.bl, b.tl, t), xr = lerp(b.br, b.tr, t);
        const pw = 12 + Math.round(nz(sd + 1) * 26), phh = 6 + Math.round(nz(sd + 2) * 14);
        const px = Math.round(lerp(xl + 4, xr - pw - 4, nz(sd + 3)));
        c.fillStyle = nz(sd + 4) > 0.5 ? P[t0] : P[t0 + 4];
        for (let dy = 0; dy < phh; dy++) {            // ovale, ausblendende Flecken
          const q = dy / phh, bulge = Math.sin(Math.PI * q);
          const inset = Math.round((pw / 2) * (1 - bulge));
          c.globalAlpha = 0.1 * bulge + 0.03;
          c.fillRect(ox + px + inset, oy - h0 - phh + dy, Math.max(1, pw - inset * 2), 1);
        }
        c.globalAlpha = 1;
      }
      // Granitkörnung: feine helle und dunkle Sprenkel über die Flächen
      for (let i = 0; i < 90; i++) {
        const sd = bi * 33.7 + i * 1.7;
        const h0 = Math.round(nz(sd) * (b.h - 6)) + 3;
        const t = h0 / b.h;
        const xl = lerp(b.bl, b.tl, t) + 3, xr = lerp(b.br, b.tr, t) - 3;
        const px = Math.round(lerp(xl, xr, nz(sd + 1)));
        if (colH(px) < h0 + 2) continue;
        const bright = nz(sd + 2) > 0.55;
        c.globalAlpha = bright ? 0.3 : 0.24;
        c.fillStyle = P[bright ? Math.max(0, t0) : Math.min(5, t0 + 5)];
        c.fillRect(ox + px, oy - h0, 1 + (nz(sd + 3) > 0.8 ? 1 : 0), 1);
        c.globalAlpha = 1;
      }
      // --- Bewuchs ---
      // Moospolster auf den belichteten Deckflächen: unregelmäßige Flecken mit
      // ausgefranstem Rand, die über die Vorderkante überhängen
      for (let m = 0; m < 3; m++) {
        const sd = bi * 9.7 + m * 4.1;
        if (nz(sd) < 0.5) continue;
        const mw = 7 + Math.round(nz(sd + 1) * 15);
        const mx = Math.round(lerp(b.tl + 2, b.tr - mw - 2, nz(sd + 2)));
        for (let dx = 0; dx < mw; dx++) {
          const x = mx + dx;
          const hc = colH(x);
          if (hc < 4) continue;
          const k = dx / mw, bulge = Math.sin(Math.PI * k);
          if (nz(sd + dx * 0.9) < 0.25) continue;                   // ausgefranst
          const dep = Math.round((b.td * 0.6) * bulge) + 1;         // auf der Deckfläche
          const lip = Math.round(2 * bulge * nz(sd + dx * 0.3));    // Überhang nach vorn
          c.fillStyle = moss;
          c.fillRect(ox + x, oy - hc - dep, 1, dep + lip);
          c.fillStyle = mossD;
          c.fillRect(ox + x, oy - hc + lip - 1, 1, 1);
        }
      }
      // Algenbüschel am Fuß des Blocks: kurze Halme, die aus dem Sand wachsen
      for (let a = 0; a < 5; a++) {
        const sd = bi * 15.3 + a * 6.7;
        const x = Math.round(lerp(b.bl + 4, b.br - 4, nz(sd)));
        if (colH(x) < 10) continue;
        const n = 3 + Math.floor(nz(sd + 1) * 4);
        for (let hI = 0; hI < n; hI++) {
          const hx = x + hI * 2 - n;
          const hl = 5 + Math.round(nz(sd + hI * 2.3) * 11);
          for (let t = 0; t < hl; t++) {
            const lean = Math.round((t / hl) * 2 * (nz(sd + hI) > 0.5 ? 1 : -1));
            c.fillStyle = t > hl * 0.6 ? moss : mossD;
            c.fillRect(ox + hx + lean, oy - t - 1, 1, 1);
          }
        }
      }
      // Krustenflechten: flache, helle Flecken auf den Flanken
      for (let i = 0; i < 7; i++) {
        const sd = bi * 27.9 + i * 3.3;
        const h0 = Math.round(b.h * (0.06 + nz(sd) * 0.7));
        const t = h0 / b.h;
        const px = Math.round(lerp(lerp(b.bl, b.tl, t) + 4, lerp(b.br, b.tr, t) - 4, nz(sd + 1)));
        if (colH(px) < h0 + 4) continue;
        const cw = 5 + Math.round(nz(sd + 2) * 11), chh = 3 + Math.round(nz(sd + 3) * 5);
        c.globalAlpha = 0.3;
        c.fillStyle = nz(sd + 4) > 0.6 ? moss : P[Math.max(0, t0)];
        for (let dy = 0; dy < chh; dy++) {
          const bulge = Math.sin(Math.PI * ((dy + 0.5) / chh));
          const inset = Math.round((cw / 2) * (1 - bulge));
          c.fillRect(ox + px + inset, oy - h0 - dy, Math.max(1, cw - inset * 2), 1);
        }
        c.globalAlpha = 1;
      }
    }

    // hintere Blöcke zuerst, dann die vorderen — so überdecken sie sich richtig
    ROCK_BLOCKS.forEach((b, i) => { if (b.back) drawBlock(b, i); });
    ROCK_BLOCKS.forEach((b, i) => { if (!b.back) drawBlock(b, i); });

    // Brocken am Fuß, die am Fels lehnen
    for (let i = 0; i < 6; i++) {
      const gx = -HW + 8 + Math.round(nz(i * 11.3) * (HW * 2 - 30));
      const w = 12 + Math.round(nz(i * 3.7) * 18), hh = 6 + Math.round(nz(i * 5.1) * 10);
      for (let dy = 0; dy < hh; dy++) {
        const k = dy / hh, sh = Math.round(w * 0.2 * (1 - Math.pow(1 - k, 2)));
        c.fillStyle = P[dy < 2 ? 0 : dy < hh * 0.5 ? 2 : 4];
        c.fillRect(ox + gx + sh, oy - hh + dy, Math.max(2, w - sh * 2), 1);
      }
    }
    return { cv, ox, oy, pastel };
  }

  function drawRockHoles(c, env) {
    const x = Math.floor(env.w * 0.78), y = env.sandY + 4;
    if (!rockCache || rockCache.pastel !== !!env.pastel) rockCache = buildRock(!!env.pastel);
    c.drawImage(rockCache.cv, x - rockCache.ox, y - rockCache.oy);

    const lite = env.pastel ? '#bab5aa' : '#7c766c';
    const dark = env.pastel ? '#7f7a74' : '#4a4640';
    const deep = env.pastel ? '#65615c' : '#36332e';
    const mossD = env.pastel ? '#6fb98d' : '#2c6b42';

    // Höhlen: eine große Öffnung in der Hauptflanke, kleinere in den Nebenblöcken
    const holes = [
      { x: x - 29, y: y - 60, size: 2.03 },
      { x: x - 114, y: y - 57, size: 1.16 },
      { x: x + 100, y: y - 46, size: 0.94 },
      { x: x - 13, y: y - 173, size: 1.09 },
      { x: x + 84, y: y - 96, size: 0.94 },
    ];
    for (const ho of holes) {
      const s = ho.size, w2 = Math.round(14 * s), h2 = Math.round(9 * s);
      c.fillStyle = dark;                                   // verwitterter Rand
      c.fillRect(ho.x - w2 - 4, ho.y - h2 - 3, w2 * 2 + 8, 3);
      c.fillRect(ho.x - w2 - 5, ho.y + h2, w2 * 2 + 10, 4);
      c.fillStyle = deep;
      c.fillRect(ho.x - w2, ho.y - h2, w2 * 2, h2 * 2);
      c.fillStyle = '#141821';                              // gestuft in die Tiefe
      c.fillRect(ho.x - w2 + 2, ho.y - h2 + 2, w2 * 2 - 4, h2 * 2 - 3);
      c.fillRect(ho.x - w2 - 3, ho.y - Math.round(h2 * 0.3), w2 * 2 + 6, h2);
      c.fillStyle = '#070a10';
      c.fillRect(ho.x - Math.round(w2 * 0.6), ho.y - Math.round(h2 * 0.5), Math.round(w2 * 1.2), h2);
      c.fillStyle = lite;                                   // helle untere Lippe
      c.fillRect(ho.x - Math.round(w2 * 0.5), ho.y + h2 - 1, w2, 2);
      c.fillStyle = deep;                                   // abgesprengte Randsteine
      c.fillRect(ho.x - w2 - 2, ho.y - h2 + 1, 4, Math.max(3, Math.round(h2 * 0.5)));
      c.fillRect(ho.x + w2 - 2, ho.y + Math.round(h2 * 0.4), 4, 3);
      c.fillStyle = mossD;                                  // Moos über der Oberkante
      c.fillRect(ho.x - Math.round(w2 * 0.4), ho.y - h2 - 4, Math.round(w2 * 0.8), 3);
    }
    sim.holes = holes;
  }

  // Gekaufte Deko-Items: Boden-Deko ist frei entlang des Bodens platzierbar
  // (nur x wird gespeichert; y hängt immer am Sand — auch nach Fenster-Resize).
  // Trefferflächen landen in sim.decoRects (Drag & Drop in js/ui.js).
  // Tiefensortierung: weit nach vorn gezogene Deko (pos.y >= DECO_FRONT_Y) wird
  // in einem zweiten Durchgang NACH den Pflanzen gezeichnet und steht damit
  // sichtbar vor ihnen. `front` wählt den Durchgang.
  const DECO_FRONT_Y = 0.5;
  // Schatztruhe: Timer bis zur nächsten Öffnung (15–30 min), Restdauer der
  // laufenden Öffnung und Takt der ausströmenden Blasen.
  let chestT = 900 + Math.random() * 900, chestOpen = 0, chestBurst = 0;
  function drawDeco(c, env, front) {
    const eco = PQ.economy;
    const pos = S.decoPos || {};
    if (!front) sim.decoRects = [];
    // gehört das Stück in diesen Durchgang?
    const pass = (p) => (((p.y === undefined ? 0.4 : p.y) >= DECO_FRONT_Y) === !!front);
    // Standhöhe: minimale Z-Verschiebung über die komplette Sandtiefe
    // (pos.y = 0..1 innerhalb des Sandbands, jedes Frame aus sandY abgeleitet)
    const floorFor = (p) => env.sandY + 4 + Math.max(0, Math.min(1, p.y === undefined ? 0.4 : p.y)) * 26;
    // x-Klemmung: halfW = halbe Breite in Pixeln, damit kein Element aus dem Becken ragt
    const centerFor = (p, halfW) => Math.round(Math.max(halfW, Math.min(env.w - halfW, p.x * env.w)));
    if (eco.hasItem('statue') && pos.statue && pass(pos.statue)) { // Stein-Statue (groß, 4×)
      const x = centerFor(pos.statue, 24 * 3), y = floorFor(pos.statue);
      const S4 = 3;
      c.save(); c.translate(x, y); c.scale(S4, S4); c.translate(-x, -y);
      c.fillStyle = env.pastel ? '#c3c9d8' : '#8b96b3';
      c.fillRect(x - 13, y - 88, 26, 88);
      c.fillRect(x - 24, y - 14, 48, 14);
      c.fillRect(x - 18, y - 102, 36, 16);
      c.fillStyle = env.pastel ? '#a9b1c6' : '#6d7893';
      c.fillRect(x - 8, y - 78, 7, 58);
      c.fillRect(x + 4, y - 68, 5, 48);
      c.fillRect(x - 24, y - 5, 48, 5);
      c.restore();
      sim.decoRects.push({ id: 'statue', x: x - 24 * S4, y: y - 102 * S4, w: 48 * S4, h: 102 * S4 });
    }
    if (eco.hasItem('chest') && pos.chest && pass(pos.chest)) { // Schatztruhe (groß, 4×), blubbert gelegentlich
      const x = centerFor(pos.chest, 25 * 3), y = floorFor(pos.chest);
      const S4 = 3;
      // Deckel-Öffnung: alle 15–30 Minuten klappt die Truhe auf und lässt eine
      // ganze Blasenwolke aufsteigen (chestOpen = Restdauer der Öffnung).
      chestT -= env.dt;
      if (chestT <= 0 && chestOpen <= 0) { chestOpen = 4.5; chestBurst = 0; }
      let lidAng = 0;
      if (chestOpen > 0) {
        chestOpen -= env.dt;
        if (chestOpen <= 0) { chestT = 900 + Math.random() * 900; chestOpen = 0; }
        const p = Math.max(0, Math.min(1, (4.5 - chestOpen) / 0.6));       // aufklappen
        const q = Math.max(0, Math.min(1, chestOpen / 0.6));                // zuklappen
        lidAng = -1.05 * Math.min(p, q);
        chestBurst -= env.dt;
        if (chestOpen > 0.7 && chestBurst <= 0) {                           // Blasen strömen aus
          chestBurst = 0.09;
          FS.spawnBubbles(x, y - 40 * S4, 3, { spread: 34, rMin: 1.5, rVar: 2.2 });
        }
      }
      c.save(); c.translate(x, y); c.scale(S4, S4); c.translate(-x, -y);
      c.fillStyle = '#7a4a1f';
      c.fillRect(x - 25, y - 30, 50, 30);
      c.fillStyle = '#5c3614';
      c.fillRect(x - 25, y - 28, 50, 3);
      if (lidAng) { // dunkler Truheninnenraum, sobald der Deckel oben ist
        c.fillStyle = '#2c1908';
        c.fillRect(x - 23, y - 32, 46, 6);
      }
      c.save(); // Deckel dreht um die hintere Kante
      c.translate(x - 25, y - 28); c.rotate(lidAng); c.translate(-(x - 25), -(y - 28));
      c.fillStyle = '#9c6428';
      c.fillRect(x - 25, y - 42, 50, 14);
      c.restore();
      c.fillStyle = '#ffd94a';
      c.fillRect(x - 5, y - 36, 10, 12);
      c.fillRect(x - 3, y - 32, 6, 4);
      c.restore();
      sim.decoRects.push({ id: 'chest', x: x - 25 * S4, y: y - 42 * S4, w: 50 * S4, h: 42 * S4 });
      if (!lidAng && Math.random() < 0.01) FS.spawnBubbles(x, y - 44 * S4, 2, { spread: 10 });
    }
    if (eco.hasItem('filter') && pos.filter && pass(pos.filter)) { // Wasserfilter: Glaszylinder mit Aktivkohle, Saugfuß, Schlauch, Blasenstrom
      const x = centerFor(pos.filter, 13 * 2.4), y = floorFor(pos.filter);
      const S4 = 2.4;
      c.save(); c.translate(x, y); c.scale(S4, S4); c.translate(-x, -y);
      // Saugfuß (schwarzer Gummi)
      c.fillStyle = '#1b1b20'; c.fillRect(x - 9, y - 4, 18, 4);
      c.fillStyle = '#2c2c34'; c.fillRect(x - 11, y - 6, 22, 2);
      // Glaszylinder
      c.fillStyle = env.pastel ? '#dbe8f2' : '#c6dced'; c.fillRect(x - 12, y - 26, 24, 20);
      // Aktivkohle im Inneren
      c.fillStyle = '#17171c'; c.fillRect(x - 9, y - 24, 18, 15);
      c.fillStyle = '#33333c';
      for (let i = 0; i < 7; i++) c.fillRect(x - 8 + ((i * 5) % 16), y - 23 + ((i * 7) % 13), 2, 2);
      // Schlitzkorb am unteren Rand
      c.fillStyle = '#eaf4fb'; c.fillRect(x - 12, y - 9, 24, 3);
      c.fillStyle = '#8fb3cc';
      for (let sx = -10; sx <= 9; sx += 3) c.fillRect(x + sx, y - 9, 1, 3);
      // Glanzkante links, Deckel und Düse
      c.fillStyle = '#f4fbff'; c.fillRect(x - 12, y - 26, 2, 20);
      c.fillStyle = '#e6f2fa'; c.fillRect(x - 13, y - 29, 26, 3);
      c.fillStyle = '#cfe4f2'; c.fillRect(x - 2, y - 33, 4, 4);
      c.restore();
      sim.decoRects.push({ id: 'filter', x: x - 13 * S4, y: y - 33 * S4, w: 26 * S4, h: 33 * S4 });
      // Dauerhafter Blasenstrom aus der Düse
      if (Math.random() < 0.5) FS.spawnBubbles(x, y - 34 * S4, 1, { spread: 7, rMin: 1, rVar: 1.2 });
    }
    if (eco.hasItem('skull') && pos.skull && pass(pos.skull)) { // Totenschädel (steinern, wie die Vorlage, 4×)
      const x = centerFor(pos.skull, 32 * 3), y = floorFor(pos.skull);
      const S4 = 3;
      c.save(); c.translate(x, y); c.scale(S4, S4); c.translate(-x, -y);
      const bone = env.pastel ? '#d6dbe6' : '#c2c9d8';
      const boneD = env.pastel ? '#aab1c4' : '#8d95ac';
      const boneDD = env.pastel ? '#848ca2' : '#5f6780';
      // Schädelkalotte (gestuft gerundet)
      c.fillStyle = bone;
      c.fillRect(x - 30, y - 52, 60, 30);
      c.fillRect(x - 25, y - 60, 50, 10);
      c.fillRect(x - 18, y - 65, 36, 6);
      // Licht von oben
      c.fillStyle = env.pastel ? '#eef1f7' : '#e2e7f0';
      c.fillRect(x - 18, y - 65, 36, 3);
      c.fillRect(x - 25, y - 60, 12, 3);
      // Wangenknochen + Kiefer
      c.fillStyle = bone;
      c.fillRect(x - 26, y - 22, 52, 10);
      c.fillRect(x - 18, y - 12, 36, 12);
      c.fillStyle = boneD;
      c.fillRect(x - 30, y - 30, 6, 8);
      c.fillRect(x + 24, y - 30, 6, 8);
      c.fillRect(x - 18, y - 12, 36, 3);
      // Zähne (hell/dunkel gerastert)
      for (let ti = 0; ti < 6; ti++) {
        c.fillStyle = ti % 2 ? boneD : (env.pastel ? '#f2f4f9' : '#e8ecf4');
        c.fillRect(x - 15 + ti * 5, y - 9, 4, 7);
      }
      // Stein-Sprenkel (deterministisch, wie die granitige Vorlage)
      c.fillStyle = boneDD;
      for (let i = 0; i < 14; i++) {
        c.fillRect(x - 26 + ((i * 41) % 52), y - 58 + ((i * 29) % 34), 2, 2);
      }
      // Nasenhöhle
      c.fillStyle = '#141b30';
      c.fillRect(x - 3, y - 34, 6, 9);
      c.fillRect(x - 5, y - 30, 10, 5);
      // Augenhöhlen — dienen Höhlenfischen als Verstecke
      const eyes = [{ x: x - 13, y: y - 40 }, { x: x + 13, y: y - 40 }];
      for (const ey of eyes) {
        c.fillStyle = '#141b30';
        c.fillRect(ey.x - 8, ey.y - 7, 16, 14);
        c.fillRect(ey.x - 10, ey.y - 4, 20, 8);
        c.fillStyle = '#0b0f20';
        c.fillRect(ey.x - 6, ey.y - 4, 12, 9);
        c.fillStyle = boneD;
        c.fillRect(ey.x - 10, ey.y - 7, 3, 3);
        sim.holes.push({ x: x + (ey.x - x) * S4, y: y + (ey.y - y) * S4 }); // als Höhle registrieren (skaliert)
      }
      c.restore();
      sim.decoRects.push({ id: 'skull', x: x - 32 * S4, y: y - 65 * S4, w: 64 * S4, h: 65 * S4 });
    }
    if (eco.hasItem('pineapple') && pos.pineapple && pass(pos.pineapple)) drawPineapple(c, env, pos.pineapple, floorFor, centerFor);
  }

  // Ananashaus (Vorlage: aufrechte, symmetrische Ananas mit Rautengitter,
  // blaugrauen Rundfenstern und Bogentür). Wird einmal in einen Offscreen-Canvas
  // gepixelt und dann nur noch skaliert gezeichnet.
  const PINE = { w: 96, h: 132, body: 82, S: 3 }; // Zeichenfläche + Fruchthöhe
  // Schornsteinmündung relativ zur Fußmitte (Rohrspitze) — Austritt der Blasen
  const PINE_CHIMNEY = { ox: 31, oy: -85 };
  const PINE_OPEN = [ // Öffnungen relativ zur Fußmitte — alles Höhlen-Eingänge
    { ox: 0, oy: -17, w: 10, h: 18, door: true, closed: true }, // geschlossenes Türblatt (kein Höhlen-Eingang)
    { ox: -13, oy: -57, w: 9, h: 9 },
    { ox: 21, oy: -43, w: 8, h: 8 },
  ];
  let pineCache = null, pineKey = '';

  function buildPineapple(pastel) {
    const W = PINE.w, HT = PINE.h, H = PINE.body;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = HT;
    const c = cv.getContext('2d');
    const cx = Math.floor(W / 2), gy = HT;
    const orange = pastel ? '#f0a44f' : '#e0872a';
    const orangeL = pastel ? '#ffc57a' : '#f2a63f';
    const orangeD = pastel ? '#c97a30' : '#b25f18';
    const orangeDD = pastel ? '#9d5a20' : '#89440f';
    const leaf = pastel ? '#a3dd6d' : '#7cc242';
    const leafL = pastel ? '#c6ef9b' : '#a5db5c';
    const leafD = pastel ? '#61a63f' : '#3f7d22';
    const blue = pastel ? '#b9c6e6' : '#98a8cc';
    const blueL = pastel ? '#dbe4f7' : '#c3cfe8';
    const blueD = pastel ? '#8090b8' : '#68789e';
    const dark = '#141a2e', darker = '#080c18';
    // Silhouette: symmetrische, fast runde Frucht in 2-px-Stufen
    const hw = [];
    for (let r = 0; r < H; r++) {
      const t = r / (H - 1);
      const w0 = 34 * Math.sqrt(Math.sin(Math.PI * (0.10 + 0.80 * t)));
      hw[r] = Math.max(9, Math.round(w0 / 2) * 2);
    }
    // Grundfläche + Rautengitter + Strichel in jeder Raute (pixelweise)
    for (let r = 0; r < H; r++) {
      const py = gy - H + r, w = hw[r];
      for (let dx = -w; dx <= w; dx++) {
        const edge = w - Math.abs(dx);
        const a = ((dx + r) % 16 + 16) % 16;
        const b = ((dx - r) % 16 + 16) % 16;
        let col = orange;
        if (dx < -w + 7) col = orangeL;            // Lichtseite
        else if (edge < 4) col = orangeD;          // Randabdunklung
        if (a < 2 || b < 2) col = orangeD;         // Gitterlinien
        if (edge < 2) col = orangeDD;              // Außenkante
        if (a > 6 && a < 10 && b > 5 && b < 11 && edge > 5) col = orangeDD; // Strichel
        c.fillStyle = col;
        c.fillRect(cx + dx, py, 1, 1);
      }
    }
    // Blattkrone: breite, spitze Wedel, symmetrisch gefächert (zeilenweise = lückenlos)
    const leaves = [
      { lean: 0, h: 50, w: 19 }, { lean: -17, h: 45, w: 18 }, { lean: 17, h: 45, w: 18 },
      { lean: -31, h: 37, w: 16 }, { lean: 31, h: 37, w: 16 },
      { lean: -42, h: 27, w: 13 }, { lean: 42, h: 27, w: 13 },
    ];
    const by = gy - H + 7;
    for (const lf of leaves) {
      for (let i = 0; i <= lf.h; i++) {
        const k = i / lf.h;
        const wid = Math.max(1, Math.round(lf.w * Math.sin(Math.PI * Math.min(1, 0.18 + k * 0.82)) * (1 - k * 0.55)));
        const off = lf.lean * (k * 0.5 + k * k * 0.5);
        const py = Math.round(by - i);
        const lx = Math.round(cx - wid / 2 + off);
        c.fillStyle = leafD; // Blattrand
        c.fillRect(lx - 1, py, wid + 2, 1);
        c.fillStyle = k < 0.45 ? leaf : leafL; // Spitzen heller
        c.fillRect(lx, py, wid, 1);
        if (wid > 4) { c.fillStyle = leafD; c.fillRect(lx + Math.floor(wid / 2), py, 1, 1); } // Mittelrippe
      }
    }
    // Schornstein (wie in der Vorlage): blaugraues Rohr mit Kappe, rechts oben
    (function () { // Knie-Rohr: erst seitlich aus der Frucht, dann senkrecht hoch
      const t = 2;                       // Rohrdicke
      const y0 = gy - H + 12;            // Austritt an der Flanke
      const x0 = cx + 17, x1 = cx + 30;  // kürzeres waagerechtes Stück
      const yTop = Math.round(y0 - (y0 - 8) * 0.18); // niedriges Steigrohr
      c.fillStyle = blueD;               // Kontur
      c.fillRect(x0, y0 - 1, x1 - x0 + t + 1, t + 2);
      c.fillRect(x1 - 1, yTop - 1, t + 2, y0 - yTop + t);
      c.fillStyle = blue;
      c.fillRect(x0, y0, x1 - x0 + t, t);
      c.fillRect(x1, yTop, t, y0 - yTop + t);
      c.fillStyle = blueL;               // Lichtkante
      c.fillRect(x0, y0, x1 - x0 + t, 1);
      c.fillRect(x1, yTop, 1, y0 - yTop);
      c.fillStyle = darker;              // Rauchabzug
      c.fillRect(x1 + 1, yTop, t - 2, 3);
      c.fillStyle = blueD;               // Mini-Dach (Spitzdach) auf dem Rohr
      c.fillRect(x1 - 3, yTop - 2, t + 6, 2);
      c.fillRect(x1 - 1, yTop - 4, t + 2, 2);
      c.fillStyle = blue;
      c.fillRect(x1 - 2, yTop - 2, t + 4, 1);
      c.fillRect(x1, yTop - 4, t, 1);
    })();
    // Fenster + Tür: runde blaugraue Rahmen, dunkle Öffnung (Höhlen-Eingänge)
    for (const o of PINE_OPEN) {
      const ox = cx + o.ox, oy = gy + o.oy;
      if (o.door) { // Bogentür — geschlossenes Türblatt (Rahmen + Blatt + Griff)
        for (let r = 0; r <= o.h * 2; r++) {
          const py = oy + o.h - r;
          const k = Math.max(0, (r - (o.h * 2 - o.w)) / o.w); // Rundung am Scheitel
          const w = Math.round(o.w * Math.sqrt(Math.max(0, 1 - k * k)));
          if (w <= 0) continue;
          c.fillStyle = blueD; c.fillRect(ox - w, py, w * 2, 1);           // Türblatt-Kante
          if (w > 2) { c.fillStyle = blue; c.fillRect(ox - w + 1, py, (w - 1) * 2, 1); }
          if (w > 4) { c.fillStyle = blueL; c.fillRect(ox - w + 2, py, 2, 1); }
        }
        // ovales Einlege-Feld (wie in der Vorlage) + Rundknauf
        const pw = o.w - 5, ph = o.h - 7, pcy = oy - 1;
        for (let dy = -ph; dy <= ph; dy++) {
          const w2 = Math.round(pw * Math.sqrt(Math.max(0, 1 - (dy / ph) * (dy / ph) * 0.85)));
          c.fillStyle = blueD;
          c.fillRect(ox - w2, pcy + dy, w2 * 2, 1);
          if (w2 > 1) { c.fillStyle = dy < 0 ? blueL : blue; c.fillRect(ox - w2 + 1, pcy + dy, (w2 - 1) * 2, 1); }
        }
        c.fillStyle = blueD; // Knauf
        c.fillRect(ox - 2, pcy - 1, 4, 4);
        c.fillStyle = blueL;
        c.fillRect(ox - 1, pcy - 1, 2, 2);
      } else { // Rundfenster mit Rahmenring
        const R = o.w + 4;
        for (let dy = -R; dy <= R; dy++) {
          for (let dx = -R; dx <= R; dx++) {
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d > R) continue;
            let col;
            if (d > o.w - 1) col = dx + dy < -3 ? blueL : (dx > 3 ? blueD : blue);
            else if (d > o.w - 3) col = dark;
            else col = darker;
            c.fillStyle = col;
            c.fillRect(ox + dx, oy + dy, 1, 1);
          }
        }
      }
    }
    return cv;
  }

  function drawPineapple(c, env, p, floorFor, centerFor) {
    // Skalierung höhenabhängig deckeln, damit die Blattkrone auch in flachen
    // Becken (kleines Fenster) vollständig im Wasser bleibt
    const S = Math.max(1, Math.min(PINE.S, ((env.sandY || env.h) + 26) * 0.9 / PINE.h));
    const halfW = Math.round(PINE.w / 2 * S), hFull = Math.round(PINE.h * S);
    const key = env.pastel ? 'p' : 'b';
    if (!pineCache || pineKey !== key) { pineCache = buildPineapple(!!env.pastel); pineKey = key; }
    const x = centerFor(p, halfW), y = floorFor(p);
    const sm = c.imageSmoothingEnabled;
    c.imageSmoothingEnabled = false;
    c.drawImage(pineCache, x - halfW, y - hFull, halfW * 2, hFull);
    c.imageSmoothingEnabled = sm;
    for (const o of PINE_OPEN) if (!o.closed) sim.holes.push({ x: x + o.ox * S, y: y + o.oy * S });
    sim.decoRects.push({ id: 'pineapple', x: x - halfW, y: y - hFull, w: halfW * 2, h: hFull });
    // ab und an blubbert es aus dem Schornstein
    if (Math.random() < 0.012) {
      FS.spawnBubbles(x + PINE_CHIMNEY.ox * S, y + PINE_CHIMNEY.oy * S, 1 + (Math.random() < 0.4 ? 1 : 0), { spread: 3 });
    }
  }

  function drawPellets(c, env) {
    FS.updatePellets(env);
    for (const p of sim.pellets) {
      // Haupttank-Ansicht zeigt nur Haupttank-Futter, Spezialbecken nur Becken-Futter
      if (env.predView ? !(p.tank > 0) : (p.tank > 0)) continue;
      c.fillStyle = '#8a5a2b'; c.fillRect(p.x, p.y, 5, 5);
      c.fillStyle = '#b07a3e'; c.fillRect(p.x, p.y, 3, 2);
    }
  }

  function drawFish(c, env) {
    fishPastel = !!env.pastel;
    c.imageSmoothingEnabled = false;
    const rects = env.rectsOut || [];
    for (const f of S.fish.slice()) {
      if (!S.fish.includes(f)) continue; // wurde in diesem Frame gefressen
      if ((f.tank || 0) !== (env.tank || 0)) continue; // nur Fische dieses Tanks
      const { a, fw, fh } = FS.updateFish(f, env);
      if (a.hidden) continue; // Höhlenbewohner verweilt gerade in der Höhle
      const spD0 = D().SPECIES_BY_ID[f.sp];
      const hs = spD0.shape === 'seahorse';
      const img = sprite(f.sp, PQ.economy.shinyOn(f), PQ.economy.dmgLevel(f), hs ? seahorseFrame(a, env.tsec || 0) : 0, fishPastel); // Shiny erst ausgewachsen, Bissspuren sichtbar
      c.save();
      c.translate(a.x, a.y);
      if (a.vx < 0) c.scale(-1, 1);
      if (hs) {
        // Seepferdchen: aufrecht, schaukelt sanft und neigt sich leicht in die Fahrt
        const sway = S.swimAnim === false ? 0 : Math.sin((env.tsec || 0) * 0.9 + (a.ph || 0)) * 0.07;
        c.rotate(sway + Math.max(-0.12, Math.min(0.12, (a.vy || 0) * 0.004)));
        c.drawImage(img, -fw / 2, -fh / 2, fw, fh);
      } else if (S.swimAnim === false) {
        c.drawImage(img, -fw / 2, -fh / 2, fw, fh);
      } else {
        drawSwimming(c, img, a, fw, fh, D().SPECIES_BY_ID[f.sp], env.tsec || 0);
      }
      c.restore();
      // Dezente Spiegelung an der Unterseite der Wasseroberfläche
      if (S.waterFx !== false && !env.predView) drawSurfaceMirror(c, img, a, fw, fh, env);
      if (f.id === session.selId) {
        c.strokeStyle = '#ffd94a'; c.lineWidth = 2; c.setLineDash([5, 4]);
        c.strokeRect(a.x - fw / 2 - 4, a.y - fh / 2 - 4, fw + 8, fh + 8);
        c.setLineDash([]);
      }
      if (PQ.economy.shinyOn(f) && Math.random() < 0.06) sim.fx.push({ x: a.x + (Math.random() - 0.5) * fw, y: a.y + (Math.random() - 0.5) * fh, txt: '·', t: 0.5, spark: true });
      // Prachtvolle Fische glitzern deutlich
      if (PQ.economy.fancyOn(f) && Math.random() < 0.12) sim.fx.push({ x: a.x + (Math.random() - 0.5) * fw, y: a.y + (Math.random() - 0.5) * fh, txt: '·', t: 0.6, spark: true });
      // Hungriger Raubfisch im Becken: "!"-Warnung; bei Rückentwicklung "↓"
      const spD = D().SPECIES_BY_ID[f.sp];
      if (spD.pred && (f.tank || 0) > 0 && f.g >= 1 && (f.hu || 0) >= C.PRED_TANKS.mealS && Math.random() < 0.03) {
        sim.fx.push({ x: a.x, y: a.y - fh / 2 - 6, txt: f.rg ? '↓' : '!', t: 0.8 });
      }
      rects.push({ id: f.id, tank: f.tank || 0, x: a.x - fw / 2, y: a.y - fh / 2, w: fw, h: fh });
    }
    if (!env.rectsOut) sim.rects = rects;
  }

  // Seepferdchen-Animation: die Rückenflosse flattert schnell (3 Frames), ab und
  // zu blinzelt es (Frame +3). Ohne Schwimm-Animation bleibt es beim Grundbild.
  function seahorseFrame(a, tsec) {
    if (S.swimAnim === false) return 0;
    const fin = Math.floor(tsec * 9 + (a.ph || 0) * 3) % 3;
    const blink = ((tsec + (a.ph || 0) * 2) % 4.3) < 0.16;
    return fin + (blink ? 3 : 0);
  }

  // Schwimm-Animation: Schwanz schwenkt um sein Gelenk, Körper neigt sich in die
  // Bewegungsrichtung, bankiert in Kurven und wird beim Schub kurz gestreckt.
  // Breite Formen rudern zusätzlich mit den Brustflossen.
  function drawSwimming(c, img, a, fw, fh, sp, tsec) {
    const W = D().SPR_W, Hs = D().SPR_H;
    const sd = (D().SHAPE_DEF && D().SHAPE_DEF[sp.shape]) || { rx: 6, ry: 4 };
    const thrust = a.thrust || 0;
    // Haltung: Neigung in Bewegungsrichtung, Bankieren in Kurven, Squash beim Schub
    const tilt = Math.max(-0.45, Math.min(0.45, Math.atan2(a.vy || 0, Math.max(18, Math.abs(a.vx || 0))) * 0.5));
    const bank = 1 - Math.min(0.24, Math.abs(a.turn || 0) * 0.24);
    c.rotate(tilt);
    c.scale(1 + 0.09 * thrust, (1 - 0.07 * thrust) * bank);
    // Schwanzflosse getrennt zeichnen: sanftes Schwenken plus Verkürzung im
    // Umkehrpunkt (wirkt wie durchs Wasser gedrücktes Ruder, nicht wie ein Propeller)
    const cutPx = Math.max(4, 18 - sd.rx);                 // Sprite-Spalte des Flossenansatzes
    const px2 = (v) => -fw / 2 + (v / W) * fw;
    const beatPh = tsec * (a.tailF || 3) * (0.5 + 0.8 * thrust) + (a.ph || 0);
    const beat = Math.sin(beatPh);
    const amp = (a.tailA || 0.18) * 0.55 * (0.25 + 0.75 * thrust) * (a.rest > 0 ? 0.3 : 1);
    const tw = ((cutPx + 1) / W) * fw;
    c.save();
    c.translate(px2(cutPx), 0);
    c.rotate(beat * amp);
    c.scale(0.9 + 0.1 * Math.abs(Math.cos(beatPh)), 1); // Flosse verkürzt sich im Schlag
    c.drawImage(img, 0, 0, cutPx + 1, Hs, -tw, -fh / 2, tw, fh);
    c.restore();
    c.drawImage(img, cutPx, 0, W - cutPx, Hs, px2(cutPx), -fh / 2, ((W - cutPx) / W) * fw, fh);
    // Brustflosse: gefächertes Pixel-Blatt, das langsam rudert (nur breite Formen)
    if (a.wide) drawPectoralFin(c, a, fw, fh, sd, sp, tsec);
  }

  // Brustflosse als kleiner, gestufter Fächer mit Konturkante — schwingt
  // langsam vor und zurück und legt sich in der Rückholphase an.
  function drawPectoralFin(c, a, fw, fh, sd, sp, tsec) {
    const W = D().SPR_W, Hs = D().SPR_H;
    let pal = sp.finCol || sp.pal || ['#cfd8ee', '#e8eefc', '#8fa0c8'];
    if (fishPastel) pal = pal.map(pastelCol);
    const ph = tsec * (a.finF || 3) * 0.45 + (a.ph || 0);
    const sweep = Math.sin(ph);
    const open = 0.55 + 0.45 * Math.max(0, sweep);         // Rückholphase = angelegt
    // Maße aus der Körpergeometrie: kleine Flosse am Rumpf, nie am Sprite-Rahmen
    const L = (sd.rx * 0.45 / W) * fw, Hh = (sd.ry * 0.5 / Hs) * fh;
    if (L < 2 || Hh < 1.5) return;
    c.save();
    c.translate(((18 - sd.rx * 0.15) / W) * fw - fw / 2, ((12 + sd.ry * 0.4) / Hs) * fh - fh / 2);
    c.rotate(0.35 + sweep * 0.3);
    c.scale(open, 1);
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      const k = i / steps;
      const seg = Math.max(1, L / steps);
      const hgt = Math.max(1, Hh * (1 - k * 0.5));
      c.fillStyle = pal[2] || pal[0];                      // Konturkante
      c.fillRect(-seg * i - seg, -1, seg, hgt + 2);
      c.fillStyle = i < 2 ? (pal[1] || pal[0]) : pal[0];   // Flossenblatt, außen dunkler
      c.fillRect(-seg * i - seg, 0, seg, hgt);
    }
    c.restore();
  }

  // Spiegelbild direkt unter der Wasserlinie: gestaucht, wellenversetzt und
  // schnell ausblendend — nur für Fische, die nah genug an der Oberfläche sind.
  const MIRROR_TOP = 8, MIRROR_H = 26, MIRROR_RANGE = 110;
  function drawSurfaceMirror(c, img, a, fw, fh, env) {
    const depth = a.y - MIRROR_TOP;
    if (depth < 6 || depth > MIRROR_RANGE) return;
    const k = 1 - depth / MIRROR_RANGE;             // Nähe zur Oberfläche
    const wob = Math.sin((env.tsec || 0) * 1.5 + a.x * 0.045) * 2;
    c.save();
    c.beginPath();
    c.rect(0, MIRROR_TOP, env.w, MIRROR_H);
    c.clip();
    c.globalAlpha = 0.22 * k * k;
    c.translate(a.x + wob, MIRROR_TOP + 2 + depth * 0.06);
    if (a.vx < 0) c.scale(-1, 1);
    c.scale(1, -0.42);                              // gestaucht und gespiegelt
    c.drawImage(img, -fw / 2, -fh, fw, fh);
    c.restore();
  }

  // Refraktion: die obersten Wasserzeilen zeilenweise horizontal versetzen,
  // damit alles knapp unter der Oberfläche gebrochen wirkt.
  //
  // Der Streifen wird EINMAL in einen kleinen Puffer kopiert und die Zeilen
  // von dort versetzt zurückgezeichnet. Früher las jede Zeile direkt aus der
  // Zeichenfläche selbst — der Browser legt dafür jedes Mal eine Kopie der
  // GANZEN Fläche an (bis zu 32× pro Bild, bei 1080p ohne GPU ~40 ms).
  // Die Ränder bleiben wie zuvor unverändert stehen (der versetzte Streifen
  // deckt sie nicht ab), es entsteht also keine leere Spalte.
  let refrBuf = null;
  function drawRefraction(c, env) {
    if (S.waterFx === false) return;
    const top = MIRROR_TOP, band = 16, w = env.w;
    if (!refrBuf) refrBuf = document.createElement('canvas');
    if (refrBuf.width !== w || refrBuf.height !== band) { refrBuf.width = w; refrBuf.height = band; }
    const bc = refrBuf.getContext('2d');
    bc.clearRect(0, 0, w, band);
    bc.drawImage(c.canvas, 0, top, w, band, 0, 0, w, band);
    const sm = c.imageSmoothingEnabled;
    c.imageSmoothingEnabled = false;
    for (let y = top; y < top + band; y++) {
      const k = 1 - (y - top) / band;               // oben stärker, unten auslaufend
      const off = Math.round(Math.sin((env.tsec || 0) * 1.3 + y * 0.55) * 2.2 * k);
      if (!off) continue;
      c.drawImage(refrBuf, 0, y - top, w, 1, off, y, w, 1);
    }
    c.imageSmoothingEnabled = sm;
  }

  // Sandwölkchen, wenn Bodenfische im Sand zupfen
  function drawSandFx(c, env) {
    FS.updateSandFx(env);
    for (const p of sim.sandFx) {
      const k = 1 - p.t / p.tmax;
      c.fillStyle = p.surf
        ? 'rgba(214,236,255,' + (0.45 * k).toFixed(3) + ')'   // Kringel an der Oberfläche
        : 'rgba(232,206,150,' + (0.5 * k).toFixed(3) + ')';   // Sandwölkchen
      c.fillRect(Math.round(p.x - p.r), Math.round(p.y - p.r), Math.ceil(p.r * 2), Math.ceil(p.r * 2));
    }
  }

  // Blutwolke nach einem Biss — weiche, sich ausbreitende rote Pixel
  function drawBlood(c, env) {
    FS.updateBlood(env);
    for (const b of sim.blood) {
      const k = 1 - b.t / b.tmax;
      c.fillStyle = 'rgba(150,20,40,' + (0.4 * k).toFixed(3) + ')';
      c.fillRect(Math.round(b.x - b.r), Math.round(b.y - b.r), Math.ceil(b.r * 2), Math.ceil(b.r * 2));
      c.fillStyle = 'rgba(190,40,60,' + (0.25 * k).toFixed(3) + ')';
      c.fillRect(Math.round(b.x - b.r * 0.5), Math.round(b.y - b.r * 0.5), Math.ceil(b.r), Math.ceil(b.r));
    }
  }

  function drawBubbles(c, env) {
    FS.updateBubbles(env);
    for (const b of sim.bubbles) {
      c.fillStyle = 'rgba(255,255,255,' + Math.max(0.08, Math.min(0.4, (b.y / env.h) * 0.5)) + ')';
      c.fillRect(Math.round(b.x), Math.round(b.y), Math.ceil(b.r * 2), Math.ceil(b.r * 2));
    }
  }

  function drawFx(c, env) {
    FS.updateFx(env);
    c.font = '20px VT323, monospace';
    c.textAlign = 'center';
    for (const fx of sim.fx) {
      c.fillStyle = fx.spark ? 'rgba(255,255,255,' + Math.max(0, fx.t * 2) + ')'
        : fx.pink ? 'rgba(255,128,190,' + Math.max(0, fx.t) + ')' // Herzchen der Garnelen
          : 'rgba(255,217,74,' + Math.max(0, fx.t) + ')';
      c.fillText(fx.txt, fx.x, fx.y);
    }
  }

  // Wasseroberfläche: gewellte Lichtlinie + driftende Wasserlinsen (Deckweed).
  // Die Cluster stehen im Spielstand (S.weed) und vermehren sich; die Blatt-
  // anordnung wird deterministisch aus cl.sd erzeugt und zwischengespeichert.
  const weedLeaves = new Map();
  function leavesFor(cl) {
    if (weedLeaves.has(cl.sd)) return weedLeaves.get(cl.sd);
    let s = cl.sd || 1;
    const rng = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
    const out = [];
    const cnt = 3 + Math.floor(rng() * 4);
    for (let l = 0; l < cnt; l++) out.push({ dx: (rng() - 0.5) * 44, dy: rng() * 6, s: 9 + Math.floor(rng() * 6) });
    weedLeaves.set(cl.sd, out);
    return out;
  }
  function drawSurface(c, env) {
    const { w, tsec, pastel } = env;
    // Wellenlinie
    for (let x = 0; x < w; x += 8) {
      const yo = Math.sin(tsec * 1.5 + x * 0.045) * 2;
      c.fillStyle = 'rgba(255,255,255,0.30)';
      c.fillRect(x, 5 + yo, 8, 3);
      c.fillStyle = pastel ? 'rgba(255,255,255,0.14)' : 'rgba(190,225,255,0.18)';
      c.fillRect(x, 8 + yo, 8, 3);
    }
    // Wasserlinsen-Cluster aus dem Spielstand
    const eco = PQ.economy;
    sim.weedRects = [];
    eco.ensureWeed();
    const leafC = pastel ? '#9fd8ae' : '#3fbf6a';
    const leafD = pastel ? '#7fbd92' : '#2d9950';
    const clusters = S.weed || [];
    for (let ci = 0; ci < clusters.length; ci++) {
      const cl = clusters[ci];
      const leaves = leavesFor(cl);
      const cxp = cl.x * w + Math.sin(tsec * 0.12 + cl.ph) * 24; // langsames Driften
      const bob = Math.sin(tsec * 1.5 + cxp * 0.045) * 2;        // wippt mit der Welle
      // Trefferfläche zum Abfischen (nur im Haupt-Aquarium)
      let minX = Infinity, maxX = -Infinity;
      for (const lf of leaves) { minX = Math.min(minX, cxp + lf.dx); maxX = Math.max(maxX, cxp + lf.dx + lf.s); }
      sim.weedRects.push({ i: ci, base: !!cl.b, x: Math.round(minX) - 2, y: 0, w: Math.round(maxX - minX) + 4, h: 16 });
      for (let li = 0; li < leaves.length; li++) {
        const lf = leaves[li];
        c.fillStyle = li % 2 ? leafC : leafD;
        c.fillRect(Math.round(cxp + lf.dx), Math.round(4 + lf.dy + bob), lf.s, 6);
        c.fillRect(Math.round(cxp + lf.dx + 2), Math.round(2 + lf.dy + bob), lf.s - 4, 2);
        c.fillStyle = env.pastel ? '#b8e6c4' : '#5fd882';
        c.fillRect(Math.round(cxp + lf.dx + 2), Math.round(5 + lf.dy + bob), 3, 3);
      }
    }
  }

  registerLayer('water', drawWater);
  registerLayer('bg', (c, env) => PQ.backgrounds.draw(c, env)); // Motiv hinter allem
  // Sand, Steinchen und die hintere Boden-Deko sind ein Standbild: sie hängen
  // nur an Beckengröße, Palette und dem Deko-Bestand. Statt sie jedes Bild neu
  // zu malen, landen sie in einem Puffer, der bei Änderung verworfen wird
  // (invalidateStatic — aufgerufen aus economy.js beim Kauf/Verschieben).
  registerLayer('static', drawStaticGround);
  registerLayer('bgfloor', (c, env) => PQ.amazon && PQ.amazon.floorFx(c, env)); // Lichtnetz auf dem Motiv-Boden
  registerLayer('deco', (c, env) => drawDeco(c, env, false));      // hinter den Pflanzen
  registerLayer('plants', drawPlants);
  registerLayer('decofront', (c, env) => drawDeco(c, env, true));  // davor (nach vorn gezogen)
  registerLayer('tankdeco', (c, env) => {
    sim.tankDecoRects = [];
    drawTankDeco(c, { ...env, tank: 0, x0: 0, sandY: env.sandY });
  });
  registerLayer('sandfx', drawSandFx);
  registerLayer('pellets', drawPellets);
  registerLayer('fish', drawFish);
  registerLayer('blood', drawBlood); // über den Fischen, unter den Blasen
  registerLayer('bubbles', drawBubbles);
  registerLayer('refraction', drawRefraction); // direkt unter der Oberfläche brechen
  registerLayer('surface', drawSurface); // Oberfläche + Wasserlinsen zuoberst
  registerLayer('fx', drawFx);

  // ---------- Standbild-Puffer: Sand und Fels ----------
  // Sandkörnung, Steinchen und der Lochstein kosteten zusammen rund 40 fillRect
  // je Bild, ändern sich aber nur bei Resize oder Palettenwechsel. Die animierte
  // Boden-Deko (Truhendeckel, Blasen) bleibt bewusst außerhalb des Puffers.
  let staticBuf = null, staticKey = '';
  function drawStaticGround(c, env) {
    const key = env.w + 'x' + env.h + '|' + Math.round(env.sandY) + '|' + (env.pastel ? 1 : 0) + '|' + S.bg;
    if (!staticBuf || staticKey !== key) {
      const cv2 = document.createElement('canvas');
      cv2.width = Math.max(1, env.w); cv2.height = Math.max(1, env.h);
      const bc = cv2.getContext('2d');
      sim.holes = [];                      // Höhlen-Eingänge einmal einsammeln
      drawSand(bc, env);
      if (PQ.backgrounds.ground) PQ.backgrounds.ground(bc, env); // Motiv-Boden (z. B. Laubstreu)
      drawRocks(bc, env);
      drawRockHoles(bc, env);
      staticBuf = { cv: cv2, holes: sim.holes.slice() };
      staticKey = key;
    } else {
      sim.holes = staticBuf.holes;
    }
    c.drawImage(staticBuf.cv, 0, 0);
  }

  // ---------- Becken-Deko: mehrfach kaufbare Pflanzen und Muscheln ----------
  // Zeichnet den Bestand aus S.tankDeco für ein Becken. env liefert den
  // Zeichenbereich (x0, y0, w, sandY) und die Tank-Nummer (0 = Aquarium).
  //
  // Jedes Stück wird EINMAL in ein kleines Offscreen-Canvas gemalt und danach
  // nur noch mit drawImage gesetzt — pixelweises Zeichnen pro Bild kostete bei
  // Muscheln rund 400 fillRect je Schale. Der Cache-Schlüssel enthält alles,
  // was die Form bestimmt; laufende Bewegung (Wiegen, Klappenspalt) kommt beim
  // Setzen dazu und braucht keinen neuen Puffer.
  const decoCache = new Map();
  function decoBuf(key, w, h, paint) {
    let buf = decoCache.get(key);
    if (buf) return buf;
    const cv2 = document.createElement('canvas');
    cv2.width = Math.max(1, Math.ceil(w)); cv2.height = Math.max(1, Math.ceil(h));
    paint(cv2.getContext('2d'));
    buf = { cv: cv2, w: cv2.width, h: cv2.height };
    if (decoCache.size > 160) decoCache.clear(); // Wuchsstufen laufen mit; Deckel drauf
    decoCache.set(key, buf);
    return buf;
  }

  function drawTankDeco(c, env) {
    const tank = env.tank || 0, x0 = env.x0 || 0, wv = env.w, sandY = env.sandY;
    const stock = (S.tankDeco || {})[tank];
    if (!stock) return;
    const ps = env.pastel;
    // Fächerpflanze in kräftigem Blaugrün, Nadelgras heller — die beiden
    // Pflanzen sollen sich auf den ersten Blick unterscheiden
    const fanC = ps ? '#7fc9a8' : '#1e8f6b', fanD = ps ? '#5da886' : '#136b50', fanL = ps ? '#a8e0c6' : '#33b98c';
    const grC = ps ? '#a8dc8a' : '#63bf46', grD = ps ? '#86bb69' : '#3f8f2c', grL = ps ? '#c8ecb0' : '#8ad86a';
    const shC = ps ? '#f0dcc8' : '#e2c4a2', shD = ps ? '#cdb094' : '#a88873', shL = ps ? '#fdf2e6' : '#f6e2cc';
    // Jede Deko steht dort, wo der Spieler sie hingezogen hat (d.x, 0..1 im
    // Becken); d.g ist der Wuchs der Pflanzen, d.sd die Saat für die Form.
    const px0 = (d) => Math.round(x0 + wv * (d.x === undefined ? 0.5 : d.x));
    const seed = (d, k) => { const v = Math.sin((d.sd || 0) * 0.017 + k * 3.7) * 43758.5453; return v - Math.floor(v); };
    // Wuchs auf 5-%-Stufen runden: sonst bekäme jedes Bild einen neuen Puffer
    const gStep = (g) => Math.round((g === undefined ? 1 : g) * 20) / 20;
    // Das Wiegen im Wasser läuft in 12 Phasen — reicht optisch und hält die
    // Zahl der Puffer je Pflanze klein.
    const PH = 12;
    const phStep = (v) => Math.floor(((v % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2) * PH);

    // Fächerpflanze: kurzer Strunk mit wenigen BREITEN Blättern
    const fans = stock.plantfan || [];
    for (let i = 0; i < fans.length; i++) {
      const d = fans[i], g = gStep(d.g);
      const x = px0(d), y = sandY - 1;
      const hgt = Math.round((30 + seed(d, 1) * 20) * (0.35 + 0.65 * g));
      const ph = phStep(env.tsec * 0.7 + i * 2);
      const buf = decoBuf('fan|' + (d.sd || 0) + '|' + g + '|' + ph + '|' + (ps ? 1 : 0), 62, hgt + 14, (bc) => {
        const bx = 31, by = hgt + 13;               // Fußpunkt im Puffer
        bc.fillStyle = fanD;
        bc.fillRect(bx - 3, by - 8, 6, 8);          // Strunk
        const nL = 4;
        for (let b = 0; b < nL; b++) {
          const ang = -0.95 + b * (1.9 / (nL - 1));
          const len = hgt * (0.72 + 0.28 * Math.sin(Math.PI * (b + 0.5) / nL));
          for (let sg = 0; sg < len; sg += 2) {
            const k = sg / len;
            const sway = Math.sin(ph / PH * Math.PI * 2 + b + sg * 0.04) * k * 4;
            const pxp = bx + Math.sin(ang) * sg * 0.85 + sway;
            const py = by - 6 - Math.cos(ang) * sg;
            const wd = Math.max(2, Math.round(11 * (1 - k * k * 0.85))); // breit am Ansatz
            bc.fillStyle = b % 2 ? fanC : fanD;
            bc.fillRect(Math.round(pxp - wd / 2), Math.round(py), wd, 3);
            bc.fillStyle = fanL;                    // Mittelrippe
            bc.fillRect(Math.round(pxp - 1), Math.round(py), 2, 2);
          }
        }
      });
      c.drawImage(buf.cv, x - 31, y - hgt - 13);
      sim.tankDecoRects.push({ id: 'plantfan', tank, i, x0, wv, trim: true, x: x - 26, y: y - hgt - 6, w: 52, h: hgt + 8 });
    }

    // Nadelgras: dichtes Büschel schmaler Halme
    const grass = stock.plantgrass || [];
    for (let i = 0; i < grass.length; i++) {
      const d = grass[i], g = gStep(d.g);
      const x = px0(d), y = sandY - 1;
      const n = 8 + Math.floor(seed(d, 2) * 4);
      const hOff = Math.floor(seed(d, 3) * 9);
      let maxH = 0;
      for (let hI = 0; hI < n; hI++) {
        maxH = Math.max(maxH, Math.round((14 + ((hI * 7 + hOff) % 18)) * (0.3 + 0.7 * g)));
      }
      const ph = phStep(env.tsec * 1.15 + i * 2);
      const buf = decoBuf('grass|' + (d.sd || 0) + '|' + g + '|' + ph + '|' + (ps ? 1 : 0), n * 4 + 12, maxH + 8, (bc) => {
        const bx = (n * 4 + 12) / 2, by = maxH + 6;
        for (let hI = 0; hI < n; hI++) {
          const hx = bx + (hI - n / 2) * 3;
          const hl = Math.round((14 + ((hI * 7 + hOff) % 18)) * (0.3 + 0.7 * g));
          for (let sg = 0; sg < hl; sg += 2) {
            const sway = Math.sin(ph / PH * Math.PI * 2 + hI + sg * 0.12) * (sg / hl) * 3;
            bc.fillStyle = sg > hl * 0.7 ? grL : (hI % 2 ? grC : grD);
            bc.fillRect(Math.round(hx + sway), by - sg, 2, 3);
          }
        }
      });
      c.drawImage(buf.cv, Math.round(x - (n * 4 + 12) / 2), y - maxH - 6);
      sim.tankDecoRects.push({ id: 'plantgrass', tank, i, x0, wv, trim: true, x: x - n * 2, y: y - maxH - 4, w: n * 4, h: maxH + 6 });
    }

    // Jakobsmuschel: aufgestellter Fächer mit geradem Scharnier unten. Die obere
    // Klappe hebt sich langsam und gibt einen dunklen Spalt frei. Die Klappe
    // liegt als eigener Puffer vor und wird nur um `gap` nach oben versetzt.
    const shells = stock.scallop || [];
    for (let i = 0; i < shells.length; i++) {
      const d = shells[i];
      const x = px0(d), y = sandY + 2;
      const R = Math.round((17 + seed(d, 4) * 7) * 2); // doppelt so groß wie zuvor
      const gap = Math.round((0.5 + 0.5 * Math.sin(env.tsec * 0.5 + i * 2.1)) * 14);
      const bw = R * 2 + 4, bh = R + 8;
      const buf = decoBuf('shell|' + R + '|' + (ps ? 1 : 0), bw, bh, (bc) => {
        const bx = R + 2, by = bh - 1;
        for (let dy = 0; dy <= R; dy++) {            // obere Klappe als Halbkreis
          const k = dy / R;
          const hw = Math.round(R * Math.sqrt(Math.max(0, 1 - k * k)) * 0.96);
          if (hw < 1) continue;
          bc.fillStyle = dy > R * 0.86 ? shL : dy < 4 ? shD : shC;
          bc.fillRect(bx - hw, by - dy, hw * 2, 1);
        }
        for (let rb = -6; rb <= 6; rb++) {           // Rippen vom Scharnier aus
          const ang = rb * 0.2;
          for (let sg = 4; sg < R * 0.94; sg += 1) {
            bc.fillStyle = rb % 2 ? shD : shL;
            bc.fillRect(Math.round(bx + Math.sin(ang) * sg), by - Math.round(Math.cos(ang) * sg), 2, 2);
          }
        }
        bc.fillStyle = shD;                          // Scharnierohren
        bc.fillRect(bx - Math.round(R * 0.9), by - 2, Math.round(R * 1.8), 5);
      });
      c.fillStyle = '#2a2118';                       // Spalt zwischen den Klappen
      c.fillRect(x - Math.round(R * 0.82), y - gap - 3, Math.round(R * 1.64), gap + 3);
      c.drawImage(buf.cv, x - (R + 2), y - gap - (bh - 1));
      c.fillStyle = shD;                             // Auflage im Sand
      c.fillRect(x - Math.round(R * 0.7), y - 3, Math.round(R * 1.4), 5);
      c.fillStyle = shC;
      c.fillRect(x - Math.round(R * 0.6), y - 2, Math.round(R * 1.2), 2);
      sim.tankDecoRects.push({ id: 'scallop', tank, i, x0, wv, x: x - R - 2, y: y - R - 18, w: R * 2 + 4, h: R + 24 });
    }
  }
  // ---------- Raubfischbecken: 6 Einzelbecken im Raster ----------
  function drawPredView(c, env) {
    const { w, h, tsec, pastel } = env;
    c.fillStyle = '#0d1330';
    c.fillRect(0, 0, w, h);
    // Keine Pflanzen/Deko/Höhlen in dieser Ansicht — alte Trefferflächen leeren
    sim.plantRects = []; sim.decoRects = []; sim.holes = []; sim.weedRects = [];
    sim.tankDecoRects = [];
    const cols = 3, rows = 2, pad = 16;
    const cw = Math.floor((w - pad * (cols + 1)) / cols);
    const ch = Math.floor((h - pad * (rows + 1)) / rows);
    const allRects = [];
    const cells = [];
    const top = pastel ? [143, 196, 232] : [42, 110, 200];
    const bot = pastel ? [91, 134, 201] : [14, 48, 120];
    for (let i = 0; i < C.PRED_TANKS.count; i++) {
      const x0 = pad + (i % cols) * (cw + pad);
      const y0 = pad + Math.floor(i / cols) * (ch + pad);
      const sandY = y0 + ch - 18;
      cells.push({ tank: i + 1, x0, y0, w: cw, h: ch, sandY, nursery: S.nurseryTank === i + 1 });
      // Zuchtbecken (umgebautes Spezialbecken): zeichnet js/shrimpdraw.js
      if (S.nurseryTank === i + 1 && PQ.shrimpdraw) {
        PQ.shrimpdraw.drawNurseryCell(c, env, { tank: i + 1, x0, y0, w: cw, h: ch });
        continue;
      }
      // Wasser
      const bands = 8;
      for (let b = 0; b < bands; b++) {
        const k = b / (bands - 1);
        c.fillStyle = 'rgb(' + Math.round(top[0] + (bot[0] - top[0]) * k) + ',' + Math.round(top[1] + (bot[1] - top[1]) * k) + ',' + Math.round(top[2] + (bot[2] - top[2]) * k) + ')';
        c.fillRect(x0, y0 + Math.floor(ch * b / bands), cw, Math.ceil(ch / bands) + 1);
      }
      // Sand: gedünte Oberkante + Körnung (wie im Haupttank, deterministisch)
      const s1 = pastel ? '#f2e3b8' : '#e8c97a';
      const s2 = pastel ? '#e3d0a0' : '#d4b25e';
      const s3 = pastel ? '#d6c294' : '#c2a052';
      for (let sx = x0; sx < x0 + cw; sx += 6) {
        const yo = Math.round(Math.sin(sx * 0.021 + i) * 3 + Math.sin(sx * 0.047 + i * 2.3) * 2);
        c.fillStyle = s1;
        c.fillRect(sx, sandY - 4 + yo, 6, (y0 + ch) - (sandY - 4 + yo));
        c.fillStyle = s2;
        c.fillRect(sx, sandY - 4 + yo, 6, 2);
      }
      c.fillStyle = s3;
      for (let sx = x0; sx < x0 + cw - 8; sx += 13) {
        const j = (sx * 7919) % 11;
        c.fillRect(sx + (j % 4), sandY + 4 + (j % 3) * 4, 4, 3);
      }
      // Wasseroberfläche
      c.fillStyle = 'rgba(255,255,255,0.25)';
      for (let sx = x0; sx < x0 + cw - 8; sx += 8) c.fillRect(sx, y0 + 4 + Math.sin(tsec * 1.5 + sx * 0.05) * 1.5, 8, 2);
      // Becken-Deko (gekaufte Pflanzen und Muscheln), dann die Fische darüber
      drawTankDeco(c, { ...env, x0, y0, w: cw, sandY, tank: i + 1 });
      drawFish(c, { ...env, x0, y0, w: cw, h: ch, sandY, tank: i + 1, rectsOut: allRects });
      // Glasrahmen
      c.strokeStyle = '#070b1e'; c.lineWidth = 4;
      c.strokeRect(x0 - 2, y0 - 2, cw + 4, ch + 4);
      // Label + Besatz (eigener Name, sonst "Becken N")
      const n = S.fish.filter((f) => (f.tank || 0) === i + 1).length;
      const nm = (S.tankNames && S.tankNames[i + 1]) || (PQ.i18n.t('becken') + ' ' + (i + 1));
      c.font = '17px VT323, monospace';
      c.textAlign = 'left';
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.fillText(nm + ' · ' + (n || PQ.i18n.t('emptyTank')) + ' ✎', x0 + 8, y0 + 20);
    }
    sim.predCells = cells;
    sim.rects = allRects;
    drawPellets(c, { ...env, predView: true });
    drawBlood(c, env);
    drawFx(c, env);
  }

  // ---------- Loop ----------
  let view = 'main'; // 'main' | 'pred' | eigene Ansichten (registerView)
  function setView(v) { view = v; }
  // Weitere Ansichten (z.B. das Aufzuchtbecken aus js/shrimpdraw.js):
  // registerView('name', drawFn) — drawFn(ctx, env) zeichnet das ganze Bild.
  const views = {};
  function registerView(name, draw) { views[name] = draw; }
  let lastT = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    // Breite und Höhe prüfen: die Menüleiste kann nach dem Laden der Schrift
    // umbrechen oder ein-/ausgeblendet werden und ändert dann die Beckenhöhe.
    const pe = cv.parentElement;
    if (cv.width !== pe.clientWidth || cv.height !== pe.clientHeight) resize();
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const w = cv.width, h = cv.height;
    if (w < 10 || h < 10) return;
    const env = { w, h, sandY: h - 34, dt, tsec: now / 1000, pastel: S.palette === 'pastel', tank: 0 };
    if (view === 'main') {
      for (const layer of layers) layer.draw(ctx, env);
    } else if (views[view]) {
      views[view](ctx, env);
    } else {
      drawPredView(ctx, env);
    }
  }

  function start() {
    resize();
    requestAnimationFrame(tick);
  }

  // helpers: einzelne Zeichenschritte für eigene Ansichten
  const helpers = { drawFx, drawBubbles, drawSandFx };
  return { start, resize, registerLayer, registerView, setView, view: () => view, width: () => cv.width, canvas: cv, helpers };
})();
