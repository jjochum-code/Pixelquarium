# Pixelquarium — Architektur

Vanilla JS, kein Build-Step, läuft direkt von `file://`. Module sind plain
Scripts, die sich unter dem `PQ.*`-Namespace registrieren und in
Abhängigkeits-Reihenfolge in `index.html` geladen werden.

## Module

| Datei | Namespace | Verantwortung |
|---|---|---|
| `fishdata.js` | `PQ_DATA` | Spezies-Daten, Raritäten, prozeduraler Pixel-Sprite-Renderer |
| `js/config.js` | `PQ.config` | **Alle** Gameplay-Zahlen: Packs, Preise, Raten, Caps |
| `js/events.js` | `PQ.events` | Minimaler Pub/Sub-Bus (`on`, `emit`) — entkoppelt Logik von UI |
| `js/i18n.js` | `PQ.i18n` | Übersetzungen (`t(key)` mit EN-Fallback), Zahlformatierung |
| `js/state.js` | `PQ.state` | Spielzustand `S`, UI-Session, Save/Load mit **versionierten Migrationen**, Import/Export/Reset, Offline-Fortschritt |
| `js/sound.js` | `PQ.sound` | WebAudio; Sounds als Daten-Registry `SOUNDS` |
| `js/economy.js` | `PQ.economy` | Spielregeln: Einkommen, Verkauf, Packs, Füttern, Klick-Bonus, Sim-Step |
| `js/fishsim.js` | `PQ.fishsim` | Verhalten & Physik: Fischbewegung, Pellets, Blasen, FX, Hit-Tests — zeichnet nichts |
| `js/shrimp.js` | `PQ.shrimp` | Garnelen-Regeln: Farbformen & Erbgang, Gelege, Schlupf, Retten, Wachstum, Zucht, Einkommen — kein DOM |
| `js/shrimpsim.js` | `PQ.shrimpsim` | Garnelen-Bewegung (Laufen, Grasen, Paddeln, Fluchtsprung), Futter im Zuchtbecken, Hit-Tests |
| `js/snails.js` | `PQ.snails` | Wasserschnecken: Einschleppen (`reveal`/`item-bought`), Einkommen, Verkauf, Kriechen/Klettern, Pflanzen anknabbern (`regrowMult` bremst das Nachwachsen in `economy.simStep`), Layer `snails` |
| `js/starfish.js` | `PQ.starfish` | Seesterne (`S.stars`, `config.STARFISH`): Überraschungspaket (`buyBox` → Event `star-gift`, UI zeigt das Paket), Varianten Form × Farbe × Muster → Seltenheit/Wert, Lager (`putOut`/`store`/`sell`, höchstens `maxOut` im Aquarium), Pixel-Renderer (Oberseite/Unterseite, Palette aus einer Grundfarbe), Zustandsmaschine je Seestern Sand ↔ Frontscheibe, Layer `starfish` (vor `fish`) und `starfishglass` (vor `bubbles`) |
| `js/shrimpdraw.js` | `PQ.shrimpdraw` | Garnelen-Sprites, Gelege, Layer `shrimp` im Aquarium und das Zuchtbecken (`drawNurseryCell`, eine Zelle der Spezialbecken-Ansicht) |
| `js/renderer.js` | `PQ.renderer` | Canvas-Loop mit **Layer-System** (`registerLayer`) und eigenen Ansichten (`registerView`) |
| `js/ui.js` | `PQ.ui` | Einziger DOM-Zugriff: HUD, Modals, Shop, Detail-Panel, Optionen |
| `js/screensaver.js` | `PQ.screensaver` | Screensaver-Schutz: zufällige Blasen (1–2 min) + Wake Lock |
| `js/main.js` | — | Boot: load → ui.init → renderer.start → Timer |

## Datenfluss

```
UI-Klick ──► economy/state (mutiert S) ──► emit('hud'/'toast'/'sfx'/…)
                                              │
              ui.js, sound.js, fishsim.js ◄───┘  (Listener)
renderer-Loop ──► liest S + fishsim.sim, zeichnet Layer für Layer
```

Events (siehe Kopf von `js/events.js`): `sfx`, `toast`, `hud`, `reveal`,
`fish-removed`, `fx`, `feed`, `offline`, `anim-reset`, `item-bought`,
`shrimp-hatched`, `shrimp-moved`, `shrimp-removed`, `shrimp-mated`.

## Erweiterungs-Rezepte

**Neues Pack** — Eintrag in `PQ.config.PACKS` + i18n-Keys `pack<Id>`/`desc<Id>`
in allen Sprachen. Shop rendert automatisch.

