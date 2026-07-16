// Pixelquarium — Fisch-Verhalten & Tank-Simulation (kein Zeichnen!)
// Der Renderer (js/renderer.js) liest sim.* und zeichnet; hier passiert nur
// Bewegung und Physik. Ökonomie-Folgen (Bisse, Wachstum) laufen über
// PQ.economy bzw. Events.
window.PQ = window.PQ || {};

PQ.fishsim = (function () {
  const E = PQ.events, EC = PQ.config.ECON, PC = PQ.config.PRED, PT = PQ.config.PRED_TANKS;
  const S = PQ.state.S;
  const D = () => window.PQ_DATA;

  // ---- kleine Helfer, halten die eigentliche Logik lesbar ----
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const tankOf = (f) => f.tank || 0;
  const dist2 = (ax, ay, bx, by) => (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
  const rand = (min, span) => min + Math.random() * span;

  const sim = {
    anim: new Map(),   // fishId -> Bewegungs-/Persönlichkeitszustand (flüchtig, nicht im Save)
    bubbles: [],
    pellets: [],
    blood: [],         // Blutwolken-Partikel nach einem Biss
    fx: [],            // schwebende Texte ({x, y, txt, t, spark?})
    rects: [],         // Trefferflächen der Fische (letzter Frame)
    plantRects: [],    // Trefferflächen der Pflanzen (vom Renderer gefüllt)
    decoRects: [],     // Trefferflächen der Deko-Items (vom Renderer gefüllt)
    holes: [],         // Höhlen-Eingänge: Lochstein + Schädel-Augen (vom Renderer gefüllt)
    predCells: [],     // Zell-Geometrie der Spezialbecken (vom Renderer gefüllt)
  };

  E.on('fish-removed', (id) => sim.anim.delete(id));
  E.on('anim-reset', () => sim.anim.clear());
  E.on('fx', (fx) => sim.fx.push(fx));
  E.on('feed', dropPellets);

  // Füttern: in der Spezialbecken-Ansicht bekommt jedes besetzte Becken Futter,
  // sonst regnet es wie gehabt in den Haupttank. Pellets merken sich ihren Tank
  // und die dortige Sandhöhe.
  function dropPellets() {
    const R = PQ.renderer;
    const predView = R && R.view && R.view() === 'pred' && sim.predCells.length;
    if (!predView) {
      const w = R ? R.width() : 800;
      for (let i = 0; i < EC.feedPellets; i++) {
        sim.pellets.push({ x: rand(40, w - 80), y: -10 - Math.random() * 60, vy: rand(22, 18) });
      }
      return;
    }
    const perTank = Math.max(3, Math.ceil(EC.feedPellets / 3));
    for (const cell of sim.predCells) {
      if (!S.fish.some((f) => tankOf(f) === cell.tank)) continue;
      for (let i = 0; i < perTank; i++) {
        sim.pellets.push({
          x: cell.x0 + rand(20, cell.w - 40),
          y: cell.y0 + rand(6, 10),
          vy: rand(22, 18),
          tank: cell.tank, sandY: cell.sandY,
        });
      }
    }
  }

  function spawnBubbles(x, y, n, opts) {
    const o = opts || {};
    for (let i = 0; i < n; i++) {
      sim.bubbles.push({
        x: x + (Math.random() - 0.5) * (o.spread !== undefined ? o.spread : 14),
        y,
        r: rand(o.rMin !== undefined ? o.rMin : 1.5, o.rVar !== undefined ? o.rVar : 2.5),
        vy: rand(o.vyMin !== undefined ? o.vyMin : 28, o.vyVar !== undefined ? o.vyVar : 20),
      });
    }
  }

  // Blutwolke bei einem Biss — macht Angriffe im Tank deutlich sichtbar
  function spawnBlood(x, y) {
    for (let i = 0; i < 22; i++) {
      const ang = Math.random() * 6.28, speed = rand(4, 22);
      sim.blood.push({
        x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed - 4,
        r: rand(1.5, 2.5), t: 0, tmax: rand(1.8, 1.4),
      });
    }
  }

  function updateBlood(env) {
    for (const b of sim.blood) {
      b.t += env.dt;
      b.x += b.vx * env.dt;
      b.y += b.vy * env.dt;
      b.vx *= (1 - 1.6 * env.dt);                    // diffundiert im Wasser
      b.vy = b.vy * (1 - 1.6 * env.dt) - 2 * env.dt; // treibt langsam auf
      b.r += 2.2 * env.dt;                           // Wolke breitet sich aus
    }
    sim.blood = sim.blood.filter((b) => b.t < b.tmax);
  }

  // Persönlichkeit pro Fisch: bevorzugte Tiefe, Tempo, Wackeln.
  // Lebt nur zur Laufzeit — im Save steht davon nichts.
  function ensureAnim(f, w, h, x0, y0) {
    x0 = x0 || 0; y0 = y0 || 0;
    if (!sim.anim.has(f.id)) {
      sim.anim.set(f.id, {
        x: x0 + rand(60, Math.max(60, w - 120)),
        y: y0 + rand(60, Math.max(60, h - 160)),
        vx: (Math.random() < 0.5 ? -1 : 1) * rand(14, 20), vy: 0,
        ph: Math.random() * 6.28,            // Phase des Schwimm-Wackelns
        tw: 0,                               // Timer bis zum nächsten Richtungsimpuls
        depth: rand(0.15, 0.7),              // bevorzugtes Tiefenband (0=oben, 1=unten)
        tempo: rand(0.6, 0.9),               // individueller Geschwindigkeitsfaktor
        wobble: rand(0.6, 1.6),              // Stärke des vertikalen Schwingens
        wfreq: rand(0.7, 1.4),               // Frequenz des Schwingens
        ty: null, tt: 0,                     // vertikales Wander-Ziel + Timer
      });
    }
    return sim.anim.get(f.id);
  }

  // ---- Teil-Verhalten von updateFish, jeweils eine Verantwortung ----

  // Nächstes erreichbares Pellet im eigenen Tank (ausgewachsene Raubfische
  // interessieren sich nicht für Trockenfutter).
  function findNearestPellet(a, tank) {
    let best = null, bestD2 = Infinity;
    for (const p of sim.pellets) {
      if ((p.tank || 0) !== tank) continue;
      const d2 = dist2(a.x, a.y, p.x, p.y);
      if (d2 < bestD2) { bestD2 = d2; best = p; }
    }
    return best && { p: best, d: Math.sqrt(bestD2) };
  }

  // Beute für einen hungrigen, ausgewachsenen Raubfisch. Im Haupttank wird bei
  // Kontakt wirklich gebissen; im Spezialbecken ist die Jagd nur Show — das
  // Fressen dort taktet economy.simStep über den Hunger-Timer.
  function findPrey(f, a, tank, dt) {
    let hungry;
    if (tank === 0) {
      if (a.hg === undefined) a.hg = PC.hungerMinS * (0.3 + Math.random());
      a.hg -= dt;
      hungry = a.hg <= 0;
    } else {
      hungry = (f.hu || 0) >= PT.mealS * 0.5;
    }
    if (!hungry) return null;

    let best = null, bestD2 = Infinity;
    for (const o of S.fish) {
      if (o.id === f.id || tankOf(o) !== tank) continue;
      if (tank > 0 && D().SPECIES_BY_ID[o.sp].pred) continue; // im Becken: nur Futterfische
      const oa = sim.anim.get(o.id);
      if (!oa) continue;
      if (D().SPECIES_BY_ID[o.sp].cave && oa.inHole) continue; // im Loch ist man sicher
      const d2 = dist2(a.x, a.y, oa.x, oa.y);
      if (d2 < bestD2) { bestD2 = d2; best = { f: o, a: oa, d: Math.sqrt(d2), noBite: tank > 0 }; }
    }
    return best;
  }

  // Höhlenbewohner-Zustandsmaschine: 'inside' (unsichtbar verweilen) ->
  // 'out' (aus einem beliebigen Loch heraus auf kurzen Ausflug) ->
  // 'enter' (nächstgelegenes Loch ansteuern und verschwinden).
  function moveCaveFish(f, a, pellet, y0, dt) {
    if (!a.cave) {
      a.cave = { state: 'inside', t: rand(1, 3), hole: (parseInt(f.id.slice(1), 10) || 0) % sim.holes.length };
    }
    const cs = a.cave;
    a.hidden = false;

    if (cs.state === 'inside') {
      const hole = sim.holes[cs.hole % sim.holes.length];
      a.hidden = true;
      a.inHole = true;
      a.x = hole.x; a.y = hole.y; a.vx = 0; a.vy = 0;
      cs.t -= dt;
      // Lebenszeichen: ab und zu blubbert es aus der Höhle
      if (Math.random() < 0.004) spawnBubbles(hole.x, hole.y - 4, 1, { spread: 6, rMin: 1, rVar: 1 });
      if (cs.t <= 0) {
        cs.hole = Math.floor(Math.random() * sim.holes.length); // gern ein anderes Loch
        const exit = sim.holes[cs.hole];
        a.x = exit.x; a.y = exit.y;
        a.vx = (Math.random() < 0.5 ? -1 : 1) * 18;
        cs.state = 'out';
        cs.t = rand(4, 6);
        cs.tx = exit.x + (Math.random() - 0.5) * 180;
        cs.ty = Math.max(y0 + 40, exit.y - 20 - Math.random() * 90);
      }
      return;
    }

    if (cs.state === 'out') {
      cs.t -= dt;
      a.inHole = false;
      let tx = cs.tx, ty = cs.ty;
      const home = sim.holes[cs.hole % sim.holes.length];
      // Futter in Stein-Nähe hat Vorrang vor dem Wanderziel
      if (pellet && dist2(home.x, home.y, pellet.p.x, pellet.p.y) < 200 * 200) {
        tx = pellet.p.x + 2; ty = pellet.p.y + 2;
      } else if (Math.abs(tx - a.x) < 14 && Math.random() < 0.02) {
        cs.tx = home.x + (Math.random() - 0.5) * 180;
        cs.ty = Math.max(y0 + 40, home.y - 20 - Math.random() * 90);
      }
      // proportionale, gedämpfte Steuerung statt Sign-Zappeln
      a.vx += clamp(tx - a.x, -60, 60) * 1.6 * dt;
      a.vy += clamp(ty - a.y, -45, 45) * 1.6 * dt;
      a.vx *= (1 - 0.8 * dt);
      a.vy *= (1 - 0.8 * dt);
      if (cs.t <= 0) {
        let nearest = 0, nearestD2 = Infinity;
        sim.holes.forEach((hole, i) => {
          const d2 = dist2(a.x, a.y, hole.x, hole.y);
          if (d2 < nearestD2) { nearestD2 = d2; nearest = i; }
        });
        cs.hole = nearest;
        cs.state = 'enter';
      }
      return;
    }

    // 'enter': zum gewählten Loch schwimmen, dort verschwinden
    const goal = sim.holes[cs.hole % sim.holes.length];
    a.inHole = false;
    a.vx += clamp(goal.x - a.x, -70, 70) * 2.2 * dt;
    a.vy += clamp(goal.y - a.y, -55, 55) * 2.2 * dt;
    a.vx *= (1 - 0.6 * dt);
    a.vy *= (1 - 0.6 * dt);
    if (dist2(a.x, a.y, goal.x, goal.y) < 14 * 14) {
      cs.state = 'inside';
      cs.t = rand(4, 10);
      a.hidden = true;
      a.inHole = true;
    }
  }

  // Beute verfolgen; im Haupttank bei Kontakt zubeißen
  function chasePrey(f, a, prey, sp, dt) {
    a.vx += Math.sign(prey.a.x - a.x) * 150 * dt;
    a.vy += Math.sign(prey.a.y - a.y) * 110 * dt;
    a.vy = clamp(a.vy, -46, 46);
    if (prey.d < 12 + 8 * sp.size && !prey.noBite) {
      PQ.economy.biteFish(f, prey.f);
      spawnBlood(prey.a.x, prey.a.y);
      a.hg = rand(PC.hungerMinS, PC.hungerVarS);
    }
  }

  // Ruhiges Umherschwimmen im eigenen Tiefenband, mit gelegentlichen
  // Ausflügen, Richtungsimpulsen und sanfter Separation von Nachbarn.
  function wander(f, a, env, isBabyPred) {
    const { h, sandY, dt } = env;
    const y0 = env.y0 || 0, tank = env.tank || 0;

    a.tt -= dt;
    if (a.ty === null || a.tt <= 0) {
      a.tt = rand(3, 6);
      const localSand = sandY - y0;
      const base = y0 + 30 + a.depth * (localSand - 80);
      a.ty = Math.random() < 0.3
        ? y0 + 30 + Math.random() * (localSand - 80)   // Ausflug durch den ganzen Tank
        : base + (Math.random() - 0.5) * h * 0.3;      // Drift ums eigene Tiefenband
      a.ty = clamp(a.ty, y0 + 30, sandY - 30);
    }
    a.vy += Math.sign(a.ty - a.y) * 24 * dt;
    a.vy = clamp(a.vy, -26, 26);
    if (Math.abs(a.ty - a.y) < 8) a.vy *= (1 - 3 * dt);

    if (a.tw <= 0) {
      a.tw = rand(1.5, 4);
      a.vx += (Math.random() - 0.5) * 34;
      // Frühwarnzeichen: junge Raubfische stoßen ab und zu nach Nachbarn
      if (isBabyPred && Math.random() < PC.babyLungeChance) lungeAtNeighbour(f, a);
    }

    for (const o of sim.rects) {
      if (o.id === f.id || (o.tank || 0) !== tank) continue;
      const ox = o.x + o.w / 2 - a.x, oy = o.y + o.h / 2 - a.y;
      const d2 = ox * ox + oy * oy;
      if (d2 < 3600 && d2 > 1) {
        const push = 42 / Math.sqrt(d2);
        a.vx -= ox * push * dt;
        a.vy -= oy * push * dt;
      }
    }
  }

  function lungeAtNeighbour(f, a) {
    let target = null, bestD2 = Infinity;
    for (const o of S.fish) {
      if (o.id === f.id) continue;
      const oa = sim.anim.get(o.id);
      if (!oa) continue;
      const d2 = dist2(a.x, a.y, oa.x, oa.y);
      if (d2 < bestD2) { bestD2 = d2; target = oa; }
    }
    if (target) {
      a.vx += Math.sign(target.x - a.x) * 110;
      a.vy += Math.sign(target.y - a.y) * 40;
    }
  }

  // Maul erreicht Pellet: Pellet weg, Herzchen, Mini-Wachstum + Heilung
  function eatPelletIfClose(f, a, pellet, sp) {
    if (!pellet || pellet.d >= 10 + 8 * sp.size) return;
    sim.pellets = sim.pellets.filter((p) => p !== pellet.p);
    sim.fx.push({ x: a.x, y: a.y - 14, txt: '♥', t: 0.8 });
    spawnBubbles(a.x, a.y, 2, { spread: 10, rMin: 1, rVar: 1.5, vyMin: 30 });
    E.emit('sfx', 'bubble');
    if (f.g < 1) f.g = Math.min(1, f.g + EC.pelletGrowth);
    // Futter heilt Bisswunden deutlich schneller als die passive Regeneration
    if (f.hp !== undefined && f.hp < 1) f.hp = Math.min(1, f.hp + EC.pelletHeal);
  }

  // Größe berechnen und den Fisch im Tank halten
  // (oben bleibt Platz für die Wasseroberfläche)
  function keepInsideTank(f, a, sp, env) {
    const x0 = env.x0 || 0, y0 = env.y0 || 0;
    const scale = 4.6 * sp.size * (0.55 + 0.45 * f.g);
    const fw = D().SPR_W * scale, fh = D().SPR_H * scale;
    if (a.x < x0 + fw / 2 + 6) { a.x = x0 + fw / 2 + 6; a.vx = Math.abs(a.vx); }
    if (a.x > x0 + env.w - fw / 2 - 6) { a.x = x0 + env.w - fw / 2 - 6; a.vx = -Math.abs(a.vx); }
    a.y = clamp(a.y, y0 + fh / 2 + 18, env.sandY - fh / 2 - 4);
    return { fw, fh };
  }

  // Ein Simulationsschritt für einen Fisch. env = {w, h, sandY, dt, tsec},
  // plus optional {x0, y0, tank} für die Spezialbecken-Zellen.
  // Liefert {a, fw, fh} für den Renderer (Position + gerenderte Größe).
  function updateFish(f, env) {
    const { dt, tsec } = env;
    const tank = env.tank || 0;
    const sp = D().SPECIES_BY_ID[f.sp];
    const a = ensureAnim(f, env.w, env.h, env.x0, env.y0);
    const adultPred = !!sp.pred && f.g >= 1;

    a.tw -= dt;
    const pellet = adultPred ? null : findNearestPellet(a, tank);
    const prey = adultPred ? findPrey(f, a, tank, dt) : null;

    if (sp.cave && sim.holes.length) {
      moveCaveFish(f, a, pellet, env.y0 || 0, dt);
    } else if (prey) {
      chasePrey(f, a, prey, sp, dt);
    } else if (pellet) {
      a.vx += Math.sign(pellet.p.x + 2 - a.x) * 120 * dt;
      a.vy += Math.sign(pellet.p.y + 2 - a.y) * 90 * dt;
      a.vy = clamp(a.vy, -40, 40);
    } else {
      wander(f, a, env, !!sp.pred && !adultPred);
    }

    a.vx = clamp(a.vx, -70, 70);
    a.x += a.vx * a.tempo * dt;
    a.y += a.vy * a.tempo * dt;
    a.y += Math.sin(tsec * a.wfreq + a.ph) * 7 * a.wobble * dt;

    eatPelletIfClose(f, a, pellet, sp);
    const { fw, fh } = keepInsideTank(f, a, sp, env);
    return { a, fw, fh };
  }

  function updatePellets(env) {
    const { dt } = env;
    for (const p of sim.pellets) {
      const floor = p.sandY !== undefined ? p.sandY : env.sandY; // eigenes Becken-Sandniveau
      if (p.y < floor - 5) { p.y += p.vy * dt; p.x += Math.sin(p.y / 9) * 0.4; }
      else { p.y = floor - 5; p.rest = (p.rest || 0) + dt; }
    }
    sim.pellets = sim.pellets.filter((p) => (p.rest || 0) < 25);
  }

  function updateBubbles(env) {
    const { w, sandY, dt } = env;
    if (Math.random() < 0.008) sim.bubbles.push({ x: Math.random() * w, y: sandY, r: rand(1.5, 3), vy: rand(34, 30) });
    for (const b of sim.bubbles) {
      b.y -= b.vy * dt;
      b.x += Math.sin(b.y / 14) * 0.5;
    }
    sim.bubbles = sim.bubbles.filter((b) => b.y > -10);
  }

  function updateFx(env) {
    for (const fx of sim.fx) { fx.t -= env.dt; fx.y -= 26 * env.dt; }
    sim.fx = sim.fx.filter((fx) => fx.t > 0);
  }

  // ---- Treffer-Erkennung für Klicks ----
  const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  function fishAt(x, y) {
    let hit = null;
    for (const r of sim.rects) if (inRect(r, x, y)) hit = r; // letzter = oberster
    return hit;
  }
  const plantAt = (x, y) => sim.plantRects.find((r) => inRect(r, x, y)) || null;
  const decoAt = (x, y) => sim.decoRects.find((r) => inRect(r, x, y)) || null;

  return { sim, ensureAnim, updateFish, updatePellets, updateBubbles, updateBlood, updateFx, spawnBubbles, spawnBlood, fishAt, plantAt, decoAt };
})();
