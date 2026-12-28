# 🐟 Pixelquarium

[![CI](https://github.com/jjochum-code/Pixelquarium/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/jjochum-code/Pixelquarium/actions/workflows/ci.yml)
[![Codequalität](https://jjochum-code.github.io/Pixelquarium/badges/qualitaet.svg)](https://github.com/jjochum-code/Pixelquarium/actions/workflows/ci.yml?query=branch%3Amain)
[![Testabdeckung](https://jjochum-code.github.io/Pixelquarium/badges/abdeckung.svg)](https://github.com/jjochum-code/Pixelquarium/actions/workflows/ci.yml?query=branch%3Amain)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/jjochum-code/Pixelquarium/badge)](https://scorecard.dev/viewer/?uri=github.com/jjochum-code/Pixelquarium)
[![Version](https://jjochum-code.github.io/Pixelquarium/badges/version.svg)](https://github.com/jjochum-code/Pixelquarium/releases)
[![Lizenz](https://jjochum-code.github.io/Pixelquarium/badges/lizenz.svg)](LICENSE)

**Version 0.9.1.2** — siehe [CHANGELOG.md](CHANGELOG.md)

### 🎮 [Direkt im Browser spielen → jjochum-code.github.io/Pixelquarium](https://jjochum-code.github.io/Pixelquarium/)

*Play it right in your browser — no download needed.*

Ein gemütliches **Open-Source Aquarium-Idle-Game** in niedlicher Pixelart — läuft komplett im Browser, **ohne Webserver, ohne Build-Schritt, ohne Abhängigkeiten**. Einfach `index.html` öffnen und losspielen. Aber Vorsicht beim Pack-Kauf: nicht jeder niedliche Jungfisch bleibt harmlos …

*A cozy open-source aquarium idle game in cute pixel art — runs entirely in the browser, no web server, no build step, no dependencies. Just open `index.html` and play. But careful when buying packs: not every cute baby fish stays harmless …*

## 📸 Screenshots

![Aquarium mit Fischen, Deko, Garnelen, Schnecken und Seestern](docs/screenshots/aquarium.png)

| Seestern-Überraschung | Seestern an der Frontscheibe |
|---|---|
| ![Geöffnetes Überraschungspaket mit legendärem goldenem Sonnenstern](docs/screenshots/paket.png) | ![Seestern klettert an der Scheibe, Unterseite sichtbar](docs/screenshots/seestern.png) |

| Der Shop | Spezialbecken mit Zuchtbecken |
|---|---|
| ![Shop mit Reitern, Aquarium-Deko und Seestern-Überraschung](docs/screenshots/shop.png) | ![Spezialbecken mit Raubfisch und Zuchtbecken](docs/screenshots/spezialbecken.png) |

![Detailpanel einer Garnele im Zuchtbecken](docs/screenshots/garnele.png)

## ✨ Features

- 🎴 **Fisch-Packs (Gacha):** 3 Pack-Stufen mit 6 Seltenheiten — Gewöhnlich bis Mythisch — plus seltene ✨Shiny✨-Varianten
- 🐠 **122 Fischarten** mit prozedural generierten Pixelart-Sprites (Formen, Muster, Farbpaletten)
- 😀 **Laune:** Fische werden glücklich durch regelmäßiges Futter (einmal pro Stunde) und unglücklich durch Überfütterung, zugewachsene Becken und Bissverletzungen — glückliche Fische verdienen mehr
- ❓ **Verdeckte Identität:** Artname und Shiny-Status zeigen sich erst, wenn der Fisch ausgewachsen ist
- 🦈 **Raubfische:** manche Arten jagen ausgewachsen ihre Mitbewohner (Blutwolken, Bisswunden, Fische können sterben!) — jede Pack-Karte zeigt das ehrliche Raubfisch-Risiko, aufmerksame Spieler erkennen junge Räuber früh
- 🦄 **Seepferdchen:** acht niedliche Arten (Butterblume bis Regenbogen, gewöhnlich bis mythisch) mit Kulleraugen, Bäckchen und Ringelschwänzchen — kommen ganz normal aus den Fisch-Packs, schweben aufrecht und gemächlich, flattern mit der Rückenflosse und blinzeln ab und zu
- 🕳️ **Höhlenbewohner:** scheue Arten, die nur in Höhlen leben (Lochstein, Totenschädel-Augen, Ananashaus) — dort sind sie vor Räubern sicher
- 🐌 **Wasserschnecken:** kriechen manchmal als blinde Passagiere mit neuen Fischen und Items ins Aquarium — vier Arten von der Blasenschnecke bis zur seltenen Rennschnecke, je seltener desto mehr Einkommen und Verkaufswert. Sie vermehren sich nicht, klettern aber an den Pflanzen hoch und knabbern sie an: angefressene Pflanzen werden kleiner und wachsen eine Weile langsamer nach
- 🦐 **Garnelen:** mit neuen Fischen und Items schleichen sich Garnelen-Eier ein — nach 2–3 Stunden schlüpfen winzige Babys, die du schnell anklicken und ins **Zuchtbecken** retten musst, bevor die Fische sie fressen! Das Zuchtbecken ist ein umgebautes Spezialbecken, Zubehör gibt es im Itemshop; die Aufzucht dauert rund 3 Stunden. Ausgewachsen zurück ins Aquarium, wo Weibchen und Männchen Nachwuchs bekommen; 11 Farbformen, zweifarbige Mischlinge, Muster, Glitzer und Farbintensität werden vererbt
- 🦈 **Spezialbecken:** 6 Einzelbecken (eigener Tab) — je ein Raubfisch pro Becken, der dort bis 180 % Größe wächst, aber regelmäßig mit zugewiesenen normalen Fischen gefüttert werden muss; der Siamesische Kampffisch wird dort PRACHTVOLL (Glitzern + 4× Einkommen)
- 📈 **Idle-Loop:** Fische wachsen von Baby zu ausgewachsen und verdienen passiv Münzen — im inaktiven/Offline-Modus nur 10 % (max. 6 h); bewusst langsame Progression
- 🐟 **Lebendige Fische:** Schwanzschlag am Tempo gekoppelt, Neigung/Bankieren in Kurven, Squash beim Schub, Brustflossen-Rudern; dazu Burst-and-Glide, Ruhephasen, Neugier an Deko, Flucht vor Raubfischen, Schreckreaktion beim Klick aufs Wasser (abschaltbar in den Optionen)
- 🖼️ **Hintergrund-Motive:** Korallenriff oder Amazonas (Schwarzwasser mit riesigem Baumstumpf, wiegenden Pflanzen und nachts leuchtenden Pilzen) als Endgame-Kulisse — im Itemshop gekauft und jederzeit umschaltbar
- 💧 **Wasserreflexionen:** Spiegelbilder unter der Oberfläche und gebrochene Wasserzeilen (dezent, abschaltbar)
- 🍤 **Echtes Füttern:** Futter sinkt zu Boden, Fische jagen und fressen es wirklich (+ Wachstums-Boost, heilt Bisswunden)
- 🌱 **Becken-Deko:** Fächerpflanze und Nadelgras für die Spezialbecken, Jakobsmuschel auch fürs Aquarium — mehrfach kaufbar, frei verschiebbar; die Pflanzen wachsen nach und lassen sich zurückschneiden
- ⚔️ **Revierkampf:** mehrere Raubfische in einem Spezialbecken kämpfen, bis nur einer übrig ist
- 🧼 **Wasserfilter:** steht sichtbar im Becken, frei platzierbar, blubbert dauerhaft (+15 % Einkommen)
- 🛒 **Shop:** übersichtlich in Reitern — Fisch-Packs, Aquarium-Deko (Statue, Schatztruhe, Totenschädel, Ananashaus — frei per Drag & Drop positionierbar), Becken-Deko, Technik/Upgrades (Einkommen, zwei Tank-Ausbauten bis 25 Bewohner, Heilung) und Garnelen-Zubehör; zu teure Angebote zeigen, wie viel noch fehlt
- ⭐ **Seesterne:** aus dem Überraschungspaket — 5 Formen, 9 Farben und 4 Muster von gewöhnlich bis legendär. Sie gleiten gemächlich über den Sand, futtern Reste, klettern an die Frontscheibe (mit Blick auf ihre Unterseite) und winken beim Anklicken; bis zu 3 im Aquarium, der Rest im Lager, jederzeit verkaufbar. Im Fischdex werden Formen, Farben und Muster einzeln gesammelt
- 🌱 **Pflanzenpflege:** Pflanzen wachsen bis zur Oberfläche und wollen segmentweise zurückgeschnitten werden, das Schnittgut bringt ein paar Münzen; Wasserlinsen treiben oben, vermehren sich und müssen abgefischt werden
- 🖱️ **Interaktion:** Fische anklicken für Münz-Bonus & Info, umbenennen, verkaufen — plus „Meine Fische“-Übersicht und **Fischdex** (Arten werden beim ersten ausgewachsenen Exemplar aufgedeckt; dazu Garnelen, Schnecken und Seesterne)
- 🆕 **Release-Notizen:** beim ersten Start einer neuen Version zeigt ein Fenster alle Neuerungen
- 🌍 **Zweisprachig:** Deutsch / English, umschaltbar (EN-Fallback für neue Sprachen)
- 🎨 **Zwei Farbstimmungen:** Bunt & Knallig oder Pastell & Soft
- 🔊 **Sounds** komplett per Web Audio generiert (keine Audiodateien)
- 💾 **Autosave** im Browser (localStorage) mit versionierten Save-Migrationen + Export/Import als JSON-Backup
- 🖥️ **Screensaver-Schutz** (optional): zufällige Blasen alle 1–2 Minuten + Wake Lock halten den Bildschirm wach

## 🚀 Spielen

```
git clone https://github.com/<user>/pixelquarium.git
```

Dann `index.html` doppelklicken — fertig. Kein Build-Schritt, keine Abhängigkeiten.

## 📁 Projektstruktur

- `index.html` — Markup & UI-Gerüst
- `style.css` — komplettes Styling
- `fonts/` — Schriften Pixelify Sans und VT323 (SIL Open Font License), damit nichts von fremden Servern geladen wird
- `fishdata.js` — Fischarten-Daten & prozeduraler Pixel-Sprite-Renderer
- `js/` — Spiellogik in 18 Modulen (config, events, i18n, state, sound, economy, fishsim, shrimp, shrimpsim, snails, starfish, backgrounds, renderer, shrimpdraw, fishlore, ui, screensaver, main)
- `ARCHITECTURE.md` — Modulübersicht, Datenfluss & Erweiterungs-Rezepte
- `CHANGELOG.md` — Versionsübersicht

## 🗺️ Roadmap / Offene ToDos

- [x] 🐠 **Weitere Fishtanks** *(v0.7)* — Spezialbecken mit 6 Einzelbecken und Tank-Zuweisung pro Fisch
- [ ] 🐣 **Zuchtbecken** — zwei passende Fische in einem Spezialbecken bekommen Nachwuchs
- [ ] 🏥 **Quarantänebecken** — verletzte Fische heilen in einem Spezialbecken deutlich schneller
- [ ] 🎭 **Becken-Typen** — jedes Spezialbecken bekommt einen wählbaren Typ (Raubfisch / Zucht / Quarantäne / Schaubecken)
- [x] 📖 **Fischdex / Sammelalbum** *(v0.8)* — alle 114 Arten; aufgedeckt, sobald ein Exemplar ausgewachsen ist; ✦ Shiny-Markierung für Arten, von denen schon ein ausgewachsener Shiny da war
- [ ] 🪸 **Deko-Shop ausbauen** — Grundlage steht (Itemshop, v0.4): mehr Deko wie Korallen & Schiffswrack, Deko mit Einkommens-Boni
- [ ] 🏆 **Achievements** und **Level/XP-System**
- [ ] ♻️ **Prestige-Mechanik** — Reset gegen permanente Boni
- [ ] 🦀 **Bodenbewohner** — Krebse & Schnecken als Tank-Helfer *(Anfang gemacht: Garnelen mit Zuchtbecken und Zucht, v0.9)*
- [ ] 🌙 **Tag/Nacht-Zyklus** mit nachtaktiven Fischen
- [ ] 🧬 **Fisch-Zucht** — zwei Fische kreuzen → neue Varianten *(Erbgang-System für Garnelen steht, v0.9)*
- [x] 🦈 **Raubfische & Spieltiefe** *(v0.3)* — manche Arten sind Räuber: sobald sie ausgewachsen sind, jagen und fressen sie Mitbewohner (die dann endgültig verschwinden!); Risiko-Anzeige beim Pack-Kauf, Früherkennung junger Räuber; *offen: Trennscheiben / separater Raubtier-Tank*
- [ ] 🐟 **Schwarmfische** — manche Arten brauchen ≥3 Artgenossen, sonst verkümmern sie; im Schwarm gibt es Einkommens-Boni
- [ ] 🤒 **Krankheiten & Parasiten** — kranke Fische (Flecken, langsames Schwimmen) müssen behandelt werden, sonst stecken sie andere an
- [ ] ⚔️ **Revierverhalten** — rivalisierende Fische derselben Art kämpfen um Reviere; die Beckenbesetzung will geplant sein
- [ ] 🤝 **Symbiosen** — Putzerfische heilen andere, bestimmte Arten-Paare geben Kombi-Boni
- [ ] ⭐ **Fisch-Alter & Trophäen** — sehr alte Fische werden wertvoller, sterben aber irgendwann: verkaufen oder behalten?
- [ ] 🔍 **Entdeckungen nach Jahres- & Tageszeit** — seltene Arten zeigen sich nur nachts, zu bestimmten Jahreszeiten oder in Verstecken; Beobachten wird belohnt *(Ansatz vorhanden: Höhlenbewohner, v0.5)*
- [ ] ⚖️ **Balancing & Schwierigkeitsgrad** — Einkommensraten und Wachstumszeiten weiter feinjustieren (längerfristige Progression statt schnellem Reichtum), Pack-Preise & Verkaufswerte gegeneinander abstimmen, später evtl. wählbare Schwierigkeitsstufen
- [ ] 🎯 **Tägliche Aufgaben** für Bonus-Münzen
- [ ] 🎨 **Kunstprojekt-Modus** — das Aquarium spiegelt die Außenwelt: echtes lokales Wetter im Tank (Regen, Sturm, Hitze via Open-Meteo, ohne API-Key), Tag/Nacht nach lokaler Sonnenzeit, Standort-Fauna & saisonale Events; „Füttere das Aquarium": Nachrichtentext einfügen → Buzzwords werden zu Fischen
- [ ] 🛠️ **Fisch-Editor bei besonderen Ereignissen** — eigene Fische modular zusammenbauen: jeder Fisch besteht aus Segmenten (Körperform, Schwanz-, Rücken- & Brustflossen, Augen, Muster), die einzeln wählbar und frei einfärbbar sind; freigeschaltet z.B. an Feiertagen, Meilensteinen oder Community-Events
- [x] 🌱 **Pflanzenpflege (Teil 1)** *(v0.5)* — Pflanzen wachsen bis zur Oberfläche und werden segmentweise zurückgeschnitten; Wasserlinsen an der Oberfläche; Schnittgut bringt Münzen; *offen: Algen an der Scheibe, trübes Becken bei Vernachlässigung*
- [ ] 🗞️ **News-Ökosystem (optional, benötigt eigenen Webserver/Proxy wegen CORS)** — RSS-Schlagzeilen bekannter Nachrichtenseiten werden live zu Buzzword-Fischen (Größe = Häufigkeit), Sentiment färbt das Wasser, dominante Themen werden zu Haien

Contributions welcome! 🎉

## 📄 Lizenz

MIT — siehe [LICENSE](LICENSE). Die Schriften in `fonts/` stehen unter der SIL Open Font License, die Lizenztexte liegen daneben.