**Neue Sprache** — `PQ.i18n.addLanguage('fr', {...})` oder Eintrag in `LANGS`.
Fehlende Keys fallen auf Englisch zurück; der Sprach-Button rotiert
automatisch durch alle registrierten Sprachen.

**Neue Fischart/Rarität** — `RARITIES`/`COUNTS`/`NOUN`/`SHAPE_DEF` in
`fishdata.js`; Sprites entstehen prozedural.

**Neues visuelles Element** (Deko, Wetter, Tag/Nacht) —
`PQ.renderer.registerLayer('name', drawFn, 'vorLayer')`; `drawFn(ctx, env)`
bekommt `{w, h, sandY, dt, tsec, pastel}`. Bestehende Layer bleiben unberührt.

**Neuer Sound** — Eintrag in `SOUNDS` (`js/sound.js`), abspielen via
`PQ.events.emit('sfx', 'name')`.

**Neues Statusfeld am Spielstand** (z.B. Hunger, Achievements) —
1. Default in `fresh()` (`js/state.js`), 2. Feld in `serialize()`,
3. `SAVE_VERSION` in `config.js` erhöhen, 4. Migration in `MIGRATIONS`
eintragen (`1: (sv) => ({ ...sv, hunger: {}, v: 2 })`). Alte Saves werden
beim Laden schrittweise migriert.

**Balancing/Progression** — zentrale Schrauben in `js/config.js`:
`ECON.incomeScale` / `sellScale` / `growScale` skalieren global Einkommen,
Verkaufswerte und Wachstumszeiten.

**Platzierbare Items** — jedes Item mit `defaultPos` in `config.ITEMS` ist am Boden
platzierbar, unabhängig vom `type` (so ist der Wasserfilter Upgrade *und* Deko).

**Deko-Position** — `S.decoPos[itemId] = {x, y}` (Anteile von Breite/Höhe,
Anker Boden-Mitte); `null` = gekauft, aber nicht im Tank. Drag & Drop und
Rechtsklick-Entfernen in `js/ui.js`, Trefferflächen in `sim.decoRects`.

**Neues Feature-Modul** (Quests, Achievements) — eigene Datei `js/quests.js`,
in `index.html` vor `main.js` einbinden, an Events hängen
(`PQ.events.on('fish-removed', …)`) und eigene Events emittieren.
Bestehende Module müssen nicht angefasst werden.

## Tests und Code-Prüfung

Das Spiel selbst braucht kein npm. Für die Entwicklung (Node 22 oder neuer):

```bash
npm test                  # Import, Migrationen, Laden (ohne Browser)
npm ci && npm run lint    # ESLint
```

Beides läuft auf GitHub bei jedem Push; nur wenn es auf `main` grün ist, geht
das Spiel online (`.github/workflows/ci.yml`). Neue Dateien im
Hauptverzeichnis, die die Seite braucht, dort beim Deploy ergänzen.

Bei jedem Push berechnet die CI außerdem Codequalität (CodeQL) und Testabdeckung und zeichnet daraus die Badges im README (`scripts/score.js`). Die Funde stehen in der Zusammenfassung des CI-Laufs.

**Neue Version veröffentlichen:** `GAME_VERSION` in `js/config.js` erhöhen, im CHANGELOG den Abschnitt „Unveröffentlicht“ in die neue Version umbenennen, nach `main` bringen und auf GitHub **Actions → Release → Run workflow** starten. Tag, Release und Notizen entstehen daraus.

## Konventionen

- Nichts von fremden Servern laden (keine Google Fonts, keine CDNs); ein Test wacht darüber.
- Nur `js/state.js` berührt `localStorage`; nur `js/ui.js` berührt das DOM.
- Balancing-Zahlen gehören nach `js/config.js`, nicht inline in Logik.
- Logik ruft nie direkt UI auf — immer über Events.
- `PQ.state.S` ist objekt-stabil (wird gemutet, nie ersetzt) — Module dürfen
  die Referenz cachen.

## Gameplay-Mechaniken (Kurzreferenz)

- **Verdeckte Identität**: Artname erst sichtbar, wenn `f.g >= 1` (ausgewachsen);
  vorher „???“ (`economy.dispName`). Shiny (Optik + Multiplikatoren) greift erst
  ausgewachsen (`economy.shinyOn`). Der Fischdex merkt sich Arten als
  `S.dex[<art>]`, ausgewachsene Shinys zusätzlich als `S.dex['sh:<art>']`.
- **Pflanzenschnitt**: Klick nimmt `ECON.plantTrimStep` Wachstum weg (bis
  `plantTrimTo`); `economy.trimReward` zahlt dafür anteilig Münzen aus.
