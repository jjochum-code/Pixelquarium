// Pixelquarium — Fisch-Verhalten & Tank-Simulation (kein Zeichnen!)
// Bewegung, Pellets, Blasen, Text-Effekte. Der Renderer (js/renderer.js)
// liest sim.* und zeichnet. Neue Verhaltensweisen hier ergänzen.
window.PQ = window.PQ || {};

PQ.fishsim = (function () {
  const E = PQ.events, EC = PQ.config.ECON, PC = PQ.config.PRED;
  const S = PQ.state.S;
  const D = () => window.PQ_DATA;

  const sim = {
    anim: new Map(),   // fishId -> Bewegungs-/Persönlichkeitszustand
    bubbles: [],
    pellets: [],
    blood: [],         // Blutwolken-Partikel nach einem Biss
    fx: [],            // schwebende Texte ({x,y,txt,t,spark?})
    rects: [],         // Trefferflächen der Fische (letzter Frame)
    plantRects: [],    // Trefferflächen der Pflanzen (vom Renderer gefüllt)
    decoRects: [],     // Trefferflächen der Deko-Items (vom Renderer gefüllt)
    holes: [],         // Loch-Positionen im Lochstein (vom Renderer gefüllt)
  };

  E.on('fish-removed', (id) => sim.anim.delete(id));
  E.on('anim-reset', () => sim.anim.clear());
  E.on('fx', (fx) => sim.fx.push(fx));
  E.on('feed', () => {
    const w = PQ.renderer ? PQ.renderer.width() : 800;
    for (let i = 0; i < EC.feedPellets; i++) {
      sim.pellets.push({ x: 40 + Math.random() * (w - 80), y: -10 - Math.random() * 60, vy: 22 + Math.random() * 18 });
    }
  });

  function spawnBubbles(x, y, n, opts) {
    const o = opts || {};
    for (let i = 0; i < n; i++) {
      sim.bubbles.push({
        x: x + (Math.random() - 0.5) * (o.spread !== undefined ? o.spread : 14),
        y,
        r: (o.rMin !== undefined ? o.rMin : 1.5) + Math.random() * (o.rVar !== undefined ? o.rVar : 2.5),
        vy: (o.vyMin !== undefined ? o.vyMin : 28) + Math.random() * (o.vyVar !== undefined ? o.vyVar : 20),
      });
    }
  }

  // Blutwolke bei einem Biss — macht Angriffe im Tank deutlich sichtbar
  function spawnBlood(x, y) {
    for (let i = 0; i < 22; i++) {
      const ang = Math.random() * 6.28, sp0 = 4 + Math.random() * 22;
      sim.blood.push({
        x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * sp0, vy: Math.sin(ang) * sp0 - 4,
        r: 1.5 + Math.random() * 2.5, t: 0, tmax: 1.8 + Math.random() * 1.4,
      });
    }
  }
  function updateBlood(env) {
    for (const b of sim.blood) {
      b.t += env.dt;
      b.x += b.vx * env.dt;
      b.y += b.vy * env.dt;
      b.vx *= (1 - 1.6 * env.dt);                          // diffundiert im Wasser
      b.vy = b.vy * (1 - 1.6 * env.dt) - 2 * env.dt;       // treibt langsam auf
      b.r += 2.2 * env.dt;                                 // Wolke breitet sich aus
    }
    sim.blood = sim.blood.filter((b) => b.t < b.tmax);
  }

  // Persönlichkeit pro Fisch: bevorzugte Tiefe, Tempo, Wackeln
  function ensureAnim(f, w, h) {
    if (!sim.anim.has(f.id)) {
      sim.anim.set(f.id, {
        x: 60 + Math.random() * Math.max(60, w - 120), y: 60 + Math.random() * Math.max(60, h - 160),
        vx: (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 20), vy: 0,
        ph: Math.random() * 6.28, tw: 0,
        depth: 0.15 + Math.random() * 0.7,   // bevorzugtes Tiefenband (0=oben, 1=unten)
        tempo: 0.6 + Math.random() * 0.9,    // individueller Geschwindigkeitsfaktor
        wobble: 0.6 + Math.random() * 1.6,   // Stärke des vertikalen Schwingens
        wfreq: 0.7 + Math.random() * 1.4,    // Frequenz des Schwingens
        ty: null, tt: 0,                     // vertikales Ziel + Timer
      });
    }
    return sim.anim.get(f.id);
  }

  // Ein Simulationsschritt für einen Fisch. env = {w, h, sandY, dt, tsec}
  // Liefert {a, fw, fh} für den Renderer (Position + gerenderte Größe).
  function updateFish(f, env) {
    const { w, h, sandY, dt, tsec } = env;
    const sp = D().SPECIES_BY_ID[f.sp];
    const a = ensureAnim(f, w, h);
    const isPred = !!sp.pred;
    const adultPred = isPred && f.g >= 1;
    const isCave = !!sp.cave;

    // Wandern / nächstes Pellet jagen (ausgewachsene Raubfische ignorieren Futter)
    a.tw -= dt;
    let pel = null, pd = Infinity;
    if (!adultPred) {
      for (const p of sim.pellets) {
        const dd = (p.x - a.x) * (p.x - a.x) + (p.y - a.y) * (p.y - a.y);
        if (dd < pd) { pd = dd; pel = p; }
      }
    }

    // Raubfisch-Jagd: bei Hunger den nächsten Fisch verfolgen (auch andere
    // Raubfische!) und bei Kontakt beißen (Schaden/Tod regelt js/economy.js)
    let prey = null;
    if (adultPred) {
      if (a.hg === undefined) a.hg = PC.hungerMinS * (0.3 + Math.random());
      a.hg -= dt;
      if (a.hg <= 0) {
        let bd = Infinity;
        for (const o of S.fish) {
          if (o.id === f.id) continue;
          const oa = sim.anim.get(o.id);
          if (!oa) continue;
          // Höhlenbewohner sind im Loch sicher vor Raubfischen
          if (D().SPECIES_BY_ID[o.sp].cave && oa.inHole) continue;
          const dd = (oa.x - a.x) * (oa.x - a.x) + (oa.y - a.y) * (oa.y - a.y);
          if (dd < bd) { bd = dd; prey = { f: o, a: oa, d: Math.sqrt(dd) }; }
        }
      }
    }

    if (isCave && sim.holes.length) {
      // Höhlenbewohner: klebt an "seinem" Loch, lugt heraus, macht nur kurze
      // Ausflüge — und holt Futter nur in Lochnähe
      const hole = sim.holes[(parseInt(f.id.slice(1), 10) || 0) % sim.holes.length];
      a.out = (a.out === undefined ? 0 : a.out) - dt;
      let tx = hole.x, ty2 = hole.y;
      if (a.out > 0 && a.outT) {
        tx = a.outT.x; ty2 = a.outT.y;
      } else if (a.out < -3 && Math.random() < 0.01) {
        a.out = 1.5 + Math.random() * 2;
        a.outT = { x: hole.x + (Math.random() - 0.5) * 130, y: Math.max(30, hole.y - Math.random() * 90) };
      }
      if (pel && (pel.x - hole.x) * (pel.x - hole.x) + (pel.y - hole.y) * (pel.y - hole.y) < 160 * 160) { tx = pel.x + 2; ty2 = pel.y + 2; }
      a.vx += Math.sign(tx - a.x) * 100 * dt;
      a.vy += Math.sign(ty2 - a.y) * 80 * dt;
      a.vy = Math.max(-40, Math.min(40, a.vy));
      if (Math.abs(tx - a.x) < 10) a.vx *= (1 - 4 * dt);
      if (Math.abs(ty2 - a.y) < 10) a.vy *= (1 - 4 * dt);
      a.inHole = (a.x - hole.x) * (a.x - hole.x) + (a.y - hole.y) * (a.y - hole.y) < 28 * 28;
    } else if (prey) {
      a.vx += Math.sign(prey.a.x - a.x) * 150 * dt;
      a.vy += Math.sign(prey.a.y - a.y) * 110 * dt;
      a.vy = Math.max(-46, Math.min(46, a.vy));
      if (prey.d < 12 + 8 * sp.size) {
        PQ.economy.biteFish(f, prey.f);
        spawnBlood(prey.a.x, prey.a.y);
        a.hg = PC.hungerMinS + Math.random() * PC.hungerVarS;
      }
    } else if (pel) {
      a.vx += Math.sign(pel.x + 2 - a.x) * 120 * dt;
      a.vy += Math.sign(pel.y + 2 - a.y) * 90 * dt;
      a.vy = Math.max(-40, Math.min(40, a.vy));
    } else {
      // Vertikales Wandern: Zieltiefe wählen, hintreiben, gelegentlich Ausflüge
      a.tt -= dt;
      if (a.ty === null || a.tt <= 0) {
        a.tt = 3 + Math.random() * 6;
        const base = 30 + a.depth * (sandY - 80);
        a.ty = Math.random() < 0.3
          ? 30 + Math.random() * (sandY - 80)          // gelegentlicher Ausflug durch den ganzen Tank
          : base + (Math.random() - 0.5) * h * 0.3;    // Drift ums eigene Tiefenband
        a.ty = Math.max(30, Math.min(sandY - 30, a.ty));
      }
      a.vy += Math.sign(a.ty - a.y) * 24 * dt;
      a.vy = Math.max(-26, Math.min(26, a.vy));
      if (Math.abs(a.ty - a.y) < 8) a.vy *= (1 - 3 * dt);
      if (a.tw <= 0) {
        a.tw = 1.5 + Math.random() * 4;
        a.vx += (Math.random() - 0.5) * 34;
        // Frühwarnzeichen: junge Raubfische stoßen gelegentlich nach anderen Fischen
        if (isPred && !adultPred && Math.random() < PC.babyLungeChance) {
          let bd = Infinity, tgt = null;
          for (const o of S.fish) {
            if (o.id === f.id) continue;
            const oa = sim.anim.get(o.id);
            if (!oa) continue;
            const dd = (oa.x - a.x) * (oa.x - a.x) + (oa.y - a.y) * (oa.y - a.y);
            if (dd < bd) { bd = dd; tgt = oa; }
          }
          if (tgt) { a.vx += Math.sign(tgt.x - a.x) * 110; a.vy += Math.sign(tgt.y - a.y) * 40; }
        }
      }
      // sanfte Separation: von nahen Fischen wegdrücken
      for (const o of sim.rects) {
        if (o.id === f.id) continue;
        const ox = o.x + o.w / 2 - a.x, oy = o.y + o.h / 2 - a.y;
        const dist2 = ox * ox + oy * oy;
        if (dist2 < 3600 && dist2 > 1) {
          const push = 42 / Math.sqrt(dist2);
          a.vx -= ox * push * dt;
          a.vy -= oy * push * dt;
        }
      }
    }
    a.vx = Math.max(-70, Math.min(70, a.vx));
    a.x += a.vx * a.tempo * dt;
    a.y += a.vy * a.tempo * dt;
    a.y += Math.sin(tsec * a.wfreq + a.ph) * 7 * a.wobble * dt;

    // Fressen: Maul erreicht Pellet -> Pellet weg, Herzchen, Mini-Wachstum + Heilung
    if (pel && Math.sqrt(pd) < 10 + 8 * sp.size) {
      sim.pellets = sim.pellets.filter((p) => p !== pel);
      sim.fx.push({ x: a.x, y: a.y - 14, txt: '♥', t: 0.8 });
      spawnBubbles(a.x, a.y, 2, { spread: 10, rMin: 1, rVar: 1.5, vyMin: 30 });
      E.emit('sfx', 'bubble');
      if (f.g < 1) f.g = Math.min(1, f.g + EC.pelletGrowth);
      // Futter heilt Bisswunden deutlich schneller als die passive Regeneration
      if (f.hp !== undefined && f.hp < 1) f.hp = Math.min(1, f.hp + EC.pelletHeal);
    }

    // Größe & Randbegrenzung (oben bleibt Platz für die Wasseroberfläche)
    const scale = 4.6 * sp.size * (0.55 + 0.45 * f.g);
    const fw = D().SPR_W * scale, fh = D().SPR_H * scale;
    if (a.x < fw / 2 + 6) { a.x = fw / 2 + 6; a.vx = Math.abs(a.vx); }
    if (a.x > w - fw / 2 - 6) { a.x = w - fw / 2 - 6; a.vx = -Math.abs(a.vx); }
    a.y = Math.max(fh / 2 + 18, Math.min(sandY - fh / 2 - 4, a.y));

    return { a, fw, fh };
  }

  function updatePellets(env) {
    const { sandY, dt } = env;
    for (const p of sim.pellets) {
      if (p.y < sandY - 5) { p.y += p.vy * dt; p.x += Math.sin(p.y / 9) * 0.4; }
      else { p.y = sandY - 5; p.rest = (p.rest || 0) + dt; }
    }
    sim.pellets = sim.pellets.filter((p) => (p.rest || 0) < 25);
  }

  function updateBubbles(env) {
    const { w, sandY, dt } = env;
    if (Math.random() < 0.008) sim.bubbles.push({ x: Math.random() * w, y: sandY, r: 1.5 + Math.random() * 3, vy: 34 + Math.random() * 30 });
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

  // Treffer-Erkennung für Klicks
  function fishAt(x, y) {
    let hit = null;
    for (const r of sim.rects) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) hit = r;
    }
    return hit;
  }
  function plantAt(x, y) {
    return sim.plantRects.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) || null;
  }
  function decoAt(x, y) {
    return sim.decoRects.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) || null;
  }

  return { sim, ensureAnim, updateFish, updatePellets, updateBubbles, updateBlood, updateFx, spawnBubbles, spawnBlood, fishAt, plantAt, decoAt };
})();
