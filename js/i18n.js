// Pixelquarium — Übersetzungen & Formatierung
// Neue Sprache: PQ.i18n.addLanguage('fr', {...}) oder Eintrag in LANGS.
// Fehlende Keys fallen automatisch auf Englisch zurück — eine unvollständige
// Übersetzung bricht nichts.
window.PQ = window.PQ || {};

PQ.i18n = (function () {
  const LANGS = {
    de: {
      shop: 'Pack-Shop', settings: 'Optionen', shopTitle: 'Fisch-Packs',
      feed: 'Füttern', close: 'Schließen', ok: 'Weiter', revealTitle: 'Neue Fische!',
      growth: 'Wachstum', income: 'Einkommen', sellFor: 'Verkaufen für',
      shiny: 'SHINY', export: 'Export', import: 'Import', reset: 'Spielstand löschen', confirm: 'Sicher? Nochmal klicken',
      lang: 'Sprache: Deutsch', paletteB: 'Farben: Bunt & Knallig', paletteP: 'Farben: Pastell & Soft',
      soundOn: 'Sound: An', soundOff: 'Sound: Aus',
      tankFull: 'Aquarium voll! Verkaufe Fische.', notEnough: 'Nicht genug Münzen!',
      offline: 'Willkommen zurück! Offline verdient: ', sold: 'Verkauft: +', fed: 'Fütterungszeit! 60s Wachstums-Boost',
      imported: 'Spielstand geladen!', badFile: 'Datei ungültig.', fishLabel: 'Fische',
      packBasic: 'Basis-Pack', packDeluxe: 'Deluxe-Pack', packPremium: 'Premium-Pack',
      descBasic: '3 Fische. Meist gewöhnlich, mit etwas Glück mehr.',
      descDeluxe: '3 Fische. Gute Chancen auf Selten & Episch.',
      descPremium: '3 Fische. Nur Selten oder besser. Beste Shiny-Chance!',
      adult: 'Ausgewachsen',
      tabMain: 'Aquarium', tabPred: 'Spezialbecken', becken: 'Becken', mainTank: 'Haupttank',
      tankLabel: 'Tank', emptyTank: 'leer', hunger: 'Hunger',
      mood: 'Laune',
      itemPlantfan: 'Fächerpflanze', itemDescPlantfan: 'Breitblättrige Pflanze für ein Spezialbecken.',
      itemPlantgrass: 'Nadelgras', itemDescPlantgrass: 'Feines Grasbüschel für ein Spezialbecken.',
      itemScallop: 'Jakobsmuschel', itemDescScallop: 'Geriffelte Muschel — öffnet und schließt sich langsam.',
      tankDeco: 'Becken-Deko', tankDecoMax: 'In diesem Becken ist kein Platz mehr dafür!',
      tankDecoHint: 'Becken wählen (Rechtsklick im Becken entfernt wieder):', aquarium: 'Aquarium',
      predRival: '⚔ In diesem Becken sitzt schon ein Raubfisch — sie werden um das Revier kämpfen!',
      duelLost: ' hat den Revierkampf verloren',
      newsTitle: 'Was ist neu?', newsSub: (v) => 'Alle Neuerungen in Version ' + v, newsClose: 'Los geht\'s',
      weedRemoved: 'Wasserlinsen abgefischt', weedBase: 'Die Start-Wasserlinsen bleiben im Becken',
      moodVeryHappy: 'Sehr glücklich', moodHappy: 'Glücklich', moodOk: 'Zufrieden',
      moodSad: 'Unglücklich', moodVerySad: 'Sehr unglücklich',
      moodHungry: 'hungrig', moodOverfed: 'überfüttert', moodOvergrown: 'Becken zugewachsen', moodHurt: 'verletzt',
      moodHintHungry: 'Mindestens einmal pro Stunde füttern hält die Fische glücklich.',
      moodHintOverfed: 'Mehr als 10 Fütterungen pro Stunde sind zu viel — die Fische sind überfüttert.',
      moodHintOvergrown: 'Das Aquarium ist zugewachsen — Pflanzen zurückschneiden.',
      moodHintHurt: 'Bissverletzungen drücken die Laune, bis sie ausgeheilt sind.',
      starved: ' ist verhungert!',
      beckenFull: 'Becken voll (max. 3 Fische)!',
      fancyBadge: 'PRACHTVOLL',
      screensaver: 'Screensaver-Schutz (zufällige Blasen, Bildschirm bleibt an)',
      myFish: 'Meine Fische', fishListHint: 'Klick auf die Zeile markiert den Fisch — Klick auf Art, Wertigkeit oder Tank filtert die Liste.',
      species: 'Art', rarityLabel: 'Wertigkeit', allLabel: 'alle', noMatch: 'Kein Fisch passt zum Filter.',
      fishdex: 'Fischdex', dexHint: 'Arten werden aufgedeckt, sobald ein Exemplar ausgewachsen ist. Der Steckbrief zeigt Verhalten, Vorlieben und Verdienst.',
      perMin: 'Pro Minute', perMinUnit: '/min',
      predator: 'RAUBFISCH', predRisk: 'Raubfisch-Risiko', eaten: ' wurde gefressen!', hp: 'Zustand',
      resetShort: 'Reset', confirmShort: 'Sicher?',
      itemsTitle: 'Gegenstände', owned: 'Gekauft', deco: 'Deko', upgrade: 'Upgrade',
      place: 'Platzieren', decoRemoved: 'Deko entfernt — im Shop wieder platzierbar',
      itemsHint: 'Deko im Tank: Ziehen zum Verschieben, Rechtsklick zum Entfernen.',
      swimAnim: 'Schwimmanimation',
      waterFx: 'Wasserreflexionen',
      showTopbar: 'Menüleiste immer anzeigen (sonst einblenden, wenn die Maus an den oberen Rand fährt)',
      exportHintOpt: 'Erinnerung an den Export (alle ~2 Stunden ohne Export)',
      exportHint: 'Dein Spielstand liegt nur in diesem Browser — ohne aktuellen Export gehen die Spieldaten verloren, wenn die Browserdaten gelöscht werden.',
      exportNow: 'Jetzt exportieren', later: 'Später',
      itemStatue: 'Stein-Statue', itemDescStatue: 'Deko: alte Statue fürs Aquarium.',
      itemChest: 'Schatztruhe', itemDescChest: 'Deko: blubbernde Schatztruhe.',
      itemSkull: 'Totenschädel', itemDescSkull: 'Deko: steinerner Schädel — die Augenhöhlen dienen Höhlenfischen als Versteck.',
      background: 'Hintergrund', bgActivate: 'Aktivieren', bgActive: 'Aktiv',
      itemReef: 'Korallenriff', itemDescReef: 'Hintergrund: hohes Riff in drei Tiefenstufen — Hirn-, Geweih- und Fächerkorallen, Röhrenschwämme, Anemonen und ferne Fischschwärme.',
      itemPineapple: 'Ananashaus', itemDescPineapple: 'Deko: gelbes Ananashaus — Tür und Fenster dienen Höhlenfischen als Versteck.',
      itemFilter: 'Wasserfilter', itemDescFilter: '+15% Einkommen.',
      itemTankXL: 'Tank-Ausbau', itemDescTankXL: '+5 Fischplätze.',
      itemMedkit: 'Aqua-Apotheke', itemDescMedkit: 'Fische heilen 3× schneller.',
    },
    en: {
      shop: 'Pack Shop', settings: 'Options', shopTitle: 'Fish Packs',
      feed: 'Feed', close: 'Close', ok: 'Continue', revealTitle: 'New fish!',
      growth: 'Growth', income: 'Income', sellFor: 'Sell for',
      shiny: 'SHINY', export: 'Export', import: 'Import', reset: 'Delete save', confirm: 'Sure? Click again',
      lang: 'Language: English', paletteB: 'Colors: Bright & Bold', paletteP: 'Colors: Pastel & Soft',
      soundOn: 'Sound: On', soundOff: 'Sound: Off',
      tankFull: 'Tank is full! Sell some fish.', notEnough: 'Not enough coins!',
      offline: 'Welcome back! Earned offline: ', sold: 'Sold: +', fed: 'Feeding time! 60s growth boost',
      imported: 'Save loaded!', badFile: 'Invalid file.', fishLabel: 'Fish',
      packBasic: 'Basic Pack', packDeluxe: 'Deluxe Pack', packPremium: 'Premium Pack',
      descBasic: '3 fish. Mostly common, maybe lucky.',
      descDeluxe: '3 fish. Good odds for Rare & Epic.',
      descPremium: '3 fish. Rare or better only. Best shiny odds!',
      adult: 'Adult',
      tabMain: 'Aquarium', tabPred: 'Special Tanks', becken: 'Tank', mainTank: 'Main tank',
      tankLabel: 'Tank', emptyTank: 'empty', hunger: 'Hunger',
      mood: 'Mood',
      itemPlantfan: 'Fan Plant', itemDescPlantfan: 'Broad-leaved plant for one special tank.',
      itemPlantgrass: 'Needle Grass', itemDescPlantgrass: 'Fine tuft of grass for one special tank.',
      itemScallop: 'Scallop', itemDescScallop: 'Ribbed shell — opens and closes slowly.',
      tankDeco: 'Tank decor', tankDecoMax: 'No more room for that in this tank!',
      tankDecoHint: 'Choose a tank (right-click in the tank to remove):', aquarium: 'Aquarium',
      predRival: '⚔ There is already a predator in this tank — they will fight over it!',
      duelLost: ' lost the territory fight',
      newsTitle: "What's new?", newsSub: (v) => 'Everything new in version ' + v, newsClose: "Let's go",
      weedRemoved: 'Duckweed skimmed off', weedBase: 'The starter duckweed stays in the tank',
      moodVeryHappy: 'Very happy', moodHappy: 'Happy', moodOk: 'Content',
      moodSad: 'Unhappy', moodVerySad: 'Very unhappy',
      moodHungry: 'hungry', moodOverfed: 'overfed', moodOvergrown: 'tank overgrown', moodHurt: 'injured',
      moodHintHungry: 'Feeding at least once an hour keeps the fish happy.',
      moodHintOverfed: 'More than 10 feedings an hour is too much — the fish are overfed.',
      moodHintOvergrown: 'The aquarium is overgrown — trim the plants.',
      moodHintHurt: 'Bite wounds weigh on the mood until they heal.',
      starved: ' starved!',
      beckenFull: 'Tank is full (max 3 fish)!',
      fancyBadge: 'SPLENDID',
      screensaver: 'Screensaver protection (random bubbles, keeps screen awake)',
      myFish: 'My Fish', fishListHint: 'Click a row to select the fish — click species, rarity or tank to filter.',
      species: 'Species', rarityLabel: 'Rarity', allLabel: 'all', noMatch: 'No fish matches the filter.',
      fishdex: 'Fishdex', dexHint: 'Species are revealed once one has fully grown. The profile shows behaviour, preferences and earnings.',
      perMin: 'Per minute', perMinUnit: '/min',
      predator: 'PREDATOR', predRisk: 'Predator risk', eaten: ' was eaten!', hp: 'Health',
      resetShort: 'Reset', confirmShort: 'Sure?',
      itemsTitle: 'Items', owned: 'Owned', deco: 'Deco', upgrade: 'Upgrade',
      place: 'Place', decoRemoved: 'Deco removed — place it again in the shop',
      itemsHint: 'Deco in the tank: drag to move, right-click to remove.',
      swimAnim: 'Swim animation',
      waterFx: 'Water reflections',
      showTopbar: 'Always show menu bar (otherwise it appears when the mouse reaches the top edge)',
      exportHintOpt: 'Export reminder (every ~2 hours without an export)',
      exportHint: 'Your save only lives in this browser — without a recent export, your game data is lost if the browser data is cleared.',
      exportNow: 'Export now', later: 'Later',
      itemStatue: 'Stone Statue', itemDescStatue: 'Deco: an old statue for the tank.',
      itemChest: 'Treasure Chest', itemDescChest: 'Deco: a bubbling treasure chest.',
      itemSkull: 'Skull', itemDescSkull: 'Deco: a stone skull — its eye sockets shelter cave fish.',
      background: 'Background', bgActivate: 'Activate', bgActive: 'Active',
      itemReef: 'Coral Reef', itemDescReef: 'Background: a tall reef in three depth layers — brain, staghorn and fan corals, tube sponges, anemones and distant fish shoals.',
      itemPineapple: 'Pineapple House', itemDescPineapple: 'Deco: a yellow pineapple house — its door and windows shelter cave fish.',
      itemFilter: 'Water Filter', itemDescFilter: '+15% income.',
      itemTankXL: 'Tank Upgrade', itemDescTankXL: '+5 fish slots.',
      itemMedkit: 'Aqua Medkit', itemDescMedkit: 'Fish heal 3× faster.',
    },
  };

  // Aktive Sprache lebt im Spielstand (PQ.state.S.lang) — hier nur lesen.
  const lang = () => (PQ.state ? PQ.state.S.lang : 'de');

  function t(key) {
    const L = LANGS[lang()] || LANGS.en;
    return L[key] !== undefined ? L[key] : (LANGS.en[key] !== undefined ? LANGS.en[key] : key);
  }
  function addLanguage(id, dict) { LANGS[id] = dict; }
  function languages() { return Object.keys(LANGS); }
  function nextLang() { // zyklisch durch alle registrierten Sprachen
    const ids = languages();
    return ids[(ids.indexOf(lang()) + 1) % ids.length];
  }
  const locale = () => (lang() === 'de' ? 'de-DE' : 'en-US');
  const fmt = (n) => Math.floor(n).toLocaleString(locale());
  const fmtInc = (v) => (v < 10 ? v.toFixed(2).replace('.', lang() === 'de' ? ',' : '.') : fmt(v)) + '/s';

  return { t, addLanguage, languages, nextLang, lang, fmt, fmtInc };
})();
