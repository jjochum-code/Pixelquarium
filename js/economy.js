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
    if (it.requires && !hasItem(it.requires)) return; // Vorstufe fehlt
    if (S.coins < it.price) { E.emit('toast', t('notEnough')); E.emit('sfx', 'deny'); return; }
    S.coins -= it.price;
    S.items.push(id);
    if (it.defaultPos) placeDeco(id); // platzierbares Item direkt an Standardposition
    // Was ins Aquarium gestellt wird, kann Garnelen-Eier einschleppen (js/shrimp.js)
    if (it.defaultPos || it.live) E.emit('item-bought', { id, tank: 0, x: S.decoPos[id] ? S.decoPos[id].x : undefined });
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
    if (!it || !it.defaultPos || !hasItem(id)) return;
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

  // ---- Wasserlinsen ----
  // Cluster im Save: { x: 0..1 relativ zur Beckenbreite, ph: Driftphase,
  // sd: Seed für die Blattanordnung, b: true = Start-Cluster (bleibt immer).
  const WD = C.WEED;
  function makeWeed(base) {
    return { x: Math.random(), ph: Math.round(Math.random() * 628) / 100, sd: Math.floor(Math.random() * 1e6), b: !!base };
  }
  // Start-Cluster nachziehen (auch nach dem Abfischen bleiben sie erhalten)
  function ensureWeed() {
    if (!Array.isArray(S.weed)) S.weed = [];
    let base = S.weed.filter((cl) => cl.b).length;
    while (base < WD.baseCount) { S.weed.push(makeWeed(true)); base++; }
  }
  // Vermehrung: alle spreadS Sekunden ein neuer Cluster, mit mehr Bewuchs schneller
  function growWeed(dt) {
    ensureWeed();
    if (S.weed.length >= WD.max) return 0;
    S.weedT = (S.weedT || 0) + dt;
    const iv = Math.max(WD.spreadMinS, WD.spreadS - S.weed.length * WD.spreadPerCluster);
    let added = 0;
    while (S.weedT >= iv && S.weed.length < WD.max) {
      S.weedT -= iv;
      S.weed.push(makeWeed(false));
      added++;
    }
    if (S.weed.length >= WD.max) S.weedT = 0;
    return added;
  }
  // Füllgrad der Oberfläche mit Wasserlinsen (0..1): Basis-Cluster zählen nicht mit,
  // voll ist es bei WEED.max Clustern
  function weedFill() {
    if (!Array.isArray(S.weed)) return 0;
    const extra = Math.max(0, S.weed.length - WD.baseCount);
    const span = Math.max(1, WD.max - WD.baseCount);
    return Math.max(0, Math.min(1, extra / span));
  }
  // Cluster abfischen (Start-Cluster lassen sich nicht entfernen)
  function removeWeed(idx) {
    const cl = S.weed && S.weed[idx];
    if (!cl) return false;
    if (cl.b) { E.emit('toast', t('weedBase')); E.emit('sfx', 'blip'); return false; }
    S.weed.splice(idx, 1);
    PQ.state.save();
    E.emit('toast', t('weedRemoved'));
    E.emit('sfx', 'blip');
    return true;
  }

  // ---- Laune ----
  // Ein Wert 0..1 pro Fisch aus drei Einflüssen: Fütterungsrhythmus (mindestens
  // einmal pro Stunde = rundum glücklich, mehr als MOOD.overfeedFrom = Überfütterung),
  // zugewachsenes Becken und Verletzungen durch Raubfische. Die Umgebungswerte
  // ändern sich langsam, darum werden sie eine Sekunde lang zwischengespeichert.
  const MO = C.MOOD;
  let moodEnvCache = null, moodEnvAt = 0;
  function moodEnv() {
    const now = Date.now();
    if (moodEnvCache && now - moodEnvAt < 1000) return moodEnvCache;
    const feeds = S.feeds || [];
    const inWindow = feeds.filter((ts) => ts >= now - MO.feedWindowMs).length;
    const last = feeds.length ? feeds[feeds.length - 1] : 0;
    const hrs = last ? (now - last) / MO.feedWindowMs : 99;
    const plants = S.plants && S.plants.length
      ? S.plants.reduce((s, g) => s + g, 0) / S.plants.length : 0;
    // Pflanzen und Wasserlinsen zählen gleich stark: Mittel aus beiden Füllgraden.
    // Erst ab MOOD.overgrownFrom (90 %) wird das Becken als zugewachsen gewertet.
    const cover = (plants + weedFill()) / 2;
    const overgrown = Math.max(0, Math.min(1, (cover - MO.overgrownFrom) / (1 - MO.overgrownFrom)));
    moodEnvCache = { feeds: inWindow, hrs, overgrown };
    moodEnvAt = now;
    return moodEnvCache;
  }
  // Bewuchsgrad des Haupt-Aquariums (0..1): Pflanzen und Wasserlinsen zusammen.
  // Der Renderer färbt das Wasser damit grünlicher.
  function overgrownLevel() { return moodEnv().overgrown; }
  // Laune eines Fisches: { v: 0..1, reason: stärkster Grund für Abzüge }
  function moodOf(f) {
    const env = moodEnv();
    const drops = [];
    if (env.hrs > 1) { // seit über einer Stunde kein Futter
      drops.push({ k: 'hungry', v: Math.min(1, (env.hrs - 1) / Math.max(0.5, MO.starveFullAfterH - 1)) * MO.starveDrop });
    }
    if (env.feeds > MO.overfeedFrom) { // überfüttert
      drops.push({ k: 'overfed', v: Math.min(1, (env.feeds - MO.overfeedFrom) * MO.overfeedPer) });
    }
    if (!(f.tank > 0) && env.overgrown > 0) { // zugewachsenes Aquarium
      drops.push({ k: 'overgrown', v: env.overgrown * MO.overgrownDrop });
    }
    const hp = f.hp === undefined ? 1 : f.hp;
    if (hp < 1) drops.push({ k: 'hurt', v: (1 - hp) * MO.injuryDrop }); // je schlimmer verletzt, desto unglücklicher
    let v = 1;
    for (const d of drops) v -= d.v;
    drops.sort((a, b) => b.v - a.v);
    return { v: Math.max(0, Math.min(1, v)), reason: drops.length ? drops[0].k : null };
  }
  // Einkommensfaktor: glückliche Fische bringen mehr, unglückliche weniger
  const moodMult = (f) => MO.incMin + (MO.incMax - MO.incMin) * moodOf(f).v;
  // Durchschnittslaune (für die Anzeige im HUD)
  const avgMood = () => S.fish.length ? S.fish.reduce((s, f) => s + moodOf(f).v, 0) / S.fish.length : 1;

  // ---- Kennzahlen ----
  // Shiny zeigt sich (optisch UND wirtschaftlich) erst, wenn der Fisch ausgewachsen ist.
  // Raubfische können ebenfalls shiny sein, nur deutlich seltener (EC.predShinyMult).
  const shinyOn = (f) => !!f.sh && f.g >= 1;
  // Prachtvoll: fancy-Arten (Siam. Kampffisch), die im Raubfischbecken groß geworden sind
  const fancyOn = (f) => !!D().SPECIES_BY_ID[f.sp].fancy && f.g >= C.PRED_TANKS.fancyG;
  const fishInc = (f) => D().SPECIES_BY_ID[f.sp].inc * (0.15 + 0.85 * f.g) * (shinyOn(f) ? EC.shinyIncMult : 1) * (fancyOn(f) ? C.PRED_TANKS.fancyIncMult : 1) * moodMult(f) * EC.incomeScale;
  const sellValue = (f) => Math.round(D().SPECIES_BY_ID[f.sp].sell * (0.25 + 0.75 * f.g) * EC.sellScale) * (shinyOn(f) ? EC.shinySellMult : 1);
  // Garnelen (js/shrimp.js) verdienen ausgewachsen im Aquarium mit
  const totalInc = () => (S.fish.reduce((s, f) => s + fishInc(f), 0) + (PQ.shrimp ? PQ.shrimp.totalInc() : 0) + (PQ.snails ? PQ.snails.totalInc() : 0)) * itemMult('incomeMult');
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
    // Raubfische können shiny sein, aber nur mit einem Bruchteil der Chance
    const shinyC = pack.shinyC * (sp.pred ? EC.predShinyMult : 1);
    return { id: PQ.state.nextId(), sp: sp.id, sh: Math.random() < shinyC, nm: '', g: 0, lb: 0, hp: 1, tank: 0, hu: 0 };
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
    if (!S.fish.length && !(S.shrimp && S.shrimp.length)) return;
    const cost = feedCost();
    if (S.coins < cost) { E.emit('toast', t('notEnough')); E.emit('sfx', 'deny'); return; }
    S.coins -= cost;
    const now = Date.now();
    S.boostUntil = now + EC.boostMs;
    // Fütterungszeitpunkte für die Laune merken (nur die letzten Stunden)
    S.feeds = (S.feeds || []).filter((ts) => ts >= now - MO.feedWindowMs * 6).concat(now);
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

  // ---- Becken-Deko: mehrfach kaufbar, je Becken einzeln platziert ----
  // S.tankDeco[tank][id] ist eine Liste von Einzelstücken: { x: 0..1 (Position
  // im Becken), g: 0..1 (Wuchs, nur bei grow-Items), sd: Zufallssaat für die Form }.
  const tankDecoList = (tank, id) => ((S.tankDeco || {})[tank] || {})[id] || [];
  const tankDecoCount = (tank, id) => tankDecoList(tank, id).length;
  function buyTankDeco(id, tank) {
    const it = C.ITEMS.find((x) => x.id === id);
    if (!it || it.type !== 'tankdeco') return false;
    if (it.tanks === 'pred' && tank === 0) return false;
    if (tank > 0 && tank === S.nurseryTank) return false; // Zuchtbecken hat eigenes Zubehör
    const list = tankDecoList(tank, id);
    if (list.length >= it.max) {
      E.emit('toast', t('tankDecoMax')); E.emit('sfx', 'deny'); return false;
    }
    if (S.coins < it.price) { E.emit('toast', t('noCoins')); E.emit('sfx', 'deny'); return false; }
    S.coins -= it.price;
    if (!S.tankDeco) S.tankDeco = {};
    if (!S.tankDeco[tank]) S.tankDeco[tank] = {};
    if (!S.tankDeco[tank][id]) S.tankDeco[tank][id] = [];
    // frei über die Breite verteilt einsetzen; Pflanzen starten klein
    S.tankDeco[tank][id].push({
      x: 0.18 + (list.length + 0.5) / it.max * 0.64,
      g: it.grow ? 0.45 : 1,
      sd: Math.floor(Math.random() * 1e6),
    });
    E.emit('item-bought', { id, tank, x: S.tankDeco[tank][id][S.tankDeco[tank][id].length - 1].x });
    PQ.state.save();
    E.emit('hud');
    E.emit('toast', t('item' + id[0].toUpperCase() + id.slice(1)) + t('bought'));
    E.emit('sfx', 'coin');
    return true;
  }
  function removeTankDeco(id, tank, i) {
    const list = tankDecoList(tank, id);
    if (!list.length) return false;
    list.splice(i === undefined ? list.length - 1 : i, 1);
    PQ.state.save();
    E.emit('hud');
    E.emit('sfx', 'blip');
    return true;
  }
  // Pflanze im Becken zurückschneiden (mehrere Klicks bis zum Minimum)
  function trimTankDeco(id, tank, i, x, y) {
    const d = tankDecoList(tank, id)[i];
    if (!d) return false;
    const cur = d.g === undefined ? 1 : d.g;
    d.g = Math.max(EC.plantTrimTo, cur - EC.plantTrimStep);
    trimReward(cur - d.g, x, y);
    PQ.state.save();
    return true;
  }
  // Schnittgut bringt Münzen: anteilig zur abgeschnittenen Menge, skaliert mit dem
  // aktuellen Einkommen. Pflanzen am Minimum bringen nichts, und weil sie nur
  // langsam nachwachsen (plantRegrowS), lässt sich das nicht abfarmen.
  function trimReward(removed, x, y) {
    if (!(removed > 0.001)) { E.emit('sfx', 'blip'); return 0; }
    const full = Math.max(EC.trimCoinMin, totalInc() * EC.trimCoinIncS);
    const v = Math.max(1, Math.round(full * removed / EC.plantTrimStep));
    S.coins += v;
    if (x !== undefined) E.emit('fx', { x, y: y - 22, txt: '+' + PQ.i18n.fmt(v), t: 1 });
    E.emit('hud');
    E.emit('sfx', 'coin');
    return v;
  }
  // Nachwachsen — läuft wie bei den Beckenpflanzen, hat aber KEINEN Einfluss
  // auf die Wasserqualität (Laune und Grünfärbung ignorieren diese Deko).
  function growTankDeco(dt) {
    if (!S.tankDeco) return;
    for (const tank of Object.keys(S.tankDeco)) {
      for (const id of Object.keys(S.tankDeco[tank])) {
        const it = C.ITEMS.find((x) => x.id === id);
        if (!it || !it.grow) continue;
        for (const d of S.tankDeco[tank][id]) d.g = Math.min(1, (d.g === undefined ? 1 : d.g) + dt / EC.plantRegrowS);
      }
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
    if (tank > 0 && tank === S.nurseryTank) { // Zuchtbecken: nur für Garnelen
      E.emit('toast', t('nurseryNoFish')); E.emit('sfx', 'deny'); return false;
    }
    if (tank > 0) {
      // maximal PRED_TANKS.maxFish Bewohner pro Spezialbecken
      if (S.fish.filter((o) => o.id !== f.id && (o.tank || 0) === tank).length >= C.PRED_TANKS.maxFish) {
        E.emit('toast', t('beckenFull')); E.emit('sfx', 'deny'); return false;
      }
      // Mehrere Raubfische sind erlaubt — sie kämpfen dann um das Revier.
      // Gewarnt wird nur, wenn dort schon ein AUSGEWACHSENER Raubfisch sitzt:
      // erst ab dann wird tatsächlich gekämpft.
      const adultPredThere = S.fish.some((o) => o.id !== f.id && (o.tank || 0) === tank
        && D().SPECIES_BY_ID[o.sp].pred && o.g >= 1);
      if (adultPredThere && D().SPECIES_BY_ID[f.sp].pred) {
        E.emit('toast', t(f.g >= 1 ? 'predRival' : 'predYoungPrey'));
      }
    }
    f.tank = tank;
    if (f.hu === undefined) f.hu = 0; // Hunger-Stand bleibt beim Umsetzen erhalten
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
  // Revierkampf zweier Raubfische im Spezialbecken: der größere teilt stärker
  // aus, der Verlierer wird gefressen. (Aufruf aus js/fishsim.js bei Kontakt.)
  function duelBite(pred, rival) {
    const PT = C.PRED_TANKS;
    const edge = 1 + PT.duelSizeEdge * Math.max(-1, Math.min(1, (pred.g - rival.g) / 0.8));
    rival.hp = (rival.hp === undefined ? 1 : rival.hp) - PT.duelBiteDmg * edge;
    const ra = PQ.fishsim.sim.anim.get(rival.id);
    if (ra) E.emit('fx', { x: ra.x, y: ra.y - 10, txt: '⚔', t: 0.9 });
    E.emit('sfx', 'deny');
    if (rival.hp <= 0) {
      killFish(rival, 'duelLost');
      pred.g = Math.min(PT.maxG, pred.g + PT.mealGrowth); // Sieger frisst den Rivalen
      pred.hu = 0;
    }
    PQ.state.save();
    E.emit('hud');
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
    // angeknabberte Pflanzen (Schnecken) wachsen eine Weile langsamer nach
    S.plants = S.plants.map((g, i) => Math.min(1, g + dt / EC.plantRegrowS * (PQ.snails ? PQ.snails.regrowMult(i) : 1)));
    growWeed(dt);
    growTankDeco(dt);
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
          // Beute: zuerst normale Fische, sonst noch nicht ausgewachsene Raubfische
          // (ausgewachsene Rivalen werden im Revierkampf gefressen)
          const mates = S.fish.filter((o) => o.id !== f.id && (o.tank || 0) === f.tank);
          const victim = mates.find((o) => !D().SPECIES_BY_ID[o.sp].pred)
            || mates.find((o) => D().SPECIES_BY_ID[o.sp].pred && o.g < 1);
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
      if (f.g >= 1) { // Art gilt als entdeckt, ein ausgewachsener Shiny markiert sie zusätzlich
        S.dex[f.sp] = true;
        if (f.sh) S.dex['sh:' + f.sp] = true;
        continue;
      }
      f.g = Math.min(1, f.g + (dt / (D().SPECIES_BY_ID[f.sp].grow * EC.growScale)) * boost);
    }
    E.emit('hud');
  }

  return {
    // Kennzahlen und Darstellung
    setBg, fishInc, sellValue, totalInc, feedCost, mainCount, shinyOn, fancyOn, dispName, dmgLevel,
    // Packs und Fische
    rollRarity, grantPack, buyPack, packPredRisk, sellFish, feedAll, duelBite,
    clickFish, biteFish, killFish, assignTank,
    // Becken-Deko (Pflanzen, Muscheln)
    tankDecoList, tankDecoCount, buyTankDeco, removeTankDeco, trimTankDeco, trimReward, growTankDeco,
    // Laune und Bewuchs
    moodOf, moodMult, avgMood, overgrownLevel,
    ensureWeed, growWeed, weedFill, removeWeed,
    // Items und Takt
    hasItem, buyItem, tankCap, itemMult, placeDeco, removeDeco, simStep,
  };
})();