- **Raubfische**: Arten mit `pred: true` (`fishdata.js`: Hai, Schnapper,
  Kampffisch, Aal). Ausgewachsen fressen sie kein Futter, sondern greifen bei
  Hunger andere Fische an — auch andere Raubfische (`fishsim` jagt,
  `economy.biteFish` verrechnet
  Schaden über `f.hp`; bei `hp <= 0` stirbt der Fisch). Tuning in
  `PQ.config.PRED`. Frühwarnzeichen: rötliche Pupille + Scheinangriffe als
  Jungfisch. Raubfisch-Arten sind beim Ziehen stark untergewichtet
  (`PRED.spawnWeight`). Der Shop zeigt pro Pack das ehrlich berechnete Risiko
  (`economy.packPredRisk`). Futter heilt Bisswunden (`ECON.pelletHeal`).
- **Höhlenbewohner**: Arten mit `cave: true` (am Ende von `fishdata.js`
  explizit angehängt, damit die prozedurale Generierung stabil bleibt). Sie
  leben am Lochstein (`drawRockHoles` in `renderer.js`, Positionen in
  `sim.holes`), machen nur kurze Ausflüge, holen Futter nur in Lochnähe und
  sind im Loch (`a.inHole`) vor Raubfischen sicher.
- **Seepferdchen**: Arten mit `shape: 'seahorse'` (am Ende von `fishdata.js`
  angehängt). `makeSprite(sp, shiny, dmg, frame)` leitet sie an `makeSeahorse`
  weiter (aufrecht im 32×24-Rahmen; `frame` 0–2 Flossenschlag, +3 Blinzeln).
  Der Renderer zeichnet sie ohne Schwanzgelenk, nur sanft schaukelnd
  (`seahorseFrame` wählt das Bild); `fishsim.ensureAnim` gibt ihnen ein
  gemächliches Tempo und schaltet Sand-/Oberflächen-Ausflüge ab.
- **Hintergründe**: `js/backgrounds.js` hält je Motiv eine Funktion (ctx, env)
  und wird als Layer 'bg' zwischen Wasser und Sand gezeichnet. Aktiv ist stets
  nur `S.bg`; Kauf und Umschalten laufen über die ITEMS-Einträge mit `type: 'bg'`.
  Der Amazonas liegt in `js/amazon.js` und trägt sich selbst in
  `PQ.backgrounds.MOTIFS` ein. Aufbau auf Leistung: Standbild einmal je
  Beckengröße; Lichtfinger (Viertel-Auflösung), Nachtabdunklung und
  Pilzleuchten werden reihum in 8 waagerechten Bändern in einen Puffer
  komponiert (eins alle ~50 ms); Lianen und Pflanzen sind kleine Sprites, die
  in Streifen versetzt gesetzt werden („Streifen-Wiegen“). Die Laubstreu malt
  `PQ.backgrounds.ground` in den Sand-Puffer des Renderers (Schlüssel enthält
  `S.bg`), das Lichtnetz darauf kommt vom Layer 'bgfloor'. Tag/Nacht richtet
  sich nach der Gerätezeit (19–21 Uhr dämmert es ein, 6–8 Uhr aus);
  `PQ.amazon.setNight(0..1 | null)` erzwingt es für Tests.
- **Steckbriefe**: `js/fishlore.js` baut aus den Art-Eigenschaften drei Sätze
  (Verhalten / Vorlieben / Geld) und das Tag-Nacht-Label. Arten tragen `diel`
  ('day' | 'night' | 'crep'), in `fishdata.js` OHNE rng-Aufruf abgeleitet, damit
  die prozedurale Generierung und alte Spielstände stabil bleiben.
- **Schwimmen**: Verhalten in `fishsim.js` (`avoidPredators`, `updateRest`,
  `updateCuriosity`, `updateNibble`, `startle`, Burst-and-Glide in `updateFish`),
  Optik in `renderer.js` (`drawSwimming`: Schwanzgelenk, Neigung, Bankieren,
  Squash/Stretch, Brustflossen). Charakterwerte liegen pro Fisch in
  `sim.anim` (nur Laufzeit), Tunables in `config.SWIM`, Schalter `S.swimAnim`.
- **Wasseroberfläche**: `surface`-Layer (oberster) mit Wellenlinie und
  driftenden Wasserlinsen; Fische bleiben darunter (Clamp in `fishsim.js`).
- **Wasserlinsen**: Cluster liegen im Save (`S.weed`: `{x (0..1), ph, sd, b}`,
  `b: true` = Start-Cluster). `economy.ensureWeed/growWeed/removeWeed`,
  Tunables in `config.WEED`; die Blattanordnung leitet der Renderer
  deterministisch aus `sd` ab. Klick auf die Oberfläche fischt ab
  (`sim.weedRects` → `fishsim.weedAt` → `ui.onTankClick`).
