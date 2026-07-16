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
    const top = env.pastel ? [143, 196, 232] : [47, 127, 224];
    const bot = env.pastel ? [91, 134, 201] : [16, 55, 140];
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
    const nl = 5 + Math.floor(g5 * 4); // 5–9 Blätter
    const spread = hseg * 9 + 18;
    sim.plantRects.push({ i: 4, x: px5 - spread, y: sandY - 18 - hseg * 9, w: spread * 2, h: hseg * 9 + 18 });
    for (let k = 0; k < nl; k++) {
      const dir = (k - (nl - 1) / 2) / Math.max(1, (nl - 1) / 2);
      const sway = Math.sin(tsec * 1.1 + k * 1.7) * 3;
      for (let s2 = 0; s2 < hseg; s2++) {
        const lx = px5 + dir * s2 * 9 + sway * (s2 / hseg);
        const ly = sandY - 8 - s2 * 9;
        const wd = s2 === hseg - 1 ? 11 : 19; // runde Spitze
        c.fillStyle = s2 % 2 ? bC : bD;
        c.fillRect(Math.round(lx - wd / 2), ly, wd, 10);
      }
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
  function drawDeco(c, env) {
    const eco = PQ.economy;
    const pos = S.decoPos || {};
    sim.decoRects = [];
    // Standhöhe: minimale Z-Verschiebung über die komplette Sandtiefe
    // (pos.y = 0..1 innerhalb des Sandbands, jedes Frame aus sandY abgeleitet)
    const floorFor = (p) => env.sandY + 4 + Math.max(0, Math.min(1, p.y === undefined ? 0.4 : p.y)) * 26;
    if (eco.hasItem('statue') && pos.statue) { // Stein-Statue (groß, 4×)
      const x = Math.round(pos.statue.x * env.w), y = floorFor(pos.statue);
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
    if (eco.hasItem('chest') && pos.chest) { // Schatztruhe (groß, 4×), blubbert gelegentlich
      const x = Math.round(pos.chest.x * env.w), y = floorFor(pos.chest);
      const S4 = 3;
      c.save(); c.translate(x, y); c.scale(S4, S4); c.translate(-x, -y);
      c.fillStyle = '#7a4a1f';
      c.fillRect(x - 25, y - 30, 50, 30);
      c.fillStyle = '#9c6428';
      c.fillRect(x - 25, y - 42, 50, 14);
      c.fillStyle = '#5c3614';
      c.fillRect(x - 25, y - 28, 50, 3);
      c.fillStyle = '#ffd94a';
      c.fillRect(x - 5, y - 36, 10, 12);
      c.fillRect(x - 3, y - 32, 6, 4);
      c.restore();
      sim.decoRects.push({ id: 'chest', x: x - 25 * S4, y: y - 42 * S4, w: 50 * S4, h: 42 * S4 });
      if (Math.random() < 0.01) FS.spawnBubbles(x, y - 44 * S4, 2, { spread: 10 });
    }
    if (eco.hasItem('skull') && pos.skull) { // Totenschädel (steinern, wie die Vorlage, 4×)
      const x = Math.round(pos.skull.x * env.w), y = floorFor(pos.skull);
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
      c.drawImage(img, -fw / 2, -fh / 2, fw, fh);
      c.restore();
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

  // Wasseroberfläche: gewellte Lichtlinie + driftende Wasserlinsen (Deckweed)
  let weed = null;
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
    // Wasserlinsen-Cluster (einmal pro Tankbreite ausgewürfelt)
    if (!weed || weed.w !== w) {
      const rng = () => Math.random();
      weed = { w, clusters: [] };
      const n = Math.max(5, Math.floor(w / 130));
      for (let i = 0; i < n; i++) {
        const leaves = [];
        const cnt = 3 + Math.floor(rng() * 4);
        for (let l = 0; l < cnt; l++) leaves.push({ dx: (rng() - 0.5) * 44, dy: rng() * 6, s: 9 + Math.floor(rng() * 6) });
        weed.clusters.push({ x: rng() * w, ph: rng() * 6.28, leaves });
      }
    }
    const leafC = pastel ? '#9fd8ae' : '#3fbf6a';
    const leafD = pastel ? '#7fbd92' : '#2d9950';
    for (const cl of weed.clusters) {
      const cxp = cl.x + Math.sin(tsec * 0.12 + cl.ph) * 24; // langsames Driften
      const bob = Math.sin(tsec * 1.5 + cxp * 0.045) * 2;    // wippt mit der Welle
      for (let li = 0; li < cl.leaves.length; li++) {
        const lf = cl.leaves[li];
        c.fillStyle = li % 2 ? leafC : leafD;
        c.fillRect(Math.round(cxp + lf.dx), Math.round(4 + lf.dy + bob), lf.s, 6);
        c.fillRect(Math.round(cxp + lf.dx + 2), Math.round(2 + lf.dy + bob), lf.s - 4, 2);
        c.fillStyle = env.pastel ? '#b8e6c4' : '#5fd882';
        c.fillRect(Math.round(cxp + lf.dx + 2), Math.round(5 + lf.dy + bob), 3, 3);
      }
    }
  }

  registerLayer('water', drawWater);
  registerLayer('sand', drawSand);
  registerLayer('rocks', drawRocks);
  registerLayer('rockholes', drawRockHoles);
  registerLayer('deco', drawDeco);
  registerLayer('plants', drawPlants);
  registerLayer('pellets', drawPellets);
  registerLayer('fish', drawFish);
  registerLayer('blood', drawBlood); // über den Fischen, unter den Blasen
  registerLayer('bubbles', drawBubbles);
  registerLayer('surface', drawSurface); // Oberfläche + Wasserlinsen zuoberst
  registerLayer('fx', drawFx);

  // ---------- Raubfischbecken: 6 Einzelbecken im Raster ----------
  function drawPredView(c, env) {
    const { w, h, tsec, pastel } = env;
    c.fillStyle = '#0d1330';
    c.fillRect(0, 0, w, h);
    // Keine Pflanzen/Deko/Höhlen in dieser Ansicht — alte Trefferflächen leeren
    sim.plantRects = []; sim.decoRects = []; sim.holes = [];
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
