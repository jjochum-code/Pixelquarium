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

  function sprite(spId, sh, dmg) {
    const key = spId + (sh ? '!' : '') + (dmg || 0);
    if (!spriteCache.has(key)) spriteCache.set(key, D().makeSprite(D().SPECIES_BY_ID[spId], sh, dmg || 0));
    return spriteCache.get(key);
  }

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
    let bb = null; // je Zweig eine eigene, enge Trefferfläche (siehe unten)
    const noteHit = (x, y, w2, h2) => {
      sim.plantRects.push({ i: 4, x: Math.round(x), y: Math.round(y), w: Math.round(w2), h: Math.round(h2) });
    };

    // Deterministisches Rauschen: gleiche Pflanze wächst über Frames hinweg
    // identisch, sieht aber von Zweig zu Zweig unterschiedlich aus.
    const nz = (i) => {
      const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      return v - Math.floor(v);
    };

    // Zweig wächst richtungsgeführt (Winkel statt fester Fächer-Achse), krümmt
    // sich unterwegs und gabelt sich in der oberen Hälfte nach beiden Seiten.
    function branch(bx, by, ang, len, wd0, seed, depth) {
      let lx = bx, ly = by, a = ang;
      const segH = 9 - depth * 2;
      // Krümmung über die Zweiglänge verteilt, damit sie sich nicht aufsummiert
      const curve = ((nz(seed) - 0.5) * 1.1) / Math.max(4, len);
      for (let s2 = 0; s2 < len; s2++) {
        // Gravitropismus: leichte Rückstellkraft zur Startrichtung, dazu Rauschen
        a += curve + (nz(seed + s2 * 3.1) - 0.5) * 0.06 + (ang - a) * 0.12;
        a = Math.max(ang - 0.75, Math.min(ang + 0.75, a)); // Zweig kippt nie nach unten
        const sway = Math.sin(tsec * 1.1 + seed + s2 * 0.35) * (1.5 + depth) * (s2 / Math.max(1, len));
        lx += Math.sin(a) * segH + sway * 0.35;
        ly -= Math.cos(a) * segH;
        const taper = 1 - (s2 / len) * 0.45;
        const wd = Math.max(4, Math.round(wd0 * taper));
        c.fillStyle = s2 % 2 ? bC : bD;
        c.fillRect(Math.round(lx - wd / 2), Math.round(ly), wd, segH + 1);
        if (bb) { // Ausdehnung dieses Hauptzweigs mitschreiben
          bb.x0 = Math.min(bb.x0, lx - wd / 2); bb.x1 = Math.max(bb.x1, lx + wd / 2);
          bb.y0 = Math.min(bb.y0, ly); bb.y1 = Math.max(bb.y1, ly + segH + 1);
        }
        // Nebentriebe ab der oberen Hälfte, Seite und Winkel gestreut
        const forkFrom = Math.ceil(len * 0.45);
        if (depth < 2 && len >= 4 && s2 >= forkFrom && nz(seed + s2 * 7.7) > 0.55) {
          const side = nz(seed + s2 * 2.3) > 0.5 ? 1 : -1;
          const sub = Math.max(2, Math.round((len - s2) * (0.6 + nz(seed + s2) * 0.5)));
          branch(lx, ly, a + side * (0.5 + nz(seed + s2 * 5.5) * 0.5),
            sub, Math.max(6, wd0 - 6), seed + s2 * 4.3 + 11, depth + 1);
        }
      }
    }
    for (let k = 0; k < nl; k++) {
      const t0 = nl === 1 ? 0 : (k / (nl - 1)) * 2 - 1;         // -1 .. 1
      const ang = t0 * 0.7 + (nz(k * 3.7) - 0.5) * 0.35;        // gestreute Startrichtung
      const len = Math.max(3, Math.round(hseg * (0.55 + nz(k * 9.1) * 0.35)));
      const bx = px5 + (nz(k * 5.3) - 0.5) * 14;
      bb = { x0: bx, x1: bx, y0: sandY - 8, y1: sandY - 8 };
      branch(bx, sandY - 8, ang, len, 19, k * 6.1, 0);
      noteHit(bb.x0 - 6, bb.y0 - 4, bb.x1 - bb.x0 + 12, bb.y1 - bb.y0 + 12);
      bb = null;
    }
  }

  // Lochstein: großer Fels mit Höhlen — Zuhause der Höhlenbewohner-Arten.
  // Die Loch-Positionen landen in sim.holes (liest js/fishsim.js).
  function drawRockHoles(c, env) {
    const x = Math.floor(env.w * 0.78), y = env.sandY + 4;
    const base = env.pastel ? '#b0b8cc' : '#66739a';
    const dark = env.pastel ? '#98a2bc' : '#525d80';
    const lite = env.pastel ? '#c8cfdf' : '#7d89ad';
    const moss = env.pastel ? '#8fd4a8' : '#2fae5d';
    const mossD = env.pastel ? '#6fb98d' : '#1f8a45';
    // große, unregelmäßig gestufte Silhouette mit Ausläufern (vergrößert)
    c.fillStyle = base;
    c.fillRect(x - 112, y - 62, 224, 62);
    c.fillRect(x - 94, y - 92, 182, 32);
    c.fillRect(x - 64, y - 118, 134, 28);
    c.fillRect(x - 30, y - 138, 78, 22);
    c.fillRect(x - 2, y - 150, 40, 14);
    c.fillRect(x + 88, y - 40, 32, 40);    // Ausläufer rechts
    c.fillRect(x - 132, y - 28, 22, 28);   // Ausläufer links
    c.fillRect(x - 122, y - 44, 14, 18);   // kleiner Nebenfels
    // Licht von oben
    c.fillStyle = lite;
    c.fillRect(x - 64, y - 118, 134, 5);
    c.fillRect(x - 30, y - 138, 78, 5);
    c.fillRect(x - 2, y - 150, 40, 4);
    c.fillRect(x - 94, y - 92, 44, 4);
    c.fillRect(x + 88, y - 40, 32, 3);
    // Schatten, Kerben, Risse und Schichtung
    c.fillStyle = dark;
    c.fillRect(x - 112, y - 12, 224, 12);
    c.fillRect(x + 58, y - 72, 20, 10);
    c.fillRect(x - 88, y - 48, 16, 8);
    c.fillRect(x + 12, y - 128, 5, 34);    // Riss senkrecht
    c.fillRect(x - 42, y - 88, 4, 26);     // Riss
    c.fillRect(x + 44, y - 122, 10, 5);
    c.fillRect(x - 94, y - 64, 60, 4);     // Sedimentschicht
    c.fillRect(x + 10, y - 96, 70, 4);     // Sedimentschicht
    c.fillRect(x - 20, y - 30, 34, 4);
    // Moos-Polster & bewachsene Kanten
    c.fillStyle = moss;
    c.fillRect(x - 58, y - 121, 30, 5);
    c.fillRect(x + 12, y - 153, 24, 4);
    c.fillRect(x - 92, y - 94, 20, 4);
    c.fillRect(x + 92, y - 43, 16, 4);
    c.fillRect(x - 128, y - 30, 12, 3);
    c.fillStyle = mossD;
    c.fillRect(x - 50, y - 118, 14, 3);
    c.fillRect(x + 18, y - 150, 12, 3);
    // kleine Seepocken-Punkte
    c.fillStyle = lite;
    c.fillRect(x - 70, y - 40, 4, 4);
    c.fillRect(x + 30, y - 58, 4, 4);
    c.fillRect(x - 14, y - 74, 4, 4);
    // Farbsprenkel im Fels (deterministisch, kein Flackern)
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 3 ? dark : lite;
      c.fillRect(x - 100 + ((i * 37) % 204), y - 14 - ((i * 53) % 42), 3, 3);
    }
    // Geröll & Kiesel am Fuß des Felsens
    c.fillStyle = dark;
    c.fillRect(x - 124, y - 8, 14, 8);
    c.fillRect(x + 104, y - 7, 12, 7);
    c.fillRect(x - 30, y - 6, 10, 6);
    c.fillStyle = base;
    c.fillRect(x - 121, y - 11, 8, 4);
    c.fillRect(x + 118, y - 5, 8, 5);
    c.fillRect(x + 70, y - 6, 9, 6);
    c.fillStyle = lite;
    c.fillRect(x - 118, y - 9, 3, 3);
    c.fillRect(x + 107, y - 5, 3, 3);
    // Algenfäden, die von Vorsprüngen hängen
    c.fillStyle = mossD;
    c.fillRect(x - 62, y - 116, 3, 10);
    c.fillRect(x + 40, y - 134, 3, 12);
    c.fillRect(x + 66, y - 90, 3, 9);
    c.fillStyle = moss;
    c.fillRect(x - 62, y - 108, 3, 4);
    c.fillRect(x + 40, y - 124, 3, 4);
    // 5 Löcher (dunkle Höhlen-Eingänge, tief im Fels — mit sattem Steinrand)
    const holes = [
      { x: x - 66, y: y - 32 },
      { x: x + 48, y: y - 28 },
      { x: x - 18, y: y - 72 },
      { x: x + 34, y: y - 98 },
      { x: x - 46, y: y - 100 },
    ];
    for (const ho of holes) {
      // abgedunkelter Übergang um den Eingang (verwitterter Rand)
      c.fillStyle = dark;
      c.fillRect(ho.x - 19, ho.y - 11, 38, 4);
      c.fillRect(ho.x - 20, ho.y + 7, 40, 4);
      // Höhlenöffnung, gestuft in die Tiefe
      c.fillStyle = '#141b30';
      c.fillRect(ho.x - 13, ho.y - 9, 26, 18);
      c.fillRect(ho.x - 17, ho.y - 5, 34, 10);
      c.fillStyle = '#0b0f20';
      c.fillRect(ho.x - 9, ho.y - 5, 18, 11);
      c.fillStyle = '#060912';
      c.fillRect(ho.x - 5, ho.y - 2, 10, 6);
      // unregelmäßige Randsteine + heller unterer Lippenrand
      c.fillStyle = dark;
      c.fillRect(ho.x - 16, ho.y - 9, 5, 3);
      c.fillRect(ho.x + 12, ho.y + 5, 5, 3);
      c.fillRect(ho.x + 10, ho.y - 10, 4, 3);
      c.fillStyle = lite;
      c.fillRect(ho.x - 8, ho.y + 8, 14, 2);
      // Moos wächst über die Oberkante
      c.fillStyle = mossD;
      c.fillRect(ho.x - 6, ho.y - 11, 8, 3);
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
    if (env.pastel) c.filter = 'saturate(0.75) brightness(1.05)';
    c.imageSmoothingEnabled = false;
    const rects = env.rectsOut || [];
    for (const f of S.fish.slice()) {
      if (!S.fish.includes(f)) continue; // wurde in diesem Frame gefressen
      if ((f.tank || 0) !== (env.tank || 0)) continue; // nur Fische dieses Tanks
      const { a, fw, fh } = FS.updateFish(f, env);
      if (a.hidden) continue; // Höhlenbewohner verweilt gerade in der Höhle
      const img = sprite(f.sp, PQ.economy.shinyOn(f), PQ.economy.dmgLevel(f)); // Shiny erst ausgewachsen, Bissspuren sichtbar
      c.save();
      c.translate(a.x, a.y);
      if (a.vx < 0) c.scale(-1, 1);
      if (S.swimAnim === false) {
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
    c.filter = 'none';
    if (!env.rectsOut) sim.rects = rects;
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
    const pal = sp.finCol || sp.pal || ['#cfd8ee', '#e8eefc', '#8fa0c8'];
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
  function drawRefraction(c, env) {
    if (S.waterFx === false) return;
    const top = MIRROR_TOP, band = 16, w = env.w;
    const sm = c.imageSmoothingEnabled;
    c.imageSmoothingEnabled = false;
    for (let y = top; y < top + band; y++) {
      const k = 1 - (y - top) / band;               // oben stärker, unten auslaufend
      const off = Math.round(Math.sin((env.tsec || 0) * 1.3 + y * 0.55) * 2.2 * k);
      if (!off) continue;
      c.drawImage(c.canvas, 0, y, w, 1, off, y, w, 1);
      // Rand auffüllen, damit keine leere Spalte entsteht
      if (off > 0) c.drawImage(c.canvas, 0, y, off, 1, 0, y, off, 1);
      else c.drawImage(c.canvas, w + off, y, -off, 1, w + off, y, -off, 1);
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
      c.fillStyle = fx.spark ? 'rgba(255,255,255,' + Math.max(0, fx.t * 2) + ')' : 'rgba(255,217,74,' + Math.max(0, fx.t) + ')';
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
  registerLayer('sand', drawSand);
  registerLayer('rocks', drawRocks);
  registerLayer('rockholes', drawRockHoles);
  registerLayer('deco', (c, env) => drawDeco(c, env, false));      // hinter den Pflanzen
  registerLayer('plants', drawPlants);
  registerLayer('decofront', (c, env) => drawDeco(c, env, true));  // davor (nach vorn gezogen)
  registerLayer('sandfx', drawSandFx);
  registerLayer('pellets', drawPellets);
  registerLayer('fish', drawFish);
  registerLayer('blood', drawBlood); // über den Fischen, unter den Blasen
  registerLayer('bubbles', drawBubbles);
  registerLayer('refraction', drawRefraction); // direkt unter der Oberfläche brechen
  registerLayer('surface', drawSurface); // Oberfläche + Wasserlinsen zuoberst
  registerLayer('fx', drawFx);

  // ---------- Raubfischbecken: 6 Einzelbecken im Raster ----------
  function drawPredView(c, env) {
    const { w, h, tsec, pastel } = env;
    c.fillStyle = '#0d1330';
    c.fillRect(0, 0, w, h);
    // Keine Pflanzen/Deko/Höhlen in dieser Ansicht — alte Trefferflächen leeren
    sim.plantRects = []; sim.decoRects = []; sim.holes = []; sim.weedRects = [];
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
      cells.push({ tank: i + 1, x0, y0, w: cw, h: ch, sandY });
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
      // Fische dieses Beckens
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
  let view = 'main'; // 'main' | 'pred'
  function setView(v) { view = v; }
  let lastT = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    if (cv.width !== cv.parentElement.clientWidth) resize();
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const w = cv.width, h = cv.height;
    if (w < 10 || h < 10) return;
    const env = { w, h, sandY: h - 34, dt, tsec: now / 1000, pastel: S.palette === 'pastel', tank: 0 };
    if (view === 'main') {
      for (const layer of layers) layer.draw(ctx, env);
    } else {
      drawPredView(ctx, env);
    }
  }

  function start() {
    resize();
    requestAnimationFrame(tick);
  }

  return { start, resize, registerLayer, setView, view: () => view, width: () => cv.width, canvas: cv };
})();
