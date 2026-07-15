# Changelog

Alle nennenswerten Änderungen. Versionierung: [SemVer](https://semver.org/lang/de/) (0.x = frühe Entwicklung).
Save-Format-Versionen (v1–v6) sind unabhängig davon und werden beim Laden automatisch migriert.

## [0.8.1] — 2026-07-15

### Hinzugefügt
- 💀 **Totenschädel** (Itemshop, Deko): steinerner Schädel — seine **Augenhöhlen dienen Höhlenfischen als zusätzliche Verstecke**
- ✏️ **Becken benennen**: Klick auf die Kopfzeile eines Spezialbeckens öffnet ein Eingabefeld (Enter speichert, Esc bricht ab, leer = Standardname); eigene Namen erscheinen überall (Becken-Label, Tank-Auswahl, Fischliste, Filter-Chips) — Save-Format v7

> Hinweis: Save-Format v7 — alte Spielstände migrieren automatisch.

### Geändert
- ⚖️ **Becken-Regeln**: max. 3 Fische pro Spezialbecken; zurück ins Aquarium nur, wenn dort Platz ist
- 🦈 **Raubfisch-Hunger entschärft**: Mahlzeit erst alle ~10 min (statt 4); hungernde Raubfische sterben nicht mehr, sondern **entwickeln sich bis zur ersten Stufe zurück** — dann mit normalem Futter wieder großziehen; Fische fressen sie erst wieder ab 100 % (für Extra-Größe und Geld-Bonus)
- ⚙️ **Passiv-Modus**: Ist die Anwendung nicht aktiv (Tab im Hintergrund oder geschlossen), generieren die Fische nur noch **10 %** des Einkommens gegenüber dem aktiven Modus
- 🔁 Reset-Knopf aus der Topbar in die Optionen verschoben

## [0.8.0] — 2026-07-15

### Hinzugefügt
- 🐟 **Meine Fische** (Optionen): Übersicht aller eigenen Fische mit Bild, Name und Becken — Klick markiert den Fisch direkt in seinem Becken
- 📖 **Fischdex** (Optionen): alle 104 Arten im Überblick; eine Art wird erst aufgedeckt, wenn ein Exemplar einmal ausgewachsen ist (Save-Format v6)

### Geändert
- 🔢 Die Fisch-Anzeige oben zählt nur noch das Haupt-Aquarium — Bewohner der Spezialbecken werden abgezogen (und belegen keine Haupttank-Plätze mehr beim Pack-Kauf)
- 🪨 Lochstein detaillierter: Farbsprenkel, Geröll und Kiesel am Fuß, hängende Algenfäden, verwitterte Höhlenränder mit Moos-Überwuchs und gestufter Tiefe

## [0.7.1] — 2026-07-15

### Hinzugefügt
- 🖥️ **Screensaver-Schutz** (Optionen, Checkbox): alle 1–2 Minuten steigen an zufälliger Stelle Blasen auf und die Wake-Lock-API hält — wo verfügbar — den Bildschirm wach
- 🍤 **Füttern in Spezialbecken**: der Füttern-Knopf wirft in der Spezialbecken-Ansicht Futter in jedes besetzte Becken (heilt & lässt Jungfische wachsen wie im Haupttank)

### Geändert
- 🕳️ **Höhlenbewohner-Verhalten**: statt Zappeln am Loch schwimmen sie jetzt richtig in die Höhle hinein, verweilen dort unsichtbar (Blubberblasen als Lebenszeichen) und tauchen aus einem beliebigen anderen Loch wieder auf
- 🪨 Lochstein vergrößert und natürlicher (Sedimentschichten, Risse, Seepocken, mehr Moos) — jetzt **5 Höhlen-Eingänge** (+2), alle tief im Fels mit sattem Steinrand
- 🌿 **Zuwuchern**: ab ~50 % Wachstum treiben Pflanzen Seitentriebe aus und überwuchern nach und nach das ganze Becken — aktives Zurückschneiden wird Pflicht

## [0.7.0] — 2026-07-15

### Hinzugefügt
- 🦈 **Spezialbecken**: neue Ansicht (Tab oben) mit 6 Einzelbecken; pro Becken max. ein Raubfisch — dort wächst er bis 180 % Größe, muss aber regelmäßig mit zugewiesenen normalen Fischen gefüttert werden, sonst verhungert er (Hunger-Anzeige im Detail-Panel, „!“-Warnung im Becken)
- 👠 **Tank-Zuweisung**: jeder Fisch lässt sich im Detail-Panel einem Becken oder dem Haupttank zuweisen (Save-Format v5)
- 🐚 **Siamesischer Kampffisch** (legendär, Raubfisch): wird im Spezialbecken ab 140 % Größe PRACHTVOLL — glitzert und verdient 4× Einkommen

### Geändert
- 🎴 Raubfische spawnen deutlich häufiger (Gewicht 0.22 → 0.45; Risiko-Anzeige rechnet mit)
- Salzwasser-Thema von der Roadmap gestrichen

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