- **Laune**: `economy.moodOf(f)` liefert `{v: 0..1, reason}` aus Fütterungs-
  rhythmus (`S.feeds`), Bewuchs (Pflanzen oder Wasserlinsen) und `f.hp`.
  Wirkt aufs Einkommen (`moodMult`, `config.MOOD.incMin/incMax`), erscheint im
  HUD, im Detailpanel und in „Meine Fische". `economy.overgrownLevel()` färbt
  zusätzlich das Wasser grünlich (`drawWater`).
- **Ausflüge**: `fishsim.updateSandProbe` (Boden untersuchen → Sandwolke) und
  `updateWeedVisit` (Wasserlinsen anstupsen → Kringel + Bläschen). Nur ein Teil
  der Fische macht mit (`SWIM.proberChance`/`weederChance`), und höchstens
  `SWIM.probeShare`/`weedShare` der Fische gleichzeitig.
- **Was ist neu?**: `config.RELEASE_NOTES` (Version + Liste je Sprache);
  `ui.maybeShowNews()` zeigt das Fenster einmal, wenn `S.seenVer` von
  `config.GAME_VERSION` abweicht, und schreibt die Version beim Schließen.
- **Itemshop**: `PQ.config.ITEMS` (Deko + Upgrades). `economy.buyItem/hasItem`;
  Effekte (`incomeMult`, `capacity`, `hpRegenMult`) wertet `economy.itemMult`/
  `tankCap()` aus. Deko zeichnet der `deco`-Layer in `renderer.js`. Neues Item:
  Eintrag in `ITEMS` + i18n-Keys `item<Id>`/`itemDesc<Id>` (+ ggf. Zeichnung
  in `drawDeco` oder neuer effect-Key in `economy.js`).
- **Spezialbecken**: `f.tank` (0 = Haupttank, 1–6 = Becken; Save v5).
  Zuweisung `economy.assignTank` (max. ein Raubfisch pro Becken). Fütterung
  taktet `economy.simStep` über `f.hu` (Hunger-Sekunden): fällige Mahlzeit
  frisst den nächsten normalen Fisch im Becken (+`PRED_TANKS.mealGrowth`
  Wachstum bis `maxG`), ohne Futterfisch verhungert der Räuber langsam.
  Die Ansicht rendert `renderer.drawPredView` (3×2-Raster, eigene env mit
  `x0/y0/tank` pro Zelle); `fishsim.updateFish` ist über `env.tank` scoped.
  `fancy`-Arten (Siam. Kampffisch) werden ab `PRED_TANKS.fancyG` prachtvoll
  (`economy.fancyOn`: Glitzern + `fancyIncMult`).

- **Garnelen**: `S.shrimp` (Feld-Legende im Kopf von `js/shrimp.js`) und
  `S.shrimpEggs` (Gelege; Save v14). Eingeschleppt über die Events `reveal`
  (je Fisch `SHRIMP.eggChanceFish`) und `item-bought` (`eggChanceItem`);
  `S.shrimpIntro` sorgt für ein garantiertes erstes Gelege. Gelege schlüpfen
  nur sichtbar (offline/Hintergrund bei `hatchHoldS` angehalten). Babys
  (`g < 1`, `loc 'main'`) jagt `fishsim.huntShrimp/chaseShrimp`; wird das
  Aquarium nicht gezeichnet, frisst `shrimp.simStep` per Zufall
  (`unseenEatPerS`). Klick rettet (`shrimp.rescue` → `loc 'nursery'`).
  Erbgang: zwei Farb-Allele (`MORPHS`, `dom` entscheidet, gleich stark =
  zweifarbig), Muster `pt`, Glitzer `gl`, Intensität `q` (Elternmittel +
  `qDrift`). Zucht nur im Aquarium: Weibchen + Männchen → `mt` → `br`
  (trägt) → Gelege an ihrer Position. Zuchtbecken (Save v15) = ein
  umgebautes, leeres Spezialbecken `S.nurseryTank` (`shrimp.convertTank`,
  Preis `SHRIMP.nurseryPrice`); der Renderer zeichnet diese Zelle über
  `shrimpdraw.drawNurseryCell`. Fische dürfen nicht hinein (`assignTank`).
  Zubehör `S.shrimpGear` (`SHRIMP.gear`, `shrimp.buyGear`) bestimmt Optik,
  Verstecke und den Wachstums-Faktor (`gearGrowMult`). Ohne Zuchtbecken ist
  keine Rettung möglich; Garnelen mit `loc 'nursery'` wachsen dann nicht.

## Hinweis

`Pixelquarium.dc.html` (Projekt-Root) ist nur noch ein dünner Wrapper, der
`repo/index.html` einbettet — es gibt eine einzige Spiellogik in `repo/`.
