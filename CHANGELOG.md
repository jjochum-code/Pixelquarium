# Changelog

Alle nennenswerten Änderungen. Versionierung: [SemVer](https://semver.org/lang/de/) (0.x = frühe Entwicklung).
Save-Format-Versionen (v1–v4) sind unabhängig davon und werden beim Laden automatisch migriert.

## [0.6.0] — 2026-07-11

### Hinzugefügt
- 🪑 **Frei positionierbare Deko**: Statue & Schatztruhe per Drag & Drop verschieben, Rechtsklick entfernt sie (im Shop wieder platzierbar); Save-Format v4
- Deko-Elemente deutlich größer (~1,7×)

### Geändert
- ⚖️ **Deutlich längere Progression**: Einkommen −60 %, Verkaufswerte −40 %, Wachstum 1,6× langsamer (zentrale Schrauben `incomeScale`/`sellScale`/`growScale`), Klick-Bonus kleiner + längerer Cooldown, Futter-Boost schwächer, Füttern teurer, Offline-Ertrag 20 % (max. 6 h), Pack-Preise erhöht (150/1400/9000)
- ⚠️ **Einmaliger Münz-Reset**: Beim ersten Laden eines alten Spielstands mit 0.6.0 wird der Kontostand wegen des Rebalancings auf 0 gesetzt — Fische, Items, Deko und Fortschritt bleiben vollständig erhalten (Save-Migration v3→v4)

## [0.5.0] — 2026-07-11

### Hinzugefügt
- 🪨 **Lochstein**: großer, natürlich gestufter Fels mit drei Höhlen-Eingängen
- 🐟 **Höhlenbewohner**: 3 neue Arten (Höhlengrundel, Bleiche Höhlenschmerle, Geister-Höhlenfisch), die nur am Lochstein leben, Futter nur in Lochnähe holen und **im Loch vor Raubfischen sicher** sind
- 🌊 **Wasseroberfläche** mit Wellenlinie und driftenden Wasserlinsen
- 🏖️ Sandboden mit natürlicher Dünen-Oberkante und Körnung

### Geändert
- 🌱 Pflanzen wachsen bis zur Wasseroberfläche, aber langsamer (12 h bis voll); Zurückschneiden jetzt **segmentweise** (mehrere Klicks nötig)

## [0.4.0] — 2026-07-11

### Hinzugefügt
- 🛒 **Itemshop** (im Pack-Shop): Deko (Stein-Statue, Schatztruhe) + Upgrades (Wasserfilter +15 % Einkommen, Tank-Ausbau +5 Plätze, Aqua-Apotheke 3× Heilung); Save-Format v3
- 🍤 Futter **heilt** Bisswunden (+15 % Zustand pro Pellet)

### Geändert
- 🦈 Raubfisch-Arten spawnen deutlich seltener (Untergewichtung beim Ziehen, Risiko-Anzeige rechnet mit)
- 🌿 Pflanzen deutlich höher und breiter
- `Pixelquarium.dc.html` ist nur noch ein Wrapper um `repo/` — eine einzige Spiellogik

## [0.3.0] — 2026-07-11

### Hinzugefügt
- 🦈 **Raubfische**: Hai, Schnapper, Kampffisch, Aal jagen ausgewachsen andere Fische (auch einander); Opfer verlieren Zustand (v2-Save) und können **sterben**
- 🩸 Blutwolke bei jedem Biss, sichtbare Bisswunden auf dem Sprite, „Zustand“-Zeile im Detail-Panel
- ❓ **Verdeckte Identität**: Artname („???“) und Shiny-Status zeigen sich erst ausgewachsen; Shinys können keine Raubfische sein
- ⚠️ Ehrlich berechnetes **Raubfisch-Risiko** auf jeder Pack-Karte
- 🔍 Früherkennung: rötliche Pupille + Scheinangriffe junger Raubfische
- 🔁 Reset-Knopf in der Topbar

## [0.2.0] — 2026-07-11

### Geändert
- ♻️ **Refactoring**: `game.js` in 10 Module unter `js/` aufgeteilt (config, events, i18n, state, sound, economy, fishsim, renderer, ui, main); Event-Bus, Layer-Renderer, versionierte Save-Migrationen, i18n mit EN-Fallback — siehe `ARCHITECTURE.md`

## [0.1.0]

- 🐟 Erstversion: 100 prozedurale Arten, 6 Seltenheiten, Shinys, Packs, Idle-Einkommen (auch offline), Füttern, Pflanzen, Zweisprachigkeit, zwei Paletten, WebAudio-Sounds, Autosave + Export/Import
