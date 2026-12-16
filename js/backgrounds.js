// Pixelquarium — Hintergrund-Motive (Endgame-Deko aus dem Itemshop)
// Jedes Motiv ist eine Funktion (ctx, env) und wird ZWISCHEN Wasser und Sand
// gezeichnet, sitzt also hinter allem anderen im Becken.
// env = { w, h, sandY, tsec, pastel }
// Nur EIN Motiv ist aktiv (S.bg). Neues Motiv: hier eine Funktion ergänzen,
// in js/config.js einen ITEMS-Eintrag mit type 'bg' und in js/i18n.js die
// Texte (itemXxx / itemDescXxx) — sonst ist nichts zu tun.
window.PQ = window.PQ || {};

PQ.backgrounds = (function () {
  // Deterministisches Rauschen: Motive sehen zufällig aus, bleiben aber stabil
  const nz = (i) => {
    const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const mix = (a, b, k) => 'rgb(' +
    Math.round(a[0] + (b[0] - a[0]) * k) + ',' +
    Math.round(a[1] + (b[1] - a[1]) * k) + ',' +
    Math.round(a[2] + (b[2] - a[2]) * k) + ')';

  // Gestufte Silhouette über die Beckenbreite: kx skaliert die Kammhöhe
  function ridge(c, env, baseY, amp, seed, col, step) {
    c.fillStyle = col;
    for (let x = 0; x < env.w; x += step) {
      const h = amp * (0.45 + nz(seed + x * 0.021) * 0.55 + Math.sin(x * 0.008 + seed) * 0.25);
      c.fillRect(x, Math.round(baseY - h), step, Math.ceil(h) + 30);
    }
  }

  // --- Korallentypen (von den Motiven gemeinsam genutzt) ---
  // Zeichenkontext, Luftperspektive und Zeit werden vom Motiv über use()
  // gesetzt, damit die Typ-Funktionen ohne lange Signaturen auskommen.
  let c = null, fog = (col) => col, tsec = 0;
  const use = (ctx, fogFn, t) => { c = ctx; fog = fogFn; tsec = t; };
  // Hirnkoralle: gerundeter Klumpen mit Rillen
  function brain(x, y, r, pal, k) {
    for (let dy = 0; dy <= r; dy += 2) {
      const hw = Math.sqrt(Math.max(0, r * r - dy * dy)) * 1.25;
      c.fillStyle = fog(dy < r * 0.4 ? pal[1] : pal[0], k);
      c.fillRect(Math.round(x - hw), Math.round(y - dy), Math.round(hw * 2), 2);
    }
    c.fillStyle = fog(pal[2], k);
    for (let i = -2; i <= 2; i++) { // Rillen
      for (let dy = 0; dy < r; dy += 3) {
        const hw = Math.sqrt(Math.max(0, r * r - dy * dy)) * 1.25;
        const px = x + i * (r * 0.42) + Math.sin(dy * 0.4) * 2;
        if (Math.abs(px - x) < hw) c.fillRect(Math.round(px), Math.round(y - dy), 1, 2);
      }
    }
  }
  // Geweihkoralle: rekursiv gabelnde Ästchen
  function staghorn(x, y, ang, len, wd, seed, depth, pal, k) {
    let lx = x, ly = y, a = ang;
    for (let s = 0; s < len; s++) {
      a += (nz(seed + s * 2.3) - 0.5) * 0.12 + (ang - a) * 0.14;
      lx += Math.sin(a) * 4; ly -= Math.cos(a) * 4;
      c.fillStyle = fog(s % 3 ? pal[0] : pal[1], k);
      c.fillRect(Math.round(lx - wd / 2), Math.round(ly), Math.max(2, Math.round(wd)), 4);
      if (depth < 3 && s > len * 0.4 && nz(seed + s * 5.1) > 0.62) {
        staghorn(lx, ly, a + (nz(seed + s) > 0.5 ? 1 : -1) * (0.4 + nz(seed + s * 1.7) * 0.4),
          Math.max(3, Math.round((len - s) * 0.75)), Math.max(2, wd - 1.5), seed + s * 3.3, depth + 1, pal, k);
      }
    }
  }
  // Fächerkoralle: aufgespannter Wedel mit Adern, schwingt in der Strömung
  function fan(x, y, size, seed, pal, k, ph) {
    const ribs = 9;
    const c0 = fog(pal[0], k), c1 = fog(pal[1], k), c2 = fog(pal[2], k);
    let cur = null;
    for (let s = 0; s < ribs; s++) {
      const base = (s - (ribs - 1) / 2) * 0.19;
      const rib = s % 2 ? c0 : c2, net = s % 3 === 0;
      for (let t = 4; t < size; t += 3) {
        const bend = Math.sin(tsec * 0.55 + ph + t * 0.04) * 0.1 * (t / size);
        const a = base * (0.5 + t / size) + bend;
        const px = Math.round(x + Math.sin(a) * t), py = Math.round(y - Math.cos(a) * t);
        if (cur !== rib) { c.fillStyle = rib; cur = rib; }
        c.fillRect(px, py, 3, 3);
        if (net && t > size * 0.5) { // Quervernetzung
          c.fillStyle = c1; cur = c1;
          c.fillRect(px, py, 2, 2);
        }
      }
    }
    c.fillStyle = c2; // Stiel
    c.fillRect(Math.round(x - 2), Math.round(y - 4), 4, 8);
  }
  // Röhrenschwämme: Bündel senkrechter Röhren mit offenem Rand
  function tubes(x, y, n, hgt, seed, pal, k) {
    for (let i = 0; i < n; i++) {
      const tx = x + (i - (n - 1) / 2) * 9 + (nz(seed + i) - 0.5) * 4;
      const th = hgt * (0.6 + nz(seed + i * 2.6) * 0.6);
      c.fillStyle = fog(pal[0], k);
      c.fillRect(Math.round(tx - 4), Math.round(y - th), 8, Math.round(th));
      c.fillStyle = fog(pal[1], k);
      c.fillRect(Math.round(tx - 4), Math.round(y - th), 2, Math.round(th));
      c.fillStyle = fog(pal[2], k); // offene Mündung
      c.fillRect(Math.round(tx - 4), Math.round(y - th), 8, 3);
    }
  }
  // Anemone: wogende Tentakel auf kurzem Fuß
  function anemone(x, y, r, seed, pal, k, ph) {
    c.fillStyle = fog(pal[2], k);
    c.fillRect(Math.round(x - r * 0.5), Math.round(y - 5), Math.round(r), 6);
    const c0 = fog(pal[0], k), c1 = fog(pal[1], k);
    let cur = null;
    for (let i = 0; i < 13; i++) {
      const base = (i / 12 - 0.5) * 2.1;
      for (let t = 2; t < r * 1.5; t += 3) {
        const a = base + Math.sin(tsec * 1.5 + ph + i * 0.7 + t * 0.12) * 0.3 * (t / (r * 1.5));
        const want = t > r ? c1 : c0;
        if (want !== cur) { c.fillStyle = want; cur = want; }
        c.fillRect(Math.round(x + Math.sin(a) * t), Math.round(y - 4 - Math.cos(a) * t), 3, 3);
      }
    }
  }

  // 1. Korallenriff: drei gestaffelte Riffbänke aus warmem Kalkgestein, bewachsen
  // mit den fünf Korallentypen. Perspektive über drei Mittel: die hintere Bank
  // endet weit oben (Horizont), Dunstschleier trennen die Ebenen, und der
  // Bewuchs wird nach hinten kleiner und stärker eingetrübt.
  //
  // Performance: alles Unbewegte (Bänke, Furchen, Sprenkel, Felsbrocken,
  // Algenpolster, Lichthöfe und die starren Korallentypen) wird EINMAL in ein
  // Offscreen-Canvas gezeichnet (cv). Ein zweites Canvas (anim) hält das fertige
  // Bild samt bewegter Teile und Sonnenschleier und wird pro Frame nur kopiert.
  // Die bewegten Teile (Algenbüschel, Fächer/Anemonen/Kelp, Randkelp) werden
  // etwa 12-mal pro Sekunde erneuert, aber nur in den Kacheln, die sie berühren,
  // und verteilt auf versetzt laufende Bänder (Details bei der bewegten Ebene).
  // Live auf das Haupt-Canvas gezeichnet werden nur noch die Schwarmfische.
  // Die Kammlinie wird je Pixelspalte gepuffert (smoothCrest kostete sonst
  // 5 nz+sin pro Aufruf).
  let reefCache = null;
  // Farbtabelle der Luftperspektive: Ergebnisse überleben den Frame
  const reefFogMemo = new Map();

  function reef(ctx, env) {
    const { w, h, sandY, pastel } = env;
    const floorY = sandY - 6;
    const maxH = Math.min(floorY - 8, (floorY - h * 0.5) * 2);  // doppelte Höhe
    const top = floorY - maxH;

    // Gestein: warmes, entsättigtes Kalkgestein — dieselbe Farbfamilie wie die
    // Korallen, damit der Bewuchs nicht wie aufgeklebt wirkt.
    // Gestein in drei Sandtönen: hinten heller Muschelsand, vorn warmer Korallensand
    const rockCols = pastel
      ? ['#efe3c4', '#e2d0aa', '#d2bc91']
      : ['#d9c48f', '#c7ae76', '#b3975e'];
    const CORAL = pastel
      ? [['#e9a2b8', '#f5c6d5', '#c9788f'], ['#f0c07e', '#fadfae', '#cf9450'],
         ['#a8cf9a', '#cde8c2', '#7ea873'], ['#b7a8dd', '#d8cff0', '#8c7cb4'],
         ['#8fd2cc', '#c2ece8', '#66a9a4'], ['#ffe49a', '#fff4c8', '#d9bb63']]
      : [['#f0779e', '#ffa9c2', '#c25078'], ['#f5a24a', '#ffc97e', '#c9762c'],
         ['#8ccd6e', '#b6e59c', '#619b48'], ['#ad8ee2', '#cdb4f5', '#7e63b8'],
         ['#5fc9bf', '#96e5de', '#3f948c'], ['#ffd166', '#fff0ad', '#d1a234']];

    // Luftperspektive: erst leicht zum Gesteinston (verbindet Bewuchs und
    // Untergrund), dann ins Wasser. AMB gilt für alles, damit nichts heraussticht.
    const AMB = 0.03;
    const water = pastel ? [176, 212, 238] : [42, 88, 148];
    const rockRGB = pastel ? [226, 208, 170] : [199, 174, 118];
    const fogFn = (col, k0) => {
      const key = (pastel ? 'p' : 'n') + col + '|' + k0;
      const hit = reefFogMemo.get(key);
      if (hit) return hit;
      const k = Math.min(0.85, k0 + AMB);
      const r = parseInt(col.slice(1, 3), 16), g = parseInt(col.slice(3, 5), 16), bl = parseInt(col.slice(5, 7), 16);
      const rr = r + (rockRGB[0] - r) * 0.14, gg = g + (rockRGB[1] - g) * 0.14, bb = bl + (rockRGB[2] - bl) * 0.14;
      const out = 'rgb(' + Math.round(rr + (water[0] - rr) * k) + ',' +
        Math.round(gg + (water[1] - gg) * k) + ',' + Math.round(bb + (water[2] - bb) * k) + ')';
      reefFogMemo.set(key, out);
      return out;
    };

    // Cache prüfen: bei geänderter Beckengröße oder Palette neu aufbauen
    const fresh = !reefCache || reefCache.w !== w || reefCache.h !== h ||
      reefCache.sandY !== sandY || reefCache.pastel !== pastel;
    if (fresh) {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, w); cv.height = Math.max(1, h);
      reefCache = { w, h, sandY, pastel, cv, crest: [[], [], []] };
    }
    const crestMemo = reefCache.crest;

    // Kammlinie einer Bank, über mehrere Pixel gemittelt (keine harten Stufen).
    // Ergebnis pro Bank und Pixelspalte gepuffert — der Wert ist zeitunabhängig.
    const crestAt = (layer, x) => {
      const amp = maxH * (0.92 - layer * 0.22);
      const s = 3.1 + layer * 7.4;
      return amp * (0.34 + nz(s + x * 0.0072) * 0.42 +
        Math.sin(x * 0.0052 + s) * 0.16 + Math.sin(x * 0.017 + s * 2) * 0.08);
    };
    const smoothCrest = (layer, x) => {
      const xi = Math.round(x), memo = crestMemo[layer];
      let v = memo[xi];
      if (v !== undefined) return v;
      let sum = 0;
      for (let d = -12; d <= 12; d += 6) sum += crestAt(layer, xi + d);
      v = sum / 5;
      memo[xi] = v;
      return v;
    };

    // Standlinie je Bank: hinten hoch (weiter weg), vorn am Sand
    const baseY = [floorY - maxH * 0.3, floorY - maxH * 0.12, floorY + 20];

    // Tischkoralle: breiter, flacher Schirm auf kurzem Stiel (Acropora)
    function table(x, y, r, seed, pal, k) {
      c.fillStyle = fog(pal[2], k);                    // Stiel
      c.fillRect(Math.round(x - r * 0.12), Math.round(y - r * 0.38), Math.round(r * 0.24), Math.round(r * 0.4));
      const ty = y - r * 0.36;
      for (let dy = 0; dy < r * 0.2; dy += 2) {        // Schirm, unten dunkler
        const hw = r * (1 - dy / (r * 0.5)) * 0.98;
        c.fillStyle = fog(dy < 4 ? pal[1] : pal[0], k);
        c.fillRect(Math.round(x - hw), Math.round(ty + dy), Math.round(hw * 2), 2);
      }
      c.fillStyle = fog(pal[2], k);                    // Unterseite im Schatten
      c.fillRect(Math.round(x - r), Math.round(ty + r * 0.18), Math.round(r * 2), 3);
      for (let i = 0; i < 26; i++) {                   // Polypen auf der Oberseite
        const px = x - r + nz(seed + i * 2.1) * r * 2;
        c.fillStyle = fog(pal[1], k);
        c.fillRect(Math.round(px), Math.round(ty - 2 - nz(seed + i) * 3), 2, 4);
      }
    }
    // Seepeitsche: feine, dicht gegabelte Ästchen (Gorgonie)
    function whip(x, y, ang, len, seed, pal, k, depth) {
      let lx = x, ly = y, a = ang;
      for (let s = 0; s < len; s++) {
        a += (nz(seed + s * 2.7) - 0.5) * 0.18 + (ang - a) * 0.1;
        lx += Math.sin(a) * 3; ly -= Math.cos(a) * 3;
        c.fillStyle = fog(s % 4 ? pal[0] : pal[1], k);
        c.fillRect(Math.round(lx), Math.round(ly), Math.max(1, 3 - depth), 3);
        if (depth < 4 && s > 2 && nz(seed + s * 4.9) > 0.55) {
          whip(lx, ly, a + (nz(seed + s) > 0.5 ? 1 : -1) * (0.35 + nz(seed + s * 1.3) * 0.35),
            Math.max(3, Math.round((len - s) * 0.7)), seed + s * 3.7, pal, k, depth + 1);
        }
      }
    }
    // Kelp: hohe, schwingende Bänder mit Blattansätzen
    function kelp(x, y, hgt, seed, k, ph) {
      const green = pastel ? ['#9ed08a', '#c3e6b2', '#6f9c5f'] : ['#6aa544', '#8fc766', '#4a7a2e'];
      const cA = fog(green[0], k), cB = fog(green[2], k), cL = fog(green[1], k);
      let cur = null;
      for (let t = 0; t < hgt; t += 4) {
        const bend = Math.sin(tsec * 0.7 + ph + t * 0.03) * (t / hgt) * 12;
        const px = x + bend + (nz(seed + t * 0.09) - 0.5) * 3;
        const wd = Math.max(3, 8 - (t / hgt) * 4);
        const want = t % 8 ? cA : cB;
        if (want !== cur) { c.fillStyle = want; cur = want; }
        c.fillRect(Math.round(px - wd / 2), Math.round(y - t), Math.round(wd), 5);
        if (t % 16 === 0) {                            // Blattansatz
          const side = nz(seed + t) > 0.5 ? 1 : -1;
          c.fillStyle = cL; cur = cL;
          c.fillRect(Math.round(px + side * wd * 0.6), Math.round(y - t), Math.round(wd * 0.9), 4);
        }
      }
    }

    // Bewuchs: pro Bank eine Reihe, Typ und Größe aus dem Rauschen.
    // drawCorals() malt ins Standbild die starren Typen samt Kontaktschatten
    // und Lichthof für alle; die bewegten (Fächer, Anemone, Kelp) zeichnet
    // drawCoral() in der bewegten Ebene.
    const PLANS = [
      { k: 0.42, n: 34, yOff: -maxH * 0.34, scale: 0.55 },   // hinten, hoch am Kamm
      { k: 0.2, n: 26, yOff: -maxH * 0.14, scale: 0.9 },
      { k: 0, n: 17, yOff: 4, scale: 1.45 },                 // vorn, groß am Sand
    ];
    // Standort, Typ und Größe jeder Koralle hängen nicht an der Zeit: einmal
    // pro Cache berechnet, dann nur noch abgelaufen.
    function coralList() {
      if (reefCache.corals) return reefCache.corals;
      const out = [];
      PLANS.forEach((pl, li) => {
        for (let i = 0; i < pl.n; i++) {
          const sd = li * 31.7 + i * 4.9;
          const type = Math.floor(nz(sd + 8.8) * 8);
          const moves = type === 2 || type === 4 || type === 7;
          // Gruppen: je 3–4 Stück scharen sich um einen Ankerpunkt, dazwischen
          // bleibt Fels frei — wirkt gewachsen statt gerastert.
          const grp = Math.floor(i / 3.5), grpN = Math.ceil(pl.n / 3.5);
          const anchor = ((grp + 0.5) / grpN) * w + (nz(li * 7.7 + grp * 3.3) - 0.5) * (w / grpN) * 0.7;
          const x = Math.round(anchor + (nz(sd) - 0.5) * 78);
          const crest = smoothCrest(li, x);
          // steht direkt auf der Kammlinie dieser Bank
          const y = Math.round(floorY - crest + 3 + nz(sd + 0.5) * 7);
          const pal = CORAL[Math.floor(nz(sd + 1.3) * CORAL.length) % CORAL.length];
          const s = pl.scale, it = { i, sd, type, moves, x, y, pal, s, k: pl.k };
          // Ausdehnung der bewegten Typen (großzügig, inkl. Ausschlag) für die Kacheln
          if (type === 2) { it.size = (30 + nz(sd + 5) * 34) * s; it.box = [x - it.size - 6, y - it.size - 6, x + it.size + 6, y + 8]; }
          else if (type === 4) { it.r = (10 + nz(sd + 9) * 9) * s; it.box = [x - it.r * 1.5 - 6, y - it.r * 1.5 - 10, x + it.r * 1.5 + 6, y + 6]; }
          else if (type === 7) { it.hgt = (60 + nz(sd + 13) * 90) * s; it.box = [x - 32, y - it.hgt - 10, x + 32, y + 10]; }
          out.push(it);
        }
      });
      return (reefCache.corals = out);
    }
    function drawCorals() {
      const list = coralList();
      for (let n = 0; n < list.length; n++) {
        const { moves, x, y, pal, s } = list[n];
        c.globalAlpha = 0.22;                       // Kontaktschatten am Fuß
        c.fillStyle = 'rgb(120,98,62)';
        c.fillRect(Math.round(x - 9 * s), Math.round(y - 2), Math.round(18 * s), 4);
        // Lichthof: lässt die Koralle im dunklen Wasser leuchten
        const gy = y - 18 * s, gr = 46 * s;
        const halo = c.createRadialGradient(x, gy, 1, x, gy, gr);
        halo.addColorStop(0, pal[1]);
        halo.addColorStop(0.35, pal[0]);
        halo.addColorStop(1, 'rgba(255,255,255,0)');
        c.globalAlpha = 0.3;
        c.fillStyle = halo;
        c.fillRect(Math.round(x - gr), Math.round(gy - gr), Math.round(gr * 2), Math.round(gr * 2));
        c.globalAlpha = 1;
        // Bewegte Typen nur in der bewegten Ebene, sonst stünde hinter ihnen
        // ein eingefrorener Doppelgänger
        if (moves) continue;
        drawCoral(list[n]);
      }
    }
    function drawCoral(it) {
      const { i, sd, type, x, y, pal, s, k } = it;
      if (type === 0) brain(x, y, (13 + nz(sd + 2) * 13) * s, pal, k);
      else if (type === 1) staghorn(x, y, (nz(sd + 3) - 0.5) * 0.5, Math.round((9 + nz(sd + 4) * 9) * s), 5 * s, sd, 0, pal, k);
      else if (type === 2) fan(x, y, it.size, sd, pal, k, i * 1.7);
      else if (type === 3) tubes(x, y, 2 + Math.floor(nz(sd + 6) * 3), (26 + nz(sd + 7) * 30) * s, sd, pal, k);
      else if (type === 4) anemone(x, y, it.r, sd, pal, k, i * 2.1);
      else if (type === 5) table(x, y, (26 + nz(sd + 10) * 26) * s, sd, pal, k);
      else if (type === 6) whip(x, y, (nz(sd + 11) - 0.5) * 0.4, Math.round((14 + nz(sd + 12) * 14) * s), sd, pal, k, 0);
      else kelp(x, y, it.hgt, sd, k, i * 1.3);
    }

    // Grünbewuchs: Algenpolster (statisch) und -büschel (wogend) überziehen den
    // Fels, damit das Riff bewachsen statt kahl wirkt.
    const ALGAE = pastel
      ? [['#a9d492', '#c8e8b6', '#7ba867'], ['#8fc9a6', '#b6e2c6', '#659a7c']]
      : [['#5f9c3c', '#86c464', '#3f6d28'], ['#3f9670', '#69bd97', '#2a6b4e']];
    function algaePads() {
      for (let li = 0; li < 3; li++) {
        const k = li === 0 ? 0.42 : li === 1 ? 0.2 : 0;
        for (let i = 0; i < 42 - li * 8; i++) {
          const sd = 131.7 + li * 27.3 + i * 3.9;
          const x = Math.round(nz(sd) * w);
          const crest = smoothCrest(li, x);
          const pal = ALGAE[nz(sd + 1) > 0.5 ? 0 : 1];
          const y = Math.round(floorY - crest + 2 + nz(sd + 2) * 8); // auf der Kante
          const pw = 12 + nz(sd + 3) * 30, ph = 5 + nz(sd + 4) * 9;
          for (let dx = -pw / 2; dx < pw / 2; dx++) {
            const kk = Math.abs(dx) / (pw / 2);
            const d = ph * (1 - kk * kk) * (0.6 + nz(sd + dx * 0.17) * 0.6);
            if (d < 1) continue;
            c.globalAlpha = 0.82;
            c.fillStyle = fogFn(pal[0], k);
            c.fillRect(Math.round(x + dx), Math.round(y - d), 1, Math.round(d) + 2);
            c.fillStyle = fogFn(pal[1], k);
            c.fillRect(Math.round(x + dx), Math.round(y - d), 1, 1);
            c.globalAlpha = 1;
          }
        }
      }
    }
    // Halme der Algenbüschel: Standort, Länge und Farben stehen fest, nur die
    // Biegung ändert sich — die Stammdaten werden daher einmal vorberechnet.
    function buildTufts() {
      const out = [];
      for (let li = 0; li < 3; li++) {
        const k = li === 0 ? 0.42 : li === 1 ? 0.2 : 0;
        for (let i = 0; i < 30 - li * 6; i++) {
          const sd = 211.3 + li * 17.9 + i * 5.1;
          const x = Math.round(nz(sd) * w);
          const y = Math.round(floorY - smoothCrest(li, x) + 1 + nz(sd + 1) * 6); // auf der Kante
          const pal = ALGAE[nz(sd + 2) > 0.5 ? 0 : 1];
          const nH = 4 + Math.floor(nz(sd + 3) * 5);
          for (let hI = 0; hI < nH; hI++) {
            const hx = x + (hI - nH / 2) * 3 + (nz(sd + hI) - 0.5) * 4;
            const hl = 6 + nz(sd + hI * 2.3) * 16;
            out.push({
              x: hx, y, hl, ph: sd + hI,
              tip: fogFn(pal[1], k), body: fogFn(pal[0], k),
              box: [hx - 8, y - hl - 4, hx + 10, y + 6],
            });
          }
        }
      }
      return out;
    }
    function drawTuft(h0) {
      const hl = h0.hl, split = hl * 0.6, ts = tsec * 1.1;
      let col = null;
      for (let t = 0; t < hl; t += 2) {
        const bend = Math.sin(ts + h0.ph + t * 0.16) * (t / hl) * 4;
        const want = t > split ? h0.tip : h0.body;
        if (want !== col) { c.fillStyle = want; col = want; }
        c.fillRect(Math.round(h0.x + bend), Math.round(h0.y - t), 2, 3);
      }
    }

    // ---- statischer Unterbau (nur beim ersten Frame bzw. nach Größenwechsel) ----
    if (fresh) {
      const bc = reefCache.cv.getContext('2d');
      bc.clearRect(0, 0, w, h);
      use(bc, fogFn, env.tsec);

      // Grundfüllung: alles unterhalb der höchsten Kammlinie bekommt Sandfarbe,
      // damit zwischen den Bänken keine Wasserflächen als "Pfützen" durchscheinen.
      {
        const fill = bc.createLinearGradient(0, floorY - maxH, 0, floorY + 20);
        fill.addColorStop(0, fogFn(rockCols[0], 0.34));
        fill.addColorStop(0.5, fogFn(rockCols[1], 0.16));
        fill.addColorStop(1, fogFn(rockCols[2], 0));
        bc.fillStyle = fill;
        for (let x = 0; x < w; x += 2) {
          let hi = 0;
          for (let l = 0; l < 3; l++) hi = Math.max(hi, smoothCrest(l, x));
          bc.fillRect(x, Math.round(floorY - hi), 2, Math.round(hi) + 20);
        }
      }

      for (let layer = 0; layer < 3; layer++) {
        const base = rockCols[layer];
        const rr = parseInt(base.slice(1, 3), 16), gg = parseInt(base.slice(3, 5), 16), bb2 = parseInt(base.slice(5, 7), 16);
        const shade = (k) => 'rgb(' + Math.round(rr * k) + ',' + Math.round(gg * k) + ',' + Math.round(bb2 * k) + ')';
        // Verlauf einmal pro Bank statt pro Pixelspalte: die Stützpunkte sind
        // über die Bank konstant, nur der obere Anfang wandert mit der Kammlinie.
        let prev = null;
        const gradCache = new Map();
        for (let x = 0; x < w; x += 2) {
          const hh = smoothCrest(layer, x);
          const ty = Math.round(floorY - hh), bot = baseY[layer];
          let grad = gradCache.get(ty);
          if (!grad) {
            grad = bc.createLinearGradient(0, ty, 0, bot);
            grad.addColorStop(0, shade(1.06));
            grad.addColorStop(0.45, base);
            grad.addColorStop(1, shade(layer === 2 ? 0.72 : 0.86));
            gradCache.set(ty, grad);
          }
          bc.fillStyle = grad;
          bc.fillRect(x, ty, 2, Math.max(2, bot - ty));
          bc.fillStyle = shade(1.22);                 // Lichtkante oben
          bc.fillRect(x, ty, 2, 3);
          if (nz(layer * 5.5 + x * 0.31) > 0.55) {   // Übergang ins Wasser streuen
            bc.fillStyle = shade(1.1);
            bc.fillRect(x, ty - 2, 2, 2);
          }
          if (prev !== null && Math.abs(ty - prev) > 1) { // Stufen füllen
            bc.fillStyle = shade(1.14);
            bc.fillRect(x, Math.min(ty, prev), 2, Math.abs(ty - prev));
          }
          prev = ty;
        }
        // Dunstschleier über der Bank (Luftperspektive)
        if (layer < 2) {
          const hz = bc.createLinearGradient(0, top, 0, baseY[layer] + 20);
          const wc = water.join(',');
          hz.addColorStop(0, 'rgba(' + wc + ',0)');
          hz.addColorStop(1, 'rgba(' + wc + ',' + (0.3 - layer * 0.12).toFixed(2) + ')');
          bc.fillStyle = hz;
          bc.fillRect(0, top, w, baseY[layer] + 20 - top);
        }
        // --- Gesteinscharakter: weiche Furchen ---
        for (let i = 0; i < 12; i++) {
          const sd = layer * 41.3 + i * 5.7;
          let cx = nz(sd) * w;
          const hh = smoothCrest(layer, cx), bot = baseY[layer];
          let cy = floorY - hh + 8;
          bc.globalAlpha = 0.5;
          bc.fillStyle = shade(0.76);
          for (let s = 0; s < 26 && cy < bot - 4; s++) {
            cx += (nz(sd + s * 1.7) - 0.5) * 9;
            cy += 4 + nz(sd + s) * 4;
            const wd = 2 + Math.round(nz(sd + s * 2.2) * 3);
            bc.fillRect(Math.round(cx), Math.round(cy), wd, 3);
          }
          bc.globalAlpha = 1;
        }
        // Textur: gesprenkelte Flecken, teils in Korallenfarbe (Krustenbewuchs)
        for (let i = 0; i < 90; i++) {
          const sd = layer * 17.3 + i * 2.7;
          const x = Math.round(nz(sd) * w);
          const hh = smoothCrest(layer, x), bot = baseY[layer];
          const y = Math.round(bot - nz(sd + 1.1) * (bot - (floorY - hh)) * 0.95);
          if (y > bot - 4) continue;
          const sz = 2 + Math.round(nz(sd + 2.2) * 3);
          if (nz(sd + 4.4) > 0.62) {
            const cp = CORAL[Math.floor(nz(sd + 5.5) * CORAL.length) % CORAL.length];
            bc.globalAlpha = 0.3;
            bc.fillStyle = fogFn(cp[0], 0.45 + layer * 0.12);
            bc.fillRect(x, y, sz + 1, Math.max(1, sz));
            bc.globalAlpha = 1;
          } else {
            bc.fillStyle = shade(nz(sd + 3.3) > 0.5 ? 1.1 : 0.9);
            bc.fillRect(x, y, sz, Math.max(1, sz - 1));
          }
        }
      }

      // Graue Felsbrocken: liegen zwischen dem Sandgestein und geben Abwechslung.
      // Vorn größer und klarer, hinten kleiner und stärker eingetrübt.
      const GREY = pastel
        ? ['#c6c9cd', '#dadde1', '#a3a7ad']
        : ['#8d9298', '#a8aeb5', '#6c7178'];
      for (let li = 0; li < 3; li++) {
        const n = 9 - li * 2, k = li === 0 ? 0.42 : li === 1 ? 0.2 : 0;
        for (let i = 0; i < n; i++) {
          const sd = 77.3 + li * 19.1 + i * 6.7;
          const x = Math.round(nz(sd) * w);
          const foot = baseY[li];                                // Standlinie der Bank
          const y = Math.round(foot - 4 - nz(sd + 1) * 14);
          const rx = (7 + nz(sd + 2) * 15) * (0.6 + li * 0.35);
          const ry = rx * (0.55 + nz(sd + 3) * 0.3);
          bc.globalAlpha = 0.22;                                 // Auflageschatten
          bc.fillStyle = 'rgb(96,88,74)';
          bc.fillRect(Math.round(x - rx), Math.round(y + ry - 2), Math.round(rx * 2), 3);
          bc.globalAlpha = 1;
          for (let dy = -ry; dy <= ry; dy++) {                   // gerundeter Block
            const kk = (dy + ry) / (ry * 2);
            const hw = rx * Math.sqrt(Math.max(0, 1 - (dy / ry) * (dy / ry))) *
              (0.85 + nz(sd + dy * 0.21) * 0.25);                // unregelmäßiger Rand
            bc.fillStyle = fogFn(kk < 0.3 ? GREY[1] : kk > 0.72 ? GREY[2] : GREY[0], k);
            bc.fillRect(Math.round(x - hw), Math.round(y + dy), Math.round(hw * 2), 1);
          }
          for (let ff = 0; ff < 5; ff++) {                       // Sprenkel/Adern
            const fx = x + (nz(sd + ff * 2.3) - 0.5) * rx * 1.4;
            const fy = y + (nz(sd + ff * 3.1) - 0.5) * ry * 1.2;
            bc.fillStyle = fogFn(nz(sd + ff) > 0.5 ? GREY[1] : GREY[2], k);
            bc.fillRect(Math.round(fx), Math.round(fy), 2 + Math.round(nz(sd + ff) * 2), 2);
          }
        }
      }

      algaePads();
      drawCorals();
    }

    // ---- bewegte Ebene: Algen, Fächer/Anemonen und Kelp ----
    // Sie wogen langsam, brauchen also keine 60 Bilder pro Sekunde: etwa 12-mal
    // pro Sekunde wird das fertige Bild (anim) erneuert, pro Frame nur kopiert.
    // Erneuert wird nur, was sich bewegt: die Kacheln, die ein bewegtes Teil
    // berühren (bei 4K rund ein Fünftel der Fläche). Und nicht alles auf
    // einmal: die Fläche ist in senkrechte Bänder mit etwa gleichem
    // Zeichenaufwand geteilt, die versetzt drankommen — so gibt es statt einer
    // Lastspitze alle paar Frames eine kleine, gleichmäßige Last. Jedes Band
    // wird per Clip exakt auf seine Kacheln begrenzt; Teile, die über eine
    // Bandgrenze ragen, zeichnet jedes betroffene Band nur in seinem Bereich.
    // (Der Zeitversatz zwischen Nachbarbändern liegt unter einem Pixel Bewegung.)
    // Achtung: die Zeichen-Closures der Teile entstehen einmal pro Cache.
    // Zeit daher nur über das modulweite tsec (use()) lesen, nie über env.
    if (!reefCache.bands) buildBands();
    function buildBands() {
      const items = [];   // { box: [x0, y0, x1, y1], cost, draw }
      reefCache.tufts = reefCache.tufts || buildTufts();
      reefCache.tufts.forEach((h0) => items.push({ box: h0.box, cost: h0.hl / 2, draw: () => drawTuft(h0) }));
      coralList().forEach((it) => {
        if (!it.moves) return;
        const cost = it.type === 2 ? it.size * 3 : it.type === 4 ? it.r * 6.5 : it.hgt * 0.3;
        items.push({ box: it.box, cost, draw: () => drawCoral(it) });
      });
      // Kelpwald an den Beckenrändern: rahmt die Szene ein (wie in der Vorlage)
      for (let i = 0; i < 14; i++) {
        const edge = i % 2 === 0;
        const x = edge ? nz(i * 7.3) * w * 0.16 : w - nz(i * 5.1) * w * 0.16;
        const hgt = maxH * (0.5 + nz(i * 2.9) * 0.5), y = floorY + 6;
        const k = i % 3 === 0 ? 0.3 : 0.05, seed = i * 11.7, ph = i * 2.3;
        items.push({ box: [x - 32, y - hgt - 10, x + 32, y + 10], cost: hgt * 0.3, draw: () => kelp(x, y, hgt, seed, k, ph) });
      }
      // Bandgrenzen nach Zeichenaufwand (auf Kachelspalten gerastet)
      const T = 32, cols = Math.ceil(w / T), rows = Math.ceil(h / T), NB = 4;
      const colCost = new Float64Array(cols);
      let total = 0;
      items.forEach((it) => {
        const cx = Math.min(cols - 1, Math.max(0, Math.floor((it.box[0] + it.box[2]) / 2 / T)));
        colCost[cx] += it.cost; total += it.cost;
      });
      const edges = [0];
      let acc = 0;
      for (let cx = 0; cx < cols && edges.length < NB; cx++) {
        acc += colCost[cx];
        if (acc >= total * edges.length / NB) edges.push(cx + 1);
      }
      edges.push(cols);
      const bands = [];
      for (let bi = 0; bi + 1 < edges.length; bi++) {
        const c0 = edges[bi], c1 = edges[bi + 1];
        if (c1 <= c0) continue;
        const bx0 = c0 * T, bx1 = Math.min(w, c1 * T);
        const mine = items.filter((it) => it.box[2] >= bx0 && it.box[0] < bx1);
        // Kacheln dieses Bands, die ein bewegtes Teil berühren, je Zeile zu
        // waagerechten Streifen zusammengefasst
        const nc = c1 - c0, grid = new Uint8Array(nc * rows);
        mine.forEach((it) => {
          const b = it.box;
          const x0 = Math.max(c0, Math.floor(b[0] / T)) - c0, x1 = Math.min(c1 - 1, Math.floor(b[2] / T)) - c0;
          const y0 = Math.max(0, Math.floor(b[1] / T)), y1 = Math.min(rows - 1, Math.floor(b[3] / T));
          for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) grid[ty * nc + tx] = 1;
        });
        const clip = new Path2D();
        let y0 = h, y1 = 0, any = false;
        for (let ty = 0; ty < rows; ty++) {
          for (let tx = 0; tx < nc; tx++) {
            if (!grid[ty * nc + tx]) continue;
            const sx = tx;
            while (tx + 1 < nc && grid[ty * nc + tx + 1]) tx++;
            const rx = (c0 + sx) * T, ry = ty * T;
            clip.rect(rx, ry, Math.min(w, (c0 + tx + 1) * T) - rx, Math.min(h, ry + T) - ry);
            y0 = Math.min(y0, ry); y1 = Math.max(y1, Math.min(h, ry + T)); any = true;
          }
        }
        if (any) bands.push({ x: bx0, y: y0, w: bx1 - bx0, h: y1 - y0, clip, items: mine, t: 0 });
      }
      reefCache.items = items;
      reefCache.bands = bands;
    }
    // Sonnenlicht: heller Schleier von oben, nimmt nach unten ab. Er liegt über
    // allem und ändert sich nicht — daher in anim eingebacken statt pro Frame
    // über die ganze Fläche gemalt (source-over ist assoziativ, Ergebnis gleich).
    if (!reefCache.sun) {
      const sun = ctx.createLinearGradient(0, 0, 0, floorY);
      sun.addColorStop(0, pastel ? 'rgba(255,255,255,0.26)' : 'rgba(198,232,255,0.2)');
      sun.addColorStop(0.55, pastel ? 'rgba(255,255,255,0.09)' : 'rgba(198,232,255,0.07)');
      sun.addColorStop(1, 'rgba(255,255,255,0)');
      reefCache.sun = sun;
    }
    const sunFill = (c2, x, y, rw, rh) => {
      const y1 = Math.min(y + rh, floorY);
      if (y1 > y) { c2.fillStyle = reefCache.sun; c2.fillRect(x, y, rw, y1 - y); }
    };
    const bands = reefCache.bands;
    if (!reefCache.anim) {
      // Erstes Bild komplett: Standbild, bewegte Teile, Sonnenschleier
      const av = document.createElement('canvas');
      av.width = Math.max(1, w); av.height = Math.max(1, h);
      reefCache.anim = av;
      const ac = av.getContext('2d');
      ac.drawImage(reefCache.cv, 0, 0);
      use(ac, fogFn, env.tsec);
      reefCache.items.forEach((it) => it.draw());
      sunFill(ac, 0, 0, w, h);
      // Bänder versetzt starten, damit sie auf verschiedene Frames fallen
      bands.forEach((b, i) => { b.t = env.tsec - i * 0.02; });
    } else {
      // Pro Frame das älteste fällige Band erneuern; bei niedriger Bildrate
      // (ein Band schon deutlich überfällig) auch ein zweites.
      const ac = reefCache.anim.getContext('2d');
      for (let pass = 0; pass < 2; pass++) {
        let old = null;
        for (let i = 0; i < bands.length; i++) {
          if (!old || bands[i].t < old.t) old = bands[i];
        }
        const age = old ? env.tsec - old.t : 0;
        if (!(age > (pass === 0 ? 0.08 : 0.25) || age < 0)) break;
        old.t = env.tsec;
        ac.save();
        ac.clip(old.clip);
        ac.clearRect(old.x, old.y, old.w, old.h);           // 1. aufs Standbild zurück
        ac.drawImage(reefCache.cv, old.x, old.y, old.w, old.h, old.x, old.y, old.w, old.h);
        use(ac, fogFn, env.tsec);                           // 2. bewegte Teile neu
        for (let i = 0; i < old.items.length; i++) old.items[i].draw();
        sunFill(ac, old.x, old.y, old.w, old.h);            // 3. Sonnenschleier darüber
        ac.restore();
      }
    }
    use(ctx, fogFn, env.tsec);
    ctx.drawImage(reefCache.anim, 0, 0);

    // Schwarmfische in der Ferne
    ctx.fillStyle = pastel ? 'rgba(255,255,255,0.5)' : 'rgba(206,232,252,0.42)';
    for (let i = 0; i < 22; i++) {
      const sp = 14 + nz(i * 2.4) * 16;
      const x = (nz(i * 6.1) * w + env.tsec * sp) % (w + 40) - 20;
      const y = top - 30 + nz(i * 3.8) * (maxH * 0.5) + Math.sin(env.tsec * 0.9 + i) * 5;
      ctx.fillRect(Math.round(x), Math.round(y), 5, 2);
      ctx.fillRect(Math.round(x) - 2, Math.round(y), 2, 1);
    }
  }







  // Motive im Itemshop: Korallenriff (hier) und Amazonas (js/amazon.js trägt
  // sich selbst ein). Ein weiteres Motiv aufnehmen = Zeichenfunktion schreiben,
  // hier eintragen und in js/config.js + js/i18n.js den ITEMS-Eintrag samt
  // Texten ergänzen.
  const MOTIFS = { reef };

  // Layer-Funktion: zeichnet das aktive Motiv (S.bg), sonst nichts
  function draw(c, env) {
    const id = PQ.state.S.bg;
    const fn = id && MOTIFS[id];
    if (!fn) return;
    c.save();
    fn(c, env);
    c.restore();
  }

  return { draw, MOTIFS };
})();
