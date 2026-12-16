// Pixelquarium — Steckbrief-Texte für den Fischdex
// Baut aus den Art-Eigenschaften (Form, Raubfisch, Höhlenbewohner, Rarität,
// Tag/Nacht-Rhythmus, Einkommen, Wachstum) drei kurze Sätze:
// Verhalten · Vorlieben · Geld. Keine Texte pro Art pflegen — die Arten werden
// prozedural erzeugt, also werden auch die Beschreibungen komponiert.
// Neue Sprache: Block in TEXT ergänzen (Schlüssel wie in js/i18n.js).
window.PQ = window.PQ || {};

PQ.fishlore = (function () {
  const D = () => window.PQ_DATA;

  // Verhaltensbild je Körperform
  const SHAPE = {
    de: {
      round: 'schwimmt gemächlich und bleibt gern in der Beckenmitte',
      oval: 'zieht ruhige Bahnen durch das ganze Becken',
      long: 'gleitet zügig und legt weite Strecken zurück',
      flat: 'steht oft fast bewegungslos im Wasser und schießt dann los',
      tall: 'schwebt hochrückig und wendet auf der Stelle',
      tiny: 'flitzt nervös umher und wechselt ständig die Richtung',
      shark: 'patrouilliert unermüdlich am Rand des Beckens',
      angel: 'rudert majestätisch mit den Brustflossen',
      betta: 'gleitet mit weit gespreizten Schleierflossen durchs Becken',
      puffer: 'tuckert rundlich und lässt sich von nichts hetzen',
      eel: 'schlängelt dicht über dem Boden entlang',
      seahorse: 'schwebt aufrecht und gemächlich, die kleine Rückenflosse flattert unermüdlich',
    },
    en: {
      round: 'cruises calmly and prefers the middle of the tank',
      oval: 'traces steady laps across the whole tank',
      long: 'glides fast and covers long distances',
      flat: 'hovers almost motionless, then darts off',
      tall: 'floats high-backed and turns on the spot',
      tiny: 'zips around nervously, changing direction constantly',
      shark: 'patrols the edges of the tank tirelessly',
      angel: 'rows along majestically with its pectoral fins',
      betta: 'drifts through the tank with its veil fins spread wide',
      puffer: 'putters about round and unhurried',
      eel: 'snakes along close to the bottom',
      seahorse: 'drifts upright and unhurried, its little dorsal fin fluttering nonstop',
    },
  };

  const TEXT = {
    de: {
      diel: {
        day: 'Tagaktiv — am Tag unterwegs, nachts ruht sie.',
        night: 'Nachtaktiv — wird munter, wenn das Licht ausgeht.',
        crep: 'Dämmerungsaktiv — am liebsten in der Morgen- und Abendstunde.',
      },
      pred: 'Ausgewachsen jagt sie ihre Beckennachbarn — im Spezialbecken wächst sie bis 180 %.',
      cave: 'Lebt zurückgezogen in Höhlen, holt Futter nur in Lochnähe und ist dort vor Räubern sicher.',
      shy: 'Eher scheu: hält Abstand zu Raubfischen und sucht Deckung.',
      bold: 'Neugierig: inspiziert Deko und kommt beim Füttern zuerst.',
      likes: 'Vorlieben',
      likesFood: 'frisst gierig Trockenfutter',
      likesPlants: 'hält sich gern zwischen Pflanzen auf',
      likesDeco: 'inspiziert gern Deko-Stücke',
      likesCave: 'braucht Höhlen (Lochstein, Schädel, Ananashaus)',
      likesOpen: 'braucht freies Schwimmwasser',
      money: (min, sell, grow) =>
        'Verdient ausgewachsen etwa ' + min + ' Münzen pro Minute, Verkaufswert ca. ' + sell +
        '. Vom Baby bis ausgewachsen dauert es rund ' + grow + '.',
      grow: (m) => (m < 60 ? m + ' Minuten' : Math.round(m / 60 * 10) / 10 + ' Stunden'),
    },
    en: {
      diel: {
        day: 'Diurnal — active during the day, resting at night.',
        night: 'Nocturnal — comes alive once the lights go out.',
        crep: 'Crepuscular — happiest at dawn and dusk.',
      },
      pred: 'Once grown it hunts its tank mates — in a special tank it grows to 180 %.',
      cave: 'Lives tucked away in caves, only feeds near the entrance and is safe from predators there.',
      shy: 'Rather shy: keeps its distance from predators and seeks cover.',
      bold: 'Curious: inspects decorations and is first in line at feeding time.',
      likes: 'Likes',
      likesFood: 'gobbles up dry food',
      likesPlants: 'likes to stay among plants',
      likesDeco: 'enjoys inspecting decorations',
      likesCave: 'needs caves (holed rock, skull, pineapple house)',
      likesOpen: 'needs open swimming space',
      money: (min, sell, grow) =>
        'Fully grown it earns about ' + min + ' coins per minute, sale value around ' + sell +
        '. Growing from baby to adult takes roughly ' + grow + '.',
      grow: (m) => (m < 60 ? m + ' min' : Math.round(m / 60 * 10) / 10 + ' h'),
    },
  };

  const langOf = () => (PQ.i18n.lang() === 'de' ? 'de' : 'en');

  // Einkommen einer ausgewachsenen, normalen Ausprägung pro Minute
  function incPerMin(sp) {
    return sp.inc * 1 * PQ.config.ECON.incomeScale * 60;
  }

  function describe(sp) {
    const L = langOf(), T = TEXT[L], fmt = PQ.i18n.fmt;
    const parts = [];
    // 1. Verhalten (+ Tag/Nacht steht als Badge an der Karte)
    const move = SHAPE[L][sp.shape] || SHAPE[L].oval;
    parts.push(move.charAt(0).toUpperCase() + move.slice(1) + '. ' +
      (sp.pred ? T.pred : sp.cave ? T.cave : (sp.rarity === 'common' || sp.rarity === 'uncommon' ? T.bold : T.shy)));
    // 2. Vorlieben
    const likes = [];
    likes.push(sp.pred ? (L === 'de' ? 'lebende Fische' : 'live fish') : T.likesFood);
    likes.push(sp.cave ? T.likesCave : (sp.shape === 'tiny' || sp.shape === 'eel' || sp.shape === 'seahorse' ? T.likesPlants : T.likesOpen));
    if (!sp.cave && !sp.pred) likes.push(T.likesDeco);
    parts.push(T.likes + ': ' + likes.join(', ') + '. ' + T.diel[sp.diel || 'day']);
    // 3. Geld
    const grow = T.grow(Math.max(1, Math.round(sp.grow * PQ.config.ECON.growScale / 60)));
    parts.push(T.money(fmt(incPerMin(sp)), fmt(sp.sell * PQ.config.ECON.sellScale), grow));
    return parts;
  }

  // Kurzlabel für Badges/Listen
  function dielLabel(sp) {
    const L = langOf();
    const map = L === 'de'
      ? { day: 'TAGAKTIV', night: 'NACHTAKTIV', crep: 'DÄMMERUNG' }
      : { day: 'DIURNAL', night: 'NOCTURNAL', crep: 'CREPUSCULAR' };
    return map[sp.diel || 'day'];
  }

  return { describe, dielLabel, incPerMin };
})();
