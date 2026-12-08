// Pixelquarium — Wasserschnecken: blinde Passagiere ohne eigenes Gameplay.
// Mit neuen Fischen und Items kriecht manchmal eine Schnecke mit ins Aquarium.
// Sie vermehrt sich nicht, bringt ein kleines Einkommen (seltene Arten mehr),
// lässt sich verkaufen — und knabbert an den Pflanzen: die angefressene Pflanze
// wird kleiner und wächst eine Weile nur langsam nach.
// Regeln, Bewegung und Zeichnen liegen hier beisammen; Tunables in PQ.config.SNAILS.
//
// Schnecke im Save: { id, sp Art-ID, v Farbvariante, x 0..1 (Startposition), nm Name }
window.PQ = window.PQ || {};

PQ.snails = (function () {
  const C = PQ.config, NC = C.SNAILS, EC = C.ECON, E = PQ.events;
  const S = PQ.state.S;
  const t = (k) => PQ.i18n.t(k);
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const lang = () => PQ.i18n.lang();

  // ---- Arten ----
  // w: Häufigkeit beim Einschleppen, inc: Einkommen/s (vor incomeScale),
  // sell: Verkaufswert (vor sellScale), vars: Farbvarianten [Schale, hell, dunkel]
  const SPECIES = [
    { id: 'bladder', rar: 'common', de: 'Blasenschnecke', en: 'Bladder snail', w: 50, inc: 0.01, sell: 15,
      vars: [['#b89a6a', '#e0c99a', '#7a6040'], ['#a8a090', '#d6d0c0', '#6e6858']] },
    { id: 'ramshorn', rar: 'uncommon', de: 'Posthornschnecke', en: 'Ramshorn snail', w: 28, inc: 0.03, sell: 60,
      vars: [['#d8423a', '#ff8a78', '#8e1e1e'], ['#8a5a32', '#c08a5a', '#55341a'], ['#4f8de0', '#9cc6ff', '#244f96'], ['#f08cb8', '#ffc4dc', '#b04a7a']] },
    { id: 'mts', rar: 'rare', de: 'Turmdeckelschnecke', en: 'Trumpet snail', w: 15, inc: 0.05, sell: 120,
      vars: [['#9a7a52', '#c8a678', '#5a4026']] },
    { id: 'nerite', rar: 'epic', de: 'Rennschnecke', en: 'Nerite snail', w: 7, inc: 0.15, sell: 450,
      vars: [['#e0b830', '#ffe27a', '#2a2418'], ['#7a8a30', '#b8c860', '#2a2a14']] },
  ];
  const SP = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
  const RAR = { common: '#b0b8c8', uncommon: '#5fd068', rare: '#4aa8ff', epic: '#c05aff' };

  const list = () => S.snails || (S.snails = []);
  const find = (id) => list().find((s) => s.id === id);
  const spOf = (s) => SP[s.sp] || SPECIES[0];
  const nameOf = (s) => s.nm || spOf(s)[lang()] || spOf(s).en;
  const spName = (s) => spOf(s)[lang()] || spOf(s).en;
  const snailInc = (s) => spOf(s).inc * EC.incomeScale;
  const totalInc = () => list().reduce((sum, s) => sum + snailInc(s), 0);
  const sellValue = (s) => Math.max(1, Math.round(spOf(s).sell * EC.sellScale));

  function pickSpecies() {
    let r = Math.random() * SPECIES.reduce((a, s) => a + s.w, 0);
    for (const s of SPECIES) { r -= s.w; if (r <= 0) return s; }
    return SPECIES[0];
  }
  function add(x) {
    if (list().length >= NC.max) return null;
    const sp = pickSpecies();
    const s = { id: 'n' + PQ.state.nextId().slice(1), sp: sp.id, v: Math.floor(Math.random() * sp.vars.length), x: x === undefined ? rand(0.08, 0.92) : x, nm: '' };
    list().push(s);
    noteDex(s.sp);
    return s;
  }
  // Fischdex: eine Art gilt als entdeckt, sobald sie einmal im Aquarium war
  function noteDex(id) { if (!S.dex) S.dex = {}; S.dex['snail:' + id] = true; }
  function dexKnown(id) {
    if (S.dex && S.dex['snail:' + id]) return true;
    if (list().some((s) => s.sp === id)) { noteDex(id); return true; } // ältere Spielstände
    return false;
  }
  // Blinde Passagiere: je neuem Fisch / Item fürs Aquarium eine kleine Chance
  function maybeHitchhike(chance, x) {
    if (Math.random() >= chance) return null;
    const s = add(x);
    if (!s) return null;
    setTimeout(() => E.emit('toast', '🐌 ' + spName(s) + t('snailArrived')), 1600);
    PQ.state.save();
    return s;
  }
  E.on('reveal', (newFish) => {
    for (let i = 0; i < newFish.length; i++) if (maybeHitchhike(NC.chanceFish)) break; // höchstens eine je Pack
  });
  E.on('item-bought', (ev) => {
    if (!ev || ev.tank > 0) return;
    maybeHitchhike(NC.chanceItem, ev.x);
  });

  function sell(id) {
    const s = find(id);
    if (!s) return false;
    const v = sellValue(s);
    S.coins += v;
    S.snails = list().filter((x) => x.id !== id);
    anim.delete(id);
    PQ.state.save();
    E.emit('hud');
    E.emit('toast', t('sold') + PQ.i18n.fmt(v));
    E.emit('sfx', 'coin');
    return true;
  }

  // ---- Pflanzen anknabbern ----
  // nibbled[i] = Zeitpunkt des letzten Bisses; solange er jünger als
  // NC.slowRegrowS ist, wächst die Pflanze nur mit NC.regrowMult nach.
  const nibbled = {};
  function eat(i, dt) {
    if (S.plants[i] === undefined) return;
    S.plants[i] = Math.max(EC.plantTrimTo, S.plants[i] - dt * NC.eatPerS);
    nibbled[i] = Date.now();
  }
  const regrowMult = (i) => (nibbled[i] && Date.now() - nibbled[i] < NC.slowRegrowS * 1000 ? NC.regrowMult : 1);

  // ---- Bewegung (nur Laufzeit) ----
  // Modi: crawl (über den Sand), rest (ins Gehäuse zurückgezogen), climb/eat/down
  // (an einer Pflanze hoch, knabbern, wieder runter), burrow (Turmdeckel im Sand)
  const anim = new Map();
  let rects = [];
  const PLANT_X = [0.12, 0.2, 0.55, 0.88, 0.38];
  const plantX = (i, w) => Math.floor(w * PLANT_X[i]) + (i < 4 ? 6 : 0);
  function plantTop(i, sandY) {
    let top = sandY;
    for (const r of PQ.fishsim.sim.plantRects) if (r.i === i) top = Math.min(top, r.y);
    return sandY - top;
  }
  function ensure(s, env) {
    let a = anim.get(s.id);
    if (a) return a;
    a = { x: s.x * env.w, alt: 0, sink: 0, face: Math.random() < 0.5 ? -1 : 1, mode: 'crawl', mt: rand(4, 12), plant: -1, goal: 0, ph: Math.random() * 6, hide: 0 };
    anim.set(s.id, a);
    return a;
  }
  function nextMode(s, a, env) {
    const r = Math.random();
    if (r < NC.plantChance) { // Pflanze ansteuern
      let best = -1, bd = Infinity;
      for (let i = 0; i < PLANT_X.length; i++) {
        const d = Math.abs(plantX(i, env.w) - a.x) + Math.random() * 160;
        if (d < bd) { bd = d; best = i; }
      }
      a.plant = best; a.mode = 'toPlant'; a.mt = 120;
    } else if (r < NC.plantChance + 0.15) { a.mode = 'rest'; a.mt = rand(6, 16); }
    else if (spOf(s).id === 'mts' && r < NC.plantChance + 0.35) { a.mode = 'burrow'; a.mt = rand(20, 60); }
    else { a.mode = 'crawl'; a.mt = rand(6, 18); if (Math.random() < 0.4) a.face = -a.face; }
  }
  function fishNear(a, env) {
    const FS = PQ.fishsim;
    const y = env.sandY - a.alt;
    for (const f of S.fish) {
      if (f.tank > 0) continue;
      const fa = FS.sim.anim.get(f.id);
      if (fa && !fa.hidden && Math.abs(fa.x - a.x) < 34 && Math.abs(fa.y - y) < 30) return true;
    }
    return false;
  }
  function update(s, env) {
    const a = ensure(s, env), dt = env.dt;
    a.ph += dt;
    // Schreck: ein Fisch kommt nah — kurz ins Gehäuse
    if (a.hide > 0) { a.hide -= dt; return a; }
    if (a.mode !== 'burrow' && Math.random() < dt * 0.5 && fishNear(a, env)) { a.hide = rand(2.5, 5); return a; }
    const sp = NC.speed * (spOf(s).id === 'nerite' ? 1.4 : 1);
    a.mt -= dt;
    switch (a.mode) {
      case 'crawl':
        a.x += a.face * sp * dt;
        if (a.mt <= 0) nextMode(s, a, env);
        break;
      case 'rest':
        if (a.mt <= 0) nextMode(s, a, env);
        break;
      case 'burrow':
        a.sink = Math.min(1, a.sink + dt * 0.25);
        if (a.mt <= 0) { a.sink = Math.max(0, a.sink - dt * 0.5); if (a.sink <= 0) nextMode(s, a, env); }
        break;
      case 'toPlant': {
        const tx = plantX(a.plant, env.w);
        if (Math.abs(tx - a.x) < 2) {
          const top = plantTop(a.plant, env.sandY);
          a.goal = Math.max(14, rand(0.3, 0.85) * top);
          a.mode = 'climb';
        } else { a.face = tx > a.x ? 1 : -1; a.x += a.face * sp * dt; }
        if (a.mt <= 0) nextMode(s, a, env);
        break;
      }
      case 'climb':
        a.alt += sp * 0.8 * dt;
        if (a.alt >= a.goal) { a.mode = 'eat'; a.mt = rand(NC.eatS[0], NC.eatS[1]); }
        break;
      case 'eat':
        eat(a.plant, dt);
        // die Pflanze schrumpft unter ihr weg: mit nach unten rutschen
        a.alt = Math.min(a.alt, Math.max(10, plantTop(a.plant, env.sandY) - 6));
        if (a.mt <= 0) a.mode = 'down';
        break;
      case 'down':
        a.alt -= sp * 1.1 * dt;
        if (a.alt <= 0) { a.alt = 0; a.mode = 'crawl'; a.mt = rand(4, 10); a.face = Math.random() < 0.5 ? -1 : 1; }
        break;
    }
    const lo = 14, hi = env.w - 14;
    if (a.x < lo) { a.x = lo; a.face = 1; }
    if (a.x > hi) { a.x = hi; a.face = -1; }
    return a;
  }
  // Klick aufs Wasser in der Nähe: alle ziehen sich kurz zurück
  function startle(x, y) {
    for (const a of anim.values()) if (Math.abs(a.x - x) < 120) a.hide = rand(2, 4);
  }

  // ---- Zeichnen ----
  // Sprite im Raster 16 × 12 (Blick nach rechts, Fuß unten), einmal je
  // Art/Variante/Zustand/Palette in ein kleines Canvas gemalt.
  const SW = 16, SH = 12;
  const cache = new Map();
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const rgb = (c) => 'rgb(' + c.map(Math.round).join(',') + ')';
  const soft = (h, pastel) => { const c = hex(h); return rgb(pastel ? c.map((v) => v + (255 - v) * 0.2) : c); };
  function sprite(s, retract, frame, pastel) {
    const sp = spOf(s), col = sp.vars[s.v % sp.vars.length];
    const key = sp.id + '|' + s.v + '|' + (retract ? 1 : 0) + '|' + frame + '|' + (pastel ? 1 : 0);
    let cv = cache.get(key);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = SW; cv.height = SH;
    const c = cv.getContext('2d');
    const px = (x, y, f, w, h) => { c.fillStyle = f; c.fillRect(x, y, w || 1, h || 1); };
    const base = soft(col[0], pastel), light = soft(col[1], pastel), dark = soft(col[2], pastel);
    const foot = pastel ? '#d8cfc4' : '#b9ad9c', footD = pastel ? '#bcb2a6' : '#8f8372';
    // Fuß mit Kopf und Fühlern (eingezogen: nur ein Stummel)
    if (!retract) {
      const ext = frame ? 1 : 0;
      px(3, 10, footD, 10 + ext, 2);
      px(4, 9, foot, 9 + ext, 2);
      px(12 + ext, 8, foot, 2, 2);                   // Kopf
      px(13 + ext, 6, foot, 1, 2); px(14 + ext, 5, foot, 1, 2); // Fühler
      px(14 + ext, 5, '#1a1620');                    // Äuglein
      if (sp.id === 'ramshorn' || sp.id === 'bladder') { px(15, 7, foot); }
    } else {
      px(5, 10, footD, 6, 2);
    }
    // Gehäuse je Art
    if (sp.id === 'ramshorn') {            // flache Scheibe mit Spirale
      for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
        const dx = x - 4, dy = y - 4, d = Math.hypot(dx, dy);
        if (d > 4.4) continue;
        px(3 + x, 1 + y, d > 3.6 ? dark : (Math.round(d) % 2 ? base : light));
      }
      px(7, 5, dark, 1, 1);
    } else if (sp.id === 'mts') {          // langer Turm nach hinten oben
      for (let i = 0; i < 7; i++) {
        const w = 6 - Math.floor(i * 0.7), x0 = 9 - i - Math.floor(w / 2), y0 = 7 - i;
        px(x0, y0, i % 2 ? base : light, w, 2);
        px(x0, y0 + 1, dark, 1, 1);
        if (i % 2 === 0) px(x0 + w - 2, y0, dark);
      }
    } else if (sp.id === 'nerite') {        // runde Kuppel mit Zebrastreifen
      for (let y = 0; y < 7; y++) for (let x = 0; x < 10; x++) {
        const dx = (x - 4.5) / 5, dy = (y - 6) / 6;
        if (dx * dx + dy * dy > 1) continue;
        const stripe = Math.floor((x + y * 0.8) / 1.6) % 2;
        px(3 + x, 3 + y, stripe ? dark : base);
      }
      px(5, 4, light, 2, 1);
    } else {                                // Blasenschnecke: kleines, glänzendes Oval
      for (let y = 0; y < 7; y++) for (let x = 0; x < 6; x++) {
        const dx = (x - 2.5) / 3, dy = (y - 3.5) / 3.6;
        if (dx * dx + dy * dy > 1) continue;
        px(4 + x, 2 + y, dx < -0.2 && dy < 0 ? light : base);
      }
      px(5, 3, '#ffffff'); px(8, 7, dark, 2, 1); px(4, 6, dark);
    }
    cache.set(key, cv);
    return cv;
  }

  function draw(c, env) {
    rects = [];
    if (!list().length) return;
    c.imageSmoothingEnabled = false;
    const K = NC.scale;
    for (const s of list()) {
      const a = update(s, env);
      const onPlant = a.alt > 0;
      let x = a.x, y = env.sandY - 1 - a.alt;
      if (onPlant) {
        // am Stängel: hoch mit dem Fuß an der linken Kante, runter an der rechten
        x += a.mode === 'down' ? 6 : -6;
        if (a.plant < 4) {                              // mit dem Stängel mitschwingen
          const sgi = Math.floor(a.alt / 10);
          x += Math.sin(env.tsec * 1.4 + a.plant * 2 + sgi * 0.5) * (sgi * 1.6);
        }
      }
      const retract = a.hide > 0 || a.mode === 'rest' || a.mode === 'burrow';
      const spr = sprite(s, retract, Math.floor(a.ph * 1.5) % 2, env.pastel);
      c.save();
      c.translate(Math.round(x), Math.round(y + a.sink * 7 * K));
      if (onPlant) c.rotate(a.mode === 'down' ? Math.PI / 2 : -Math.PI / 2); // am Stängel hoch/runter
      else if (a.face < 0) c.scale(-1, 1);
      c.drawImage(spr, -SW * K / 2, -SH * K, SW * K, SH * K);
      c.restore();
      if (a.mode === 'eat' && Math.random() < env.dt * 0.6) E.emit('fx', { x: x + 6, y: y - 10, txt: '·', t: 0.6 });
      // Trefferfläche: am Stängel steht das Sprite hochkant neben dem Ankerpunkt
      if (onPlant) {
        const wv = SH * K + 8, hv = SW * K;
        rects.push({ id: s.id, x: a.mode === 'down' ? x - 4 : x - wv + 4, y: y - hv / 2, w: wv, h: hv });
      } else {
        rects.push({ id: s.id, x: x - SW * K / 2, y: y - SH * K - 2, w: SW * K, h: SH * K + 6 });
      }
    }
  }
  function snailAt(x, y) {
    for (let i = rects.length - 1; i >= 0; i--) {
      const r = rects[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
    }
    return null;
  }
  // Standbild fürs Detailpanel
  function dataUrl(s, k) {
    const cv = document.createElement('canvas');
    cv.width = SW * k; cv.height = SH * k;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(sprite(s, false, 0, S.palette === 'pastel'), 0, 0, SW * k, SH * k);
    return cv.toDataURL();
  }

  E.on('anim-reset', () => anim.clear());
  // vor den Fischen, nach den Pflanzen: Schnecken sitzen sichtbar auf den Stängeln
  PQ.renderer.registerLayer('snails', draw, 'fish');

  return {
    SPECIES, RAR, list, find, spOf, nameOf, spName, snailInc, totalInc, sellValue,
    add, sell, regrowMult, startle, snailAt, dataUrl, dexKnown,
  };
})();
