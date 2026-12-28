# Changelog

Alle nennenswerten Änderungen. Versionierung: [SemVer](https://semver.org/lang/de/) (0.x = frühe Entwicklung).
Save-Format-Versionen (v1–v17) sind unabhängig davon und werden beim Laden automatisch migriert.

## [Unveröffentlicht]

### Hinzugefügt
- 🌳 **Hintergrund Amazonas** im Itemshop (750.000 Münzen, `js/amazon.js`): Schwarzwasser mit riesigem, bemoostem Baumstumpf (Brettwurzeln, Höhle, Astlöcher, Baumpilze, Pilzchen und Keimlinge), zugewachsenen Urwaldstämmen im Dunst, Lianen, Schwimmpflanzen und dunkler Laubstreu mit Samenkapseln und Herbstblättern
  - Lebendig: Lianen, Schwertpflanzen und Ludwigia wiegen sich, Lichtfinger atmen und wandern, ein Lichtnetz spielt auf dem Boden, Blätter trudeln herab, eine Schnecke kriecht den Stumpf hinauf, Bläschen steigen schubweise aus dem Laub, Schwebeteilchen treiben, gelegentlich blinzeln Augen aus der Höhle
  - Nachts (nach Gerätezeit, mit Dämmerung) wird das Becken dunkler, die Pilze am Stumpf leuchten und Leuchtsporen steigen auf
  - Auf Leistung gebaut: bei 4K etwa so teuer wie das Korallenriff (Software-Rendering Ø ≈ 6 ms pro Frame)
- 🏗️ **Großer Tank-Ausbau** im Shop (Reiter Technik, 20.000 Münzen): +5 weitere Plätze im Aquarium, also bis zu 25 Bewohner. Kaufbar erst nach dem Tank-Ausbau; vorher zeigt die Karte „erst Tank-Ausbau“ (neues Item-Feld `requires` in `config.ITEMS`)
- 🦄 **Seepferdchen** als neue Fischarten in den Packs (`fishdata.js`, Form `seahorse`)
  - 8 Arten über alle Seltenheiten: Butterblume, Pfirsich (gewöhnlich), Minze, Himmel (ungewöhnlich), Lavendel (selten), Zuckerwatte (episch), Sternenlicht (legendär), Regenbogen (mythisch); Anteil ≈ 6 % je gezogenem Fisch
  - Eigener niedlicher Pixel-Sprite im selben 32×24-Rahmen wie die Fische: großer Kopf, Kulleraugen mit Glanzpunkten, Bäckchen, Krönchen, runder heller Bauch, Ringelschwänzchen; Muster Tupfen, Streifen, Herzchen, Regenbogen; Shiny in Gold mit Glitzer, Bissspuren am Rücken
  - Aufrechtes Schweben statt Schwanzschlag: langsam, sanftes Schaukeln, flatternde Rückenflosse (3 Frames) und gelegentliches Lach-Blinzeln; kein Wühlen im Sand
  - Fischdex-Steckbrief mit eigenem Verhaltenssatz; tagaktiv, mag Pflanzen
  - Bestehende Arten-IDs und Spielstände bleiben unverändert (Arten ans Ende angehängt)
- ✦ **Shiny-Markierung im Fischdex**: Arten, von denen schon einmal ein ausgewachsener Shiny im Besitz war, zeigen im Dex das Shiny-Sprite, ein „✦ SHINY“-Abzeichen und einen goldenen Schimmer; der Titel zählt die Shiny-Funde mit (`S.dex['sh:<art>']`, ohne neues Save-Format: wird beim nächsten Takt aus den vorhandenen Fischen nachgetragen)
- ✂ **Schnittgut bringt Münzen**: Zurückschneiden von Aquarium- und Becken-Pflanzen zahlt anteilig zur abgeschnittenen Menge aus, ein voller Schnitt ≈ 20 s aktuelles Einkommen, mindestens 5 Münzen (`ECON.trimCoinIncS`, `ECON.trimCoinMin`). Pflanzen am Minimum bringen nichts, langsames Nachwachsen verhindert Abfarmen

### Geändert
- ⚡ **Pastell-Palette so schnell wie die bunte**: Fische liefen bei Pastell mit jedem einzelnen Zeichenbefehl durch einen Farbfilter (`ctx.filter`), ohne GPU gemessen ≈ 2,7 s pro Bild bei 50 Fischen statt ≈ 7 ms. Jetzt wird jedes Fisch-Sprite und jede Flossenfarbe einmal umgerechnet und zwischengespeichert; die Optik bleibt gleich
- ⚡ **Wassereffekt an der Oberfläche viel sparsamer**: Die Lichtbrechung las bisher jede der 16 Zeilen direkt aus der Zeichenfläche selbst, wofür der Browser jedes Mal die ganze Fläche kopiert. Jetzt wird der Streifen einmal in einen kleinen Puffer kopiert. Das Bild bleibt pixelgenau gleich; ohne GPU gemessen sinkt ein Bild im leeren Aquarium bei 1080p von ≈ 43 ms auf ≈ 4 ms, so viel wie mit ausgeschaltetem Effekt
- ⚡ **Korallenriff deutlich sparsamer**, vor allem bei hohen Auflösungen (gemessen mit Software-Rendering: 4K Ø 28 → 6 ms pro Frame, Spitzen 56 → 10 ms; 1440p 12 → 4 ms; 1080p 7 → 3 ms)
  - Der Sonnenschleier ist ins gepufferte Riffbild eingebacken, statt jedes Frame als Verlauf über die ganze Fläche gemalt zu werden
  - Bei der Aktualisierung der bewegten Teile (≈ 12×/s) werden nur noch die Kacheln erneuert, die ein bewegtes Teil berühren (bei 4K rund ein Fünftel der Fläche), statt das ganze Bild zu löschen und neu zu kopieren
  - Die Aktualisierung ist auf vier senkrechte Bänder mit ähnlichem Zeichenaufwand verteilt, die versetzt drankommen: gleichmäßige Last statt einer Spitze alle paar Frames
  - Standort und Größe der Korallen werden einmal je Beckengröße berechnet, Farben je Koralle einmal statt je Pixelblock aufgelöst

### Behoben
- 💾 **Import zerstört keinen Spielstand mehr**: Eine unvollständige Datei wurde zwar als ungültig gemeldet, hatte den alten Spielstand da aber schon überschrieben, und das Spiel startete danach nicht mehr. Jetzt bleibt bei einer abgelehnten Datei alles, wie es war
- 🪸 Fächerkorallen, Anemonen und Kelp im Riff hatten einen eingefrorenen Doppelgänger im Standbild, der hinter der bewegten Version durchschien

### Technik
- 🔤 **Schriften liegen jetzt im Repo** (`fonts/`) statt auf Googles Servern: keine Besucherdaten mehr an Google, und die Pixelschrift ist auch ohne Internet da. Die Optik bleibt gleich
- Automatische Tests für Import und alle Save-Migrationen (`tests/`), Code-Prüfung mit ESLint; veröffentlicht wird nur noch, wenn beides grün ist

## [0.9.1.2] — 2026-12-09

Versionierung: Kleinere Releases laufen ab jetzt als `0.9.1.x` weiter.

### Geändert
- 🛒 **Shop neu gebaut**: ein Fenster mit fünf Reitern (Fisch-Packs, Aquarium-Deko, Becken-Deko, Technik, Garnelen) statt einer langen Liste. Einheitliche Karten mit Bild, Art, Beschreibung und Kaufknopf; der Kontostand steht im Kopf und aktualisiert sich live
  - Zu teure Angebote sind ausgegraut und zeigen „Es fehlen X“; gekaufte Deko bekommt „Platzieren“, Hintergründe „Einschalten/Ausschalten“
  - Becken-Deko: Beckenwahl als Chips (Aquarium + Spezialbecken, ohne Zuchtbecken) mit Zähler „In diesem Becken n/max“
  - Garnelen-Reiter: Zuchtbecken-Umbau mit Auswahl des leeren Beckens; Zubehör bleibt gesperrt, bis ein Zuchtbecken existiert
  - Pack-Karten zeigen weiter Vorschau und Raubfisch-Risiko und sperren, wenn das Aquarium voll ist

### Hinzugefügt
- ⭐ **Seesterne aus dem Überraschungspaket** (`js/starfish.js`, Tunables in `config.STARFISH`, Save v17 mit `S.stars`)
  - **Seestern-Überraschung** im Shop (30.000 Münzen, beliebig oft): ein Pixel-Geschenkpaket wackelt, auf Klick fliegt der Deckel weg, Strahlen in der Farbe der Seltenheit, der Seestern springt heraus. Danach: ins Aquarium, einlagern oder verkaufen. Gekauft und gespeichert ist er schon beim Bezahlen
  - **Varianten**: 5 Formen (Seestern, Kissenstern, Zierseestern, Sechsarm-Seestern, Sonnenstern mit 9 Armen) × 9 Farben (Korallenrot, Orange, Sonnengelb, Rosa, Violett, Ozeanblau, Türkis, Schokochip, glitzerndes Gold) × 4 Muster (einfarbig, getupft, geringelt, helle Spitzen). Die Seltenheit ergibt sich aus der Punktsumme (≈ 34 % gewöhnlich bis 1,4 % legendär), der Verkaufswert danach (9.000 bis 150.000)
  - **Lager**: höchstens 3 Seesterne gleichzeitig im Aquarium (`maxOut`), der Rest im Lager. Klick auf einen Seestern lässt ihn winken und öffnet ein Panel (umbenennen, einlagern, verkaufen); unter „Meine Fische“ stehen alle Seesterne mit Einsetzen/Einlagern/Verkaufen
  - **Darstellung**: handgezeichnete Pixelart mit Schattierung, Noppen, Gesicht mit Blinzeln; gedämpfte Farben, passend zur übrigen Deko. Gleitet über den Sand, frisst liegende Pellets, klettert an die Frontscheibe (Unterseite mit Furchen, Füßchen und Mund) und wieder herunter
  - **Tempo**: deutlich gemächlicher als in der ersten Fassung (3 px/s, langsamere Armwelle, längere Pausen)
  - **Fischdex**: eigener Abschnitt „Seesterne“ mit 5 Formen, 9 Farben und 4 Mustern (18 Einträge, je einzeln entdeckt, sobald sie in einem Paket auftauchen; `S.dex` als `star:f|c|p:<id>`), mit Armzahl, Seltenheitspunkten und Steckbrief je Form
  - Migration: ein bereits gekaufter Seestern wird zum klassischen korallenroten Seestern im Aquarium

## [0.9.1.1] — 2026-12-08

### Hinzugefügt
- 🐌 **Wasserschnecken** (Save v16, neues Modul `js/snails.js`, Tunables in `config.SNAILS`)
  - **Blinde Passagiere**: je neuem Pack eine Chance von 6 % pro Fisch (höchstens eine Schnecke je Pack), je Item fürs Aquarium 12 %. Höchstens 10 Schnecken, keine Vermehrung
  - **Vier Arten** nach Seltenheit: Blasenschnecke (gewöhnlich), Posthornschnecke (ungewöhnlich, rot/braun/blau/rosa), Turmdeckelschnecke (selten, gräbt sich ein), Rennschnecke (episch, Zebrastreifen) — Einkommen und Verkaufswert steigen mit der Seltenheit
  - **Verhalten**: kriechen langsam über den Sand, ziehen sich bei nahen Fischen oder einem Klick ins Gehäuse zurück, klettern an den Pflanzen hoch
  - **Pflanzen anknabbern**: eine Schnecke oben an einer Pflanze nimmt ihr Wachstum weg (`eatPerS`, nicht unter die Schnittgrenze); angeknabberte Pflanzen wachsen danach `slowRegrowS` lang nur mit `regrowMult` nach
  - **Detailpanel**: Klick auf eine Schnecke zeigt Art, Seltenheit und Einkommen; umbenennen und verkaufen
  - **Fischdex**: eigener Abschnitt mit den vier Arten (Seltenheit, Farbvarianten, Einkommen, Verkaufswert); entdeckt, sobald die Art einmal im Aquarium war (`S.dex` als `snail:<id>`)

## [0.9.1] — 2026-12-08

### Geändert
- 🦐 **Zuchtbecken statt eigenem Tab** (Save v15): der Tab „Aufzucht“ entfällt. Im Itemshop wird ein **leeres Spezialbecken** für 2.500 Münzen zum Zuchtbecken umgebaut (`S.nurseryTank`, `SHRIMP.nurseryPrice`); es erscheint als Zelle in der Spezialbecken-Ansicht, ist umbenennbar und für Fische gesperrt. Ohne Zuchtbecken lassen sich Babys nicht retten
- 🌿 **Zubehör kaufbar** (`SHRIMP.gear`, `S.shrimpGear`): Schwammfilter (+30 % Wachstum), Javamoos (+15 %, Verstecke), Stängelpflanzen (+10 %), Seemandelbaumblatt (+10 %), Keramikröhrchen (+5 %, Verstecke). Das leere Zuchtbecken hat nur Sand und Kiesel
- 🥚 **Eier brauchen 2–3 Stunden** (`hatchS` jetzt ein Bereich, 7200–10800 s, je Gelege zufällig). Offline und im Hintergrund läuft die Zeit bis `hatchHoldS` vor dem Schlupf weiter — geschlüpft wird nur, wenn jemand zusieht
- 🐢 **Wachstum deutlich langsamer**: `growS` 900 → 10800 s (3 h; mit allem Zubehör ~1 h 45 min), Pellets 0,04 → 0,005
- 🦈 **Raubfische fressen Garnelen jeder Größe**: ausgewachsene Raubfische im Aquarium jagen auch ausgewachsene Garnelen (seltener als Jungfische nach Babys schauen, `SHRIMP.predNoticeMult`). Ausgewachsene Garnelen springen vor Raubfischen weg (`predFleeR`); ist das Aquarium nicht sichtbar oder offline, frisst ein Raubfisch per Zufall (`predEatPerS`)
- 🦈 **Spezialbecken: junge Raubfische sind Beute**: ein hungriger, ausgewachsener Raubfisch frisst nach den normalen Fischen auch noch nicht ausgewachsene Raubfische im selben Becken; junge Raubfische fliehen vor ausgewachsenen (im Aquarium wie im Spezialbecken). Ausgewachsene Raubfische kämpfen weiter bis zum Tod, der Sieger frisst den Verlierer. Beim Umsetzen eines jungen Raubfischs zu einem ausgewachsenen warnt ein Hinweis
- 📖 **Garnelen im Fischdex**: eigener Abschnitt mit allen 11 Farbformen (Steckbrief: Erbgang dominant/mittel/rezessiv, Häufigkeit als blinder Passagier, Wert). Eine Farbform gilt als entdeckt, sobald eine Garnele damit ausgewachsen ist (zweifarbige zählen für beide; gespeichert in `S.dex` als `shrimp:<id>`)
- Garnelenbabys in Gefahr lassen jetzt den Tab „Aquarium“ blinken
- Migration: wer schon Garnelen im Aufzuchtbecken hat, bekommt das erste leere Spezialbecken samt Zubehör kostenlos umgebaut

## [0.9.0] — 2026-12-07

### Hinzugefügt
- 🦐 **Garnelen** (Save v14, neue Module `js/shrimp.js`, `js/shrimpsim.js`, `js/shrimpdraw.js`, Tunables in `config.SHRIMP`)
  - **Blinde Passagiere**: je neuem Fisch aus einem Pack (10 %) und je Item, das ins Aquarium kommt (30 %), kann ein Gelege mit 2–4 Eiern eingeschleppt werden. Jeder Spielstand bekommt mit diesem Release einmalig ein Start-Gelege mit 1–3 Eiern (`SHRIMP.introClutch`). Eier lassen sich nicht bewegen — nur die geschlüpften Garnelen
  - **Schlüpfen**: nach 3 Minuten — Vorwarnung kurz vorher, die Eier wackeln und bekommen Äuglein. Eier schlüpfen nur, solange jemand zusieht (offline/Tab im Hintergrund bleiben sie kurz vorher stehen)
  - **Verstecken**: frisch Geschlüpfte sind winzig und huschen ständig in Deckung — hinter Pflanzen, Boden- und Becken-Deko (im Aufzuchtbecken: Moos und Röhrchen). Versteckt sehen die Fische sie nicht; nach `SHRIMP.hideS` wagen sie sich für `outS` heraus, nach einem Schreck flüchten sie sofort zurück
  - **Gefahr**: die winzigen Babys werden von den Fischen gejagt (Sichtweite, Verfolgung, Schonfrist nach dem Schlupf). Babys wehren sich mit dem typischen Rückwärts-Fluchtsprung; Futter lenkt die Fische ab. Ein pulsierender Schimmer und der blinkende Tab „Aufzucht“ zeigen bedrohte Babys
  - **Retten**: ein Klick auf ein Baby setzt es ins neue **Aufzuchtbecken** (eigener Tab, 12 Plätze, Schwammfilter, Javamoos, Seemandelbaumblatt, Röhrchen). Dort wachsen die Garnelen in ~15 Minuten heran, Füttern beschleunigt
  - **Zucht**: ausgewachsen dürfen sie zurück ins Aquarium und verdienen Münzen. Ein Weibchen mit einem Männchen im Aquarium trägt nach der Paarung (Herzchen!) Eier unterm Schwanz und legt sie dort ab — der Kreislauf beginnt neu
  - **Erbgang**: elf Farbformen mit Dominanz (rezessiv: Schneeweiß, Rosé, Violett), zweifarbige Mischlinge bei gleich starken Anlagen, Muster (Rückenstreifen, Tupfen, Ringel), seltener Glitzer und Farbintensität (Blass bis Perfekt, wird gezielt weitergezüchtet) — alles bestimmt Wert und Einkommen
  - **Niedlich**: prozedurale Pixel-Garnelen mit Buckel, großen Knopfaugen, rosa Bäckchen, wippenden Fühlern, trippelnden Beinchen, Paddeln und Fallschirm-Absinken; Weibchen zeigen ausgewachsen den gelben Sattel
  - Detailpanel je Garnele: Geschlecht (ab 60 % Wachstum erkennbar), Farbe, Intensität, Erbanlagen, Generation, Zuchtstatus, Umsetzen und Verkaufen
- 🎵 Neue Sounds: Schlupf-Zirpen, Rettungs-Glitzern, Schnappen

### Geändert
- 💬 Hinweise erscheinen etwas höher (über dem Sand) und lassen Klicks durch — Garnelen am Boden bleiben sichtbar und anklickbar; lange Hinweise stehen länger
- 🧩 Renderer: `registerView(name, fn)` für eigene Ansichten, `helpers` (drawFx, drawBubbles, drawSandFx); Effekte können rosa sein (`fx.pink`)

## [0.8.9.2] — 2026-12-04

### Hinzugefügt
- 💾 **Export-Erinnerung**: liegt der letzte Export länger als ~2 Stunden zurück, erscheint oben im Becken (direkt unter der Menüleiste) ein Hinweis, dass der Spielstand nur im Browser liegt und ohne Export verloren gehen kann — mit Knopf „Jetzt exportieren“ und X für „später“ (meldet sich nach 2 Stunden wieder). In den Optionen abschaltbar (`S.exportHint`, `S.exportAt`, `S.exportNagAt`, Intervall `config.EXPORT_HINT_MS`); ein Import zählt als aktueller Export

## [0.8.9.1] — 2026-12-04

### Geändert
- 🫥 **Menüleiste blendet sich aus**: standardmäßig steckt sie oben außerhalb des Bildes und fährt ein, sobald die Maus den oberen Rand berührt — das Becken nutzt die volle Fensterhöhe. In den Optionen lässt sie sich mit „Menüleiste immer anzeigen“ dauerhaft einblenden (`S.showTopbar`, kein neues Save-Format nötig)

### Behoben
- 🖼️ Canvas passt sich auch an Höhenänderungen an (vorher nur an die Breite): nach dem Laden der Schrift war das Becken teils bis zu ~60 px zu niedrig

## [0.8.9] — 2026-09-08

### Hinzugefügt
- 🌿 **Becken-Pflanzen wachsen** (Save v13): Fächerpflanze und Nadelgras starten bei 45 % Wuchs, wachsen nach — auch offline — und lassen sich per Klick segmentweise zurückschneiden. Auf Laune und Wasserfarbe wirken sie bewusst **nicht**
- ✋ **Becken-Deko frei positionierbar**: jedes Stück wird mit der Maus im eigenen Becken verschoben, die Position steht im Spielstand

### Geändert
- 🐚 **Jakobsmuschel doppelt so groß**, Spaltöffnung und Rippen mitskaliert
- 🔢 **Klarere Ziffern**: Preise, Beträge und Shop-Titel stehen in VT323 statt Pixelify Sans, wo 2, 5 und 8 kaum zu unterscheiden waren

### Performance
- ⚡ **Becken-Deko gepuffert**: jedes Stück wird einmal in ein Offscreen-Canvas gemalt und danach nur noch gesetzt — eine Muschel kostete zuvor rund 400 Einzelpixel je Bild. Pflanzen liegen je Wuchsstufe (5 %) und Wiegephase (12 Stufen) vor
- ⚡ **Standbild-Puffer für Sand und Fels**: wird nur bei Größen- oder Palettenwechsel neu gebaut; die animierte Boden-Deko (Truhendeckel, Blasen) bleibt außerhalb

### Aufgeräumt
- 🧹 Sechs nie gezeichnete Hintergrund-Motive aus `backgrounds.js` entfernt (810 → 578 Zeilen)
- 🧹 Toter Alias `weedCover` und wirkungslose `WEED.coverFree` entfernt; Export-Liste von `economy.js` mehrzeilig und nach Themen gruppiert
- 🛡️ `main.js` fängt Startfehler ab und zeigt sie an, statt einen weißen Bildschirm zu hinterlassen

## [0.8.8.2] — 2026-09-06

### Hinzugefügt
- 🌱 **Becken-Deko** (`type: 'tankdeco'`, Save v12): mehrfach kaufbar und je Becken gezählt — im Shop wählt eine Knopfreihe das Zielbecken, Rechtsklick im Becken entfernt wieder
  - **Fächerpflanze** (900) und **Nadelgras** (700) für die Spezialbecken, bis zu 4 bzw. 5 pro Becken
  - **Jakobsmuschel** (2.600) für das Aquarium *und* die Spezialbecken, bis zu 3 pro Becken — öffnet und schließt sich langsam
- ⚔️ **Revierkampf im Spezialbecken**: mehrere Raubfische sind erlaubt und kämpfen, bis nur einer übrig bleibt. Der Sieger frisst den Rivalen und wächst dabei. Warnung beim Einsetzen nur, wenn dort schon ein **ausgewachsener** Raubfisch sitzt
  - der Größere teilt bis zu 50 % stärker aus, der Kleinere beißt bis zu 45 % häufiger und schwimmt bis zu 35 % wendiger

### Geändert
- 🐟 **Regenbogen-Pride-Fisch**: neue hohe Segelflosser-Form (`angelT`) — alle sechs Flaggenbänder sind sichtbar; Kiemenlinie und Maul nehmen die Bandfarbe auf (vorher eine dunkelrote Linie quer über den Regenbogen), Flossen zart statt grün
- 🪨 **Lochstein** neu aufgebaut: massive Granitblöcke mit ebenen Flächen, weichen Graten und gerundeten Schultern, 346 × 315 px, mit Moospolstern, Krustenflechten und Algen am Fuß
- ⚡ **Korallenriff-Performance**: Standbild und bewegte Ebene werden gepuffert — Zeichenzeit von 2,5 ms auf 0,25 ms pro Frame

## [0.8.8.1] — 2026-08-20

### Hinzugefügt
- 🧼 **Wasserfilter steht sichtbar im Becken** (Save v11): Glaszylinder mit Aktivkohle, Schlitzkorb, Saugfuß und Düse mit dauerhaftem Blasenstrom. Bleibt ein Upgrade (+15 % Einkommen), ist aber wie Deko frei am Boden platzierbar und per Rechtsklick entfernbar
- 💎 **Schatztruhe öffnet sich** alle 15–30 Minuten: der Deckel klappt auf und eine breite Blasenwolke steigt zur Oberfläche

### Geändert
- 🌿 **Bewuchs erst ab 90 %**: Pflanzen und Wasserlinsen zählen gleich stark (Mittel aus Pflanzenwuchs und Linsen-Füllgrad); erst darüber färbt sich das Wasser grün und die Laune sinkt
- 🍽️ **Überfütterung erst ab der 11. Fütterung** pro Stunde (vorher ab der 7.)
- 🐟 **Ausflüge seltener und verteilt**: höchstens 12 % der Fische untersuchen gleichzeitig den Boden oder die Wasserlinsen, Abstände 14–42 s bzw. 16–44 s

## [0.8.8] — 2026-08-18

### Hinzugefügt
- 🆕 **„Was ist neu?"-Fenster**: erscheint einmal, wenn ein Spielstand zum ersten Mal mit einer neuen Spielversion geöffnet wird (`config.RELEASE_NOTES`, `S.seenVer`, Save v10)
- 🐟 **Kampffisch als Halfmoon-Form** (neue Körperform `betta`): großer halbrunder Fächerschwanz mit Flossenstrahlen, gewellter Kante und hellen Spitzen, dazu lange Rücken- und Afterflosse
- 🎨 **Sieben Farbvarianten des Siamesischen Kampffischs** (alle legendär, Raubfisch, prachtvoll im Spezialbecken): Königsblau, Türkis, Koi, Schmetterling, Schwarze Orchidee, Senfgas, Grün-Gold — jetzt 114 Arten
- ✨ **Shiny-Raubfische**: Raubfische können shiny sein, mit 15 % der normalen Pack-Chance (`ECON.predShinyMult`)
- 🫧 **Ananashaus**: Blasen steigen jetzt gelegentlich aus der Schornsteinmündung auf

- 🏖️ **Boden untersuchen**: Fische sinken ab und an zum Sand, schweben dort kurz auf der Stelle und wirbeln eine aufsteigende Sandwolke auf
- 🌿 **Wasserlinsen anstupsen**: andere steigen zu einem Linsen-Cluster auf und hinterlassen Kringel und Bläschen an der Oberfläche — beide Ausflüge macht nur ein Teil der Fische (`config.SWIM.proberChance` / `weederChance`), der Rest schwimmt einfach
- 🟢 **Grünes Wasser bei Bewuchs**: je zugewachsener das Becken (Pflanzen oder Wasserlinsen), desto grünlich-trüber das Wasser
- 🌿 **Wasserlinsen vermehren sich** (`config.WEED`, Save v9): neue Cluster treiben in wachsendem Tempo nach (auch offline) und werden per Klick auf die Oberfläche abgefischt; die fünf Start-Cluster bleiben immer im Becken. Zu viele Linsen gelten als „zugewachsen" und drücken die Laune
- 😀 **Laune der Fische** (`config.MOOD`, Save v8): jeder Fisch hat einen Stimmungswert 0–100 %, sichtbar im HUD, im Detailpanel und in „Meine Fische"
  - **Fütterung**: mindestens einmal pro Stunde macht sehr glücklich; ohne Futter sinkt die Laune über drei Stunden ab
  - **Überfütterung**: ab der 7. Fütterung pro Stunde werden die Fische unglücklich
  - **Zugewachsenes Aquarium**: hoher Pflanzenbewuchs drückt die Laune (Haupttank)
  - **Verletzungen**: Bisswunden ziehen die Laune, je schlimmer der Zustand
  - **Einkommen**: Faktor 0,55× (sehr unglücklich) bis 1,35× (sehr glücklich)

### Behoben
- 🍽️ **Hunger-Stand bleibt beim Umsetzen erhalten**: `assignTank` setzte den Hunger-Timer zurück

## [0.8.7] — 2026-08-07

### Hinzugefügt
- 🖼️ **Hintergrund „Korallenriff"** im Itemshop (500.000 Münzen, neuer Item-Typ `bg` in `js/backgrounds.js`, zwischen Wasser und Sand gezeichnet, jederzeit ein- und ausschaltbar):
  - Riff in **doppelter Höhe** aus drei gestaffelten Bänken in Sandtönen, mit geglätteter Kammlinie, Furchen, Lichtkanten und Krustenbewuchs
  - **Acht Bewuchstypen**: Hirnkoralle, Geweihkoralle, Fächerkoralle, Röhrenschwämme, Anemone, Tischkoralle, Seepeitsche und Kelp — in Gruppen auf den Kanten, mit Kontaktschatten und farbigem Lichthof
  - **Grünbewuchs**: Algenpolster und wogende Halmbüschel auf dem Fels, Kelpwald an beiden Beckenrändern
  - **Graue Felsbrocken** an den Bankfüßen, **Luftperspektive** (Dunstschleier, Größen- und Farbstaffelung), Sonnenlicht-Schleier und ferne Fischschwärme

### Geändert
- 🌿 **Wasserpflanze** (Breitblatt) wächst als Baumstruktur: richtungsgeführte Zweige mit eigener Krümmung, Gravitropismus und unregelmäßig nach beiden Seiten abzweigenden Nebentrieben; enge Trefferflächen pro Zweig
- 🪸 **Deko-Tiefensortierung**: weit nach vorn gezogene Deko wird vor den Pflanzen gezeichnet
- 🐠 **Ruhigeres Schwimmen**: lange Geradeaus-Phasen (6–13 s), seltenere aber kräftigere Schübe und weniger Wasserwiderstand — kein Pulsen mehr
- 🐡 **Brustflossen** nur noch bei hochrückigen, breiten Formen; Größe und Ansatz leiten sich aus der Körpergeometrie ab
- 🎯 **Deko-Platzierung** weicht belegten Stellen und dem Lochstein-Bereich aus (`freeDecoX`)
- 🔘 Buttons brechen nicht mehr um (`white-space: nowrap`)

## [0.8.6] — 2026-08-07

### Hinzugefügt
- 🏳️‍🌈 **Drei Sonderfische mit Flaggenfarben** (jetzt 107 Arten): **Regenbogen-Pride-Fisch** (legendär, Skalar-Form), **Trans-Pride-Fisch** (legendär, hochrückig) und **Saarbrücker Blau-Schwarz** (episch, oval) — neues Sprite-Muster `flag` zeichnet waagerechte Farbbänder über die Körperhöhe, mit nur zarter Schattierung, damit die Farben erkennbar bleiben

## [0.8.5] — 2026-07-27

### Hinzugefügt
- 📖 **Steckbriefe im Fischdex**: zu jeder aufgedeckten Art drei kurze Absätze — Verhalten (aus Körperform, Raubfisch-/Höhlen-Eigenschaft), Vorlieben (Futter, Umgebung, Deko) und Geld (Verdienst pro Minute, Verkaufswert, Wachstumsdauer); komponiert in `js/fishlore.js`, keine Handpflege pro Art
- 🌗 **Tag/Nacht vorbereitet**: jede Art hat jetzt `diel` (tagaktiv / nachtaktiv / dämmerungsaktiv), abgeleitet aus dem Artnamen (Höhlenbewohner nachtaktiv, Räuber dämmerungs-/nachtaktiv) — im Dex als Badge sichtbar, bereit für einen späteren Tag/Nacht-Zyklus
- 💰 **Verdienst pro Minute** in „Meine Fische" neben dem Sekunden-Einkommen

## [0.8.4] — 2026-07-27

### Hinzugefügt
- 💧 **Wasserreflexionen** (dezent, abschaltbar in den Optionen): gestauchtes, wellenversetztes **Spiegelbild an der Unterseite der Wasseroberfläche** für Fische nahe der Oberfläche und **Refraktion der obersten Wasserzeilen** — alles knapp unter der Oberfläche wirkt gebrochen

## [0.8.3] — 2026-07-27

### Hinzugefügt
- 🐟 **Schwimmanimation**: Schwanzschlag mit eigenem Gelenk (Frequenz und Ausschlag aus Körperform + individueller Streuung), gekoppelt an das Tempo — Gleiten fast still, Sprint hochfrequent; Körper **neigt** sich in die Bewegungsrichtung, **bankiert** in Kurven und wird beim Schub kurz **gestreckt** (Squash/Stretch); breite Formen **rudern mit den Brustflossen**
- 🌊 **Burst-and-Glide**: Fische geben kurze Schübe und gleiten dann aus, statt gleichmäßig zu ziehen; dazwischen ziehen sie immer wieder **ruhige gerade Bahnen**, statt dauernd die Richtung zu wechseln
- 😱 **Angst-Feld** um ausgewachsene Raubfische: Kleinfische weichen aktiv aus, scheue früher und heftiger
- 🎭 **Charakter pro Fisch** (mutig/scheu) + **Neugier**: mutige Fische inspizieren gelegentlich Deko-Stücke
- 😴 **Ruhephasen**: Fische dösen ab und zu tief unten mit langsamem Schlag
- 👉 **Schreckreaktion**: Klick aufs freie Wasser jagt die Fische in der Nähe auseinander
- 🏖️ **Bodenfische zupfen im Sand** — mit kleinen Sandwölkchen; **Oberflächengänger** suchen ebenso die Wasserlinie ab und schnappen dort (Kringel + Bläschen)
- 🍤 **Fressrausch**: Gedrängel ums Futter und Schnappen an der Oberfläche
- ⚙️ Schalter **Schwimmanimation** in den Optionen (Save-Format bleibt kompatibel)

## [0.8.2] — 2026-07-27

### Hinzugefügt
- 🍍 **Ananashaus** (Itemshop, Deko): aufrechte, symmetrische Ananas nach Vorlage — Rautengitter mit Schuppen-Stricheln, breite Blattkrone, blaugrau gerahmte **Rundfenster (versetzt) und Bogentür**; Tür und beide Fenster sind vollwertige Höhlen-Eingänge für Höhlenbewohner

### Geändert
- 💰 Deko deutlich teurer (Langzeit-Ziele): Statue 1.800, Schatztruhe 4.500, Totenschädel 9.000, Ananashaus 16.000 Münzen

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
