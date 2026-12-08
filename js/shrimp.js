// Pixelquarium — Garnelen: Regeln, Erbgang, Gelege, Aufzucht
// Reine Logik, kein DOM und kein Zeichnen. Bewegung lebt in js/shrimpsim.js,
// die Optik in js/shrimpdraw.js. Tunables: PQ.config.SHRIMP.
//
// Ablauf:
//   1. Mit jedem neuen Fisch (Pack) oder Item fürs Aquarium kann ein Gelege
//      eingeschleppt werden (S.shrimpEggs). Es schlüpft nach SHRIMP.hatchS.
//   2. Frisch Geschlüpfte sind winzig: im Aquarium (loc 'main') werden sie von
//      den Fischen gejagt und gefressen. Ein Klick rettet sie ins Aufzuchtbecken
//      (loc 'nursery'), dort wachsen sie in Ruhe heran.
//   3. Ausgewachsen dürfen sie zurück ins Aquarium und verdienen dort Münzen.
//      Ein ausgewachsenes Weibchen im Aquarium mit einem Männchen dort trägt nach
//      einer Weile Eier und legt sie ab — der Kreislauf beginnt von vorn.
//
// Garnele im Save (kompakt, wie die Fische):
//   id, sx 'm'|'f', a [Allel, Allel] (Farb-Erbanlagen), pt Muster (0..3),
//   gl Glitzer, q Farbintensität 0..1, gen Generation, g Wachstum 0..1,
//   loc 'main'|'nursery', nm Name, hb Schlupfzeit (ms),
//   br Rest-Sekunden, die ein Weibchen noch Eier trägt (0 = keine),
//   fa Erbgut des Vaters (solange sie trägt), cd Ruhepause nach dem Ablegen,
//   mt Sekunden bis zur nächsten Paarung (läuft nur mit Männchen im Aquarium).
// Gelege: { id, x 0..1 (Position im Aquarium), t Sekunden bis zum Schlupf, n Eier,
//   ma / fa Erbgut der Eltern, src 'wild'|'bred', warned }
window.PQ = window.PQ || {};

