# 🐟 Pixelquarium

Ein gemütliches **Open-Source Aquarium-Idle-Game** in niedlicher Pixelart — läuft komplett im Browser, **ohne Webserver, ohne Build-Schritt, ohne Abhängigkeiten**. Einfach `index.html` öffnen und losspielen.

*A cozy open-source aquarium idle game in cute pixel art — runs entirely in the browser, no web server, no build step, no dependencies. Just open `index.html` and play.*

## ✨ Features

- 🎴 **Fisch-Packs (Gacha):** 3 Pack-Stufen mit 6 Seltenheiten — Gewöhnlich bis Mythisch — plus seltene ✨Shiny✨-Varianten
- 🐠 **100 Fischarten** mit prozedural generierten Pixelart-Sprites (Formen, Muster, Farbpaletten)
- 📈 **Idle-Loop:** Fische wachsen von Baby zu ausgewachsen und verdienen passiv Münzen — auch offline (50 %, max. 8 h)
- 🍤 **Echtes Füttern:** Futter sinkt zu Boden, Fische jagen und fressen es wirklich (+ Wachstums-Boost)
- 🖱️ **Interaktion:** Fische anklicken für Münz-Bonus & Info, umbenennen, verkaufen
- 🌍 **Zweisprachig:** Deutsch / English, umschaltbar
- 🎨 **Zwei Farbstimmungen:** Bunt & Knallig oder Pastell & Soft
- 🔊 **Sounds** komplett per Web Audio generiert (keine Audiodateien)
- 💾 **Autosave** im Browser (localStorage) + Export/Import als JSON-Backup

## 🚀 Spielen

```
git clone https://github.com/<user>/pixelquarium.git
```

Dann `index.html` doppelklicken — fertig. Kein Build-Schritt, keine Abhängigkeiten.

## 📁 Projektstruktur

- `index.html` — Markup & UI-Gerüst
- `style.css` — komplettes Styling
- `game.js` — Spiellogik, Simulation & Canvas-Rendering
- `fishdata.js` — Fischarten-Daten & prozeduraler Pixel-Sprite-Renderer

## 🗺️ Roadmap / Offene ToDos

- [ ] 🌊 **Salzwasser-Fische** — eigener Meerwasser-Tank mit exklusiven Arten
- [ ] 🐠 **Weitere Fishtanks** — mehrere Tanks parallel, freischaltbar
- [ ] 📖 **Fischdex / Sammelalbum** — alle 100 Arten + Shinys abhaken
- [ ] 🪸 **Deko-Shop** — Korallen, Schiffswrack, Schatztruhe mit Einkommens-Boni
- [ ] 🏆 **Achievements** und **Level/XP-System**
- [ ] ♻️ **Prestige-Mechanik** — Reset gegen permanente Boni
- [ ] 🦀 **Bodenbewohner** — Krebse & Schnecken als Tank-Helfer
- [ ] 🌙 **Tag/Nacht-Zyklus** mit nachtaktiven Fischen
- [ ] 🧬 **Fisch-Zucht** — zwei Fische kreuzen → neue Varianten
- [ ] 🦈 **Raubfische & Spieltiefe** — manche Arten sind Räuber: sobald sie ausgewachsen sind, jagen und fressen sie kleinere Mitbewohner (die dann endgültig verschwinden!); man muss also gezielt planen, welche Fische zusammen ins Becken dürfen — Warnhinweise beim Pack-Öffnen, evtl. Trennscheiben oder separater Raubtier-Tank als Gegenmaßnahme
- [ ] 🐟 **Schwarmfische** — manche Arten brauchen ≥3 Artgenossen, sonst verkümmern sie; im Schwarm gibt es Einkommens-Boni
- [ ] 🤒 **Krankheiten & Parasiten** — kranke Fische (Flecken, langsames Schwimmen) müssen behandelt werden, sonst stecken sie andere an
- [ ] ⚔️ **Revierverhalten** — rivalisierende Fische derselben Art kämpfen um Reviere; die Beckenbesetzung will geplant sein
- [ ] 🤝 **Symbiosen** — Putzerfische heilen andere, bestimmte Arten-Paare geben Kombi-Boni
- [ ] ⭐ **Fisch-Alter & Trophäen** — sehr alte Fische werden wertvoller, sterben aber irgendwann: verkaufen oder behalten?
- [ ] 🔍 **Entdeckungen nach Jahres- & Tageszeit** — seltene Arten zeigen sich nur nachts, zu bestimmten Jahreszeiten oder in Verstecken; Beobachten wird belohnt
- [ ] ⚖️ **Balancing & Schwierigkeitsgrad** — Einkommensraten und Wachstumszeiten weiter feinjustieren (längerfristige Progression statt schnellem Reichtum), Pack-Preise & Verkaufswerte gegeneinander abstimmen, später evtl. wählbare Schwierigkeitsstufen
- [ ] 🎯 **Tägliche Aufgaben** für Bonus-Münzen
- [ ] 🎨 **Kunstprojekt-Modus** — das Aquarium spiegelt die Außenwelt: echtes lokales Wetter im Tank (Regen, Sturm, Hitze via Open-Meteo, ohne API-Key), Tag/Nacht nach lokaler Sonnenzeit, Standort-Fauna & saisonale Events; „Füttere das Aquarium": Nachrichtentext einfügen → Buzzwords werden zu Fischen
- [ ] 🛠️ **Fisch-Editor bei besonderen Ereignissen** — eigene Fische modular zusammenbauen: jeder Fisch besteht aus Segmenten (Körperform, Schwanz-, Rücken- & Brustflossen, Augen, Muster), die einzeln wählbar und frei einfärbbar sind; freigeschaltet z.B. an Feiertagen, Meilensteinen oder Community-Events
- [ ] 🌱 **Pflanzenpflege** — Pflanzen wachsen mit der Zeit und müssen zurückgeschnitten werden; Algen wachsen an der Scheibe (abwischen!) und Wasserlinsen breiten sich an der Oberfläche aus — vernachlässigte Pflege trübt das Becken, Schnittgut bringt Münzen
- [ ] 🗞️ **News-Ökosystem (optional, benötigt eigenen Webserver/Proxy wegen CORS)** — RSS-Schlagzeilen bekannter Nachrichtenseiten werden live zu Buzzword-Fischen (Größe = Häufigkeit), Sentiment färbt das Wasser, dominante Themen werden zu Haien

Contributions welcome! 🎉

## 📄 Lizenz

MIT — siehe [LICENSE](LICENSE).
