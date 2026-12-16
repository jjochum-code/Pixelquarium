// Pixelquarium — Fisch-Verhalten & Tank-Simulation (kein Zeichnen!)
// Der Renderer (js/renderer.js) liest sim.* und zeichnet; hier passiert nur
// Bewegung und Physik. Ökonomie-Folgen (Bisse, Wachstum) laufen über
// PQ.economy bzw. Events.
window.PQ = window.PQ || {};

PQ.fishsim = (function () {
  const E = PQ.events, EC = PQ.config.ECON, PC = PQ.config.PRED, PT = PQ.config.PRED_TANKS, SW = PQ.config.SWIM;
  const SHC = PQ.config.SHRIMP;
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
    weedRects: [],     // Trefferflächen der Wasserlinsen-Cluster (vom Renderer gefüllt)
    tankDecoRects: [], // Trefferflächen der Becken-Deko (vom Renderer gefüllt)
    holes: [],         // Höhlen-Eingänge: Lochstein + Schädel-Augen (vom Renderer gefüllt)
    predCells: [],     // Zell-Geometrie der Spezialbecken (vom Renderer gefüllt)
    sandFx: [],        // Sandwölkchen, wenn Bodenfische im Sand zupfen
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

  function updateSandFx(env) {
    for (const p of sim.sandFx) {
      p.t += env.dt;
      p.y += (p.vy !== undefined ? p.vy : (p.surf ? 3 : -5)) * env.dt; // Oberflächenkringel sinken leicht ab
      p.r += (p.surf ? 7 : 5) * env.dt;
    }
    sim.sandFx = sim.sandFx.filter((p) => p.t < p.tmax);
  }

  // Persönlichkeit pro Fisch: bevorzugte Tiefe, Tempo, Wackeln.
  // Lebt nur zur Laufzeit — im Save steht davon nichts.
  function ensureAnim(f, w, h, x0, y0) {
    x0 = x0 || 0; y0 = y0 || 0;
    if (!sim.anim.has(f.id)) {
      const sp = D().SPECIES_BY_ID[f.sp] || {};
      const sd = (D().SHAPE_DEF && D().SHAPE_DEF[sp.shape]) || { rx: 6, ry: 4 };
      const slim = sd.rx / Math.max(1, sd.ry); // schlank = schnellere, flachere Schläge
      const depth0 = rand(0.15, 0.7);          // bevorzugtes Tiefenband
      sim.anim.set(f.id, {
        x: x0 + rand(60, Math.max(60, w - 120)),
        y: y0 + rand(60, Math.max(60, h - 160)),
        vx: (Math.random() < 0.5 ? -1 : 1) * rand(14, 20), vy: 0,
        ph: Math.random() * 6.28,            // Phase des Schwimm-Wackelns
        tw: 0,                               // Timer bis zum nächsten Richtungsimpuls
        depth: depth0,                       // bevorzugtes Tiefenband (0=oben, 1=unten)
        tempo: rand(0.6, 0.9),               // individueller Geschwindigkeitsfaktor
        wobble: rand(0.6, 1.6),              // Stärke des vertikalen Schwingens
        wfreq: rand(0.7, 1.4),               // Frequenz des Schwingens
        ty: null, tt: 0,                     // vertikales Wander-Ziel + Timer
        // ---- Schwimm-Charakter (pro Art geprägt, individuell gestreut) ----
        bold: rand(0.2, 1),                  // 0 = scheu, 1 = mutig (Fluchtradius, Neugier)
        tailF: rand(0.85, 1.15) * (2.4 + slim * 0.8), // Grundfrequenz des Schwanzschlags
        tailA: rand(0.85, 1.15) * (0.13 + 0.22 / slim), // Ausschlag des Schwanzes (rad)
        finF: rand(2.4, 3.6),                // Frequenz der Brustflossen
        wide: (sd.ry >= 4 && slim <= 1.3) || !!sp.pect, // breite Form (oder pect) -> rudert mit Brustflossen
        bottom: slim >= 2.4,                 // langgestreckt -> Bodenfisch, zupft im Sand
        surfer: slim < 2.4 && depth0 < 0.42, // flachwasserliebend -> sucht die Oberfläche ab
        thrust: 0, burstT: rand(0, 1.2),     // Burst-and-Glide
        turn: 0, pvx: 0,                     // Drehrate (fürs Bankieren)
        cruise: 0, cruiseT: rand(1, 3),      // Geradeaus-Strecke + Timer bis zur nächsten
        panic: 0,                            // Restangst nach Flucht/Schreck
        rest: 0, restT: rand(20, 90),        // Ruhephase + Timer
        cur: null, curioT: rand(8, 40),      // Neugier-Ziel an der Deko
        nibT: rand(4, 14),                   // nächstes Zupfen im Sand
        probeCd: rand(4, 12), probeGo: 0,     // Sand untersuchen: Timer + laufender Ausflug
        weedCd: rand(6, 18), weedGo: 0, weedX: null, // Wasserlinsen inspizieren
        prober: Math.random() < SW.proberChance,     // nicht jeder Fisch wühlt im Sand
        weeder: Math.random() < SW.weederChance,     // und nicht jeder stupst die Linsen an
        surfT: rand(6, 18),                  // nächstes Schnappen an der Oberfläche
      });
      // Seepferdchen: gemächliche Schweber — langsam, kein Wühlen im Sand und
      // kein Anstupsen der Linsen, dafür kräftigeres Auf und Ab
      if (sp.shape === 'seahorse') {
        const an = sim.anim.get(f.id);
        Object.assign(an, {
          vx: Math.sign(an.vx) * rand(6, 10), tempo: rand(0.3, 0.42),
          wobble: rand(1.6, 2.4), wfreq: rand(0.5, 0.8),
          wide: false, bottom: false, surfer: false, prober: false, weeder: false,
        });
      }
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

  // Revierkampf: Sitzen zwei ausgewachsene Raubfische im selben Spezialbecken,
  // gehen sie sofort aufeinander los — unabhängig vom Hunger-Timer. Der Kampf
  // läuft, bis nur einer übrig ist (economy.duelBite).
  function findRival(f, a, tank, dt) {
    if (tank === 0) return null;
    if (a.dg === undefined) a.dg = rand(0, PT.duelMinS);
    a.dg -= dt;
    let best = null, bestD2 = Infinity;
    for (const o of S.fish) {
      if (o.id === f.id || tankOf(o) !== tank) continue;
      if (!D().SPECIES_BY_ID[o.sp].pred || o.g < 1) continue;
      const oa = sim.anim.get(o.id);
      if (!oa) continue;
      const d2 = dist2(a.x, a.y, oa.x, oa.y);
      // edge > 0: der Rivale ist größer, dieser Fisch also der kleinere und wendigere
      const edge = Math.max(-1, Math.min(1, (o.g - f.g) / 0.8));
      if (d2 < bestD2) { bestD2 = d2; best = { f: o, a: oa, d: Math.sqrt(d2), duel: true, edge }; }
    }
    return best;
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
      // im Becken: Futterfische und junge Raubfische (ausgewachsene sind Rivalen)
      if (tank > 0 && D().SPECIES_BY_ID[o.sp].pred && o.g >= 1) continue;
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
    // Im Revierkampf ist der kleinere Fisch wendiger — Ausgleich zum Größenvorteil
    const ag = prey.duel ? 1 + PT.duelSpeedEdge * prey.edge : 1;
    a.vx += Math.sign(prey.a.x - a.x) * 150 * ag * dt;
    a.vy += Math.sign(prey.a.y - a.y) * 110 * ag * dt;
    a.vy = clamp(a.vy, -46 * ag, 46 * ag);
    if (prey.d >= 12 + 8 * sp.size) return;
    if (prey.duel) {
      if (a.dg > 0) return;                     // Bisse im Kampf haben eigenen Takt
      PQ.economy.duelBite(f, prey.f);
      spawnBlood(prey.a.x, prey.a.y);
      a.dg = rand(PT.duelMinS, PT.duelVarS) * (1 - PT.duelAgility * prey.edge);
    } else if (!prey.noBite) {
      PQ.economy.biteFish(f, prey.f);
      spawnBlood(prey.a.x, prey.a.y);
      a.hg = rand(PC.hungerMinS, PC.hungerVarS);
    }
  }

  // Angst-Feld: Kleinfische weichen ausgewachsenen Raubfischen aktiv aus.
  // Scheue Fische (niedriges bold) reagieren früher und heftiger.
  function avoidPredators(f, a, sp, tank, dt) {
    if (sp.pred && f.g >= 1) return; // junge Raubfische sind selbst noch Beute
    const R = SW.fearR * (1.5 - 0.5 * a.bold);
    for (const o of S.fish) {
      if (o.id === f.id || tankOf(o) !== tank) continue;
      const osp = D().SPECIES_BY_ID[o.sp];
      if (!osp.pred || o.g < 1) continue;
      const oa = sim.anim.get(o.id);
      if (!oa) continue;
      const dx = a.x - oa.x, dy = a.y - oa.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d > R) continue;
      const k = 1 - d / R;
      a.vx += (dx / d) * 170 * k * dt;
      a.vy += (dy / d) * 120 * k * dt;
      a.panic = Math.max(a.panic, 0.4 + k);
      a.rest = 0;
    }
  }

  // Garnelenbabys im Aquarium sind Leckerbissen: jeder Fisch hält ab und zu
  // Ausschau, nimmt das nächste Baby in Sichtweite ins Visier und verfolgt es
  // eine Weile. Futter lenkt ab (Pellets haben Vorrang) — ein Trick, um Zeit
  // zum Retten zu gewinnen. Positionen liefert js/shrimpsim.js.
  // byPred: ausgewachsener Raubfisch — jagt auch ausgewachsene Garnelen
  function huntShrimp(a, dt, byPred) {
    const SS = PQ.shrimpsim;
    if (!SS) return null;
    // Raubfische sehen sich seltener nach Garnelen um (predNoticeMult)
    const notice = () => rand(SHC.noticeS[0], SHC.noticeS[1] - SHC.noticeS[0]) * (byPred ? SHC.predNoticeMult : 1);
    if (a.shCd === undefined) a.shCd = notice();
    if (a.shId) {
      a.shGo -= dt;
      const tgt = SS.preyPos(a.shId, byPred);
      if (tgt && a.shGo > 0) return tgt;
      a.shId = null;
      a.shCd = notice();
      return null;
    }
    a.shCd -= dt;
    if (a.shCd > 0) return null;
    let best = null, bestD2 = SHC.huntR * SHC.huntR;
    for (const p of SS.prey(byPred)) {
      const d2 = dist2(a.x, a.y, p.x, p.y);
      if (d2 < bestD2) { bestD2 = d2; best = p; }
    }
    if (!best) { a.shCd = rand(1.5, 2); return null; }
    a.shId = best.id;
    a.shGo = rand(SHC.chaseS[0], SHC.chaseS[1] - SHC.chaseS[0]);
    return best;
  }
  // Hinterher — mit dem Maul (vorn am Kopf) zuschnappen
  function chaseShrimp(f, a, tgt, sp, dt, byPred) {
    const dir = a.vx < 0 ? -1 : 1;
    const scale = 4.6 * sp.size * (0.55 + 0.45 * f.g);
    const sd = (D().SHAPE_DEF && D().SHAPE_DEF[sp.shape]) || { rx: 6, ry: 4 };
    const mx = a.x + dir * sd.rx * scale * 0.8;
    a.vx += Math.sign(tgt.x - mx) * 105 * dt;
    a.vy += Math.sign(tgt.y - a.y) * 80 * dt;
    a.vy = clamp(a.vy, -38, 38);
    a.rest = 0;
    if (Math.abs(tgt.x - mx) < 10 + 4 * sp.size && Math.abs(tgt.y - a.y) < sd.ry * scale * 0.7 + 6) {
      a.shId = null;
      a.shCd = rand(SHC.noticeS[0], SHC.noticeS[1] - SHC.noticeS[0]) * 1.5;
      if (PQ.shrimp.eatBaby(tgt.id, byPred)) {
        sim.fx.push({ x: tgt.x, y: tgt.y - 10, txt: '✗', t: 0.9 });
        spawnBubbles(tgt.x, tgt.y, 3, { spread: 8, rMin: 1, rVar: 1.2 });
      }
    }
  }

  // Ruhephasen: ab und zu dösen die Fische tief unten mit langsamem Schlag.
  function updateRest(a, dt, busy) {
    if (a.rest > 0) {
      a.rest -= dt;
      if (a.rest <= 0) a.restT = rand(SW.restEveryS[0], SW.restEveryS[1]);
      return;
    }
    a.restT -= dt;
    if (a.restT <= 0 && !busy && a.panic <= 0) a.rest = rand(SW.restS[0], SW.restS[1]);
  }

  // Neugier: mutige Fische inspizieren gelegentlich ein Deko-Stück.
  function updateCuriosity(a, dt, busy) {
    if (a.cur) {
      a.cur.t -= dt;
      if (a.cur.t <= 0) a.cur = null;
      return;
    }
    a.curioT -= dt;
    if (a.curioT > 0 || busy || a.rest > 0 || a.bold < 0.45 || !sim.decoRects.length) return;
    const r = sim.decoRects[Math.floor(Math.random() * sim.decoRects.length)];
    a.cur = {
      x: r.x + r.w / 2 + (Math.random() - 0.5) * r.w * 0.7,
      y: r.y + r.h * rand(0.25, 0.8),
      t: rand(SW.curioS[0], SW.curioS[1]),
    };
    a.curioT = rand(SW.curioEveryS[0], SW.curioEveryS[1]);
  }

  // Bodenfische zupfen im Sand — kleine Sandwölkchen als Lebenszeichen.
  function updateNibble(a, env, dt, busy) {
    if (!a.bottom || busy || a.rest > 0) return;
    a.nibT -= dt;
    if (a.nibT > 0) return;
    a.nibT = rand(SW.nibbleEveryS[0], SW.nibbleEveryS[1]);
    a.ty = env.sandY - 14;                       // Nase zum Boden
    if (Math.abs(a.y - (env.sandY - 14)) < 26) {
      sim.sandFx.push({ x: a.x + (a.vx < 0 ? -8 : 8), y: env.sandY - 6, r: 2, t: 0, tmax: rand(0.7, 1.3) });
      a.thrust = Math.max(a.thrust, 0.5);
    }
  }

  // Wie viele Fische gerade denselben Ausflug machen — verhindert, dass das halbe
  // Becken gleichzeitig im Sand wühlt oder an den Linsen hängt.
  function busyCount(key) {
    let n = 0;
    for (const a of sim.anim.values()) if (a[key] > 0) n++;
    return n;
  }
  const shareLimit = (share) => Math.max(1, Math.round(sim.anim.size * share));

  // Jeder Fisch, der dicht über dem Sand kurz auf einer Stelle schwebt, untersucht
  // den Boden — dabei wirbelt eine kleine Sandwolke auf.
  function updateSandProbe(a, env, dt, busy) {
    if (!a.prober || busy || a.rest > 0 || a.weedGo > 0) return;
    if (a.probeGo > 0) {                          // läuft gerade: über dem Sand schweben
      a.probeGo -= dt;
      a.ty = env.sandY - 18;
      a.vy += Math.sign(a.ty - a.y) * 90 * dt;    // zielstrebig zum Boden absinken
      a.vx *= (1 - 1.6 * dt);                     // fast auf der Stelle stehen
      if (!a.probeDone && env.sandY - a.y < SW.probeReachPx + (a.fh || 0) / 2) {
        a.probeDone = true;
        // aufsteigende Wolke: mehrere Partikel mit unterschiedlichem Auftrieb
        const px = a.x + (a.vx < 0 ? -6 : 6);
        for (let i = 0; i < 4; i++) {
          sim.sandFx.push({
            x: px + rand(-6, 12), y: env.sandY - 4 - i * 2,
            r: rand(1.5, 2.5), t: 0, tmax: rand(1.1, 1), vy: rand(-18, -10),
          });
        }
      }
      if (a.probeGo <= 0) {
        a.probeCd = rand(SW.probeEveryS[0], SW.probeEveryS[1] - SW.probeEveryS[0]);
        a.probeDone = false;
      }
      return;
    }
    a.probeCd -= dt;
    if (a.probeCd > 0) return;
    if (busyCount('probeGo') >= shareLimit(SW.probeShare)) { a.probeCd = rand(2, 5); return; } // warten, bis wieder Platz ist
    a.probeGo = rand(SW.probeHoldS[0], SW.probeHoldS[1] - SW.probeHoldS[0]);
  }

  // Manche Fische schwimmen ab und an nach oben und stupsen die Wasserlinsen an —
  // kleine Kringel und Bläschen an der Oberfläche.
  function updateWeedVisit(a, env, dt, busy) {
    if (!a.weeder || busy || a.rest > 0 || (env.tank || 0) !== 0) return;
    const top = (env.y0 || 0) + 24;
    if (a.weedGo > 0) {
      a.weedGo -= dt;
      a.ty = top;
      a.vy += Math.sign(a.ty - a.y) * 80 * dt;                       // nach oben steigen
      if (a.weedX !== null) a.vx += Math.sign(a.weedX - a.x) * 45 * dt; // zum Linsen-Cluster
      if (!a.weedDone && a.y - top < 26 + (a.fh || 0) / 2) {
        a.weedDone = true;
        sim.sandFx.push({ x: a.x, y: top - 8, r: 2, t: 0, tmax: rand(0.8, 0.7), surf: true });
        spawnBubbles(a.x, top - 2, 2, { spread: 7, rMin: 1, rVar: 1.4 });
        a.thrust = Math.max(a.thrust, 0.5);
      }
      if (a.weedGo <= 0) {
        a.weedCd = rand(SW.weedEveryS[0], SW.weedEveryS[1] - SW.weedEveryS[0]);
        a.weedDone = false; a.weedX = null;
      }
      return;
    }
    a.weedCd -= dt;
    if (a.weedCd <= 0) {
      if (busyCount('weedGo') >= shareLimit(SW.weedShare)) { a.weedCd = rand(2, 5); return; }
      const weeds = (PQ.state.S.weed || []);
      a.weedX = weeds.length ? weeds[Math.floor(Math.random() * weeds.length)].x * env.w : a.x;
      a.weedGo = rand(SW.weedHoldS[0], SW.weedHoldS[1] - SW.weedHoldS[0]);
    }
  }

  // Oberflächengänger schnappen an der Wasserlinie — kleine Kringel als Lebenszeichen.
  function updateSurfacePick(a, env, dt, busy) {
    if (!a.surfer || busy || a.rest > 0) return;
    a.surfT -= dt;
    if (a.surfT > 0) return;
    a.surfT = rand(SW.nibbleEveryS[0], SW.nibbleEveryS[1]);
    const top = (env.y0 || 0) + 22;
    a.ty = top;                                  // Maul zur Oberfläche
    if (Math.abs(a.y - top) < 26) {
      sim.sandFx.push({ x: a.x + (a.vx < 0 ? -8 : 8), y: top - 6, r: 2, t: 0, tmax: rand(0.6, 1.1), surf: true });
      spawnBubbles(a.x, top, 1, { spread: 5, rMin: 1, rVar: 1 });
      a.thrust = Math.max(a.thrust, 0.5);
    }
  }

  // Schreckreaktion: Klick aufs Wasser jagt die Fische in der Nähe davon.
  function startle(x, y, tank) {
    tank = tank || 0;
    for (const f of S.fish) {
      if (tankOf(f) !== tank) continue;
      const a = sim.anim.get(f.id);
      if (!a) continue;
      const dx = a.x - x, dy = a.y - y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d > SW.startleR) continue;
      const k = 1 - d / SW.startleR;
      a.vx += (dx / d) * 130 * k * (1.4 - a.bold * 0.6);
      a.vy += (dy / d) * 90 * k;
      a.panic = Math.max(a.panic, 1 + k);
      a.thrust = 1; a.rest = 0; a.cur = null;
    }
  }

  // Ruhiges Umherschwimmen im eigenen Tiefenband, mit gelegentlichen
  // Ausflügen, Richtungsimpulsen und sanfter Separation von Nachbarn.
  function wander(f, a, env, isBabyPred) {
    const { h, sandY, dt } = env;
    const y0 = env.y0 || 0, tank = env.tank || 0;

    if (a.cur) { // Neugier: Deko inspizieren statt zu wandern
      a.vx += clamp(a.cur.x - a.x, -55, 55) * 1.5 * dt;
      a.vy += clamp(a.cur.y - a.y, -40, 40) * 1.5 * dt;
      return;
    }
    if (a.rest > 0) { // Dösen: tief unten treiben, kaum Vortrieb
      a.ty = sandY - 26;
      a.vy += Math.sign(a.ty - a.y) * 16 * dt;
      a.vx *= (1 - 1.4 * dt);
      return;
    }
    // Geradeaus-Phase: ab und zu zieht ein Fisch eine ruhige, gerade Bahn —
    // vertikales Ziel wird gehalten, Richtungsimpulse pausieren.
    if (a.cruise > 0) {
      a.cruise -= dt;
      if (a.cruise <= 0) a.cruiseT = rand(1.2, 3.5);
    } else {
      a.cruiseT -= dt;
      if (a.cruiseT <= 0) { a.cruise = rand(6, 13); a.ty = a.y; }
    }
    const straight = a.cruise > 0;

    a.tt -= dt;
    if (!straight && (a.ty === null || a.tt <= 0)) {
      a.tt = rand(4, 8);
      const localSand = sandY - y0;
      const base = y0 + 30 + a.depth * (localSand - 80);
      a.ty = Math.random() < 0.3
        ? y0 + 30 + Math.random() * (localSand - 80)   // Ausflug durch den ganzen Tank
        : base + (Math.random() - 0.5) * h * 0.3;      // Drift ums eigene Tiefenband
      a.ty = clamp(a.ty, y0 + 30, sandY - 30);
    }
    a.vy += Math.sign(a.ty - a.y) * (straight ? 10 : 24) * dt;
    a.vy = clamp(a.vy, -26, 26);
    if (straight || Math.abs(a.ty - a.y) < 8) a.vy *= (1 - (straight ? 4.5 : 3) * dt);

    if (a.tw <= 0) {
      a.tw = straight ? rand(3, 6) : rand(2, 5);
      a.vx += (Math.random() - 0.5) * (straight ? 12 : 30);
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
    if (pellet.p.y < 60) spawnBubbles(a.x, a.y - 6, 3, { spread: 8, rMin: 1, rVar: 1, vyMin: 46 }); // Schnappen an der Oberfläche
    E.emit('sfx', 'bubble');
    if (f.g < 1) f.g = Math.min(1, f.g + EC.pelletGrowth);
    // Futter heilt Bisswunden deutlich schneller als die passive Regeneration
    if (f.hp !== undefined && f.hp < 1) f.hp = Math.min(1, f.hp + EC.pelletHeal);
  }

  // Größe berechnen und den Fisch im Tank halten
  // (oben bleibt Platz für die Wasseroberfläche)
  // dive > 0: Fisch jagt am Boden (Garnelenbaby) — darf dann bis an den Sand,
  // sonst hält ihn der Sprite-Rahmen etwas darüber. Danach gleitet er sanft
  // zurück statt zu springen.
  function keepInsideTank(f, a, sp, env, dive) {
    const x0 = env.x0 || 0, y0 = env.y0 || 0;
    const scale = 4.6 * sp.size * (0.55 + 0.45 * f.g);
    const fw = D().SPR_W * scale, fh = D().SPR_H * scale;
    if (a.x < x0 + fw / 2 + 6) { a.x = x0 + fw / 2 + 6; a.vx = Math.abs(a.vx); }
    if (a.x > x0 + env.w - fw / 2 - 6) { a.x = x0 + env.w - fw / 2 - 6; a.vx = -Math.abs(a.vx); }
    const sd = (D().SHAPE_DEF && D().SHAPE_DEF[sp.shape]) || { rx: 6, ry: 4 };
    const floor = env.sandY - fh / 2 - 4;
    const deep = env.sandY - sd.ry * scale - 2;
    a.y = Math.max(a.y, y0 + fh / 2 + 18);
    if (dive) a.y = Math.min(a.y, deep);
    else if (a.y > floor) { a.y += (floor - a.y) * Math.min(1, 3 * (env.dt || 0.016)); a.vy = Math.min(a.vy, 0); }
    a.fh = fh; // gerenderte Höhe merken (u. a. für den Abstand zum Sand)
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
    const rival = adultPred ? findRival(f, a, tank, dt) : null;
    const prey = rival || (adultPred ? findPrey(f, a, tank, dt) : null);
    // Garnelen: nur im Aquarium, nicht für Höhlenbewohner. Normale Fische jagen
    // Babys; ausgewachsene Raubfische schnappen sich Garnelen jeder Größe.
    const shrimpT = (!pellet && !prey && tank === 0 && !sp.cave) ? huntShrimp(a, dt, adultPred) : null;
    if (pellet || prey) a.shId = null; // Futter lenkt ab
    const busy = !!(pellet || prey || shrimpT);

    a.panic = Math.max(0, a.panic - dt * 0.8);
    avoidPredators(f, a, sp, tank, dt);
    updateRest(a, dt, busy);
    updateCuriosity(a, dt, busy);
    updateNibble(a, env, dt, busy);
    updateSurfacePick(a, env, dt, busy);
    updateSandProbe(a, env, dt, busy);
    updateWeedVisit(a, env, dt, busy);

    if (sp.cave && sim.holes.length) {
      moveCaveFish(f, a, pellet, env.y0 || 0, dt);
    } else if (prey) {
      chasePrey(f, a, prey, sp, dt);
    } else if (pellet) { // Fressrausch: schnell hin, dabei Gedrängel
      a.vx += Math.sign(pellet.p.x + 2 - a.x) * 120 * dt;
      a.vy += Math.sign(pellet.p.y + 2 - a.y) * 90 * dt;
      a.vy = clamp(a.vy, -40, 40);
      a.vy += (Math.random() - 0.5) * 34 * dt;
      a.rest = 0;
    } else if (shrimpT) {
      chaseShrimp(f, a, shrimpT, sp, dt, adultPred);
    } else {
      wander(f, a, env, !!sp.pred && !adultPred);
    }

    // Burst-and-Glide: kurzer Schub, dann Gleiten (Vortrieb aus a.thrust)
    a.burstT -= dt;
    if (a.burstT <= 0) {
      const hot = busy || a.panic > 0;
      a.burstT = hot ? rand(0.22, 0.5) : rand(SW.burstMinS, SW.burstMaxS) * (a.rest > 0 ? 2.2 : 1);
      const power = (hot ? 1 : rand(0.7, 1)) * (a.rest > 0 ? 0.3 : 1);
      a.thrust = Math.min(1, Math.max(a.thrust, power));
      a.vx += Math.sign(a.vx || (Math.random() - 0.5)) * 34 * power;
    }
    a.thrust = Math.max(0, a.thrust - dt * SW.thrustDecay);
    a.vx *= (1 - SW.drag * dt);
    a.vy *= (1 - SW.drag * dt);

    a.turn = clamp((a.vx - a.pvx) / 26, -1, 1); // fürs Bankieren im Renderer
    a.pvx = a.vx;

    a.vx = clamp(a.vx, -84, 84);
    const speed = a.tempo * (0.85 + 0.4 * a.thrust) * (a.rest > 0 ? 0.5 : 1) * (1 + 0.35 * a.panic);
    a.x += a.vx * speed * dt;
    a.y += a.vy * speed * dt;
    a.y += Math.sin(tsec * a.wfreq + a.ph) * 7 * a.wobble * dt;

    eatPelletIfClose(f, a, pellet, sp);
    const { fw, fh } = keepInsideTank(f, a, sp, env, shrimpT ? dt : 0);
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
  const weedAt = (x, y) => sim.weedRects.find((r) => inRect(r, x, y)) || null;
  const tankDecoAt = (x, y) => sim.tankDecoRects.find((r) => inRect(r, x, y)) || null;

  return { sim, ensureAnim, updateFish, updatePellets, updateBubbles, updateBlood, updateFx, updateSandFx, startle, spawnBubbles, spawnBlood, fishAt, plantAt, decoAt, weedAt, tankDecoAt };
})();
