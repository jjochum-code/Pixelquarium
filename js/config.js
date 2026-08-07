// Pixelquarium — zentrale Konfiguration & Tuning
// Alle Gameplay-Zahlen leben hier. Neue Packs, andere Preise, Balancing:
// nur diese Datei anfassen, keine Logik.
window.PQ = window.PQ || {};

PQ.config = {
  GAME_VERSION: '0.8.7',  // siehe CHANGELOG.md
  SAVE_KEY: 'pixelquarium.save',
  SAVE_VERSION: 7,
  AUTOSAVE_MS: 5000,
  SIM_MS: 500,

  TANK_CAP: 15,
  START_COINS: 250,
  PLANT_DEFAULTS: [0.4, 0.35, 0.45, 0.3, 0.4],

  ECON: {
    // Globale Progressions-Schrauben — kleiner/größer = längeres Spiel
    incomeScale: 0.4,     // dämpft ALLE Einkommen
    sellScale: 0.6,       // dämpft ALLE Verkaufswerte
    growScale: 1.6,       // streckt ALLE Wachstumszeiten
    packSize: 3,          // Fische pro Pack
    feedBase: 30,         // Mindestkosten fürs Füttern
    feedPerFish: 20,      // Fütterkosten pro Fisch
    feedPellets: 14,      // Pellets pro Fütterung
    boostMs: 60000,       // Dauer des Wachstums-Boosts
    boostMult: 2,         // Wachstums-Multiplikator während Boost
    clickBonusMult: 4,    // Klick-Bonus = Einkommen/s * Faktor
    clickCooldownMs: 60000,
    pelletGrowth: 0.006,  // Wachstum pro gefressenem Pellet
    pelletHeal: 0.15,     // Heilung (hp) pro gefressenem Pellet — Füttern heilt schnell
    offlineRate: 0.1,     // Anteil des Einkommens, wenn die Anwendung nicht aktiv ist
    inactiveRate: 0.1,    // dito für laufende, aber nicht sichtbare Anwendung (Tab im Hintergrund)
    offlineCapS: 6 * 3600,
    plantRegrowS: 43200,  // Sekunden bis Pflanze voll nachgewachsen (langsam)
    plantOfflineCapS: 48 * 3600,
    plantTrimTo: 0.15,    // minimaler Wachstumswert (tiefer geht Schneiden nicht)
    plantTrimStep: 0.18,  // so viel Wachstum nimmt EIN Schnitt weg — mehrfach klicken!
    shinyIncMult: 8,      // Einkommens-Multiplikator für Shiny
    shinySellMult: 10,    // Verkaufs-Multiplikator für Shiny
  },

  // Raubfische (Arten mit pred:true in fishdata.js): fressen ausgewachsen
  // kein Futter mehr, sondern greifen andere Fische an.
  PRED: {
    spawnWeight: 0.45,    // Raubfisch-Arten werden beim Ziehen untergewichtet (1 = normal)
    hungerMinS: 20,       // Mindestabstand zwischen Angriffen (Sekunden)
    hungerVarS: 25,       // + Zufallsanteil
    biteDmg: 0.34,        // Schaden pro Biss (1.0 = volle Gesundheit)
    hpRegenPerS: 0.003,   // langsame Heilung angebissener Fische
    babyLungeChance: 0.3, // Frühwarnzeichen: Scheinangriffe als Jungfisch
  },

  // Raubfischbecken: 6 Einzelbecken (Tank 1–6; 0 = Haupttank). Pro Becken max.
  // EIN Raubfisch — dort wächst er über 100 % hinaus, muss aber gelegentlich
  // mit zugewiesenen normalen Fischen gefüttert werden. Hungert er zu lange,
  // stirbt er NICHT, sondern entwickelt sich bis zur ersten Stufe zurück und
  // muss erst wieder mit normalem Futter großgezogen werden.
  PRED_TANKS: {
    count: 6,
    maxFish: 3,            // maximale Bewohner pro Spezialbecken
    maxG: 1.8,             // Raubfische wachsen hier bis 180 % Größe
    mealS: 600,            // erst nach ~10 min braucht ein ausgewachsener Raubfisch einen Fisch
    starveAfterS: 300,     // Toleranz nach Fälligkeit, danach beginnt die Rückentwicklung
    shrinkPerS: 0.002,     // Rückentwicklung (Wachstum/s) beim Hungern
    regressToG: 0.15,      // bis hierhin schrumpft ein hungernder Raubfisch ("erste Stufe")
    mealGrowth: 0.08,      // Wachstum pro gefressenem Fisch (über 100 % hinaus)
    fancyG: 1.4,           // ab dieser Größe gilt ein Prachtfisch als "prachtvoll"
    fancyIncMult: 4,       // Einkommens-Multiplikator für prachtvolle Fische
  },

  // Schwimm-Animation & Verhalten (js/fishsim.js zieht daraus, Renderer nur Optik)
  SWIM: {
    drag: 0.28,            // Wasserwiderstand pro Sekunde (macht Gleiten sichtbar)
    thrustDecay: 0.55,     // wie schnell ein Flossenschlag verpufft (klein = langes Gleiten)
    burstMinS: 2.6,        // Pause zwischen Schüben beim gemütlichen Schwimmen
    burstMaxS: 5.5,
    fearR: 74,             // Fluchtradius um ausgewachsene Raubfische (scheue Fische mehr)
    restEveryS: [45, 130], // Abstand zwischen Ruhephasen
    restS: [6, 16],        // Dauer einer Ruhephase
    curioEveryS: [20, 60], // Abstand zwischen Deko-Erkundungen
    curioS: [3, 7],
    nibbleEveryS: [6, 16], // Bodenfische zupfen im Sand
    startleR: 230,         // Schreckradius beim Klick aufs Wasser
  },

  // Itemshop: Deko (rein optisch, eigener Render-Layer) und Upgrades
  // (effect wird von js/economy.js ausgewertet). Neues Item: Eintrag anhängen
  // + i18n-Keys item<Id> / itemDesc<Id> in allen Sprachen.
  // Mögliche effect-Keys: incomeMult, capacity, hpRegenMult.
  ITEMS: [
    { id: 'statue', type: 'deco',    price: 1800,  defaultPos: { x: 0.63, y: 0.4 } },
    { id: 'chest',  type: 'deco',    price: 4500,  defaultPos: { x: 0.30, y: 0.4 } },
    { id: 'skull',  type: 'deco',    price: 9000, defaultPos: { x: 0.48, y: 0.4 } },
    { id: 'pineapple', type: 'deco', price: 16000, defaultPos: { x: 0.17, y: 0.35 } },
    // Hintergründe (Endgame): nur EINER ist aktiv, umschaltbar im Itemshop
    { id: 'reef', type: 'bg', price: 500000 },
    { id: 'filter', type: 'upgrade', price: 1500, effect: { incomeMult: 1.15 } },
    { id: 'tankXL', type: 'upgrade', price: 2500, effect: { capacity: 5 } },
    { id: 'medkit', type: 'upgrade', price: 1200, effect: { hpRegenMult: 3 } },
  ],

  // Neues Pack: Eintrag anhängen. Der Shop rendert automatisch daraus.
  // i18n-Keys: pack<Id> und desc<Id> (Id mit großem Anfangsbuchstaben)
  // in ALLEN Sprachen in js/i18n.js ergänzen.
  PACKS: [
    { id: 'basic',   price: 150,  color: '#5fd068', shinyC: 0.02, prevRar: ['common', 'uncommon', 'rare'],
      odds: { common: 0.62, uncommon: 0.25, rare: 0.09, epic: 0.03, legendary: 0.009, mythic: 0.001 } },
    { id: 'deluxe',  price: 1400, color: '#4aa8ff', shinyC: 0.04, prevRar: ['uncommon', 'rare', 'epic'],
      odds: { common: 0.28, uncommon: 0.34, rare: 0.24, epic: 0.10, legendary: 0.032, mythic: 0.008 } },
    { id: 'premium', price: 9000, color: '#c05aff', shinyC: 0.08, prevRar: ['rare', 'epic', 'legendary'],
      odds: { common: 0, uncommon: 0.22, rare: 0.35, epic: 0.26, legendary: 0.13, mythic: 0.04 } },
  ],
};
