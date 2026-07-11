// Pixelquarium — Canvas-Renderer mit Layer-System
// Jede sichtbare Ebene ist eine registrierte Layer-Funktion (ctx, env).
// Neue Deko (Wetter, Schatztruhe, Tag/Nacht): PQ.renderer.registerLayer(
//   'name', drawFn, 'vorDiesemLayer') — bestehender Code bleibt unberührt.
// env = { w, h, sandY, dt, tsec, pastel }
window.PQ = window.PQ || {};

PQ.renderer = (function () {
  const S = PQ.state.S, session = PQ.state.session;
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

  // Pflanzen (Wachstum rein kosmetisch — Klick zum Trimmen)
  function drawPlants(c, env) {
    const { w, sandY, tsec, pastel } = env;
    const plantC = pastel ? '#8fd4a8' : '#2fae5d';
    const plantD = pastel ? '#6fb98d' : '#1f8a45';
    sim.plantRects = [];
    [0.12, 0.2, 0.55, 0.88].forEach((fx, pi) => {
      const px = Math.floor(w * fx);
      const g0 = S.plants[pi] !== undefined ? S.plants[pi] : 0.4;
      // voll ausgewachsen reichen die Pflanzen bis zur Wasseroberfläche
      const maxSegs = Math.max(4, Math.floor((sandY - 26) / 10));
      const segs = Math.max(2, Math.round(2 + g0 * (maxSegs - 2) * (0.85 + (pi % 3) * 0.075)));
      sim.plantRects.push({ i: pi, x: px - 18, y: sandY - 12 - segs * 10, w: 48, h: segs * 10 + 12 });
      for (let sgi = 0; sgi < segs; sgi++) {
        const sway = Math.sin(tsec * 1.4 + pi * 2 + sgi * 0.5) * (sgi * 1.6);
        c.fillStyle = sgi % 2 ? plantC : plantD;
        c.fillRect(px + sway, sandY - 10 - sgi * 10, 12, 11);
        if (sgi > 1 && sgi % 2 === 0) {
          c.fillStyle = plantC;
          c.fillRect(px + sway - 11, sandY - 8 - sgi * 10, 11, 7);
          c.fillRect(px + sway + 12, sandY - 12 - sgi * 10, 11, 7);
        }
      }
    });
    // Breitblatt-Pflanze (dunkleres Grün, geschwungene Blätter) — Pflanze #5
    const px5 = Math.floor(w * 0.38);
    const g5 = S.plants[4] !== undefined ? S.plants[4] : 0.4;
    const hseg = Math.max(2, Math.round(2 + g5 * (Math.max(4, Math.floor((sandY - 40) / 9)) - 2) * 0.9));
    const bC = pastel ? '#79b48e' : '#1f7a3d';
    const bD = pastel ? '#5f9a77' : '#14572a';
    const spread = hseg * 8 + 18;
    sim.plantRects.push({ i: 4, x: px5 - spread, y: sandY - 18 - hseg * 9, w: spread * 2, h: hseg * 9 + 18 });
    for (let k = 0; k < 7; k++) {
      const dir = (k - 3) / 3;
      const sway = Math.sin(tsec * 1.1 + k * 1.7) * 3;
      for (let s2 = 0; s2 < hseg; s2++) {
        const lx = px5 + dir * s2 * 8 + sway * (s2 / hseg);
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
    // große, unregelmäßig gestufte Silhouette mit Ausläufern
    c.fillStyle = base;
    c.fillRect(x - 82, y - 54, 164, 54);
    c.fillRect(x - 68, y - 78, 132, 26);
    c.fillRect(x - 44, y - 98, 96, 22);
    c.fillRect(x - 16, y - 112, 52, 16);
    c.fillRect(x + 62, y - 34, 20, 34);   // Ausläufer rechts
    c.fillRect(x - 96, y - 24, 16, 24);   // Ausläufer links
    // Licht von oben
    c.fillStyle = lite;
    c.fillRect(x - 44, y - 98, 96, 5);
    c.fillRect(x - 16, y - 112, 52, 4);
    c.fillRect(x - 68, y - 78, 32, 4);
    c.fillRect(x + 62, y - 34, 20, 3);
    // Schatten, Kerben und Risse
    c.fillStyle = dark;
    c.fillRect(x - 82, y - 12, 164, 12);
    c.fillRect(x + 40, y - 60, 16, 9);
    c.fillRect(x - 64, y - 40, 13, 7);
    c.fillRect(x + 8, y - 92, 4, 24);
    c.fillRect(x - 30, y - 70, 3, 20);
    c.fillRect(x + 30, y - 100, 8, 5);
    // Moos-Polster
    c.fillStyle = moss;
    c.fillRect(x - 40, y - 101, 24, 4);
    c.fillRect(x + 16, y - 114, 20, 3);
    c.fillRect(x - 66, y - 80, 15, 3);
    c.fillRect(x + 68, y - 36, 12, 3);
    // Löcher (dunkle Höhlen-Eingänge, unregelmäßiger Rand)
    const holes = [
      { x: x - 40, y: y - 30 },
      { x: x + 34, y: y - 26 },
      { x: x - 4,  y: y - 74 },
    ];
    for (const ho of holes) {
      c.fillStyle = '#141b30';
      c.fillRect(ho.x - 13, ho.y - 9, 26, 18);
      c.fillRect(ho.x - 17, ho.y - 5, 34, 10);
      c.fillStyle = '#0b0f20';
      c.fillRect(ho.x - 9, ho.y - 5, 18, 11);
      c.fillStyle = dark;
      c.fillRect(ho.x - 16, ho.y - 9, 5, 3);
      c.fillRect(ho.x + 12, ho.y + 5, 5, 3);
    }
    sim.holes = holes;
  }

  // Gekaufte Deko-Items: frei positionierbar (S.decoPos, Anker = Boden-Mitte).
  // Trefferflächen landen in sim.decoRects (Drag & Drop in js/ui.js).
  function drawDeco(c, env) {
    const eco = PQ.economy;
    const pos = S.decoPos || {};
    sim.decoRects = [];
    if (eco.hasItem('statue') && pos.statue) { // Stein-Statue (groß)
      const x = Math.round(pos.statue.x * env.w), y = Math.round(pos.statue.y * env.h);
      c.fillStyle = env.pastel ? '#c3c9d8' : '#8b96b3';
      c.fillRect(x - 13, y - 88, 26, 88);
      c.fillRect(x - 24, y - 14, 48, 14);
      c.fillRect(x - 18, y - 102, 36, 16);
      c.fillStyle = env.pastel ? '#a9b1c6' : '#6d7893';
      c.fillRect(x - 8, y - 78, 7, 58);
      c.fillRect(x + 4, y - 68, 5, 48);
      c.fillRect(x - 24, y - 5, 48, 5);
      sim.decoRects.push({ id: 'statue', x: x - 24, y: y - 102, w: 48, h: 102 });
    }
    if (eco.hasItem('chest') && pos.chest) { // Schatztruhe (groß), blubbert gelegentlich
      const x = Math.round(pos.chest.x * env.w), y = Math.round(pos.chest.y * env.h);
      c.fillStyle = '#7a4a1f';
      c.fillRect(x - 25, y - 30, 50, 30);
      c.fillStyle = '#9c6428';
      c.fillRect(x - 25, y - 42, 50, 14);
      c.fillStyle = '#5c3614';
      c.fillRect(x - 25, y - 28, 50, 3);
      c.fillStyle = '#ffd94a';
      c.fillRect(x - 5, y - 36, 10, 12);
      c.fillRect(x - 3, y - 32, 6, 4);
      sim.decoRects.push({ id: 'chest', x: x - 25, y: y - 42, w: 50, h: 42 });
      if (Math.random() < 0.01) FS.spawnBubbles(x, y - 44, 2, { spread: 10 });
    }
  }

  function drawPellets(c, env) {
    FS.updatePellets(env);
    for (const p of sim.pellets) {
      c.fillStyle = '#8a5a2b'; c.fillRect(p.x, p.y, 5, 5);
      c.fillStyle = '#b07a3e'; c.fillRect(p.x, p.y, 3, 2);
    }
  }

  function drawFish(c, env) {
    if (env.pastel) c.filter = 'saturate(0.75) brightness(1.05)';
    c.imageSmoothingEnabled = false;
    const rects = [];
    for (const f of S.fish.slice()) {
      if (!S.fish.includes(f)) continue; // wurde in diesem Frame gefressen
      const { a, fw, fh } = FS.updateFish(f, env);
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
      rects.push({ id: f.id, x: a.x - fw / 2, y: a.y - fh / 2, w: fw, h: fh });
    }
    c.filter = 'none';
    sim.rects = rects;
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

  // ---------- Loop ----------
  let lastT = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    if (cv.width !== cv.parentElement.clientWidth) resize();
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const w = cv.width, h = cv.height;
    if (w < 10 || h < 10) return;
    const env = { w, h, sandY: h - 34, dt, tsec: now / 1000, pastel: S.palette === 'pastel' };
    for (const layer of layers) layer.draw(ctx, env);
  }

  function start() {
    resize();
    requestAnimationFrame(tick);
  }

  return { start, resize, registerLayer, width: () => cv.width, canvas: cv };
})();
