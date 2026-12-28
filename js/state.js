// Pixelquarium — Spielzustand & Persistenz
// Einziger Ort, der localStorage anfasst.
//
// Feld-Legende für Fische (kompakt gehalten, weil sie 1:1 im Save landen):
//   sp   Art (Species-Id)         g    Wachstum 0..1 (Becken: bis 1.8)
//   sh   Shiny-Flag               nm   eigener Name (leer = Artname)
//   hp   Zustand 0..1             hu   Hunger-Sekunden (nur Raubfisch im Becken)
//   lb   letzter Klick-Bonus      tank 0 = Haupttank, 1..6 = Spezialbecken
//   rg   Rückentwicklung läuft (hungernder Raubfisch)
// Garnelen leben in S.shrimp / S.shrimpEggs — Feld-Legende in js/shrimp.js.
// Laune: kein Fischfeld — sie wird aus S.feeds (Fütterungszeitpunkte), dem
// Pflanzenbewuchs und f.hp berechnet (js/economy.js: moodOf).
//
// Neue Statusfelder: 1. Default in fresh() ergänzen, 2. in serialize()
// aufnehmen, 3. SAVE_VERSION in config.js erhöhen + Migration eintragen.
window.PQ = window.PQ || {};

PQ.state = (function () {
  const C = PQ.config, E = PQ.events;
  let uid = 1;

  function fresh() {
    return {
      coins: C.START_COINS, fish: [], plants: C.PLANT_DEFAULTS.slice(),
      feeds: [], weed: [], weedT: 0, tankDeco: {}, seenVer: C.GAME_VERSION, lang: 'de', palette: 'bright', sound: true, swimAnim: true, waterFx: true, bg: null, boostUntil: 0, items: [], decoPos: {}, screensaver: false, showTopbar: false, exportHint: true, exportAt: Date.now(), exportNagAt: 0, dex: {}, tankNames: {},
      shrimp: [], shrimpEggs: [], shrimpIntro: false, nurseryTank: null, shrimpGear: {}, snails: [], stars: [],
    };
  }

  const S = fresh();                            // persistenter Spielzustand
  const session = { selId: null, confirmReset: false }; // flüchtiger UI-Zustand

  // ---- Migrationen: alte Save-Versionen schrittweise auf aktuell heben ----
  // Key = Version des eingehenden Saves, Funktion liefert nächsthöhere Version.
  // Beispiel für später: 1: (sv) => ({ ...sv, hunger: {}, v: 2 })
  const MIGRATIONS = {
    0: (sv) => ({ // unversioniert -> v1: fehlende Felder mit Defaults füllen
      ...sv,
      coins: sv.coins || 0,
      plants: Array.isArray(sv.plants)
        ? sv.plants.concat(C.PLANT_DEFAULTS.slice(sv.plants.length))
        : C.PLANT_DEFAULTS.slice(),
      lang: sv.lang || 'de', palette: sv.palette || 'bright',
      sound: sv.sound !== false, boostUntil: sv.boostUntil || 0,
      v: 1,
    }),
    1: (sv) => ({ // v1 -> v2: Gesundheit (hp) pro Fisch für Raubfisch-Angriffe
      ...sv,
      fish: sv.fish.map((f) => ({ hp: 1, ...f })),
      v: 2,
    }),
    2: (sv) => ({ ...sv, items: sv.items || [], v: 3 }), // v2 -> v3: Itemshop
    3: (sv) => { // v3 -> v4: frei positionierbare Deko — gekaufte Deko an Standardposition.
      // Einmalig in dieser Version: Münzen auf 0 (Rebalancing 0.6.0) — Fische,
      // Items und Fortschritt bleiben unangetastet.
      const decoPos = sv.decoPos || {};
      for (const it of C.ITEMS) {
        if (it.defaultPos && (sv.items || []).indexOf(it.id) >= 0 && !decoPos[it.id]) {
          decoPos[it.id] = { x: it.defaultPos.x, y: it.defaultPos.y };
        }
      }
      return { ...sv, decoPos, coins: 0, v: 4 };
    },
    4: (sv) => ({ // v4 -> v5: Raubfischbecken — Tank-Zuordnung + Hunger-Timer pro Fisch
      ...sv,
      fish: sv.fish.map((f) => ({ tank: 0, hu: 0, ...f })),
      v: 5,
    }),
    5: (sv) => ({ // v5 -> v6: Fischdex — bereits ausgewachsene Arten gelten als entdeckt
      ...sv,
      dex: sv.fish.reduce((d, f) => { if (f.g >= 1) d[f.sp] = true; return d; }, {}),
      v: 6,
    }),
    6: (sv) => ({ ...sv, tankNames: sv.tankNames || {}, v: 7 }), // v6 -> v7: benennbare Spezialbecken
    8: (sv) => ({ ...sv, weed: [], weedT: 0, v: 9 }), // v8 -> v9: Wasserlinsen vermehren sich
    9: (sv) => ({ ...sv, seenVer: sv.seenVer || null, v: 10 }), // v9 -> v10: "Was ist neu"-Fenster
    11: (sv) => ({ ...sv, tankDeco: sv.tankDeco || {}, v: 12 }), // v11 -> v12: Becken-Deko
    12: (sv) => { // v12 -> v13: Becken-Deko als Einzelstücke mit Position und Wuchs
      const out = {};
      for (const tank of Object.keys(sv.tankDeco || {})) {
        out[tank] = {};
        for (const id of Object.keys(sv.tankDeco[tank])) {
          const n = sv.tankDeco[tank][id];
          if (!n) continue;
          out[tank][id] = [];
          for (let i = 0; i < n; i++) out[tank][id].push({ x: 0.18 + (i + 0.5) / n * 0.64, g: 1, sd: i * 37 + 11 });
        }
      }
      return { ...sv, tankDeco: out, v: 13 };
    },
    10: (sv) => { // v10 -> v11: der Wasserfilter steht jetzt sichtbar im Becken
      const decoPos = sv.decoPos || {};
      const it = C.ITEMS.find((x) => x.id === 'filter');
      if ((sv.items || []).indexOf('filter') >= 0 && decoPos.filter === undefined) {
        decoPos.filter = { x: it.defaultPos.x, y: it.defaultPos.y };
      }
      return { ...sv, decoPos, v: 11 };
    },
    13: (sv) => ({ // v13 -> v14: Garnelen + Gelege; das Einführungs-Gelege kommt beim Laden
      ...sv, shrimp: sv.shrimp || [], shrimpEggs: sv.shrimpEggs || [], shrimpIntro: false, v: 14,
    }),
    14: (sv) => { // v14 -> v15: das Aufzuchtbecken wird zu einem umgebauten Spezialbecken
      const shrimp = sv.shrimp || [];
      let nurseryTank = null, shrimpGear = {};
      if (shrimp.some((s) => s && s.loc === 'nursery')) {
        // wer schon Garnelen aufzieht, bekommt ein freies Spezialbecken samt Zubehör geschenkt
        for (let k = 1; k <= C.PRED_TANKS.count; k++) {
          if (!(sv.fish || []).some((f) => (f.tank || 0) === k)) { nurseryTank = k; break; }
        }
        if (nurseryTank) for (const g of C.SHRIMP.gear) shrimpGear[g.id] = true;
      }
      return { ...sv, nurseryTank, shrimpGear, v: 15 };
    },
    15: (sv) => ({ ...sv, snails: sv.snails || [], v: 16 }), // v15 -> v16: Wasserschnecken
    16: (sv) => { // v16 -> v17: Seesterne als Sammlung; ein gekaufter Seestern wird zum klassischen roten
      const items = sv.items || [];
      const stars = sv.stars || [];
      if (items.indexOf('starfish') >= 0) stars.push({ id: 'z0', f: 'classic', c: 'red', p: 'plain', nm: '', out: true });
      return { ...sv, items: items.filter((i) => i !== 'starfish'), stars, v: 17 };
    },
    7: (sv) => ({ // v7 -> v8: Laune — Fütterungszeitpunkte der letzten Stunden
      ...sv,
      feeds: sv.feeds || (sv.boostUntil ? [sv.boostUntil - C.ECON.boostMs] : []),
      v: 8,
    }),
  };
  function migrate(sv) {
    let v = sv.v || 0;
    let guard = 0;
    while (v < C.SAVE_VERSION && MIGRATIONS[v] && ++guard < 100) {
      sv = MIGRATIONS[v](sv);
      v = sv.v;
    }
    return sv;
  }

  // ---- Speichern / Laden ----
  function serialize() {
    return {
      v: C.SAVE_VERSION, coins: S.coins, fish: S.fish, plants: S.plants, feeds: S.feeds, weed: S.weed, weedT: S.weedT, tankDeco: S.tankDeco, seenVer: S.seenVer,
      lang: S.lang, palette: S.palette, sound: S.sound, swimAnim: S.swimAnim, waterFx: S.waterFx, bg: S.bg, boostUntil: S.boostUntil, items: S.items, decoPos: S.decoPos, screensaver: S.screensaver, showTopbar: S.showTopbar, exportHint: S.exportHint, exportAt: S.exportAt, exportNagAt: S.exportNagAt, dex: S.dex, tankNames: S.tankNames,
      shrimp: S.shrimp, shrimpEggs: S.shrimpEggs, shrimpIntro: S.shrimpIntro, nurseryTank: S.nurseryTank, shrimpGear: S.shrimpGear, snails: S.snails, stars: S.stars,
      uid, last: Date.now(),
    };
  }
  function save() {
    localStorage.setItem(C.SAVE_KEY, JSON.stringify(serialize()));
  }
  function load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(C.SAVE_KEY)); } catch { /* unlesbar: wie kein Spielstand */ }
    if (!raw || !Array.isArray(raw.fish)) return false;
    const sv = migrate(raw);
    uid = sv.uid || (sv.fish.length + 1);
    Object.assign(S, {
      coins: sv.coins,
      fish: sv.fish.filter((f) => window.PQ_DATA.SPECIES_BY_ID[f.sp]),
      plants: sv.plants, feeds: Array.isArray(sv.feeds) ? sv.feeds : [],
      weed: Array.isArray(sv.weed) ? sv.weed : [], weedT: sv.weedT || 0, tankDeco: sv.tankDeco || {}, seenVer: sv.seenVer || null, lang: sv.lang, palette: sv.palette,
      sound: sv.sound, swimAnim: sv.swimAnim !== false, waterFx: sv.waterFx !== false, bg: sv.bg === 'reef' || sv.bg === 'amazon' ? sv.bg : null, boostUntil: sv.boostUntil, items: sv.items || [], decoPos: sv.decoPos || {}, screensaver: sv.screensaver === true, showTopbar: sv.showTopbar === true, exportHint: sv.exportHint !== false, exportAt: sv.exportAt || Date.now(), exportNagAt: sv.exportNagAt || 0, dex: sv.dex || {}, tankNames: sv.tankNames || {},
      shrimp: Array.isArray(sv.shrimp) ? sv.shrimp : [], shrimpEggs: Array.isArray(sv.shrimpEggs) ? sv.shrimpEggs : [],
      shrimpIntro: sv.shrimpIntro === true,
      nurseryTank: sv.nurseryTank >= 1 && sv.nurseryTank <= C.PRED_TANKS.count ? sv.nurseryTank : null,
      shrimpGear: sv.shrimpGear && typeof sv.shrimpGear === 'object' ? sv.shrimpGear : {},
      snails: Array.isArray(sv.snails) ? sv.snails.filter((n) => n && n.sp) : [],
      stars: Array.isArray(sv.stars) ? sv.stars.filter((z) => z && z.f) : [],
    });
    applyOfflineProgress(sv.last);
    if (PQ.shrimp) PQ.shrimp.afterLoad(); // nach dem Offline-Teil: neues Einführungs-Gelege startet frisch
    return true;
  }

  // Offline-Fortschritt: Pflanzen wachsen nach, Fische wachsen,
  // Einkommen wird anteilig gutgeschrieben.
  function applyOfflineProgress(last) {
    if (!last) return;
    const EC = C.ECON, D = window.PQ_DATA;
    const dtP = Math.min((Date.now() - last) / 1000, EC.plantOfflineCapS);
    S.plants = S.plants.map((g) => Math.min(1, g + dtP / EC.plantRegrowS));
    PQ.economy.growWeed(dtP); // Wasserlinsen vermehren sich auch offline
    PQ.economy.growTankDeco(dtP); // Becken-Pflanzen wachsen offline weiter
    if (PQ.shrimp) PQ.shrimp.offline((Date.now() - last) / 1000); // Garnelen: Eier warten, Junge wachsen
    if (!S.fish.length) return;
    const dt = Math.min((Date.now() - last) / 1000, EC.offlineCapS);
    S.fish.forEach((f) => { f.g = Math.min(1, f.g + dt / (D.SPECIES_BY_ID[f.sp].grow * EC.growScale)); });
    const earned = Math.floor(PQ.economy.totalInc() * dt * EC.offlineRate);
    if (earned > 0) {
      S.coins += earned;
      E.emit('offline', earned);
    }
  }

  // ---- Import / Export / Reset ----
  // Grundgerüst, ohne das Spiel und Oberfläche nicht laufen
  function usable() {
    return Number.isFinite(S.coins)
      && Array.isArray(S.plants) && S.plants.length > 0 && S.plants.every(Number.isFinite)
      && S.fish.every((f) => Number.isFinite(f.g));
  }
  // Ganz oder gar nicht: scheitert die Datei, bleibt der bisherige Spielstand
  // im Speicher und in localStorage unverändert.
  function importJSON(text) {
    const oldRaw = localStorage.getItem(C.SAVE_KEY), oldS = { ...S }, oldUid = uid;
    try {
      const sv = JSON.parse(text);
      if (!Array.isArray(sv.fish)) throw new Error('bad');
      localStorage.setItem(C.SAVE_KEY, text);
      E.emit('anim-reset');
      session.selId = null;
      if (!load() || !usable()) throw new Error('bad');
      S.exportAt = Date.now(); // der Stand liegt ja gerade als Datei vor
      save();
      return true;
    } catch {
      Object.assign(S, oldS);
      uid = oldUid;
      if (oldRaw === null) localStorage.removeItem(C.SAVE_KEY);
      else localStorage.setItem(C.SAVE_KEY, oldRaw);
      return false;
    }
  }
  function exportSave() {
    S.exportAt = Date.now(); // vor dem Speichern, damit die Datei den Zeitpunkt mitträgt
    save();
    const blob = new Blob([localStorage.getItem(C.SAVE_KEY)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'pixelquarium-save.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }
  function reset() { // Einstellungen (Sprache, Farben, Sound) bleiben erhalten
    localStorage.removeItem(C.SAVE_KEY);
    E.emit('anim-reset');
    uid = 1;
    session.selId = null;
    session.confirmReset = false;
    Object.assign(S, fresh(), { lang: S.lang, palette: S.palette, sound: S.sound, screensaver: S.screensaver, showTopbar: S.showTopbar, exportHint: S.exportHint, dex: S.dex });
  }

  function nextId() { return 'f' + (uid++); }

  return { S, session, save, load, reset, nextId, importJSON, exportSave };
})();