PQ.shrimp = (function () {
  const C = PQ.config, SC = C.SHRIMP, EC = C.ECON, E = PQ.events;
  const S = PQ.state.S;
  const t = (k) => PQ.i18n.t(k);
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const randInt = (r) => r[0] + Math.floor(Math.random() * (r[1] - r[0] + 1));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // ---- Farbformen ----
  // dom: Durchsetzungskraft im Erbgang. Die stärkere Anlage bestimmt die Farbe;
  // sind beide gleich stark, aber verschieden, wird die Garnele ZWEIFARBIG.
  // dom 0 = rezessiv: zeigt sich nur, wenn beide Anlagen gleich sind — so können
  // unscheinbare Eltern überraschend schneeweißen oder violetten Nachwuchs haben.
  // val: Wert-Faktor (Einkommen + Verkauf), w: Häufigkeit in eingeschleppten Gelegen.
  // col: [Grundfarbe, Licht, Schatten]
  const MORPHS = [
    { id: 'wild',   de: 'Wildfarben',  en: 'Wild type',  col: ['#a08f6c', '#cdbd96', '#6e6046'], dom: 2, val: 1,   w: 24 },
    { id: 'red',    de: 'Kirschrot',   en: 'Cherry',     col: ['#e8343f', '#ff7a78', '#a3172a'], dom: 2, val: 1.4, w: 20 },
    { id: 'yellow', de: 'Goldgelb',    en: 'Golden',     col: ['#f5c925', '#fff07a', '#b88d0b'], dom: 2, val: 1.4, w: 14 },
    { id: 'orange', de: 'Mandarine',   en: 'Tangerine',  col: ['#ff8a24', '#ffbd6b', '#c2560c'], dom: 2, val: 1.6, w: 10 },
    { id: 'green',  de: 'Jadegrün',    en: 'Jade',       col: ['#3cbf7a', '#8ef0b4', '#1d7d4a'], dom: 1, val: 2.2, w: 8 },
    { id: 'blue',   de: 'Himmelblau',  en: 'Sky blue',   col: ['#3592ff', '#8cc6ff', '#1a52b8'], dom: 1, val: 2.4, w: 8 },
    { id: 'choco',  de: 'Schoko',      en: 'Chocolate',  col: ['#86532f', '#b47d52', '#52301a'], dom: 1, val: 2,   w: 6 },
    { id: 'black',  de: 'Mitternacht', en: 'Midnight',   col: ['#30304a', '#62628e', '#16162a'], dom: 1, val: 2.8, w: 4 },
    { id: 'white',  de: 'Schneeweiß',  en: 'Snow white', col: ['#f1f4fa', '#ffffff', '#b4bdd0'], dom: 0, val: 4,   w: 3 },
    { id: 'pink',   de: 'Rosé',        en: 'Rosé',       col: ['#ff8ccc', '#ffc4e6', '#cc4f94'], dom: 0, val: 4.5, w: 2 },
    { id: 'violet', de: 'Violett',     en: 'Violet',     col: ['#9b5cff', '#cba2ff', '#5c2cc2'], dom: 0, val: 5,   w: 1 },
  ];
  const MORPH = Object.fromEntries(MORPHS.map((m) => [m.id, m]));
  // Muster: 0 schlicht, 1 Rückenstreifen, 2 Tupfen, 3 Ringel (heller Gürtel)
  const PATTERNS = [
    { id: 0, key: 'patPlain', val: 1 },
    { id: 1, key: 'patStripe', val: 1.3 },
    { id: 2, key: 'patSpots', val: 1.3 },
    { id: 3, key: 'patBand', val: 1.6 },
  ];
  // Farbintensität als Güteklasse
  const GRADES = [[0.25, 'gradePale'], [0.45, 'gradeClear'], [0.65, 'gradeRich'], [0.85, 'gradeBright'], [9, 'gradePerfect']];

  const lang = () => PQ.i18n.lang();
  const morphLabel = (m) => m[lang()] || m.en;

  // ---- Erbgang ----
  function pickWeighted() {
    let r = Math.random() * MORPHS.reduce((s, m) => s + m.w, 0);
    for (const m of MORPHS) { r -= m.w; if (r <= 0) return m.id; }
    return 'wild';
  }
  const anyMorph = () => MORPHS[Math.floor(Math.random() * MORPHS.length)].id;

  // Erscheinungsbild aus den zwei Anlagen: { main, second (zweifarbig) | null }
  function pheno(g) {
    const a = MORPH[g.a[0]] || MORPH.wild, b = MORPH[g.a[1]] || MORPH.wild;
    if (a.dom !== b.dom) return { main: a.dom > b.dom ? a : b, second: null };
    if (a.id === b.id) return { main: a, second: null };
    // gleich stark, aber verschieden: zweifarbig (Reihenfolge fest, damit der Name stabil bleibt)
    return MORPHS.indexOf(a) < MORPHS.indexOf(b) ? { main: a, second: b } : { main: b, second: a };
  }

  // Erbgut eingeschleppter Wildtiere: meist reinerbig, manchmal mit verdeckter Anlage
  function wildGenes() {
    const a1 = pickWeighted();
    const a2 = Math.random() < 0.65 ? a1 : pickWeighted();
    return {
      a: [a1, a2],
      pt: Math.random() < 0.8 ? 0 : 1 + Math.floor(Math.random() * 3),
      gl: Math.random() < SC.glitterWild,
      q: rand(0.15, 0.5),
      gen: 0,
    };
  }
  const genesOf = (s) => ({ a: s.a.slice(), pt: s.pt || 0, gl: !!s.gl, q: s.q, gen: s.gen || 0 });

  // Nachwuchs: je eine Anlage von Mutter und Vater (selten mutiert), Muster von
  // einem Elternteil, Intensität um das Elternmittel — gezielte Zucht lohnt sich.
  function childGenes(ma, fa) {
    const pick = (g) => (Math.random() < SC.mutate ? anyMorph() : g.a[Math.random() < 0.5 ? 0 : 1]);
    return {
      a: [pick(ma), pick(fa)],
      pt: Math.random() < SC.patMutate ? Math.floor(Math.random() * PATTERNS.length) : (Math.random() < 0.5 ? ma.pt : fa.pt) || 0,
      gl: Math.random() < (ma.gl || fa.gl ? SC.glitterInherit : SC.glitterNew),
      q: clamp((ma.q + fa.q) / 2 + rand(SC.qDrift[0], SC.qDrift[1]), 0.05, 1),
      gen: Math.max(ma.gen || 0, fa.gen || 0) + 1,
    };
  }

  // ---- Kennzahlen ----
  function valueMult(s) {
    const p = pheno(s);
    let v = p.second ? (p.main.val + p.second.val) / 2 * 1.5 : p.main.val;
    v *= (PATTERNS[s.pt || 0] || PATTERNS[0]).val;
    v *= 0.5 + 1.5 * s.q;
    if (s.gl) v *= 3;
    return v;
  }
  // Einkommen nur ausgewachsen und im Aquarium — das Aufzuchtbecken ist Kinderstube
  const shrimpInc = (s) => (s.g >= 1 && s.loc === 'main' ? SC.incBase * valueMult(s) * EC.incomeScale : 0);
  const totalInc = () => (S.shrimp || []).reduce((sum, s) => sum + shrimpInc(s), 0);
  const sellValue = (s) => Math.max(1, Math.round(SC.sellBase * valueMult(s) * (0.3 + 0.7 * s.g) * EC.sellScale));
  const gradeKey = (q) => GRADES.find((gr) => q < gr[0])[1];

  function morphName(s) {
    const p = pheno(s);
    return p.second ? morphLabel(p.main) + '-' + morphLabel(p.second) : morphLabel(p.main);
  }
  const dispName = (s) => s.nm || morphName(s);
  const sexKnown = (s) => s.g >= SC.sexVisibleG;
  const isAdult = (s) => s.g >= 1;
  const isBaby = (s) => s.g < 1;
  const vulnerable = (s) => s.loc === 'main' && s.g < 1;
  const allelesText = (s) => s.a.map((id) => morphLabel(MORPH[id] || MORPH.wild)).join(' · ');

  // ---- Bestand ----
  const list = () => S.shrimp || (S.shrimp = []);
  const eggs = () => S.shrimpEggs || (S.shrimpEggs = []);
  const find = (id) => list().find((s) => s.id === id);
  const eggCount = () => eggs().reduce((n, cl) => n + cl.n, 0);
  const total = () => list().length + eggCount();
  const nurseryCount = () => list().filter((s) => s.loc === 'nursery').length;
  const mainFishCount = () => S.fish.filter((f) => !(f.tank > 0)).length;
  // ausgewachsene Raubfische im Aquarium: fressen Garnelen jeder Größe
  const isPredFish = (f) => !(f.tank > 0) && f.g >= 1 && !!(window.PQ_DATA.SPECIES_BY_ID[f.sp] || {}).pred;
  const mainPredCount = () => S.fish.filter(isPredFish).length;
  // Darf ein Fisch diese Garnele fressen? Babys: jeder Fisch; ausgewachsene: nur Raubfische
  const edibleBy = (s, byPred) => s.loc === 'main' && (s.g < 1 || !!byPred);
  const nextId = (p) => p + PQ.state.nextId().slice(1);

  // ---- Zuchtbecken: ein umgebautes Spezialbecken (S.nurseryTank) ----
  const hasNursery = () => !!S.nurseryTank;
  const GEAR = Object.fromEntries(SC.gear.map((g) => [g.id, g]));
  const hasGear = (id) => !!(S.shrimpGear && S.shrimpGear[id]);
  // Wachstums-Faktor im Zuchtbecken: 1 + Summe der Boni des gekauften Zubehörs
  const gearGrowMult = () => 1 + SC.gear.reduce((sum, g) => sum + (hasGear(g.id) ? g.grow : 0), 0);
  const tankFishCount = (k) => S.fish.filter((f) => (f.tank || 0) === k).length;
  // Umbau: nur leere Spezialbecken (keine Fische drin), nur einmal
  function convertTank(k) {
    if (hasNursery()) return false;
    if (tankFishCount(k)) { E.emit('toast', t('nurseryNeedEmpty')); E.emit('sfx', 'deny'); return false; }
    if (S.coins < SC.nurseryPrice) { E.emit('toast', t('notEnough')); E.emit('sfx', 'deny'); return false; }
    S.coins -= SC.nurseryPrice;
    S.nurseryTank = k;
    E.emit('toast', t('nurseryBuilt'));
    E.emit('sfx', 'reveal');
    PQ.state.save();
    E.emit('hud');
    return true;
  }
  function buyGear(id) {
    const g = GEAR[id];
    if (!g || hasGear(id)) return false;
    if (!hasNursery()) { E.emit('toast', t('nurseryFirst')); E.emit('sfx', 'deny'); return false; }
    if (S.coins < g.price) { E.emit('toast', t('notEnough')); E.emit('sfx', 'deny'); return false; }
    S.coins -= g.price;
    if (!S.shrimpGear) S.shrimpGear = {};
    S.shrimpGear[id] = true;
    E.emit('sfx', 'coin');
    PQ.state.save();
    E.emit('hud');
    return true;
  }
  // Wachstum pro Sekunde (Anteil): im Zuchtbecken mit Zubehör, ohne Becken steht die Aufzucht still
  function growRate(s) {
    if (s.loc !== 'nursery') return 1 / SC.growS;
    return hasNursery() ? gearGrowMult() / SC.growS : 0;
  }

  function addClutch(x, ma, fa, n, src) {
    const room = SC.maxShrimp - total();
    if (room <= 0) return null;
    const cl = { id: nextId('e'), x: clamp(x, 0.06, 0.94), t: rand(SC.hatchS[0], SC.hatchS[1]), n: Math.min(n, room), ma, fa, src, warned: false };
    eggs().push(cl);
    return cl;
  }
  // eingeschlepptes Gelege: beide Eltern sind unbekannte Wildtiere
  function addWildClutch(x, n) {
    return addClutch(x === undefined ? rand(0.1, 0.9) : x, wildGenes(), wildGenes(), n || randInt(SC.wildClutch), 'wild');
  }

  // Blinde Passagiere: mit neuen Fischen und Items kommen manchmal Eier mit
  function maybeHitchhike(chance, x) {
    if (Math.random() >= chance) return false;
    return !!addWildClutch(x);
  }
  // Erstes Gelege garantiert: jeder Spielstand lernt die Garnelen einmal kennen
  function ensureIntro() {
    if (S.shrimpIntro || !mainFishCount()) return false;
    S.shrimpIntro = true;
    if (!addWildClutch(undefined, randInt(SC.introClutch))) return false;
    setTimeout(() => E.emit('toast', t('shrimpIntro')), 900);
    PQ.state.save();
    return true;
  }
  E.on('reveal', (newFish) => {
    if (ensureIntro()) return;
    let found = 0;
    for (let i = 0; i < newFish.length; i++) if (maybeHitchhike(SC.eggChanceFish)) found++;
    if (found) {
      setTimeout(() => E.emit('toast', t('shrimpEggsFish')), 900);
      PQ.state.save();
    }
  });
  E.on('item-bought', (ev) => {
    if (!ev || ev.tank > 0) return; // nur, was ins Aquarium kommt
    if (maybeHitchhike(SC.eggChanceItem, ev.x)) {
      setTimeout(() => E.emit('toast', t('shrimpEggsItem')), 400);
      PQ.state.save();
    }
  });

  // ---- Aktionen ----
  function hatch(cl) {
    const born = [];
    for (let i = 0; i < cl.n; i++) {
      born.push({
        id: nextId('s'), sx: Math.random() < 0.5 ? 'm' : 'f', ...childGenes(cl.ma, cl.fa),
        g: 0, loc: 'main', nm: '', hb: Date.now(), br: 0, fa: null, cd: 0, mt: null,
      });
    }
    S.shrimp = list().concat(born);
    S.shrimpEggs = eggs().filter((x) => x !== cl);
    E.emit('shrimp-hatched', { ids: born.map((s) => s.id), x: cl.x });
    E.emit('toast', born.length + t(mainFishCount() ? 'shrimpHatched' : 'shrimpHatchedSafe'));
    E.emit('sfx', 'hatch');
    PQ.state.save();
  }

  // Klick auf ein Baby im Aquarium: ab ins Aufzuchtbecken
  function rescue(id) {
    const s = find(id);
    if (!s || !vulnerable(s)) return false;
    if (!hasNursery()) {
      E.emit('toast', t('nurseryFirst')); E.emit('sfx', 'deny'); return false;
    }
    if (nurseryCount() >= SC.nurseryCap) {
      E.emit('toast', t('nurseryFull')); E.emit('sfx', 'deny'); return false;
    }
    s.loc = 'nursery';
    E.emit('shrimp-moved', id);
    E.emit('toast', t('shrimpRescued'));
    E.emit('sfx', 'rescue');
    PQ.state.save();
    E.emit('hud');
    return true;
  }

  function move(id, loc) {
    const s = find(id);
    if (!s || s.loc === loc) return false;
    if (loc === 'main' && !isAdult(s)) {
      E.emit('toast', t('shrimpTooSmall')); E.emit('sfx', 'deny'); return false;
    }
    if (loc === 'nursery' && !hasNursery()) {
      E.emit('toast', t('nurseryFirst')); E.emit('sfx', 'deny'); return false;
    }
    if (loc === 'nursery' && nurseryCount() >= SC.nurseryCap) {
      E.emit('toast', t('nurseryFull')); E.emit('sfx', 'deny'); return false;
    }
    s.loc = loc;
    E.emit('shrimp-moved', id);
    E.emit('sfx', 'blip');
    PQ.state.save();
    E.emit('hud');
    return true;
  }

  function remove(id) {
    S.shrimp = list().filter((x) => x.id !== id);
    E.emit('shrimp-removed', id);
  }

  // Ein Fisch hat ein Baby erwischt (Aufruf aus js/fishsim.js bzw. simStep)
  function eatBaby(id, byPred) {
    const s = find(id);
    if (!s || !edibleBy(s, byPred)) return false;
    remove(id);
    E.emit('toast', s.g < 1 ? t('shrimpEaten') : dispName(s) + t('shrimpEatenPred'));
    E.emit('sfx', 'gulp');
    PQ.state.save();
    E.emit('hud');
    return true;
  }

  function sell(id) {
    const s = find(id);
    if (!s) return false;
    const v = sellValue(s);
    S.coins += v;
    remove(id);
    PQ.state.save();
    E.emit('hud');
    E.emit('toast', t('sold') + PQ.i18n.fmt(v));
    E.emit('sfx', 'coin');
    return true;
  }

  // Fischdex: Farbformen gelten als entdeckt, sobald eine Garnele damit ausgewachsen ist
  function noteDex(s) {
    if (s.g < 1) return;
    if (!S.dex) S.dex = {};
    const p = pheno(s);
    S.dex['shrimp:' + p.main.id] = true;
    if (p.second) S.dex['shrimp:' + p.second.id] = true;
  }
  const dexKnown = (id) => !!(S.dex && S.dex['shrimp:' + id]);

  function grow(s, amount) {
    if (s.g >= 1) return;
    s.g = Math.min(1, s.g + amount);
    if (s.g >= 1) {
      noteDex(s);
      E.emit('toast', dispName(s) + t(s.loc === 'nursery' ? 'shrimpGrownNursery' : 'shrimpGrown'));
      E.emit('sfx', 'reveal');
    }
  }
  // Pellet gefressen (Aufruf aus js/shrimpsim.js)
  function ate(id) {
    const s = find(id);
    if (s) grow(s, SC.pelletGrowth * (s.loc === 'nursery' ? gearGrowMult() : 1));
  }

  // Ablegen: das Gelege landet dort, wo das Weibchen gerade sitzt
  function lay(f) {
    const pos = PQ.shrimpsim ? PQ.shrimpsim.mainX(f.id) : null;
    const cl = addClutch(pos === null ? rand(0.1, 0.9) : pos, genesOf(f), f.fa || genesOf(f), randInt(SC.bredClutch), 'bred');
    f.br = 0; f.fa = null; f.cd = SC.breedCdS;
    if (cl) {
      E.emit('toast', dispName(f) + t('shrimpLaid'));
      E.emit('sfx', 'bubble');
    }
  }

  // ---- Takt (alle SIM_MS aus js/main.js) ----
  function simStep(dtIn) {
    const dt = dtIn || C.SIM_MS / 1000;
    const watching = !document.hidden;
    // Wird das Aquarium gerade nicht gezeichnet (anderer Tab, Fenster im
    // Hintergrund), jagt fishsim nicht — dann frisst hier der Zufall.
    const unseen = !(PQ.shrimpsim && PQ.shrimpsim.mainSeen());

    // Gelege: schlüpfen nur, während jemand zusieht
    for (const cl of eggs().slice()) {
      if (watching) cl.t -= dt;
      else if (cl.t > SC.hatchHoldS) cl.t = Math.max(SC.hatchHoldS, cl.t - dt);
      if (!cl.warned && cl.t <= SC.hatchWarnS) {
        cl.warned = true;
        E.emit('toast', t('shrimpHatchSoon'));
        E.emit('sfx', 'blip');
      }
      if (cl.t <= 0) hatch(cl);
    }

    const boost = Date.now() < S.boostUntil ? EC.boostMult : 1;
    const fishN = mainFishCount();
    const predN = mainPredCount();
    const males = list().filter((s) => s.loc === 'main' && isAdult(s) && s.sx === 'm');
    for (const s of list().slice()) {
      if (s.g < 1) {
        if (vulnerable(s) && fishN && unseen && Date.now() - (s.hb || 0) > SC.graceS * 1000) {
          const p = 1 - Math.exp(-dt * SC.unseenEatPerS * Math.min(1, fishN / 6));
          if (Math.random() < p) { eatBaby(s.id); continue; }
        }
        grow(s, dt * growRate(s) * boost);
        continue;
      }
      // Ausgewachsene: im Aquarium nur vor Raubfischen in Gefahr
      if (s.loc === 'main' && predN && unseen) {
        const p = 1 - Math.exp(-dt * SC.predEatPerS * Math.min(2, predN));
        if (Math.random() < p) { eatBaby(s.id, true); continue; }
      }
      if (s.sx !== 'f') continue;
      // Weibchen: Ruhepause → Paarung (nur im Aquarium, mit Männchen) → tragen → ablegen
      if (s.cd > 0) { s.cd = Math.max(0, s.cd - dt); continue; }
      if (s.loc !== 'main') continue;                 // im Aufzuchtbecken ruht alles
      if (s.br > 0) {
        s.br -= dt;
        if (s.br <= 0) lay(s);
        continue;
      }
      if (!males.length || total() >= SC.maxShrimp) { s.mt = null; continue; }
      if (s.mt === null || s.mt === undefined) s.mt = rand(SC.mateS[0], SC.mateS[1]);
      s.mt -= dt;
      if (s.mt <= 0) {
        const m = males[Math.floor(Math.random() * males.length)];
        s.fa = genesOf(m); s.br = SC.carryS; s.mt = null;
        E.emit('shrimp-mated', { f: s.id, m: m.id });
        E.emit('toast', dispName(s) + t('shrimpBerried'));
      }
    }
  }

  // ---- Offline-Fortschritt (aus js/state.js) ----
  // Eier bleiben kurz vor dem Schlupf stehen; Jungtiere wachsen weiter, aber
  // ungeschützte Babys im Aquarium haben gegen die Fische keine Chance.
  function offline(dtRaw) {
    const dt = Math.min(dtRaw, C.ECON.offlineCapS);
    for (const cl of eggs()) if (cl.t > SC.hatchHoldS) cl.t = Math.max(SC.hatchHoldS, cl.t - dt);
    const fishN = mainFishCount(), predN = mainPredCount();
    let lost = 0;
    for (const s of list().slice()) {
      if (vulnerable(s) && fishN) {
        const p = 1 - Math.exp(-dt * SC.unseenEatPerS * Math.min(1, fishN / 6));
        if (Math.random() < p) { remove(s.id); lost++; continue; }
      }
      if (s.loc === 'main' && s.g >= 1 && predN) {
        const p = 1 - Math.exp(-dt * SC.predEatPerS * Math.min(2, predN));
        if (Math.random() < p) { remove(s.id); lost++; continue; }
      }
      if (s.g < 1) s.g = Math.min(1, s.g + dt * growRate(s));
      if (s.cd > 0) s.cd = Math.max(0, s.cd - dt);
    }
    if (lost) setTimeout(() => E.emit('toast', lost + t('shrimpLostOffline')), 3800);
  }

  // Nach dem Laden: Liste säubern und ggf. das Einführungs-Gelege legen
  function afterLoad() {
    S.shrimp = list().filter((s) => s && Array.isArray(s.a));
    S.shrimpEggs = eggs().filter((cl) => cl && cl.ma && cl.fa && cl.n > 0);
    list().forEach(noteDex);
    ensureIntro();
  }

  // Status-Text eines Weibchens für das Detailpanel
  function breedState(s) {
    if (s.sx !== 'f' || !isAdult(s)) return null;
    if (s.br > 0) return { key: 'shrimpCarrying', s: Math.ceil(s.br) };
    if (s.cd > 0) return { key: 'shrimpResting', s: Math.ceil(s.cd) };
    if (s.loc !== 'main') return { key: 'shrimpNoBreedNursery' };
    if (!list().some((m) => m.loc === 'main' && isAdult(m) && m.sx === 'm')) return { key: 'shrimpNeedMale' };
    return { key: 'shrimpReady' };
  }

  return {
    MORPHS, MORPH, PATTERNS,
    // Erbgang und Darstellung
    pheno, genesOf, childGenes, wildGenes, valueMult, morphName, dispName, sexKnown, gradeKey, allelesText,
    dexKnown, noteDex,
    isAdult, isBaby, vulnerable, edibleBy, isPredFish, mainPredCount, breedState,
    // Kennzahlen
    shrimpInc, totalInc, sellValue, total, nurseryCount, eggCount, find, list, eggs,
    // Zuchtbecken
    hasNursery, hasGear, gearGrowMult, convertTank, buyGear, growRate,
    // Aktionen
    addWildClutch, rescue, move, sell, eatBaby, ate, hatch,
    // Takt
    simStep, offline, afterLoad,
  };
})();
