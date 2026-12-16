// Pixelquarium — zentrale Konfiguration & Tuning
// Alle Gameplay-Zahlen leben hier. Neue Packs, andere Preise, Balancing:
// nur diese Datei anfassen, keine Logik.
window.PQ = window.PQ || {};

PQ.config = {
  GAME_VERSION: '0.9.1.2',  // siehe CHANGELOG.md
  // "Was ist neu"-Fenster: erscheint einmal, wenn ein Spielstand zum ersten Mal
  // mit dieser Spielversion geöffnet wird (State-Feld S.seenVer).
  RELEASE_NOTES: {
    version: '0.9.1.2',
    de: [
      '🛒 Neuer Shop: alles in einem Fenster mit Reitern — Fisch-Packs, Aquarium-Deko, Becken-Deko, Technik und Garnelen',
      '🪙 Dein Kontostand steht immer oben; zu teure Angebote sind ausgegraut und zeigen, wie viel noch fehlt',
      '🌿 Becken-Deko: erst das Becken wählen, dann kaufen — die Karte zeigt, wie viel davon schon drin ist',
      '🎁 Neu: die Seestern-Überraschung (30.000 Münzen)! Pack das Paket aus und finde heraus, welcher Seestern drin ist: 5 Formen, 9 Farben und 4 Muster, von gewöhnlich bis legendär',
      '⭐ Seesterne gleiten gemächlich über den Sand, futtern Reste, klettern an der Frontscheibe hoch (dann siehst du ihre Unterseite mit den winzigen Füßchen) und winken, wenn du sie anklickst',
      '📦 Bis zu 3 Seesterne gleichzeitig im Aquarium, der Rest wartet im Lager unter „Meine Fische“. Einlagern, einsetzen und verkaufen geht jederzeit',
      '🐌 Außerdem seit 0.9.1.1: Wasserschnecken kriechen als blinde Passagiere ins Aquarium und knabbern an den Pflanzen',
    ],
    en: [
      '🛒 New shop: everything in one window with tabs — fish packs, aquarium decor, tank decor, tech and shrimp',
      '🪙 Your balance is always shown at the top; offers you cannot afford are greyed out and show how much is missing',
      '🌿 Tank decor: pick the tank first, then buy — the card shows how many are already in it',
      '🎁 New: the starfish surprise (30,000 coins)! Unwrap the package and find out which starfish is inside: 5 shapes, 9 colors and 4 patterns, from common to legendary',
      '⭐ Starfish glide slowly over the sand, eat leftovers, climb up the front glass (showing their underside with tiny tube feet) and wave when you click them',
      '📦 Up to 3 starfish in the aquarium at once, the rest waits in storage under “My Fish”. Store, put back and sell any time',
      '🐌 Also since 0.9.1.1: water snails sneak into the aquarium as stowaways and nibble on the plants',
    ],
  },

  SAVE_KEY: 'pixelquarium.save',
  EXPORT_HINT_MS: 2 * 3600 * 1000, // Export-Erinnerung, wenn der letzte Export (oder das Wegklicken) älter ist
  SAVE_VERSION: 17,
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
    trimCoinIncS: 20,     // Schnittgut: ein voller Schnitt bringt so viele Sekunden aktuelles Einkommen …
    trimCoinMin: 5,       // … mindestens aber so viele Münzen (anteilig, wenn weniger abgeschnitten wird)
    shinyIncMult: 8,      // Einkommens-Multiplikator für Shiny
    shinySellMult: 10,    // Verkaufs-Multiplikator für Shiny
    predShinyMult: 0.15, // Raubfische können shiny sein, aber nur mit 15 % der normalen Chance
  },

  // Raubfische (Arten mit pred:true in fishdata.js): fressen ausgewachsen
  // kein Futter mehr, sondern greifen andere Fische an.
  // Wasserlinsen an der Oberfläche: die Start-Cluster bleiben immer im Becken
  // (und wachsen nach), alles darüber vermehrt sich und muss abgefischt werden.
  WEED: {
    baseCount: 5,          // Start-Cluster — nicht entfernbar
    max: 26,               // Obergrenze an Clustern
    spreadS: 150,          // Sekunden bis zum nächsten Cluster (bei wenig Bewuchs)
    spreadPerCluster: 4,   // je vorhandener Cluster geht es schneller
    spreadMinS: 40,        // aber nie schneller als das
  },

  // Laune der Fische (0 = sehr unglücklich, 1 = sehr glücklich). Speist sich aus
  // Fütterungsrhythmus, Pflanzenbewuchs und Verletzungen; wirkt aufs Einkommen.
  MOOD: {
    feedWindowMs: 3600000, // Betrachtungsfenster: eine Stunde
    overfeedFrom: 10,      // ab der 11. Fütterung in dieser Stunde: Überfütterung
    overfeedPer: 0.14,     // Abzug pro Fütterung über der Grenze
    starveDrop: 0.55,      // maximaler Abzug, wenn länger nicht gefüttert wurde
    starveFullAfterH: 3,   // nach so vielen Stunden ohne Futter ist der Abzug voll
    overgrownFrom: 0.9,    // ab diesem Durchschnittswuchs gilt das Becken als zugewachsen
    overgrownDrop: 0.35,   // maximaler Abzug durch zugewachsenes Becken
    injuryDrop: 0.6,       // Abzug bei völlig zerbissenem Fisch (skaliert mit hp)
    incMin: 0.55,          // Einkommensfaktor bei Laune 0
    incMax: 1.35,          // Einkommensfaktor bei Laune 1
  },

  PRED: {
    spawnWeight: 0.45,    // Raubfisch-Arten werden beim Ziehen untergewichtet (1 = normal)
    hungerMinS: 20,       // Mindestabstand zwischen Angriffen (Sekunden)
    hungerVarS: 25,       // + Zufallsanteil
    biteDmg: 0.34,        // Schaden pro Biss (1.0 = volle Gesundheit)
    hpRegenPerS: 0.003,   // langsame Heilung angebissener Fische
    babyLungeChance: 0.3, // Frühwarnzeichen: Scheinangriffe als Jungfisch
  },

  // Raubfischbecken: 6 Einzelbecken (Tank 1–6; 0 = Haupttank). Dort wächst ein
  // Raubfisch über 100 % hinaus, muss aber gelegentlich mit zugewiesenen normalen
  // Fischen gefüttert werden. Hungert er zu lange, stirbt er NICHT, sondern
  // entwickelt sich bis zur ersten Stufe zurück und muss erst wieder mit normalem
  // Futter großgezogen werden.
  // Mehrere Raubfische in einem Becken sind erlaubt: sobald zwei ausgewachsen
  // sind, bekämpfen sie sich, bis nur einer übrig bleibt (duel*).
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
    duelBiteDmg: 0.3,      // Schaden pro Biss im Revierkampf zweier Raubfische
    duelMinS: 4,           // Mindestabstand zwischen Bissen im Kampf (Sekunden)
    duelVarS: 5,           // + Zufallsanteil
    duelSizeEdge: 0.5,     // Größenvorteil: der größere Fisch teilt bis zu 50 % stärker aus
    duelAgility: 0.45,     // Ausgleich: der kleinere beißt bis zu 45 % häufiger …
    duelSpeedEdge: 0.35,   // … und schwimmt im Kampf bis zu 35 % wendiger
  },

  // Garnelen (js/shrimp.js = Regeln & Erbgang, js/shrimpsim.js = Bewegung,
  // js/shrimpdraw.js = Zeichnen + Aufzuchtbecken-Ansicht).
  // Ablauf: Mit jedem neuen Fisch/Item können Garnelen-Eier ins Aquarium
  // kommen. Sie schlüpfen nach hatchS; die Babys werden von den Fischen gefressen,
  // bis der Spieler sie anklickt und so ins Aufzuchtbecken rettet. Dort wachsen
  // sie heran und dürfen ausgewachsen zurück ins Aquarium. Nur dort legen
  // ausgewachsene Weibchen (mit einem Männchen im Becken) wieder Eier.
  SHRIMP: {
    eggChanceFish: 0.1,    // Chance auf ein Gelege je neuem Fisch aus einem Pack
    eggChanceItem: 0.3,    // … je gekauftem Item, das ins Aquarium kommt
    wildClutch: [2, 4],    // Eier in einem eingeschleppten Gelege
    introClutch: [1, 3],   // Eier im Start-Gelege, das jeder Spielstand einmal bekommt (v0.9)
    bredClutch: [3, 6],    // Eier in einem selbst gezogenen Gelege
    hatchS: [7200, 10800], // Sekunden bis zum Schlüpfen (2–3 h; läuft auch offline bis kurz vorher)
    hatchHoldS: 20,        // offline/Tab im Hintergrund: bleiben so kurz vor dem Schlüpfen stehen
    hatchWarnS: 25,        // Vorwarnung kurz vor dem Schlüpfen
    graceS: 6,             // so lange bemerken die Fische frisch Geschlüpfte noch nicht
    noticeS: [3, 11],      // je Fisch: Abstand, bis er wieder nach Babys Ausschau hält
    huntR: 230,            // Sichtweite der Fische für Garnelenbabys (px)
    chaseS: [4, 7],        // so lange verfolgt ein Fisch ein Baby, dann gibt er auf
    flipR: 52,             // kommt ein Fisch näher, schnellt das Baby rückwärts davon
    flipCdS: [1.6, 3.2],   // Erholung zwischen zwei Fluchtsprüngen
    hideS: [4, 11],        // Jungtiere verstecken sich so lange in Pflanzen, Deko und Moos …
    outS: [2.5, 6],        // … und wagen sich dann so lange heraus (versteckt = für Fische unsichtbar)
    unseenEatPerS: 1 / 30, // Fressrate je Baby, wenn das Aquarium gerade nicht gezeichnet wird
    predEatPerS: 1 / 900,  // … je ausgewachsener Garnele, solange ein ausgewachsener Raubfisch im Aquarium ist
    predNoticeMult: 4,     // Raubfische schauen seltener nach Garnelen als hungrige Jungfische
    predFleeR: 90,         // ausgewachsene Garnelen springen vor Raubfischen in diesem Abstand weg
    growS: 10800,          // Sekunden vom Schlupf bis ausgewachsen (3 h ohne Futter/Boost/Zubehör)
    pelletGrowth: 0.005,   // Wachstum je gefressenem Pellet
    sexVisibleG: 0.6,      // ab diesem Wachstum erkennt man Männchen/Weibchen
    nurseryCap: 12,        // Plätze im Zuchtbecken
    nurseryPrice: 2500,    // Umbau eines leeren Spezialbeckens zum Zuchtbecken
    // Zubehör fürs Zuchtbecken (Itemshop, je einmal): grow = Wachstumsbonus,
    // hide = bietet den Jungtieren Verstecke
    gear: [
      { id: 'sponge', price: 1800, grow: 0.3 },
      { id: 'moss',   price: 1200, grow: 0.15, hide: true },
      { id: 'stems',  price: 900,  grow: 0.1 },
      { id: 'leaf',   price: 600,  grow: 0.1 },
      { id: 'tube',   price: 700,  grow: 0.05, hide: true },
    ],
    maxShrimp: 40,         // Obergrenze aller Garnelen (inkl. Eier)
    mateS: [30, 90],       // Weibchen + Männchen im Aquarium: so lange bis zur Paarung
    carryS: 90,            // so lange trägt ein Weibchen die Eier unterm Schwanz
    breedCdS: 480,         // Pause nach dem Ablegen, bevor sie wieder trägt
    incBase: 0.03,         // Einkommen/s einer ausgewachsenen Wildfarben-Garnele (vor incomeScale)
    sellBase: 40,          // Verkaufswert einer ausgewachsenen Wildfarben-Garnele (vor sellScale)
    mutate: 0.03,          // Chance je Erbanlage, beim Nachwuchs in eine zufällige Farbe zu springen
    patMutate: 0.05,       // Chance auf ein neues Muster beim Nachwuchs
    glitterWild: 0.03,     // Glitzer bei eingeschleppten Garnelen
    glitterInherit: 0.35,  // Glitzer, wenn ein Elternteil glitzert
    glitterNew: 0.015,     // Glitzer als spontane Mutation
    qDrift: [-0.1, 0.16],  // Farbintensität des Nachwuchses = Elternmittel + Zufall (leicht aufwärts)
  },

  // Wasserschnecken (js/snails.js): blinde Passagiere ohne Vermehrung. Kleines
  // Einkommen je Art (seltener = mehr), verkaufbar; sie knabbern Pflanzen an.
  // Seesterne aus dem Überraschungspaket (js/starfish.js). Seltenheit = Summe der
  // Punkte aus Form + Farbe + Muster, eingeordnet über tiers. w = Ziehgewicht.
  STARFISH: {
    boxPrice: 30000,
    maxOut: 3,           // höchstens so viele gleichzeitig im Aquarium, der Rest im Lager
    speed: 3,            // Kriechtempo in px/s
    // fw = Armbreite an der Scheibe, ex = wie schnell der Arm schmaler wird, disc = Scheibenradius
    forms: [
      { id: 'classic', arms: 5, len: 15,   fw: 7.6,  ex: 0.8,  disc: 7.2, pts: 0, w: 40 },
      { id: 'cushion', arms: 5, len: 10.5, fw: 11.5, ex: 0.55, disc: 9.6, pts: 1, w: 22 },
      { id: 'slim',    arms: 5, len: 18.5, fw: 4.6,  ex: 0.9,  disc: 5.4, pts: 1, w: 20 },
      { id: 'six',     arms: 6, len: 14,   fw: 6.8,  ex: 0.8,  disc: 7.6, pts: 2, w: 12 },
      { id: 'sun',     arms: 9, len: 12.5, fw: 5.2,  ex: 0.75, disc: 9.2, pts: 3, w: 6 },
    ],
    // Grundfarben bewusst gedämpft (passen zur übrigen Deko); knob/accent optional
    colors: [
      { id: 'red',    base: '#bf4a36', pts: 0, w: 22 },
      { id: 'orange', base: '#c8702e', pts: 0, w: 22 },
      { id: 'yellow', base: '#c9a23a', pts: 1, w: 12 },
      { id: 'pink',   base: '#c45f82', pts: 1, w: 12 },
      { id: 'purple', base: '#7f55a8', pts: 1, w: 10 },
      { id: 'blue',   base: '#3f6fb8', pts: 2, w: 8 },
      { id: 'teal',   base: '#2f9a92', pts: 2, w: 7 },
      { id: 'choco',  base: '#cdb08a', knob: '#4a2a18', accent: '#5a3420', pts: 2, w: 5 },
      { id: 'gold',   base: '#d6a83a', pts: 4, w: 2, shiny: true },
    ],
    patterns: [
      { id: 'plain', pts: 0, w: 50 },
      { id: 'spots', pts: 1, w: 22 },
      { id: 'bands', pts: 1, w: 16 },
      { id: 'tips',  pts: 1, w: 12 },
    ],
    tiers: [[0, 'common'], [2, 'uncommon'], [3, 'rare'], [4, 'epic'], [6, 'legendary']], // ≈ 34 / 30 / 21 / 14 / 1,4 %
    sell: { common: 15000, uncommon: 25000, rare: 46000, epic: 100000, legendary: 250000 }, // vor ECON.sellScale
  },

  SNAILS: {
    chanceFish: 0.06,      // Chance je neuem Fisch aus einem Pack (höchstens eine je Pack)
    chanceItem: 0.12,      // Chance je Item, das ins Aquarium kommt
    max: 10,               // mehr passen nicht ins Becken
    speed: 4,              // Kriechtempo (px/s) — Schnecken eben
    scale: 3,              // Pixel je Rasterpunkt
    plantChance: 0.45,     // Anteil der Ausflüge, die zu einer Pflanze führen
    eatS: [40, 120],       // so lange knabbert sie oben an der Pflanze
    eatPerS: 0.0006,       // so viel Wachstum nimmt sie der Pflanze pro Sekunde
    slowRegrowS: 900,      // so lange wächst eine angeknabberte Pflanze langsamer nach …
    regrowMult: 0.35,      // … mit diesem Faktor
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
    proberChance: 0.65,    // Anteil der Fische, die den Sand untersuchen
    weederChance: 0.5,     // Anteil der Fische, die die Wasserlinsen inspizieren
    probeEveryS: [14, 42], // Abstand zwischen "Sand untersuchen"-Ausflügen
    weedEveryS: [16, 44],  // Abstand zwischen Wasserlinsen-Besuchen
    probeShare: 0.12,      // höchstens dieser Anteil der Fische untersucht gleichzeitig
    weedShare: 0.12,       // dito für die Wasserlinsen (mindestens ein Fisch)
    weedHoldS: [2, 3.6],   // so lange stupsen sie oben an den Linsen
    probeHoldS: [2.6, 4.5],// so lange schwebt ein Fisch dabei über dem Boden
    probeReachPx: 46,      // so dicht am Sand wirbelt die Wolke auf
    startleR: 230,         // Schreckradius beim Klick aufs Wasser
  },

  // Itemshop: Deko (rein optisch, eigener Render-Layer) und Upgrades
  // (effect wird von js/economy.js ausgewertet). Neues Item: Eintrag anhängen
  // + i18n-Keys item<Id> / itemDesc<Id> in allen Sprachen.
  // Mögliche effect-Keys: incomeMult, capacity, hpRegenMult.
  // requires: Item-ID, die vorher gekauft sein muss (Shop zeigt es gesperrt).
  ITEMS: [
    { id: 'statue', type: 'deco',    price: 1800,  defaultPos: { x: 0.63, y: 0.4 } },
    { id: 'chest',  type: 'deco',    price: 4500,  defaultPos: { x: 0.30, y: 0.4 } },
    { id: 'skull',  type: 'deco',    price: 9000, defaultPos: { x: 0.48, y: 0.4 } },
    { id: 'pineapple', type: 'deco', price: 16000, defaultPos: { x: 0.17, y: 0.35 } },
    // Seestern-Überraschungspaket: beliebig oft kaufbar, Inhalt zufällig (js/starfish.js, STARFISH)
    { id: 'starfish', type: 'deco', price: 30000, box: true },
    // Hintergründe (Endgame): nur EINER ist aktiv, umschaltbar im Itemshop
    { id: 'reef', type: 'bg', price: 500000 },
    { id: 'amazon', type: 'bg', price: 750000 },
    // Becken-Deko ('tankdeco'): mehrfach kaufbar und je Becken gezählt
    // (tanks: 'pred' = nur Spezialbecken, 'all' = auch das Aquarium).
    // Bestand steht in S.tankDeco[tank][id]; max = Obergrenze pro Becken.
    // grow: true = wächst nach und lässt sich per Klick zurückschneiden
    { id: 'plantfan',   type: 'tankdeco', price: 900,  tanks: 'pred', max: 4, grow: true },
    { id: 'plantgrass', type: 'tankdeco', price: 700,  tanks: 'pred', max: 5, grow: true },
    { id: 'scallop',    type: 'tankdeco', price: 2600, tanks: 'all',  max: 3 },
    // Platzierbar: 'defaultPos' macht ein Item zur Boden-Deko (unabhängig vom Typ)
    { id: 'filter', type: 'upgrade', price: 1500, effect: { incomeMult: 1.15 }, defaultPos: { x: 0.42, y: 0.45 } },
    { id: 'tankXL', type: 'upgrade', price: 2500, effect: { capacity: 5 } },
    { id: 'tankXXL', type: 'upgrade', price: 20000, effect: { capacity: 5 }, requires: 'tankXL' },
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
