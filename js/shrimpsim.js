// Pixelquarium — Garnelen-Bewegung (kein Zeichnen!)
// Garnelen sind Bodenläufer: sie trippeln über den Sand, zupfen mit den
// Scherenbeinchen nach Futter, paddeln ab und zu ein Stück hoch und segeln
// wieder herab. Bedrohte Babys schnellen mit einem Schwanzschlag rückwärts davon.
// Zustand pro Garnele lebt nur zur Laufzeit (sim.anim), wie bei den Fischen.
window.PQ = window.PQ || {};

PQ.shrimpsim = (function () {
  const S = PQ.state.S, E = PQ.events, SC = PQ.config.SHRIMP;
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const sim = {
    anim: new Map(),  // shrimpId -> Bewegungszustand
    spawn: new Map(), // shrimpId -> x (0..1): frisch geschlüpft, startet am Gelege
    rects: [],        // Trefferflächen (letzter Frame, nur aktuelle Ansicht)
    eggRects: [],     // Trefferflächen der Gelege im Aquarium
    pellets: [],      // Futter im Aufzuchtbecken
    nursery: null,    // Geometrie des Zuchtbeckens in der Becken-Ansicht (vom Zeichner gefüllt)
    mainW: 0,         // Breite des Aquariums (für Gelege-Positionen)
    mainAt: 0,        // Zeitpunkt des letzten gezeichneten Aquarium-Frames
  };

  E.on('shrimp-removed', (id) => sim.anim.delete(id));
  E.on('shrimp-moved', (id) => sim.anim.delete(id)); // am Ziel neu einsetzen
  E.on('anim-reset', () => { sim.anim.clear(); sim.spawn.clear(); sim.pellets = []; });
  E.on('shrimp-hatched', (ev) => { for (const id of ev.ids) sim.spawn.set(id, ev.x); });
  E.on('shrimp-mated', (ev) => { // Herzchen über dem Paar
    for (const id of [ev.f, ev.m]) {
      const a = sim.anim.get(id);
      if (a) E.emit('fx', { x: a.x, y: a.y - a.h - 6, txt: '♥', t: 1.4, pink: true });
    }
  });
  E.on('feed', dropNurseryPellets);

  // Füttern in der Becken-Ansicht: ins Zuchtbecken fällt eigenes Futter
  function dropNurseryPellets() {
    const R = PQ.renderer, n = sim.nursery;
    if (!R || R.view() !== 'pred' || !n || !S.nurseryTank) return;
    for (let i = 0; i < 8; i++) {
      sim.pellets.push({ x: n.x0 + rand(30, n.w - 30), y: n.y0 + rand(4, 24), vy: rand(36, 54) });
    }
  }
  function updatePellets(dt, sandY) {
    for (const p of sim.pellets) {
      if (p.y < sandY - 4) { p.y += p.vy * dt; p.x += Math.sin(p.y / 9) * 0.3; }
      else { p.y = sandY - 4; p.rest = (p.rest || 0) + dt; }
    }
    sim.pellets = sim.pellets.filter((p) => !p.gone && (p.rest || 0) < 40);
  }

  function ensureAnim(s, env) {
    let a = sim.anim.get(s.id);
    if (a) return a;
    const sp = sim.spawn.get(s.id);
    sim.spawn.delete(s.id);
    const x = sp !== undefined
      ? env.x0 + sp * env.w + rand(-26, 26)            // am Gelege
      : env.x0 + rand(0.08, 0.92) * env.w;
    a = {
      x, alt: sp !== undefined ? rand(0, 10) : 0, // Höhe über dem Sand
      vx: 0, va: 0,
      face: Math.random() < 0.5 ? -1 : 1,
      mode: 'idle', mt: rand(0.5, 2),
      leg: Math.random() * 6.28,   // Phase der Laufbeinchen
      pick: 0,                     // Zupfen mit den Scherenbeinchen
      ant: Math.random() * 6.28,   // Phase der Fühler
      flipCd: 0, flip: 0,          // Fluchtsprung
      pel: null, pelT: 0,          // Futterziel
      tempo: rand(0.8, 1.2),
      y: env.sandY, w: 20, h: 12,
    };
    sim.anim.set(s.id, a);
    return a;
  }

  // Nächstes liegendes Pellet in Reichweite (Aquarium: geteiltes Fischfutter)
  function nearestPellet(a, pellets, env) {
    let best = null, bd = 220;
    for (const p of pellets) {
      if (p.gone || !(p.rest > 0) || p.x < env.x0 || p.x > env.x0 + env.w) continue;
      const d = Math.abs(p.x - a.x);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // Fische in der Nähe (nur Aquarium); predOnly: nur ausgewachsene Raubfische
  function nearestFish(a, predOnly) {
    const FS = PQ.fishsim;
    let best = null, bd = predOnly ? SC.predFleeR : SC.flipR;
    for (const f of S.fish) {
      if (f.tank > 0) continue;
      if (predOnly && !PQ.shrimp.isPredFish(f)) continue;
      const fa = FS.sim.anim.get(f.id);
      if (!fa || fa.hidden) continue;
      const d = Math.hypot(fa.x - a.x, fa.y - (a.y - a.h / 2));
      if (d < bd) { bd = d; best = fa; }
    }
    return best;
  }

  function nextMode(a, baby) {
    const r = Math.random();
    if (r < 0.42) { a.mode = 'walk'; a.mt = rand(1.5, 4.5); if (Math.random() < 0.4) a.face = -a.face; }
    else if (r < 0.8) { a.mode = 'graze'; a.mt = rand(1.5, 5); }
    else if (r < (baby ? 0.95 : 0.92)) { a.mode = 'hop'; a.mt = rand(1.4, 2.4); a.va = rand(44, 70); a.vx = a.face * rand(10, 26); }
    else { a.mode = 'idle'; a.mt = rand(1, 3); }
  }

  // Verstecken: Jungtiere huschen ständig zur nächsten Deckung (Pflanzen, Deko,
  // Moos — env.hides = x-Positionen), bleiben dort eine Weile unsichtbar für die
  // Fische und wagen sich dann kurz heraus. Liefert true, solange sie gerade
  // ins Versteck laufen oder darin sitzen.
  function updateCover(a, env, dt) {
    a.hidden = false;
    const hides = env.hides;
    if (!hides || !hides.length) { a.cover = null; return false; }
    if (!a.cover) { a.cover = 'seek'; a.spot = null; }
    if (a.mode === 'flip') return false;
    if (a.cover === 'out') {
      a.ct -= dt;
      if (a.ct > 0) return false;
      a.cover = 'seek'; a.spot = null;
    }
    if (a.cover === 'seek') {
      if (a.spot === null) {
        let best = hides[0];
        for (const hx of hides) if (Math.abs(hx - a.x) < Math.abs(best - a.x)) best = hx;
        a.spot = best + rand(-8, 8);
      }
      const dx = a.spot - a.x;
      if (Math.abs(dx) < 5 && a.alt < 2) { a.cover = 'in'; a.ct = rand(SC.hideS[0], SC.hideS[1]); }
      else { a.mode = 'walk'; a.mt = 1; a.face = dx > 0 ? 1 : -1; return true; }
    }
    // 'in': still im Versteck sitzen und an Moos/Pflanze zupfen
    a.hidden = true;
    a.mode = 'graze'; a.mt = 1;
    a.ct -= dt;
    if (a.ct <= 0) { a.cover = 'out'; a.ct = rand(SC.outS[0], SC.outS[1]); a.mode = 'walk'; a.mt = rand(1.5, 3); a.face = Math.random() < 0.5 ? -1 : 1; a.hidden = false; }
    return a.cover === 'in';
  }

  // Ein Schritt für eine Garnele. env = { x0, w, sandY, dt, tsec, loc, maxAlt }
  function update(s, env) {
    const a = ensureAnim(s, env);
    const dt = env.dt;
    const baby = s.g < 1;
    const sz = 0.4 + 0.6 * s.g;
    a.ant += dt * (2.2 + a.tempo);
    const covering = baby ? updateCover(a, env, dt) : false;

    // Babys im Aquarium: nahe Fische lösen den Fluchtsprung aus (rückwärts!)
    // Ausgewachsene fliehen nur vor Raubfischen
    if (env.loc === 'main' && !a.hidden) {
      a.flipCd -= dt;
      const fish = a.flipCd <= 0 ? nearestFish(a, !baby) : null;
      if (fish) {
        a.face = fish.x >= a.x ? 1 : -1;      // zum Fisch schauen …
        a.vx = -a.face * rand(130, 170);      // … und mit dem Schwanz voran weg
        a.va = rand(40, 70);
        a.flip = 0.45; a.mode = 'flip'; a.mt = 0.6;
        a.flipCd = rand(SC.flipCdS[0], SC.flipCdS[1]);
        a.pel = null;
        if (a.cover) { a.cover = 'seek'; a.spot = null; } // nach dem Schreck: ab ins Versteck
      }
    }

    // Futter: liegende Pellets anlaufen und daran zupfen
    if (!covering && a.mode !== 'flip' && a.mode !== 'hop') {
      if (a.pel && (a.pel.gone || env.pellets.indexOf(a.pel) < 0)) a.pel = null;
      if (!a.pel && Math.random() < dt * 1.5) a.pel = nearestPellet(a, env.pellets, env);
      if (a.pel) {
        const dx = a.pel.x - a.x;
        if (Math.abs(dx) > 6) { a.mode = 'walk'; a.face = dx > 0 ? 1 : -1; a.mt = 0.5; }
        else {
          a.mode = 'graze'; a.mt = 0.5;
          a.pelT += dt;
          if (a.pelT > 2.4) { // aufgefuttert
            a.pel.gone = true; a.pel = null; a.pelT = 0;
            E.emit('fx', { x: a.x, y: a.y - a.h - 4, txt: '♥', t: 0.8, pink: true });
            PQ.shrimp.ate(s.id);
          }
        }
      }
    }

    a.mt -= dt;
    if (a.mt <= 0 && !covering) { a.flip = 0; nextMode(a, baby); }

    // Bewegung je Modus (zum Versteck huschen sie doppelt so schnell)
    const speed = (baby ? 20 : 13) * a.tempo * (0.7 + 0.3 * sz) * (a.cover === 'seek' ? 2 : 1);
    if (a.mode === 'walk') {
      a.vx += (a.face * speed - a.vx) * Math.min(1, dt * 4);
      a.leg += dt * 14 * a.tempo;
    } else if (a.mode === 'flip') {
      a.flip = Math.max(0, a.flip - dt);
      a.leg += dt * 22;
    } else if (a.mode === 'hop') {
      a.leg += dt * 20;                       // paddeln
    } else {
      a.vx *= 1 - Math.min(1, dt * 5);
      if (a.mode === 'graze') a.pick += dt * 9;
    }
    // Schwerkraft-artiges Absinken: im Wasser sanft, wie ein kleiner Fallschirm
    if (a.alt > 0 || a.va > 0) {
      a.va -= (a.mode === 'hop' && a.mt > 0.6 ? 26 : 60) * dt;
      a.va = Math.max(a.va, -22);
      a.alt = Math.max(0, a.alt + a.va * dt);
      if (a.alt <= 0) a.va = 0;
    }
    if (a.mode === 'flip') a.vx *= 1 - Math.min(1, dt * 2.5);
    a.x += a.vx * dt;
    a.alt = Math.min(a.alt, env.maxAlt || 140);

    // im Becken halten: am Rand umdrehen
    const lo = env.x0 + 12, hi = env.x0 + env.w - 12;
    if (a.x < lo) { a.x = lo; a.vx = Math.abs(a.vx) * 0.3; if (a.mode === 'walk') a.face = 1; }
    if (a.x > hi) { a.x = hi; a.vx = -Math.abs(a.vx) * 0.3; if (a.mode === 'walk') a.face = -1; }
    a.y = env.sandY - 2 - a.alt; // Fußlinie; a.w/a.h setzt der Zeichner
    return a;
  }

  // Klick aufs Wasser: Garnelen in der Nähe hüpfen erschrocken weg
  function startle(x, y, loc) {
    for (const s of S.shrimp || []) {
      if (s.loc !== loc) continue;
      const a = sim.anim.get(s.id);
      if (!a || Math.hypot(a.x - x, a.y - a.h / 2 - y) > 140) continue;
      a.face = x >= a.x ? 1 : -1;
      a.vx = -a.face * rand(70, 110);
      a.va = rand(30, 55);
      a.mode = 'flip'; a.mt = 0.5; a.flip = 0.35;
    }
  }

  // ---- Schnittstellen für js/fishsim.js und js/shrimp.js ----
  // Babys, die Fische gerade jagen dürfen (Schonfrist nach dem Schlupf beachtet)
  // byPred: Raubfische jagen auch ausgewachsene Garnelen
  function prey(byPred) {
    const now = Date.now(), out = [];
    for (const s of S.shrimp || []) {
      if (!PQ.shrimp.edibleBy(s, byPred) || (s.g < 1 && now - (s.hb || 0) < SC.graceS * 1000)) continue;
      const a = sim.anim.get(s.id);
      if (a && !a.hidden) out.push({ id: s.id, x: a.x, y: a.y - a.h / 2 }); // Versteckte sehen die Fische nicht
    }
    return out;
  }
  function preyPos(id, byPred) {
    const s = (S.shrimp || []).find((x) => x.id === id);
    if (!s || !PQ.shrimp.edibleBy(s, byPred)) return null;
    const a = sim.anim.get(id);
    return a && !a.hidden ? { id, x: a.x, y: a.y - a.h / 2 } : null;
  }
  // Wurde das Aquarium in der letzten Sekunde gezeichnet?
  const mainSeen = () => Date.now() - sim.mainAt < 1200;
  // Position einer Garnele im Aquarium als Anteil der Breite (fürs Ablegen)
  function mainX(id) {
    const a = sim.anim.get(id);
    return a && sim.mainW ? a.x / sim.mainW : null;
  }

  const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  function shrimpAt(x, y) {
    let hit = null, bd = Infinity;
    for (const r of sim.rects) {
      if (!inRect(r, x, y)) continue;
      const d = Math.hypot(r.x + r.w / 2 - x, r.y + r.h / 2 - y);
      if (d < bd) { bd = d; hit = r; }
    }
    return hit;
  }
  const eggAt = (x, y) => sim.eggRects.find((r) => inRect(r, x, y)) || null;

  return { sim, update, updatePellets, startle, prey, preyPos, mainSeen, mainX, shrimpAt, eggAt };
})();
