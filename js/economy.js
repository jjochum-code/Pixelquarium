// Pixelquarium — Ökonomie & Spielregeln
// Reine Logik, kein DOM: kommuniziert über Events ('toast', 'sfx', 'hud', …).
// Neue Regeln (z.B. Quests, Achievements) als eigenes Modul anlegen und an
// dieselben Events hängen.
window.PQ = window.PQ || {};

PQ.economy = (function () {
  const C = PQ.config, EC = C.ECON, E = PQ.events;
  const S = PQ.state.S;
  const D = () => window.PQ_DATA;
  const t = (k) => PQ.i18n.t(k);

  // ---- Items (Itemshop) ----
  const hasItem = (id) => S.items && S.items.indexOf(id) >= 0;
  const itemMult = (key) => C.ITEMS.reduce((m, it) => (hasItem(it.id) && it.effect && it.effect[key] ? m * it.effect[key] : m), 1);
  const itemAdd = (key) => C.ITEMS.reduce((s, it) => (hasItem(it.id) && it.effect && it.effect[key] ? s + it.effect[key] : s), 0);
  const tankCap = () => C.TANK_CAP + itemAdd('capacity');
  function buyItem(id) {
    const it = C.ITEMS.find((x) => x.id === id);
    if (!it || hasItem(id)) return;
    if (S.coins < it.price) { E.emit('toast', t('notEnough')); E.emit('sfx', 'deny'); return; }
    S.coins -= it.price;
    S.items.push(id);
    if (it.type === 'deco') placeDeco(id); // Deko direkt an Standardposition
    PQ.state.save();
    E.emit('hud');
    E.emit('sfx', 'coin');
  }
  // Hintergrund-Motiv aktivieren (nur eines gleichzeitig; erneut = ausschalten)
  function setBg(id) {
    if (id && !hasItem(id)) return;
    S.bg = S.bg === id ? null : id;
    PQ.state.save();
  }

  // Deko in den Tank stellen: Standardposition, aber ausgewichen, falls dort
  // schon ein anderes Stück steht (sonst verschwindet Kleines hinter Großem)
  function placeDeco(id) {
    const it = C.ITEMS.find((x) => x.id === id);
    if (!it || it.type !== 'deco' || !hasItem(id)) return;
    S.decoPos[id] = { x: freeDecoX(id, it.defaultPos.x), y: it.defaultPos.y };
    PQ.state.save();
  }
  // Nächste freie x-Position (0..1): probiert die Wunschstelle und weicht dann
  // in wachsenden Schritten aus, gemessen an den Trefferflächen des Renderers
  function freeDecoX(id, wish) {
    const cvW = PQ.renderer && PQ.renderer.canvas ? PQ.renderer.canvas.width : 900;
    const rects = PQ.fishsim.sim.decoRects.filter((r) => r.id !== id).slice();
    // Der Lochstein ist keine Deko, steht aber fest bei 0.78 · Breite — als
    // Sperrzone mitrechnen, sonst überdeckt Deko seine Höhlen-Eingänge
    rects.push({ id: 'rock', x: cvW * 0.78 - 90, w: 180 });
    if (!rects.length) return wish;
    const own = rects.reduce((m, r) => Math.max(m, r.w), 160) / cvW; // eigene Breite grob schätzen
    const free = (x) => rects.every((r) => {
      const c = (r.x + r.w / 2) / cvW;
      return Math.abs(c - x) > (r.w / cvW + own) * 0.45;
    });
    for (let step = 0; step <= 10; step++) {
      for (const dir of [1, -1]) {
        const x = Math.max(0.08, Math.min(0.92, wish + dir * step * 0.09));
        if (free(x)) return x;
      }
    }
    return wish;
  }
  // Deko aus dem Tank nehmen (Item bleibt gekauft, im Shop wieder platzierbar)
  function removeDeco(id) {
    S.decoPos[id] = null;
    PQ.state.save();
    E.emit('toast', t('decoRemoved'));
    E.emit('sfx', 'blip');
  }

  // ---- Kennzahlen ----
  // Shiny zeigt sich (optisch UND wirtschaftlich) erst, wenn der Fisch ausgewachsen
  // ist — und Raubfische können nie Shiny sein (gilt auch für alte Spielstände)
  const shinyOn = (f) => !!f.sh && f.g >= 1 && !D().SPECIES_BY_ID[f.sp].pred;
  // Prachtvoll: fancy-Arten (Siam. Kampffisch), die im Raubfischbecken groß geworden sind
  const fancyOn = (f) => !!D().SPECIES_BY_ID[f.sp].fancy && f.g >= C.PRED_TANKS.fancyG;
  const fishInc = (f) => D().SPECIES_BY_ID[f.sp].inc * (0.15 + 0.85 * f.g) * (shinyOn(f) ? EC.shinyIncMult : 1) * (fancyOn(f) ? C.PRED_TANKS.fancyIncMult : 1) * EC.incomeScale;
  const sellValue = (f) => Math.round(D().SPECIES_BY_ID[f.sp].sell * (0.25 + 0.75 * f.g) * EC.sellScale) * (shinyOn(f) ? EC.shinySellMult : 1);
  const totalInc = () => S.fish.reduce((s, f) => s + fishInc(f), 0) * itemMult('incomeMult');
  const feedCost = () => Math.max(EC.feedBase, EC.feedPerFish * S.fish.length);
  // Fische im Haupt-Aquarium (Spezialbecken-Bewohner zählen nicht mit)
  const mainCount = () => S.fish.filter((f) => !(f.tank > 0)).length;

  // Anzeigename: Art bleibt "???" bis der Fisch ausgewachsen ist
  const dispName = (f) => f.nm || (f.g >= 1
    ? (PQ.i18n.lang() === 'de' ? D().SPECIES_BY_ID[f.sp].de : D().SPECIES_BY_ID[f.sp].en)
    : '???');

  // Optische Schadensstufe (Bissspuren am Sprite): 0 = heil, 1, 2
  const dmgLevel = (f) => {
    const hp = f.hp === undefined ? 1 : f.hp;
    return hp >= 0.99 ? 0 : hp >= 0.5 ? 1 : 2;
  };

  // ---- Packs ----
  function rollRarity(odds) {
    let r = Math.random(), acc = 0;
    for (const k of Object.keys(odds)) { acc += odds[k]; if (r < acc) return k; }
    return 'common';
  }
  function makeFish(pack) {
    const rar = rollRarity(pack.odds);
    const pool = D().SPECIES.filter((s) => s.rarity === rar);
    // Raubfisch-Arten sind beim Ziehen stark untergewichtet (PRED.spawnWeight)
    const wts = pool.map((s) => (s.pred ? C.PRED.spawnWeight : 1));
    let rw = Math.random() * wts.reduce((a, b) => a + b, 0);
    let sp = pool[pool.length - 1];
    for (let i = 0; i < pool.length; i++) { rw -= wts[i]; if (rw <= 0) { sp = pool[i]; break; } }
    // Shinys können keine Raubfische sein
    return { id: PQ.state.nextId(), sp: sp.id, sh: !sp.pred && Math.random() < pack.shinyC, nm: '', g: 0, lb: 0, hp: 1, tank: 0, hu: 0 };
  }
  // Wahrscheinlichkeit, dass ein Pack mindestens einen Raubfisch enthält
  // (ehrlich aus den Odds und dem Raubfisch-Anteil je Rarität berechnet)
  function packPredRisk(pack) {
    const byRar = {};
    for (const s of D().SPECIES) {
      if (!byRar[s.rarity]) byRar[s.rarity] = { n: 0, p: 0 };
      const wt = s.pred ? C.PRED.spawnWeight : 1;
      byRar[s.rarity].n += wt;
      if (s.pred) byRar[s.rarity].p += wt;
    }
    let slot = 0;
    for (const k of Object.keys(pack.odds)) {
      if (byRar[k]) slot += pack.odds[k] * (byRar[k].p / byRar[k].n);
    }
    return 1 - Math.pow(1 - slot, EC.packSize);
  }
  function grantPack(pack, free) {
    const newFish = [];
    for (let i = 0; i < EC.packSize; i++) newFish.push(makeFish(pack));
    if (!free) S.coins -= pack.price;
    S.fish = S.fish.concat(newFish);
    PQ.state.save();
    E.emit('hud');
    E.emit('reveal', newFish);
    E.emit('sfx', 'reveal');
  }
  function buyPack(pack) {
    if (mainCount() + EC.packSize > tankCap()) { E.emit('toast', t('tankFull')); E.emit('sfx', 'deny'); return; }
    if (S.coins < pack.price) { E.emit('toast', t('notEnough')); E.emit('sfx', 'deny'); return; }
    grantPack(pack, false);
  }

  // ---- Aktionen ----
  function sellFish(id) {
    const f = S.fish.find((x) => x.id === id);
    if (!f) return false;
    const v = sellValue(f);
    S.coins += v;
    S.fish = S.fish.filter((x) => x.id !== id);
    E.emit('fish-removed', id);
    PQ.state.save();
    E.emit('hud');
    E.emit('toast', t('sold') + PQ.i18n.fmt(v));
    E.emit('sfx', 'coin');
    return true;
  }
  function feedAll() {
    if (!S.fish.length) return;
    const cost = feedCost();
    if (S.coins < cost) { E.emit('toast', t('notEnough')); E.emit('sfx', 'deny'); return; }
    S.coins -= cost;
    S.boostUntil = Date.now() + EC.boostMs;
    E.emit('feed');
    PQ.state.save();
    E.emit('hud');
    E.emit('toast', t('fed'));
    E.emit('sfx', 'feed');
  }
  // Klick auf Fisch: alle clickCooldownMs gibt es einen Münz-Bonus.
  function clickFish(f, hit) {
    const now = Date.now();
    if (now - (f.lb || 0) > EC.clickCooldownMs) {
      const bonus = Math.max(1, Math.round(fishInc(f) * EC.clickBonusMult));
      E.emit('fx', { x: hit.x + hit.w / 2, y: hit.y, txt: '+' + PQ.i18n.fmt(bonus), t: 1 });
      S.coins += bonus;
      f.lb = now;
      PQ.state.save();
      E.emit('hud');
      E.emit('sfx', 'coin');
    } else {
      E.emit('sfx', 'blip');
    }
  }

  // ---- Raubfischbecken: Fisch einem Tank zuweisen (0 = Haupttank, 1–N) ----
  function assignTank(id, tank) {
    const f = S.fish.find((x) => x.id === id);
    if (!f || (f.tank || 0) === tank) return false;
    // zurück ins Aquarium: Haupttank-Kapazität darf nicht überschritten werden
    if (tank === 0 && mainCount() >= tankCap()) {
      E.emit('toast', t('tankFull')); E.emit('sfx', 'deny'); return false;
    }
    if (tank > 0) {
      // maximal PRED_TANKS.maxFish Bewohner pro Spezialbecken
      if (S.fish.filter((o) => o.id !== f.id && (o.tank || 0) === tank).length >= C.PRED_TANKS.maxFish) {
        E.emit('toast', t('beckenFull')); E.emit('sfx', 'deny'); return false;
      }
      if (D().SPECIES_BY_ID[f.sp].pred) {
        // pro Becken höchstens EIN Raubfisch
        const occupied = S.fish.some((o) => o.id !== f.id && (o.tank || 0) === tank && D().SPECIES_BY_ID[o.sp].pred);
        if (occupied) { E.emit('toast', t('predOccupied')); E.emit('sfx', 'deny'); return false; }
      }
    }
    f.tank = tank;
    f.hu = 0;
    PQ.fishsim.sim.anim.delete(f.id); // im Zielbecken neu einschwimmen
    PQ.state.save();
    E.emit('hud');
    E.emit('sfx', 'blip');
    return true;
  }

  // ---- Raubfische ----
  function killFish(f, msgKey) {
    S.fish = S.fish.filter((x) => x.id !== f.id);
    E.emit('fish-removed', f.id);
    PQ.state.save();
    E.emit('hud');
    E.emit('toast', dispName(f) + t(msgKey || 'eaten'));
    E.emit('sfx', 'deny');
  }
  // Biss eines ausgewachsenen Raubfischs (Aufruf aus js/fishsim.js bei Kontakt)
  function biteFish(pred, victim) {
    victim.hp = (victim.hp === undefined ? 1 : victim.hp) - C.PRED.biteDmg;
    const va = PQ.fishsim.sim.anim.get(victim.id);
    if (va) E.emit('fx', { x: va.x, y: va.y - 10, txt: '✗', t: 0.9 });
    E.emit('sfx', 'deny');
    if (victim.hp <= 0) killFish(victim);
    else { PQ.state.save(); E.emit('hud'); }
  }

  // ---- Simulationsschritt (alle SIM_MS): Einkommen, Wachstum, Pflanzen ----
  function simStep() {
    const dt = C.SIM_MS / 1000;
    const boost = Date.now() < S.boostUntil ? EC.boostMult : 1;
    const PT = C.PRED_TANKS;
    // Nicht aktive Anwendung (Tab im Hintergrund): nur 10 % des Einkommens
    const activeFactor = document.hidden ? EC.inactiveRate : 1;
    S.coins += totalInc() * dt * activeFactor;
    S.plants = S.plants.map((g) => Math.min(1, g + dt / EC.plantRegrowS));
    for (const f of S.fish.slice()) {
      const sp = D().SPECIES_BY_ID[f.sp];
      const inPredTank = sp.pred && (f.tank || 0) > 0 && f.g >= 1;
      // Raubfischbecken: Hunger-Timer — fällig? Nächsten normalen Fisch im
      // selben Becken fressen. Hungert er zu lange, entwickelt er sich zurück
      // (f.rg) statt Schaden zu nehmen — bis zur ersten Stufe. Danach wächst
      // er mit normalem Futter wieder heran; Fische frisst er erst ab 100 %.
      if (inPredTank) {
        f.hu = (f.hu || 0) + dt;
        if (f.hu >= PT.mealS) {
          const victim = S.fish.find((o) => (o.tank || 0) === f.tank && !D().SPECIES_BY_ID[o.sp].pred);
          if (victim) {
            const va = PQ.fishsim.sim.anim.get(victim.id);
            if (va) PQ.fishsim.spawnBlood(va.x, va.y);
            killFish(victim);
            f.hu = 0;
            f.rg = false;
            f.g = Math.min(PT.maxG, f.g + PT.mealGrowth); // wächst über 100 % hinaus
          } else if (f.hu >= PT.mealS + PT.starveAfterS) {
            f.rg = true; // Rückentwicklung beginnt
          }
        }
      }
      if (f.rg) { // schrumpft bis zur ersten Stufe, dann normaler Neuaufbau
        f.g = Math.max(PT.regressToG, f.g - dt * PT.shrinkPerS);
        if (f.g <= PT.regressToG) { f.rg = false; f.hu = 0; }
        continue;
      }
      if (f.hp !== undefined && f.hp < 1) f.hp = Math.min(1, f.hp + dt * C.PRED.hpRegenPerS * itemMult('hpRegenMult'));
      if (f.g >= 1) { S.dex[f.sp] = true; continue; } // Art gilt als entdeckt
      f.g = Math.min(1, f.g + (dt / (D().SPECIES_BY_ID[f.sp].grow * EC.growScale)) * boost);
    }
    E.emit('hud');
  }

  return { setBg, fishInc, sellValue, totalInc, feedCost, mainCount, shinyOn, fancyOn, dispName, dmgLevel, rollRarity, grantPack, buyPack, packPredRisk, sellFish, feedAll, clickFish, biteFish, killFish, simStep, hasItem, buyItem, tankCap, itemMult, placeDeco, removeDeco, assignTank };
})();
