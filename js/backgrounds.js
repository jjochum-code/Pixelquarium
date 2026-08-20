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
    for (let s = 0; s < ribs; s++) {
      const base = (s - (ribs - 1) / 2) * 0.19;
      for (let t = 4; t < size; t += 3) {
        const bend = Math.sin(tsec * 0.55 + ph + t * 0.04) * 0.1 * (t / size);
        const a = base * (0.5 + t / size) + bend;
        const px = x + Math.sin(a) * t, py = y - Math.cos(a) * t;
        c.fillStyle = fog(s % 2 ? pal[0] : pal[2], k);
        c.fillRect(Math.round(px), Math.round(py), 3, 3);
        if (t > size * 0.5 && s % 3 === 0) { // Quervernetzung
          c.fillStyle = fog(pal[1], k);
          c.fillRect(Math.round(px), Math.round(py), 2, 2);
        }
      }
    }
    c.fillStyle = fog(pal[2], k); // Stiel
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
    for (let i = 0; i < 13; i++) {
      const base = (i / 12 - 0.5) * 2.1;
      for (let t = 2; t < r * 1.5; t += 3) {
        const a = base + Math.sin(tsec * 1.5 + ph + i * 0.7 + t * 0.12) * 0.3 * (t / (r * 1.5));
        c.fillStyle = fog(t > r ? pal[1] : pal[0], k);
        c.fillRect(Math.round(x + Math.sin(a) * t), Math.round(y - 4 - Math.cos(a) * t), 3, 3);
      }
    }
  }

  // 1. Korallenriff: drei gestaffelte Riffbänke aus warmem Kalkgestein, bewachsen
  // mit den fünf Korallentypen. Perspektive über drei Mittel: die hintere Bank
  // endet weit oben (Horizont), Dunstschleier trennen die Ebenen, und der
  // Bewuchs wird nach hinten kleiner und stärker eingetrübt.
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

    const sandCols = pastel
      ? ['#f2e6c2', '#e2d2a6', '#c9b783']
      : ['#e0cd93', '#c9b47b', '#a89760'];

    // Luftperspektive: erst leicht zum Gesteinston (verbindet Bewuchs und
    // Untergrund), dann ins Wasser. AMB gilt für alles, damit nichts heraussticht.
    const AMB = 0.03;
    const water = pastel ? [176, 212, 238] : [42, 88, 148];
    const rockRGB = pastel ? [226, 208, 170] : [199, 174, 118];
    const fogFn = (col, k0) => {
      const k = Math.min(0.85, k0 + AMB);
      const r = parseInt(col.slice(1, 3), 16), g = parseInt(col.slice(3, 5), 16), bl = parseInt(col.slice(5, 7), 16);
      const rr = r + (rockRGB[0] - r) * 0.14, gg = g + (rockRGB[1] - g) * 0.14, bb = bl + (rockRGB[2] - bl) * 0.14;
      return 'rgb(' + Math.round(rr + (water[0] - rr) * k) + ',' +
        Math.round(gg + (water[1] - gg) * k) + ',' + Math.round(bb + (water[2] - bb) * k) + ')';
    };
    const c = ctx;
    use(ctx, fogFn, env.tsec);

    // Kammlinie einer Bank, über mehrere Pixel gemittelt (keine harten Stufen)
    const crestAt = (layer, x) => {
      const amp = maxH * (0.92 - layer * 0.22);
      const s = 3.1 + layer * 7.4;
      return amp * (0.34 + nz(s + x * 0.0072) * 0.42 +
        Math.sin(x * 0.0052 + s) * 0.16 + Math.sin(x * 0.017 + s * 2) * 0.08);
    };
    const smoothCrest = (layer, x) => {
      let sum = 0;
      for (let d = -12; d <= 12; d += 6) sum += crestAt(layer, x + d);
      return sum / 5;
    };

    // Standlinie je Bank: hinten hoch (weiter weg), vorn am Sand
    const baseY = [floorY - maxH * 0.3, floorY - maxH * 0.12, floorY + 20];

    // Grundfüllung: alles unterhalb der höchsten Kammlinie bekommt Sandfarbe,
    // damit zwischen den Bänken keine Wasserflächen als "Pfützen" durchscheinen.
    {
      const fill = c.createLinearGradient(0, floorY - maxH, 0, floorY + 20);
      fill.addColorStop(0, fogFn(rockCols[0], 0.34));
      fill.addColorStop(0.5, fogFn(rockCols[1], 0.16));
      fill.addColorStop(1, fogFn(rockCols[2], 0));
      c.fillStyle = fill;
      for (let x = 0; x < w; x += 2) {
        let hi = 0;
        for (let l = 0; l < 3; l++) hi = Math.max(hi, smoothCrest(l, x));
        c.fillRect(x, Math.round(floorY - hi), 2, Math.round(hi) + 20);
      }
    }

    for (let layer = 0; layer < 3; layer++) {
      const base = rockCols[layer];
      const rr = parseInt(base.slice(1, 3), 16), gg = parseInt(base.slice(3, 5), 16), bb2 = parseInt(base.slice(5, 7), 16);
      const shade = (k) => 'rgb(' + Math.round(rr * k) + ',' + Math.round(gg * k) + ',' + Math.round(bb2 * k) + ')';
      let prev = null;
      for (let x = 0; x < w; x += 2) {
        const hh = smoothCrest(layer, x);
        const ty = Math.round(floorY - hh), bot = baseY[layer];
        const grad = c.createLinearGradient(0, ty, 0, bot);
        grad.addColorStop(0, shade(1.06));
        grad.addColorStop(0.45, base);
        grad.addColorStop(1, shade(layer === 2 ? 0.72 : 0.86));
        c.fillStyle = grad;
        c.fillRect(x, ty, 2, Math.max(2, bot - ty));
        c.fillStyle = shade(1.22);                 // Lichtkante oben
        c.fillRect(x, ty, 2, 3);
        if (nz(layer * 5.5 + x * 0.31) > 0.55) {   // Übergang ins Wasser streuen
          c.fillStyle = shade(1.1);
          c.fillRect(x, ty - 2, 2, 2);
        }
        if (prev !== null && Math.abs(ty - prev) > 1) { // Stufen füllen
          c.fillStyle = shade(1.14);
          c.fillRect(x, Math.min(ty, prev), 2, Math.abs(ty - prev));
        }
        prev = ty;
      }
      // Dunstschleier über der Bank (Luftperspektive)
      if (layer < 2) {
        const hz = c.createLinearGradient(0, top, 0, baseY[layer] + 20);
        const wc = water.join(',');
        hz.addColorStop(0, 'rgba(' + wc + ',0)');
        hz.addColorStop(1, 'rgba(' + wc + ',' + (0.3 - layer * 0.12).toFixed(2) + ')');
        c.fillStyle = hz;
        c.fillRect(0, top, w, baseY[layer] + 20 - top);
      }
      // --- Gesteinscharakter: weiche Furchen ---
      // Furchen: weiche, dunkle Senken im Fels
      for (let i = 0; i < 12; i++) {
        const sd = layer * 41.3 + i * 5.7;
        let cx = nz(sd) * w;
        const hh = smoothCrest(layer, cx), bot = baseY[layer];
        let cy = floorY - hh + 8;
        for (let s = 0; s < 26 && cy < bot - 4; s++) {
          cx += (nz(sd + s * 1.7) - 0.5) * 9;
          cy += 4 + nz(sd + s) * 4;
          const wd = 2 + Math.round(nz(sd + s * 2.2) * 3);
          c.globalAlpha = 0.5;
          c.fillStyle = shade(0.76);
          c.fillRect(Math.round(cx), Math.round(cy), wd, 3);
          c.globalAlpha = 1;
        }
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
          c.globalAlpha = 0.3;
          c.fillStyle = fogFn(cp[0], 0.45 + layer * 0.12);
          c.fillRect(x, y, sz + 1, Math.max(1, sz));
          c.globalAlpha = 1;
        } else {
          c.fillStyle = shade(nz(sd + 3.3) > 0.5 ? 1.1 : 0.9);
          c.fillRect(x, y, sz, Math.max(1, sz - 1));
        }
      }
    }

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
      for (let t = 0; t < hgt; t += 4) {
        const bend = Math.sin(env.tsec * 0.7 + ph + t * 0.03) * (t / hgt) * 12;
        const px = x + bend + (nz(seed + t * 0.09) - 0.5) * 3;
        const wd = Math.max(3, 8 - (t / hgt) * 4);
        c.fillStyle = fog(t % 8 ? green[0] : green[2], k);
        c.fillRect(Math.round(px - wd / 2), Math.round(y - t), Math.round(wd), 5);
        if (t % 16 === 0) {                            // Blattansatz
          const side = nz(seed + t) > 0.5 ? 1 : -1;
          c.fillStyle = fog(green[1], k);
          c.fillRect(Math.round(px + side * wd * 0.6), Math.round(y - t), Math.round(wd * 0.9), 4);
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
        c.globalAlpha = 0.22;                                  // Auflageschatten
        c.fillStyle = 'rgb(96,88,74)';
        c.fillRect(Math.round(x - rx), Math.round(y + ry - 2), Math.round(rx * 2), 3);
        c.globalAlpha = 1;
        for (let dy = -ry; dy <= ry; dy++) {                   // gerundeter Block
          const kk = (dy + ry) / (ry * 2);
          const hw = rx * Math.sqrt(Math.max(0, 1 - (dy / ry) * (dy / ry))) *
            (0.85 + nz(sd + dy * 0.21) * 0.25);                // unregelmäßiger Rand
          c.fillStyle = fogFn(kk < 0.3 ? GREY[1] : kk > 0.72 ? GREY[2] : GREY[0], k);
          c.fillRect(Math.round(x - hw), Math.round(y + dy), Math.round(hw * 2), 1);
        }
        for (let f = 0; f < 5; f++) {                          // Sprenkel/Adern
          const fx = x + (nz(sd + f * 2.3) - 0.5) * rx * 1.4;
          const fy = y + (nz(sd + f * 3.1) - 0.5) * ry * 1.2;
          c.fillStyle = fogFn(nz(sd + f) > 0.5 ? GREY[1] : GREY[2], k);
          c.fillRect(Math.round(fx), Math.round(fy), 2 + Math.round(nz(sd + f) * 2), 2);
        }
      }
    }

    // Grünbewuchs: Algenpolster und -büschel überziehen den Fels, damit das
    // Riff bewachsen statt kahl wirkt. Vorn kräftig, hinten eingetrübt.
    const ALGAE = pastel
      ? [['#a9d492', '#c8e8b6', '#7ba867'], ['#8fc9a6', '#b6e2c6', '#659a7c']]
      : [['#5f9c3c', '#86c464', '#3f6d28'], ['#3f9670', '#69bd97', '#2a6b4e']];
    for (let li = 0; li < 3; li++) {
      const k = li === 0 ? 0.42 : li === 1 ? 0.2 : 0;
      // flächige Polster entlang der Kammlinie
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
      // Büschel: kurze, wogende Halme aus dem Fels
      for (let i = 0; i < 30 - li * 6; i++) {
        const sd = 211.3 + li * 17.9 + i * 5.1;
        const x = Math.round(nz(sd) * w);
        const crest = smoothCrest(li, x);
        const y = Math.round(floorY - crest + 1 + nz(sd + 1) * 6); // auf der Kante
        const pal = ALGAE[nz(sd + 2) > 0.5 ? 0 : 1];
        const nH = 4 + Math.floor(nz(sd + 3) * 5);
        for (let hI = 0; hI < nH; hI++) {
          const hx = x + (hI - nH / 2) * 3 + (nz(sd + hI) - 0.5) * 4;
          const hl = 6 + nz(sd + hI * 2.3) * 16;
          for (let t = 0; t < hl; t += 2) {
            const bend = Math.sin(env.tsec * 1.1 + sd + hI + t * 0.16) * (t / hl) * 4;
            c.fillStyle = fogFn(t > hl * 0.6 ? pal[1] : pal[0], k);
            c.fillRect(Math.round(hx + bend), Math.round(y - t), 2, 3);
          }
        }
      }
    }

    // Bewuchs: pro Bank eine Reihe, Typ und Größe aus dem Rauschen
    const PLANS = [
      { k: 0.42, n: 34, yOff: -maxH * 0.34, scale: 0.55 },   // hinten, hoch am Kamm
      { k: 0.2, n: 26, yOff: -maxH * 0.14, scale: 0.9 },
      { k: 0, n: 17, yOff: 4, scale: 1.45 },                 // vorn, groß am Sand
    ];
    PLANS.forEach((pl, li) => {
      for (let i = 0; i < pl.n; i++) {
        const sd = li * 31.7 + i * 4.9;
        // Gruppen: je 3–4 Stück scharen sich um einen Ankerpunkt, dazwischen
        // bleibt Fels frei — wirkt gewachsen statt gerastert.
        const grp = Math.floor(i / 3.5), grpN = Math.ceil(pl.n / 3.5);
        const anchor = ((grp + 0.5) / grpN) * w + (nz(li * 7.7 + grp * 3.3) - 0.5) * (w / grpN) * 0.7;
        const x = Math.round(anchor + (nz(sd) - 0.5) * 78);
        const crest = smoothCrest(li, x);
        // steht direkt auf der Kammlinie dieser Bank
        const y = Math.round(floorY - crest + 3 + nz(sd + 0.5) * 7);
        const pal = CORAL[Math.floor(nz(sd + 1.3) * CORAL.length) % CORAL.length];
        const type = Math.floor(nz(sd + 8.8) * 8);
        const s = pl.scale;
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
        if (type === 0) brain(x, y, (13 + nz(sd + 2) * 13) * s, pal, pl.k);
        else if (type === 1) staghorn(x, y, (nz(sd + 3) - 0.5) * 0.5, Math.round((9 + nz(sd + 4) * 9) * s), 5 * s, sd, 0, pal, pl.k);
        else if (type === 2) fan(x, y, (30 + nz(sd + 5) * 34) * s, sd, pal, pl.k, i * 1.7);
        else if (type === 3) tubes(x, y, 2 + Math.floor(nz(sd + 6) * 3), (26 + nz(sd + 7) * 30) * s, sd, pal, pl.k);
        else if (type === 4) anemone(x, y, (10 + nz(sd + 9) * 9) * s, sd, pal, pl.k, i * 2.1);
        else if (type === 5) table(x, y, (26 + nz(sd + 10) * 26) * s, sd, pal, pl.k);
        else if (type === 6) whip(x, y, (nz(sd + 11) - 0.5) * 0.4, Math.round((14 + nz(sd + 12) * 14) * s), sd, pal, pl.k, 0);
        else kelp(x, y, (60 + nz(sd + 13) * 90) * s, sd, pl.k, i * 1.3);
      }
    });

    // Kelpwald an den Beckenrändern: rahmt die Szene ein (wie in der Vorlage)
    for (let i = 0; i < 14; i++) {
      const edge = i % 2 === 0;
      const x = edge ? nz(i * 7.3) * w * 0.16 : w - nz(i * 5.1) * w * 0.16;
      kelp(x, floorY + 6, maxH * (0.5 + nz(i * 2.9) * 0.5), i * 11.7, i % 3 === 0 ? 0.3 : 0.05, i * 2.3);
    }

    // Sonnenlicht: heller Schleier von oben, nimmt nach unten ab
    const sun = c.createLinearGradient(0, 0, 0, floorY);
    sun.addColorStop(0, pastel ? 'rgba(255,255,255,0.26)' : 'rgba(198,232,255,0.2)');
    sun.addColorStop(0.55, pastel ? 'rgba(255,255,255,0.09)' : 'rgba(198,232,255,0.07)');
    sun.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sun;
    c.fillRect(0, 0, w, floorY);

    // Schwarmfische in der Ferne
    for (let i = 0; i < 22; i++) {
      const sp = 14 + nz(i * 2.4) * 16;
      const x = (nz(i * 6.1) * w + env.tsec * sp) % (w + 40) - 20;
      const y = top - 30 + nz(i * 3.8) * (maxH * 0.5) + Math.sin(env.tsec * 0.9 + i) * 5;
      c.fillStyle = pastel ? 'rgba(255,255,255,0.5)' : 'rgba(206,232,252,0.42)';
      c.fillRect(Math.round(x), Math.round(y), 5, 2);
      c.fillRect(Math.round(x) - 2, Math.round(y), 2, 1);
    }
  }

  // 2. Schiffswrack: schräg liegender Rumpf mit Mast und Bullaugen
  function wreck(c, env) {
    const { w, sandY, pastel } = env;
    ridge(c, env, sandY + 4, 60, 5.5, pastel ? '#6f97c2' : '#1e4a84', 7);
    const cx = Math.round(w * 0.4), by = sandY - 6;
    const hull = pastel ? '#7a6349' : '#4a3a28';
    const hullD = pastel ? '#5c4832' : '#2a2018';
    const hullL = pastel ? '#9a8163' : '#66523c';
    c.save();
    c.translate(cx, by);
    c.rotate(-0.16); // liegt schräg im Sand
    const L = Math.min(430, w * 0.52), H = 96;
    for (let x = -L / 2; x < L / 2; x += 4) {
      const k = (x + L / 2) / L;
      // Bug spitz, Heck gerundet
      const h = H * Math.sin(Math.PI * (0.12 + 0.8 * k));
      c.fillStyle = hull;
      c.fillRect(Math.round(x), Math.round(-h), 4, Math.round(h) + 10);
      c.fillStyle = hullL; // Deckskante
      c.fillRect(Math.round(x), Math.round(-h), 4, 4);
      if (Math.round(x) % 24 === 0) { // Planken
        c.fillStyle = hullD;
        c.fillRect(Math.round(x), Math.round(-h * 0.7), 4, Math.round(h * 0.7));
      }
    }
    // Bullaugen
    for (let i = 0; i < 5; i++) {
      const bx = -L / 2 + 60 + i * 58;
      c.fillStyle = hullD;
      c.fillRect(Math.round(bx) - 7, -46, 14, 14);
      c.fillStyle = pastel ? '#2c3b57' : '#0d1424';
      c.fillRect(Math.round(bx) - 5, -44, 10, 10);
    }
    // gebrochener Mast
    c.fillStyle = hull;
    c.fillRect(-30, -210, 9, 168);
    c.fillStyle = hullD;
    c.fillRect(-30, -210, 3, 168);
    c.save();
    c.translate(-26, -196); c.rotate(0.5);
    c.fillStyle = hull; c.fillRect(0, -6, 120, 7);
    c.restore();
    c.restore();
  }

  // 3. Tiefsee-Abgrund: der Sand endet an einer Kante, dahinter Schwärze
  function abyss(c, env) {
    const { w, sandY, tsec, pastel } = env;
    // Die Kante sitzt hoch im Wasserraum, sonst überdeckt der Sand alles.
    const edgeY = Math.round(sandY - Math.max(150, sandY * 0.42));
    const floorY = sandY - 8;                       // hier beginnt der Sand
    const depth = floorY - edgeY;
    // Schwärze des Abgrunds unterhalb der Kante
    c.fillStyle = pastel ? 'rgba(16,24,44,0.82)' : 'rgba(3,6,14,0.92)';
    c.fillRect(0, edgeY, w, depth);
    // Weiche Übergangsbänder von Wasser in die Tiefe
    for (let i = 0; i < 8; i++) {
      c.fillStyle = 'rgba(4,7,16,' + (0.1 + i * 0.05).toFixed(3) + ')';
      c.fillRect(0, Math.round(edgeY - 34 + i * 5), w, 6);
    }
    // Abbruchkante: Gesteinsrand als Silhouette über der Schwärze
    const rock = pastel ? '#4a5a76' : '#101827';
    const rockL = pastel ? '#5f7191' : '#1b2740';
    for (let x = 0; x < w; x += 5) {
      const yo = Math.round(nz(x * 0.017) * 20 + Math.sin(x * 0.01) * 12);
      c.fillStyle = rock;
      c.fillRect(x, edgeY + yo, 5, 26);
      c.fillStyle = rockL;                          // Lichtkante oben
      c.fillRect(x, edgeY + yo, 5, 3);
    }
    // Vereinzelte Felsnadeln, die aus der Tiefe aufragen
    for (let i = 0; i < 6; i++) {
      const x = Math.round(nz(i * 6.4) * w), ph = 40 + nz(i * 2.8) * depth * 0.7;
      for (let y = 0; y < ph; y += 4) {
        const hw = Math.max(2, 14 * (1 - y / ph));
        c.fillStyle = y % 8 ? rock : rockL;
        c.fillRect(Math.round(x - hw), Math.round(floorY - y), Math.round(hw * 2), 4);
      }
    }
    // Biolumineszenz: pulsierende Punkte im Abgrund
    for (let i = 0; i < 34; i++) {
      const x = nz(i * 3.3) * w;
      const y = edgeY + 22 + nz(i * 7.1) * Math.max(30, depth - 30);
      const p = 0.35 + 0.65 * Math.max(0, Math.sin(tsec * 0.7 + i * 1.3));
      c.fillStyle = 'rgba(120,232,214,' + (0.6 * p).toFixed(3) + ')';
      c.fillRect(Math.round(x), Math.round(y), 2, 2);
      if (p > 0.8) c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 4, 4);
    }
  }

  // 4. Antike Ruinen: versunkene Säulen und ein Torbogen
  function ruins(c, env) {
    const { w, sandY, pastel } = env;
    ridge(c, env, sandY + 6, 54, 11.2, pastel ? '#7196c0' : '#1d4880', 7);
    const stone = pastel ? '#d5d0bb' : '#9d9887';
    const stoneD = pastel ? '#ada890' : '#736e60';
    const algae = pastel ? 'rgba(122,170,110,0.4)' : 'rgba(72,124,64,0.42)';
    const col = (cx, ch, seed) => {
      const cw = 26;
      for (let y = 0; y < ch; y += 13) { // Trommeln
        c.fillStyle = y % 26 ? stone : stoneD;
        const off = (nz(seed + y) - 0.5) * 3;
        c.fillRect(Math.round(cx - cw / 2 + off), Math.round(sandY - 8 - y - 13), cw, 13);
        c.fillStyle = stoneD;
        c.fillRect(Math.round(cx - cw / 2 + off), Math.round(sandY - 8 - y - 13), cw, 1);
      }
      c.fillStyle = stone; // Kapitell
      c.fillRect(Math.round(cx - cw / 2 - 5), Math.round(sandY - 10 - ch), cw + 10, 8);
      c.fillStyle = algae;
      c.fillRect(Math.round(cx - cw / 2), Math.round(sandY - 30), cw, 22);
    };
    col(w * 0.08, 150, 2.2);
    col(w * 0.22, 96, 8.8);   // abgebrochen
    col(w * 0.44, 168, 4.4);
    col(w * 0.56, 168, 6.6);
    // Architrav über den beiden mittleren Säulen
    c.fillStyle = stone;
    c.fillRect(Math.round(w * 0.44 - 22), Math.round(sandY - 190), Math.round(w * 0.12 + 44), 16);
    c.fillStyle = stoneD;
    c.fillRect(Math.round(w * 0.44 - 22), Math.round(sandY - 176), Math.round(w * 0.12 + 44), 3);
    // umgestürzte Trommeln im Sand
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? stone : stoneD;
      c.fillRect(Math.round(w * 0.3 + i * 34), sandY - 14, 30, 12);
    }
  }

  // 5. Vulkanische Schlote: dunkles Gestein, glühende Spalten, Blasenschleier
  function vents(c, env) {
    const { w, sandY, tsec, pastel } = env;
    const rock = pastel ? '#4b4550' : '#241f2b';
    const rockD = pastel ? '#37323d' : '#15121b';
    ridge(c, env, sandY + 2, 96, 13.9, rockD, 7);
    ridge(c, env, sandY + 8, 58, 21.4, rock, 5);
    // Schlote als kegelige Türme
    for (let i = 0; i < 3; i++) {
      const cx = w * (0.2 + i * 0.3), ch = 120 + nz(i * 5.1) * 70;
      for (let y = 0; y < ch; y += 4) {
        const k = y / ch, hw = 30 * (1 - k * 0.72);
        c.fillStyle = y % 8 ? rock : rockD;
        c.fillRect(Math.round(cx - hw), Math.round(sandY - 8 - y), Math.round(hw * 2), 4);
      }
      // glühende Spalte
      const glow = 0.55 + 0.45 * Math.sin(tsec * 0.9 + i * 2);
      c.fillStyle = 'rgba(255,132,44,' + (0.5 * glow).toFixed(3) + ')';
      c.fillRect(Math.round(cx - 4), Math.round(sandY - 8 - ch * 0.7), 8, Math.round(ch * 0.6));
      c.fillStyle = 'rgba(255,226,150,' + (0.42 * glow).toFixed(3) + ')';
      c.fillRect(Math.round(cx - 2), Math.round(sandY - 8 - ch * 0.62), 4, Math.round(ch * 0.5));
      // aufsteigender Blasenschleier
      for (let b = 0; b < 7; b++) {
        const t = (tsec * 26 + b * 40 + i * 17) % 320;
        const bx = cx + Math.sin((t + i * 30) * 0.05) * 9;
        c.fillStyle = 'rgba(226,238,255,' + (0.3 * (1 - t / 320)).toFixed(3) + ')';
        c.fillRect(Math.round(bx), Math.round(sandY - 8 - ch - t), 2, 2);
      }
    }
  }

  // 6. Eisdecke von unten: Schollen mit Rissen, Lichtstrahlen durch die Löcher
  function ice(c, env) {
    const { w, h, tsec, pastel } = env;
    const ic = pastel ? '#e6f3ff' : '#bcdcf5';
    const icD = pastel ? '#c3ddf2' : '#8ebdde';
    const icDD = pastel ? '#a7c8e4' : '#6b9cc4';
    // Unterseite der Eisdecke als gestufte Kante
    for (let x = 0; x < w; x += 5) {
      const d = 40 + nz(x * 0.02) * 34 + Math.sin(x * 0.011) * 14;
      c.fillStyle = ic;
      c.fillRect(x, 0, 5, Math.round(d));
      c.fillStyle = icD;
      c.fillRect(x, Math.round(d) - 8, 5, 8);
      c.fillStyle = icDD;
      c.fillRect(x, Math.round(d) - 3, 5, 3);
    }
    // Risse
    for (let i = 0; i < 7; i++) {
      let cx = nz(i * 6.2) * w, cy = 4;
      c.fillStyle = icDD;
      for (let s = 0; s < 14; s++) {
        cx += (nz(i * 3 + s) - 0.5) * 16;
        cy += 4;
        c.fillRect(Math.round(cx), Math.round(cy), 2, 4);
      }
    }
    // Lichtstrahlen durch Löcher, langsam driftend
    for (let i = 0; i < 4; i++) {
      const x = w * (0.15 + i * 0.24) + Math.sin(tsec * 0.25 + i) * 22;
      const grad = c.createLinearGradient(0, 40, 0, h * 0.85);
      grad.addColorStop(0, 'rgba(226,244,255,0.3)');
      grad.addColorStop(1, 'rgba(226,244,255,0)');
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(x - 14, 40); c.lineTo(x + 14, 40);
      c.lineTo(x + 76, h * 0.85); c.lineTo(x - 62, h * 0.85);
      c.closePath(); c.fill();
    }
  }

  // 7. Panoramafenster: ferne Hügel und Blasenhäuser (passt zum Ananashaus)
  function panorama(c, env) {
    const { w, sandY, tsec, pastel } = env;
    const far = pastel ? [140, 186, 214] : [58, 118, 176];
    const near = pastel ? [104, 152, 186] : [34, 84, 136];
    // Hügelketten
    for (let layer = 0; layer < 3; layer++) {
      const k = layer / 2;
      c.fillStyle = mix(far, near, k);
      const amp = 46 + layer * 26, base = sandY - 40 + layer * 20;
      for (let x = 0; x < w; x += 6) {
        const hh = amp * (0.5 + 0.5 * Math.sin(x * (0.004 + layer * 0.002) + layer * 2.3));
        c.fillRect(x, Math.round(base - hh), 6, Math.round(hh) + 90);
      }
    }
    // Blasenhäuser in der Ferne: Kuppeln mit erleuchteten Fenstern
    for (let i = 0; i < 6; i++) {
      const x = Math.round(w * (0.08 + i * 0.16) + (nz(i * 8.1) - 0.5) * 30);
      const r = 14 + nz(i * 2.7) * 12, gy = sandY - 34 + (i % 2) * 12;
      c.fillStyle = pastel ? 'rgba(206,230,246,0.5)' : 'rgba(150,196,232,0.36)';
      for (let y = 0; y <= r; y += 2) {
        const hw = Math.sqrt(Math.max(0, r * r - y * y));
        c.fillRect(Math.round(x - hw), Math.round(gy - y), Math.round(hw * 2), 2);
      }
      const lit = 0.5 + 0.5 * Math.sin(tsec * 0.6 + i * 1.9);
      c.fillStyle = 'rgba(255,224,138,' + (0.5 * lit).toFixed(3) + ')';
      c.fillRect(x - 3, Math.round(gy - r * 0.45), 3, 3);
      c.fillRect(x + 2, Math.round(gy - r * 0.6), 3, 3);
    }
    // Blasenketten, die in der Ferne aufsteigen
    for (let i = 0; i < 10; i++) {
      const t = (tsec * 16 + i * 37) % 260;
      const x = nz(i * 5.9) * w;
      c.fillStyle = 'rgba(226,240,255,' + (0.22 * (1 - t / 260)).toFixed(3) + ')';
      c.fillRect(Math.round(x), Math.round(sandY - 30 - t), 2, 2);
    }
  }

  // Aktiv im Itemshop ist derzeit nur das Korallenriff. Die übrigen Motive
  // (wreck, abyss, ruins, vents, ice, panorama) bleiben oben als geparkter Code
  // liegen: wieder aufnehmen = hier eintragen und in js/config.js + js/i18n.js
  // den ITEMS-Eintrag samt Texten ergänzen.
  const MOTIFS = { reef };
  void [wreck, abyss, ruins, vents, ice, panorama]; // geparkt, nicht registriert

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
