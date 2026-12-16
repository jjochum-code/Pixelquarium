// Pixelquarium — Hintergrund-Motiv „Amazonas" (Schwarzwasser mit Baumstumpf)
//
// Aufbau auf Leistung ausgelegt (gerade bei 4K):
//  * Alles Unbewegte (Stämme, Stumpf, Pilze, Moos …) wird EINMAL je Beckengröße
//    in ein Standbild gemalt; pro Frame kostet es nur ein drawImage.
//  * Bewegte Teile (Lianen, Schwertpflanzen, Ludwigia) liegen als kleine
//    Sprites vor und werden in waagerechten Streifen gesetzt, die je nach Höhe
//    unterschiedlich weit ausschwingen („Streifen-Wiegen") — ~150 drawImage
//    kleiner Ausschnitte statt Tausender fillRect.
//  * Lichtfinger stecken in zwei Sprites mit Viertel-Auflösung, die sich
//    gegeneinander überblenden; erst das Ergebnis wird einmal hochskaliert.
//  * Die Bodentextur (Laubstreu, Samen, Zweige) hängt sich in den Sand-Puffer
//    des Renderers (ground); nur das Lichtnetz darauf ist animiert (2 Streifen).
//  * Sinkblätter, Schwebeteilchen, Schnecke, Bläschen: wenige Dutzend
//    fillRect ohne Zustand — reine Funktionen der Zeit.
//  * Nachts (Gerätezeit) wird das Motiv abgedunkelt; Pilze leuchten über ein
//    vorgemaltes Glow-Sprite, Leuchtsporen steigen auf.
window.PQ = window.PQ || {};

PQ.amazon = (function () {
  const nz = (i) => { const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
  const hex = (col) => [parseInt(col.slice(1, 3), 16), parseInt(col.slice(3, 5), 16), parseInt(col.slice(5, 7), 16)];
  const HAZE = [104, 106, 90];            // Teewasser-Dunst, in den alles Ferne übergeht
  const fogMemo = new Map();
  const fog = (col, k) => {
    const key = col + k.toFixed(2);
    let v = fogMemo.get(key);
    if (!v) {
      const a = hex(col);
      v = 'rgb(' + a.map((x, i) => Math.round(x + (HAZE[i] - x) * k)).join(',') + ')';
      fogMemo.set(key, v);
    }
    return v;
  };
  const vn = (x, y) => {                  // weiches Wertrauschen (gebündeltes Moos)
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const s = (t) => t * t * (3 - 2 * t);
    const h = (a, b) => nz(a * 57.1 + b * 131.7);
    const a = h(xi, yi), b = h(xi + 1, yi), cc = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * s(xf) + (cc - a) * s(yf) + (a - b - cc + d) * s(xf) * s(yf);
  };
  const BARK = ['#24170e', '#332214', '#45301c', '#5a3f25', '#714f2f', '#8a6440', '#a77d52'];
  const MOSS = ['#3c4a18', '#55661f', '#6f852a', '#8ea23a', '#b3c35a'];
  const LEAF = ['#4a2a12', '#5e3616', '#74451c', '#8c5624', '#a36a30', '#3a2210'];
  const SWORD = ['#3b5a1c', '#4f7424', '#67902f', '#86ad42'];
  const LEAFG = ['#3f5a1e', '#557a26', '#6f9a32', '#90b848'];
  const BROM = [['#7a3a2a', '#b0503a', '#d77a4a'], ['#3f6a2a', '#5f8f34', '#8fbf4a'], ['#6a3a5a', '#9a4f7a', '#c87aa0']];

  // Aktueller Malkontext (Standbild oder ein Sprite)
  let c = null;
  const R = (x, y, ww, hh) => c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(ww)), Math.max(1, Math.round(hh)));

  // ---------- Geometrie (für Standbild, Sprites und Animation gleich) ----------
  function geom(env) {
    const { w, h, sandY } = env;
    const floorY = sandY - 6;
    const sx = w * 0.36, sW = Math.min(w * 0.2, 400), sH = (floorY - h * 0.16) * 0.78, sTop = floorY - sH, lean = -0.05;
    const halfW = (y) => {
      const t = (floorY - y) / sH;
      return sW / 2 * (1 + 1.5 * Math.exp(-t * 6)) * (1 - 0.12 * t) + (vn(y * 0.02, 5) - 0.5) * 18;
    };
    const cxAt = (y) => sx + lean * (floorY - y);
    const topAt = (x) => {
      const u = (x - sx) / (sW / 2);
      let tY = sTop + 30 + Math.abs(u) * 40 + vn(x * 0.06, 9) * 40;
      if (u > -0.75 && u < -0.35) tY -= 120 * Math.sin((u + 0.75) / 0.4 * Math.PI);  // hoher Splitter links
      return tY;
    };
    const hx = sx + sW * 0.14, hy = floorY - sH * 0.2, hr = sW * 0.15;   // Höhle
    // Baumpilze und Pilzchen: im Standbild gemalt, nachts leuchtend
    const fungi = [[0.55, 0.5, 1], [0.62, 0.42, 0.8], [0.5, 0.35, 0.65], [-0.7, 0.72, 0.7], [0.7, 0.66, 0.6]]
      .map(([u, ht, sc]) => { const y = floorY - sH * ht; return { x: cxAt(y) + u * halfW(y), y, rw: 46 * sc, rh: 15 * sc }; });
    const shrooms = [];
    for (let i = 0; i < 9; i++) {
      const x0 = sx + (nz(i * 5.3) - 0.5) * sW * 0.9, ty = topAt(x0), xx = x0 + lean * (floorY - ty);
      if (Math.abs(xx - cxAt(ty)) > halfW(ty) - 6) continue;
      shrooms.push({ i, x: xx, y: ty, cap: i % 3 === 0 });
    }
    return { w, h, sandY, floorY, sx, sW, sH, sTop, lean, halfW, cxAt, topAt, hx, hy, hr, fungi, shrooms };
  }

  // ---------- Malhelfer ----------
  function lance(bx, by, ang, len, wmax, pal, k, droop) {
    let x = bx, y = by, a = ang;
    for (let t = 0; t < len; t += 2) {
      a += droop; x += Math.sin(a) * 2; y -= Math.cos(a) * 2;
      const wd = wmax * Math.sin(Math.PI * Math.min(1, (t + 4) / len));
      c.fillStyle = fog(pal[1 + (t % 8 < 4 ? 0 : 1)], k); R(x - wd / 2, y - 1, wd, 3);
      c.fillStyle = fog(pal[0], k); R(x, y - 1, 1, 3);
    }
  }
  function log(x0, y0, x1, y1, th, k) {
    const n = Math.hypot(x1 - x0, y1 - y0) / 3;
    for (let s = 0; s <= n; s++) {
      const t = s / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, tt = th * (1 - 0.4 * t);
      for (let d = -tt / 2; d < tt / 2; d += 3) {
        const sh = (d + tt / 2) / tt;
        c.fillStyle = fog(BARK[Math.round(5.6 - sh * 4.5)], k); R(x, y + d, 3, 3);
      }
      if (vn(t * 9, 1) > 0.45) { c.fillStyle = fog(MOSS[2 + Math.round(vn(t * 20, 3) * 2)], k); R(x, y - tt / 2 - 3, 3, 3 + vn(t * 30, 2) * 4); }
    }
  }
  // Schnecke (waagerecht, Kopf rechts) relativ zu (x, y)
  function snail(x, y, dark) {
    c.fillStyle = '#c8a878'; R(x - 6, y + 10, 28, 5); R(x + 18, y + 6, 4, 5); R(x + 22, y + 4, 2, 4);
    c.fillStyle = dark ? '#8a5a2a' : '#a8743a'; R(x, y - 4, 18, 15); R(x + 3, y - 8, 12, 4);
    c.fillStyle = '#f0d8a0'; R(x + 4, y, 8, 3); R(x + 6, y + 4, 5, 2);
    c.fillStyle = '#5a3a1a'; R(x + 8, y + 2, 4, 4);
  }

  // ---------- Standbild ----------
  function paintStatic(env, G) {
    const { w, h, floorY, sx, sW, sH, sTop, lean, halfW, cxAt, topAt, hx, hy, hr } = G;

    // 1. Teewasser: Tönung über dem Spielwasser
    const tint = c.createLinearGradient(0, 0, 0, h);
    const ka = env.pastel ? 0.8 : 1;
    tint.addColorStop(0, 'rgba(176,138,58,' + 0.62 * ka + ')');
    tint.addColorStop(0.45, 'rgba(118,86,34,' + 0.66 * ka + ')');
    tint.addColorStop(1, 'rgba(46,32,12,' + 0.72 * ka + ')');
    c.fillStyle = tint; c.fillRect(0, 0, w, h);

    // 2. Ferne: Stämme im Dunst, zugewachsen
    function trunk(x, wd, ln, k, seed) {
      for (let y = -4; y < floorY + 8; y += 3) {
        const t = (floorY - y) / floorY;
        const flare = 1 + 2.2 * Math.exp(-(floorY - y) / (h * 0.05));
        const hw = wd / 2 * (1 - t * 0.25) * flare;
        const cx = x + ln * (floorY - y);
        for (let dx = -hw; dx < hw; dx += 3) {
          const u = (dx + hw) / (2 * hw);
          const lv = 4.4 - u * 3.2 + (vn(dx * 0.08 + seed, y * 0.015) - 0.5) * 1.2;
          c.fillStyle = fog(BARK[Math.max(0, Math.min(6, Math.round(lv)))], k);
          R(cx + dx, y, 3, 3);
        }
      }
    }
    function overgrow(x, wd, ln, k, seed) {
      const cxT = (y) => x + ln * (floorY - y);
      const hwAt = (y) => { const t = (floorY - y) / floorY; return wd / 2 * (1 - t * 0.25) * (1 + 2.2 * Math.exp(-(floorY - y) / (h * 0.05))); };
      for (let y = 0; y < floorY; y += 3) {                         // Moospolster
        const hw = hwAt(y), cx = cxT(y);
        for (let dx = -hw; dx < hw; dx += 3) {
          const u = dx / hw, n = vn((dx + seed * 40) * 0.06, y * 0.025);
          if (n > 0.48 + u * 0.22 + (y / floorY) * 0.12) {
            c.fillStyle = fog(MOSS[Math.min(4, 1 + Math.round((n - 0.45) * 7 - u))], k * 0.92);
            R(cx + dx, y, 3, 3);
          }
        }
        if (vn(y * 0.04, seed) > 0.62) { c.fillStyle = fog(MOSS[3], k * 0.92); R(cx - hw - 3, y, 3, 3); }
      }
      for (let v = 0; v < 2; v++) {                                 // Kletterpflanzen
        const ph = seed * 3.1 + v * 2.4;
        for (let y = floorY; y > 20; y -= 3) {
          const hw = hwAt(y), cx = cxT(y), s = Math.sin(y * 0.018 + ph);
          if (Math.cos(y * 0.018 + ph) < -0.2) continue;
          const vx = cx + s * hw * 0.95;
          c.fillStyle = fog('#3d5a1a', k * 0.9); R(vx, y, 2, 3);
          if (y % 27 < 3) {
            const side = nz(y + v) > 0.5 ? 1 : -1;
            c.fillStyle = fog(LEAFG[1 + Math.round(nz(y * 0.3 + v) * 2)], k * 0.9);
            R(vx + side * 3, y - 2, 6, 4); R(vx + side * 6, y - 4, 4, 3);
            c.fillStyle = fog(LEAFG[3], k * 0.9); R(vx + side * 4, y - 3, 3, 1);
          }
        }
      }
      for (let b = 0; b < 3; b++) {                                 // Seitenäste, Laub, Bartmoos
        const y0 = floorY * (0.18 + nz(seed + b * 3.3) * 0.5), dir = nz(seed * 2 + b) > 0.5 ? 1 : -1;
        const len = wd * (1.2 + nz(seed + b) * 1.6), cx = cxT(y0) + dir * hwAt(y0) * 0.8;
        let ex = cx, ey = y0;
        for (let s2 = 0; s2 < len; s2 += 3) {
          ex = cx + dir * s2; ey = y0 - s2 * 0.35 + Math.sin(s2 * 0.05) * 3;
          c.fillStyle = fog(BARK[3], k); R(ex, ey, 3, Math.max(2, 6 - s2 / len * 4));
          if (s2 % 9 === 0 && nz(s2 + b + seed) > 0.4) {
            c.fillStyle = fog('#6f7a3a', k * 0.95);
            for (let yy = 0; yy < 8 + nz(s2 * 1.7 + seed) * 30; yy += 3) R(ex + Math.sin(yy * 0.3) * 1.5, ey + 4 + yy, 2, 3);
          }
        }
        for (let l = 0; l < 90; l++) {
          const r = Math.sqrt(nz(l * 1.9 + b + seed)), an = nz(l * 2.7 + b) * 6.28;
          const lx = ex + Math.cos(an) * r * 48, ly = ey + Math.sin(an) * r * 26 - 6;
          c.fillStyle = fog(LEAFG[Math.round(nz(l * 3.3 + seed) * 3)], k * 0.95);
          R(lx, ly, 6 + nz(l) * 6, 3); R(lx + 2, ly - 2, 4, 2);
        }
      }
      for (let e = 0; e < 4; e++) {                                 // Bromelien
        const y = floorY * (0.12 + nz(seed * 5 + e * 1.7) * 0.65), side = e % 2 ? 1 : -1;
        const ex = cxT(y) + side * hwAt(y) * 0.85, pal = BROM[Math.floor(nz(seed + e * 4.1) * BROM.length)];
        for (let l = 0; l < 7; l++) {
          const a = (l / 6 - 0.5) * 2.4;
          for (let t = 0; t < 14; t += 2) {
            c.fillStyle = fog(pal[t > 9 ? 2 : t > 4 ? 1 : 0], k * 0.9);
            R(ex + Math.sin(a) * t, y - Math.cos(a) * t * 0.9, 3, 3);
          }
        }
      }
    }
    [[0.06, 46, 0.03, 0.62], [0.2, 30, -0.02, 0.7], [0.63, 58, 0.015, 0.6], [0.77, 26, -0.03, 0.72], [0.93, 40, 0.02, 0.66]]
      .forEach(([fx, wd, ln, k], i) => { trunk(w * fx, wd, ln, k, i * 7.3); overgrow(w * fx, wd, ln, k, i * 7.3); });
    for (let i = 0; i < 7; i++) {                                   // Wurzelbögen
      const x0 = w * nz(i * 3.7 + 0.4), span = 90 + nz(i * 1.9) * 220, top = floorY - 70 - nz(i * 4.1) * 170;
      c.fillStyle = fog(BARK[3], 0.7);
      for (let s = 0; s <= 1; s += 0.006) R(x0 + span * s, floorY + 6 - Math.sin(s * Math.PI) * (floorY - top), 5 + nz(i) * 4, 5);
    }
    for (let i = 0; i < 6; i++) {                                   // zweite Reihe: Jungbäume
      const x = w * (0.1 + nz(i * 4.7 + 2) * 0.85), top = floorY * (0.25 + nz(i * 3.1) * 0.35), k = 0.5;
      let px = x;
      for (let y = floorY + 4; y > top; y -= 3) { px += Math.sin(y * 0.02 + i) * 0.4; c.fillStyle = fog(BARK[2 + (y % 9 < 3 ? 1 : 0)], k); R(px, y, 4, 3); }
      for (let l = 0; l < 70; l++) {
        const r = Math.sqrt(nz(l * 1.3 + i)), an = nz(l * 2.1 + i * 3) * 6.28;
        c.fillStyle = fog(LEAFG[Math.round(nz(l * 3.7 + i) * 3)], k);
        R(px + Math.cos(an) * r * 40, top + Math.sin(an) * r * 16 - 4, 6, 3);
      }
    }
    for (let i = 0; i < 16; i++) {                                  // Schwimmpflanzen von unten
      const x = nz(i * 2.9 + 5) * w, r = 10 + nz(i * 1.1) * 16;
      for (let dx = -r; dx < r; dx += 3) {
        const d = Math.sqrt(1 - (dx / r) ** 2) * 6;
        c.fillStyle = fog(dx % 6 ? '#4f6a2a' : '#6f8a3a', 0.2); R(x + dx, 12, 3, d + 4);
      }
      c.fillStyle = fog('#a8c070', 0.25); R(x - r * 0.5, 15 + (i % 3), r, 2);
    }
    log(w * 0.55, floorY - 30, w * 0.98, floorY - 250, 34, 0.32);  // umgestürzter Stamm

    // 3. Der Stumpf
    for (let r = 0; r < 6; r++) {                                   // Brettwurzeln
      const dir = r % 2 ? 1 : -1, reach = sW * (0.9 + nz(r * 3.7) * 0.9);
      const y0 = floorY - sH * (0.1 + nz(r * 1.9) * 0.14), x0 = sx + dir * sW * (0.25 + nz(r * 2.4) * 0.2);
      for (let s = 0; s <= 1; s += 0.005) {
        const x = x0 + dir * reach * s, y = y0 + (floorY + 4 - y0) * Math.pow(s, 0.55), th = (40 - 30 * s);
        for (let d = 0; d < th; d += 3) {
          const lit = dir < 0 ? 1.2 : -0.4;
          c.fillStyle = BARK[Math.max(0, Math.min(6, Math.round(4.3 - d / th * 3 + lit)))];
          R(x, y - d, 3, 3);
        }
        if (vn(s * 12 + r, 4) > 0.55) { c.fillStyle = MOSS[2 + Math.round(vn(s * 30, r) * 2)]; R(x, y - th - 2, 3, 3); }
      }
    }
    for (let y = sTop - 140; y < floorY + 4; y += 3) {              // Rinde
      const hw = halfW(y), cx = cxAt(y);
      for (let x = cx - hw; x < cx + hw; x += 3) {
        if (y < topAt(x - lean * (floorY - y))) continue;
        const u = (x - cx) / hw;
        const furrow = Math.sin((x - cx) * 0.13 + vn(x * 0.05, y * 0.01) * 4);
        let lv = 3.6 - u * 2.3 + (furrow > 0.6 ? -1.7 : furrow < -0.75 ? 0.7 : 0) + (nz(x * 0.31 + y * 0.17) - 0.5) * 0.6;
        if (u < -0.82) lv += 1.2;
        if (u > 0.85) lv -= 1.5;
        lv -= Math.max(0, (y - (floorY - sH * 0.25)) / (sH * 0.25)) * 1.2;
        c.fillStyle = BARK[Math.max(0, Math.min(6, Math.round(lv)))];
        R(x, y, 3, 3);
      }
    }
    for (let x = sx - sW * 0.6; x < sx + sW * 0.6; x += 3) {        // Bruchkante
      const ty = topAt(x), xx = x + lean * (floorY - ty);
      if (Math.abs(xx - cxAt(ty)) > halfW(ty)) continue;
      c.fillStyle = '#c49a62'; R(xx, ty, 3, 3);
      c.fillStyle = '#9a7244'; R(xx, ty + 3, 3, 3);
    }
    for (let dy = -hr * 1.25; dy < hr * 1.25; dy += 3) {            // Höhle
      const ww = hr * Math.sqrt(Math.max(0, 1 - (dy / (hr * 1.25)) ** 2));
      c.fillStyle = '#6e4e2c'; R(hx - ww - 6, hy + dy, ww * 2 + 12, 3);
      c.fillStyle = '#120c06'; R(hx - ww, hy + dy, ww * 2, 3);
      c.fillStyle = '#21160c'; R(hx - ww, hy + dy, ww * 0.5, 3);
    }
    for (let y = sTop - 140; y < floorY - 10; y += 3) {             // Moos
      const hw = halfW(y), cx = cxAt(y);
      for (let x = cx - hw; x < cx + hw; x += 3) {
        if (y < topAt(x - lean * (floorY - y))) continue;
        if (Math.hypot(x - hx, (y - hy) / 1.25) < hr + 8) continue;
        const u = (x - cx) / hw, height = (floorY - y) / sH;
        const want = 0.06 + height * 0.34 - u * 0.22;
        const n = vn(x * 0.035, y * 0.03) * 0.75 + vn(x * 0.11, y * 0.1) * 0.25;
        if (n > 1 - want) {
          const edge = n - (1 - want);
          c.fillStyle = fog(MOSS[Math.min(3, 1 + Math.round(edge * 7 - u * 0.6))], 0.12 + Math.round(height * 10) / 100);
          R(x, y, 3, 3);
        }
      }
    }
    for (let x = sx - sW * 0.6; x < sx + sW * 0.6; x += 3) {        // Moos auf der Kante + Fäden
      const ty = topAt(x), xx = x + lean * (floorY - ty);
      if (Math.abs(xx - cxAt(ty)) > halfW(ty) - 2 || vn(x * 0.05, 1) < 0.35) continue;
      const th = 3 + vn(x * 0.09, 2) * 9;
      c.fillStyle = MOSS[2]; R(xx, ty - th + 3, 3, th);
      c.fillStyle = MOSS[4]; R(xx, ty - th + 3, 3, 3);
      if (nz(x * 0.7) > 0.86) {
        c.fillStyle = MOSS[1];
        for (let yy = 0; yy < 14 + nz(x) * 50; yy += 3) R(xx + Math.sin(yy * 0.2) * 2, ty + yy, 2, 3);
      }
    }
    [[-0.95, 0.55], [-0.9, 0.35], [0.9, 0.62], [-0.98, 0.18]].forEach(([u, ht], i) => {  // Javafarn
      const y = floorY - sH * ht, x = cxAt(y) + u * halfW(y), side = u < 0 ? -1 : 1;
      for (let f = 0; f < 6; f++) lance(x, y, side * (0.5 + f * 0.28), 40 + nz(i * 3 + f) * 50, 8, SWORD, 0.08, side * 0.014);
    });
    [[-0.35, 0.62, 13], [0.42, 0.8, 9], [-0.05, 0.42, 8]].forEach(([u, ht, r]) => {      // Astlöcher
      const y = floorY - sH * ht, x = cxAt(y) + u * halfW(y);
      for (let dy = -r - 3; dy <= r + 3; dy += 3) for (let dx = -r - 4; dx <= r + 4; dx += 3) {
        const e = (dx / (r + 4)) ** 2 + (dy / (r + 3)) ** 2;
        if (e > 1) continue;
        c.fillStyle = e < 0.45 ? '#1a1008' : e < 0.7 ? BARK[2] : BARK[5];
        R(x + dx, y + dy, 3, 3);
      }
    });
    for (let i = 0; i < 5; i++) {                                   // abblätternde Rinde
      const y = floorY - sH * (0.3 + nz(i * 3.3) * 0.5), u = -0.2 + nz(i * 1.7) * 0.9, x = cxAt(y) + u * halfW(y), len = 20 + nz(i) * 30;
      for (let t = 0; t < len * 2; t += 3) {
        const wd = 9 * Math.sin(Math.PI * (t + 2) / (len * 2 + 4));
        c.fillStyle = '#d2a670'; R(x + t * 0.18, y + t, wd, 3);
        c.fillStyle = '#a77a48'; R(x + t * 0.18, y + t, 2, 3);
        c.fillStyle = BARK[5]; R(x + t * 0.18 + wd, y + t, 4, 3);
      }
      c.fillStyle = BARK[0]; R(x + len * 0.36 - 2, y + len * 2, 10, 3);
    }
    G.fungi.forEach(({ x, y, rw, rh }, i) => {                       // Baumpilze
      for (let dy = 0; dy < rh; dy += 2) {
        const ww = rw * Math.sqrt(1 - (dy / rh) ** 2);
        c.fillStyle = dy < 3 ? '#f6e4b4' : dy < rh * 0.35 ? (i % 2 ? '#eab46a' : '#e2c890') : dy < rh * 0.7 ? (i % 2 ? '#c8843e' : '#b89a62') : '#8a5e30';
        R(x - ww * 0.3, y + dy, ww * 1.3, 3);
      }
      c.fillStyle = '#5a3a1c'; R(x - rw * 0.3, y + rh, rw * 1.25, 4);
      c.fillStyle = 'rgba(90,50,20,0.35)';
      for (let r = 4; r < rh; r += 4) R(x - rw * 0.3 + 4, y + r, rw * 1.1 * Math.sqrt(1 - (r / rh) ** 2), 1);
    });
    G.shrooms.forEach(({ i, x: xx, y: ty, cap }) => {               // Pilzchen und Keimlinge
      if (cap) {
        c.fillStyle = '#ece2c8'; R(xx, ty - 16, 4, 16);
        c.fillStyle = i % 2 ? '#d9653a' : '#e8c060'; R(xx - 7, ty - 22, 18, 6); R(xx - 3, ty - 26, 10, 4);
        c.fillStyle = '#fff4d8'; R(xx - 3, ty - 21, 3, 2); R(xx + 4, ty - 24, 2, 2);
      } else {
        c.fillStyle = '#5a7a2a'; R(xx, ty - 28, 3, 28);
        c.fillStyle = '#86b84b'; R(xx - 11, ty - 32, 11, 5); R(xx + 3, ty - 36, 11, 5);
        c.fillStyle = '#a6d266'; R(xx - 9, ty - 32, 6, 2); R(xx + 5, ty - 36, 6, 2);
      }
    });
    { const y = floorY - sH * 0.55; snail(cxAt(y) + 0.2 * halfW(y), y, true); }  // ruhende Schnecke

    // 4. Bemooster Ast links vorne mit ledrigen Blättern
    log(w * -0.02, floorY - 8, w * 0.24, floorY - 120, 26, 0);
    for (let i = 0; i < 5; i++) {
      const t = 0.2 + i * 0.16, bx = w * (-0.02 + 0.26 * t), by = floorY - 8 - 112 * t - 14;
      for (let l = 0; l < 4; l++) {
        const a = (l - 1.5) * 0.5 + (nz(i * 3 + l) - 0.5) * 0.3;
        let lx = bx, ly = by;
        c.fillStyle = '#3e5a1e';
        for (let t2 = 0; t2 < 10; t2 += 2) { lx += Math.sin(a) * 2; ly -= Math.cos(a) * 2; R(lx, ly, 2, 2); }
        for (let t2 = 0; t2 < 14; t2 += 2) {
          const wd = 7 * Math.sin(Math.PI * (t2 + 1) / 15);
          lx += Math.sin(a) * 2; ly -= Math.cos(a) * 2;
          c.fillStyle = t2 < 4 ? '#3f6420' : '#557f2a'; R(lx - wd / 2, ly, wd, 2);
          c.fillStyle = '#7aa63e'; R(lx - wd / 2, ly, 2, 1);
        }
      }
    }
    c.save(); c.globalCompositeOperation = 'lighter';               // Lichttupfer auf der Krone
    c.fillStyle = 'rgba(255,220,130,0.10)';
    for (let i = 0; i < 40; i++) R(sx + (nz(i * 1.3) - 0.6) * sW, sTop + 20 + nz(i * 2.1) * sH * 0.35, 6 + nz(i) * 10, 3);
    c.restore();
    if (env.pastel) { c.fillStyle = 'rgba(255,240,220,0.14)'; c.fillRect(0, 0, w, h); }
  }

  // ---------- Sprites ----------
  function sprite(w, h, ox, oy, paint) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w)); cv.height = Math.max(1, Math.ceil(h));
    const prev = c;
    c = cv.getContext('2d');
    c.translate(-Math.round(ox), -Math.round(oy));
    paint();
    c = prev;
    return { cv, x: Math.round(ox), y: Math.round(oy), w: cv.width, h: cv.height };
  }

  // Lichtfinger in Viertel-Auflösung, zwei Sätze zum Überblenden
  function paintRays(G, set) {
    const q = 4, W = Math.ceil(G.w / q), H = Math.ceil(G.floorY / q);
    return sprite(W, H, 0, 0, () => {
      for (let i = set; i < 10; i += 2) {
        const x0 = G.w * (-0.1 + nz(i * 2.3) * 0.8), bw = 24 + nz(i * 5.1) * 70, a = (0.025 + nz(i * 1.7) * 0.035) * 1.25;
        for (let y = 0; y < G.floorY; y += q) {
          const k = 1 - y / G.floorY;
          c.fillStyle = 'rgba(255,214,120,' + (a * (0.35 + k * 0.65)).toFixed(3) + ')';
          R((x0 + y * 0.42) / q, y / q, bw * (0.7 + 0.3 * k) / q, 1);
        }
      }
    });
  }

  function buildSprites(env, G) {
    const { w, floorY } = G;
    const S = {};
    S.rays = [paintRays(G, 0), paintRays(G, 1)];
    S.rayMix = document.createElement('canvas');
    S.rayMix.width = S.rays[0].w; S.rayMix.height = S.rays[0].h;

    // Lianen-Bündel, oben verankert
    S.lianas = [];
    for (let g = 0; g < 7; g++) {
      const gx = w * (0.05 + nz(g * 9.1) * 0.9);
      S.lianas.push(sprite(170, 312, gx - 85, 0, () => {
        for (let i = 0; i < 6 + nz(g) * 8; i++) {
          const x = gx + (nz(g * 3 + i) - 0.5) * 70, len = 40 + nz(g * 7 + i * 1.3) * 260;
          c.fillStyle = fog(i % 3 ? '#3e2a17' : '#5a3f22', 0.35);
          let px = x;
          for (let y = 0; y < len; y += 3) { px += Math.sin(y * 0.04 + i) * 0.5; R(px, y, 2, 3); }
          if (nz(g + i * 2.2) > 0.6) { c.fillStyle = fog(MOSS[2], 0.35); R(px - 1, len - 4, 4, 4); }
        }
      }));
    }
    // Schwertpflanzen-Rosetten und Ludwigia-Stängel, unten verankert
    S.plants = [];
    [[0.12, 150, 0.15, 1], [0.56, 120, 0.1, 2], [0.83, 170, 0.05, 3]].forEach(([fx, size, k, seed]) => {
      const x = w * fx, bw = size * 2.6, bh = size * 1.25;
      S.plants.push(sprite(bw, bh, x - bw / 2, floorY + 4 - bh, () => {
        const n = 11;
        for (let i = 0; i < n; i++) {
          const a = (i / (n - 1) - 0.5) * 2.3 + (nz(seed + i) - 0.5) * 0.2;
          lance(x + (nz(seed + i * 2) - 0.5) * 10, floorY + 2, a, size * (0.6 + nz(seed + i * 3) * 0.5), size * 0.14, SWORD, k, a * 0.006);
        }
      }));
    }
    );
    for (let i = 0; i < 6; i++) {
      const x = w * (0.66 + nz(i * 6.6) * 0.06), hh = 80 + nz(i * 2.2) * 110;
      S.plants.push(sprite(24, hh + 10, x - 12, floorY - hh - 6, () => {
        for (let y = 0; y < hh; y += 5) {
          const ox = Math.sin(y * 0.05 + i) * 3;
          c.fillStyle = y % 10 ? '#a8432a' : '#c9603a'; R(x + ox - 6, floorY - y, 5, 3); R(x + ox + 2, floorY - y - 2, 5, 3);
          c.fillStyle = '#5e2416'; R(x + ox, floorY - y, 2, 5);
        }
      }));
    }
    // Kriechende Schnecke: zwei Ausrichtungen (hoch/runter), 90° gedreht
    S.snail = [-1, 1].map((dir) => sprite(32, 50, -16, -25, () => {
      c.rotate(dir * Math.PI / 2);
      snail(-8, -6, false);
    }));
    // Nachtleuchten der Pilze (additiv)
    const gx0 = G.sx - G.sW * 1.4, gy0 = G.sTop - 220, gw = G.sW * 2.8, gh = floorY - gy0;
    S.glow = sprite(gw, gh, gx0, gy0, () => {
      const blob = (x, y, rx, ry, col) => {
        c.save(); c.translate(x, y); c.scale(1, ry / rx);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2);
        c.restore();
      };
      G.fungi.forEach(({ x, y, rw, rh }) => {
        blob(x + rw * 0.35, y + rh * 0.5, rw * 2, rh * 3.6, 'rgba(90,230,190,0.8)');
        c.fillStyle = 'rgba(150,255,215,0.8)';                      // leuchtender Rand
        for (let dy = 0; dy < rh; dy += 2) {
          const ww = rw * Math.sqrt(1 - (dy / rh) ** 2);
          R(x - ww * 0.3, y + dy, 3, 2); R(x + ww, y + dy, 3, 2);
        }
        R(x - rw * 0.3, y, rw * 1.3, 2);
      });
      G.shrooms.forEach(({ x, y, cap }) => {
        if (!cap) return;
        blob(x + 2, y - 20, 46, 34, 'rgba(120,240,160,0.85)');
        c.fillStyle = 'rgba(190,255,200,0.7)'; R(x - 7, y - 22, 18, 3);
      });
      // Leuchtmoos-Tupfer auf der Bruchkante
      c.fillStyle = 'rgba(120,255,190,0.5)';
      for (let i = 0; i < 26; i++) {
        const x0 = G.sx + (nz(i * 7.7 + 3) - 0.5) * G.sW * 1.1, ty = G.topAt(x0);
        R(x0 + G.lean * (floorY - ty), ty - 3 + nz(i) * 10, 3, 3);
      }
    });
    S.leafCol = Array.from({ length: 16 }, (_, j) => fog(LEAF[1 + (j % 4)], 0.2 + Math.round(nz(j * 1.1) * 30) / 100));
    return S;
  }

  // Boden-Lichtnetz: zwei Muster, breiter als das Becken (für die Drift)
  function buildCaustics(env) {
    const { w, h, sandY } = env, y0 = sandY - 14, hh = h - y0;
    return [0, 1].map((ph) => sprite(w + 120, hh, -60, y0, () => {
      c.fillStyle = 'rgba(255,220,140,0.11)';
      for (let x = -60; x < w + 60; x += 3) for (let y = y0; y < h; y += 3) {
        const n = Math.abs(Math.sin(x * 0.045 + ph * 2.1 + Math.sin(y * 0.2 + ph) * 2) + Math.sin(x * 0.021 - y * 0.15 + ph * 3.3));
        if (n < 0.12) R(x, y, 3, 3);
      }
    }));
  }

  // ---------- Boden (wird in den Sand-Puffer des Renderers gemalt) ----------
  function ground(bc, env) {
    if (PQ.state.S.bg !== 'amazon') return;
    const { w, h, sandY } = env;
    const prev = c; c = bc;
    const fg = c.createLinearGradient(0, sandY - 8, 0, h);
    fg.addColorStop(0, env.pastel ? '#6a5034' : '#4a3218'); fg.addColorStop(1, env.pastel ? '#4a3620' : '#2a1b0c');
    c.fillStyle = fg;
    for (let x = 0; x < w; x += 3) { const top = sandY - 8 + Math.sin(x * 0.02) * 3 + nz(x * 0.1) * 3; R(x, top, 3, h - top); }
    for (let i = 0; i < w * 1.6; i++) {                             // Laubstreu
      const x = nz(i * 0.37) * w, y = sandY - 10 + nz(i * 0.91) * (h - sandY + 8);
      c.fillStyle = LEAF[Math.floor(nz(i * 1.3) * LEAF.length)];
      const lw = 5 + nz(i * 2.2) * 8; R(x, y, lw, 3); R(x + 2, y - 2, lw - 4, 2);
      c.fillStyle = '#2a170a'; R(x + 1, y + 1, lw - 2, 1);
    }
    for (let i = 0; i < 40; i++) {                                  // Steinchen
      const x = nz(i * 6.1 + 3) * w, y = sandY - 2 + nz(i * 2.7) * 22, r = 2 + nz(i) * 4;
      c.fillStyle = i % 3 ? '#6a5a44' : '#857055'; R(x, y, r * 2, r); c.fillStyle = '#a08a68'; R(x + 1, y, r, 1);
    }
    for (let i = 0; i < 9; i++) {                                   // Samenkapseln
      const x = nz(i * 8.3 + 1) * w, y = sandY - 2 + nz(i * 4.1) * 16;
      c.fillStyle = '#4a2a14'; R(x, y, 12, 9); R(x + 2, y - 2, 8, 2);
      c.fillStyle = '#6e4220'; R(x + 2, y + 1, 4, 4);
      c.fillStyle = '#24140a'; R(x + 5, y + 3, 3, 3);
    }
    for (let i = 0; i < 60; i++) {                                  // bunte Herbstblätter
      const x = nz(i * 4.3 + 9) * w, y = sandY - 6 + nz(i * 1.9) * 24;
      c.fillStyle = ['#b8452e', '#d08a2a', '#c86a30', '#9a8a2a'][i % 4];
      R(x, y, 7, 3); R(x + 2, y - 2, 4, 2);
    }
    for (let i = 0; i < 10; i++) {                                  // niedrige Büschel
      const x = nz(i * 7.9 + 4) * w, y = sandY - 4;
      for (let l = 0; l < 6; l++) {
        const a = (l / 5 - 0.5) * 1.8; let lx = x, ly = y;
        for (let t = 0; t < 14; t += 2) {
          lx += Math.sin(a) * 2; ly -= Math.cos(a) * 1.6;
          c.fillStyle = t > 8 ? '#7a5a3a' : '#4f6a2a'; R(lx, ly, 3, 2);
        }
      }
    }
    for (let i = 0; i < 26; i++) {                                  // Zweige
      const x = nz(i * 7.7) * w, y = sandY - 4 + nz(i * 3.3) * 20, len = 30 + nz(i) * 80, a = (nz(i * 2) - 0.5) * 0.5;
      c.fillStyle = i % 2 ? '#3a2412' : '#5a3a1e';
      for (let s = 0; s < len; s += 3) R(x + Math.cos(a) * s, y + Math.sin(a) * s, 3, 2);
    }
    c = prev;
  }

  // ---------- Nacht nach Gerätezeit ----------
  // 0 = Tag, 1 = Nacht; weiche Übergänge 19–21 Uhr und 6–8 Uhr.
  let nightOverride = null, nightCache = { t: -1, v: 0 };
  function nightK(tsec) {
    if (nightOverride != null) return nightOverride;
    if (Math.abs(tsec - nightCache.t) < 1) return nightCache.v;
    const d = new Date(), hr = d.getHours() + d.getMinutes() / 60;
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const v = hr >= 12 ? sm(19, 21, hr) : 1 - sm(6, 8, hr);
    nightCache = { t: tsec, v };
    return v;
  }

  // ---------- Pro Frame ----------
  let cache = null;
  // Sprite in Streifen setzen; jeder Streifen schwingt je nach Abstand zum
  // Anker (oben oder unten) weiter aus — wirkt wie Wiegen in der Strömung.
  function sway(ctx, s, t, amp, ph, fromTop) {
    const n = Math.max(4, Math.min(12, Math.round(s.h / 14))), sh = Math.ceil(s.h / n);
    for (let i = 0; i < n; i++) {
      const sy = i * sh, hh = Math.min(sh, s.h - sy);
      if (hh <= 0) break;
      const k = fromTop ? (i + 0.5) / n : 1 - (i + 0.5) / n;
      const off = Math.round(amp * k * k * Math.sin(t * 0.7 + ph + k * 1.4) + amp * 0.3 * k * Math.sin(t * 1.9 + ph * 2));
      ctx.drawImage(s.cv, 0, sy, s.w, hh, s.x + off, s.y + sy, s.w, hh);
    }
  }

  // Nachtfassung eines Sprites: einmal abgedunkelt kopiert
  function nightCopy(s) {
    const cv = document.createElement('canvas');
    cv.width = s.w; cv.height = s.h;
    const x = cv.getContext('2d');
    x.drawImage(s.cv, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = NIGHT_TINT; x.fillRect(0, 0, s.w, s.h);
    return { ...s, cv };
  }
  const NIGHT_TINT = 'rgba(6,12,30,0.5)';

  // Hintergrund-Puffer = Standbild + Lichtfinger + Nachtabdunklung + Pilzleuchten.
  // Diese Teile ändern sich nur langsam (Perioden von 7–30 s); statt sie in
  // voller Größe JEDES Bild zu mischen (bei 4K allein ~11 ms für die additiven
  // Lichtfinger), wird reihum je ein waagerechtes Band neu komponiert.
  const BANDS = 8, BAND_AGE = 0.4;
  function composeBand(env, b) {
    const { G, st, S, anim } = cache, t = env.tsec, nk = nightK(t), w = G.w;
    const ac = anim.getContext('2d'), y0 = b.y0, hh = b.y1 - b.y0;
    ac.save();
    ac.clearRect(0, y0, w, hh);
    ac.drawImage(st.cv, 0, y0, w, hh, 0, y0, w, hh);
    // Lichtfinger: zwei Sätze atmen gegeneinander und driften leicht
    const rayA = 1 - 0.9 * nk, q0 = y0 / 4, qh = Math.min(hh / 4, S.rayMix.height - q0);
    if (rayA > 0.02 && qh > 0) {
      if (cache.mixT !== t) {
        cache.mixT = t;
        const mc = S.rayMix.getContext('2d');
        mc.clearRect(0, 0, S.rayMix.width, S.rayMix.height);
        mc.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.31);
        mc.drawImage(S.rays[0].cv, Math.round(Math.sin(t * 0.13) * 2), 0);
        mc.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.23 + 2.1);
        mc.drawImage(S.rays[1].cv, Math.round(Math.sin(t * 0.11 + 1) * 2), 0);
        mc.globalAlpha = 1;
      }
      ac.globalCompositeOperation = 'lighter';
      ac.globalAlpha = rayA;
      ac.imageSmoothingEnabled = false;
      ac.drawImage(S.rayMix, 0, q0, S.rayMix.width, qh, 0, y0, S.rayMix.width * 4, qh * 4);
    }
    if (nk > 0.01) {
      ac.globalCompositeOperation = 'source-over';
      ac.globalAlpha = nk;
      ac.fillStyle = NIGHT_TINT; ac.fillRect(0, y0, w, hh);
      const g = S.glow, gy0 = Math.max(y0, g.y), gy1 = Math.min(y0 + hh, g.y + g.h);
      if (gy1 > gy0) {
        ac.globalCompositeOperation = 'lighter';
        ac.globalAlpha = nk * (0.75 + 0.25 * Math.sin(t * 0.6));
        ac.drawImage(g.cv, 0, gy0 - g.y, g.w, gy1 - gy0, g.x, gy0, g.w, gy1 - gy0);
      }
    }
    ac.restore();
    b.t = t;
  }

  // Tag- und Nachtfassung überblenden (nur in der Dämmerung beides)
  function dayNight(nk, fn) {
    if (nk < 0.99) fn(0);
    if (nk > 0.01) { const a = fn.ctx.globalAlpha; fn.ctx.globalAlpha = nk; fn(1); fn.ctx.globalAlpha = a; }
  }

  function motif(ctx, env) {
    const key = env.w + 'x' + env.h + '|' + Math.round(env.sandY) + '|' + (env.pastel ? 1 : 0);
    if (!cache || cache.key !== key) {
      const G = geom(env);
      const st = sprite(env.w, env.h, 0, 0, () => paintStatic(env, G));
      const S = buildSprites(env, G);
      S.lianasN = S.lianas.map(nightCopy); S.plantsN = S.plants.map(nightCopy); S.snailN = S.snail.map(nightCopy);
      S.leafColN = Array.from({ length: 16 }, (_, j) => fog(LEAF[1 + (j % 4)], 0.45 + Math.round(nz(j * 1.1) * 30) / 100));
      const anim = document.createElement('canvas');
      anim.width = env.w; anim.height = env.h;
      const bh = Math.ceil(env.h / BANDS / 4) * 4;   // Bandgrenzen auf dem Viertel-Raster der Lichtfinger
      const bands = [];
      for (let i = 0; i < BANDS; i++) bands.push({ y0: i * bh, y1: Math.min(env.h, (i + 1) * bh), t: 0 });
      cache = { key, G, st, S, anim, bands, mixT: null, caus: buildCaustics(env) };
      bands.forEach((b, i) => { composeBand(env, b); b.t = env.tsec - i * (BAND_AGE / BANDS); });
    } else {
      // höchstens ein Band pro Bild — das älteste, sobald es fällig ist
      let old = cache.bands[0];
      for (const b of cache.bands) if (b.t < old.t) old = b;
      const age = env.tsec - old.t;
      if (age > BAND_AGE || age < 0) composeBand(env, old);
    }
    const { G, S } = cache, t = env.tsec, nk = nightK(t);
    const { w, floorY } = G;

    ctx.drawImage(cache.anim, 0, 0);

    // Lianen wiegen sich
    const lianas = (v) => { const set = v ? S.lianasN : S.lianas; for (let i = 0; i < set.length; i++) sway(ctx, set[i], t, 7, i * 1.7, true); };
    lianas.ctx = ctx; dayNight(nk, lianas);

    // Sinkende Blätter: trudeln herab, verschwinden in der Laubstreu, oben fallen neue nach
    const leafCol = nk > 0.5 ? S.leafColN : S.leafCol;
    for (let i = 0; i < 16; i++) {
      const span = floorY + 30, vy = 9 + nz(i * 5.7) * 10;
      const y = ((nz(i * 2.3) * span + t * vy) % span) - 20;
      if (y > floorY - 4) continue;
      const x = nz(i * 3.9 + 1) * w + Math.sin(t * 0.5 + i * 1.3) * 22 + t * 1.5;
      const xx = ((x % (w + 40)) + w + 40) % (w + 40) - 20;
      const flip = Math.cos(t * 1.1 + i * 2.1), lw = Math.max(3, 16 * Math.abs(flip));
      ctx.fillStyle = leafCol[i];
      ctx.fillRect(Math.round(xx + 8 - lw / 2), Math.round(y), Math.round(lw), 5);
      ctx.fillRect(Math.round(xx + 8 - lw / 2 + (flip > 0 ? lw * 0.25 : 0)), Math.round(y - 3), Math.round(lw * 0.7), 3);
    }

    // Schwertpflanzen und Ludwigia wiegen sich
    const plants = (v) => { const set = v ? S.plantsN : S.plants; for (let i = 0; i < set.length; i++) sway(ctx, set[i], t, i < 3 ? 5 : 4, i * 2.3, false); };
    plants.ctx = ctx; dayNight(nk, plants);

    // Schnecke kriecht den Stumpf hinauf und wieder hinunter (~2,5 px/s)
    const span = G.sH * 0.5, pos = (t * 2.5) % (span * 2), up = pos < span;
    const sy = floorY - G.sH * 0.18 - (up ? pos : span * 2 - pos);
    const sxp = Math.round(G.cxAt(sy) - 0.5 * G.halfW(sy));
    const snail = (v) => { const sp = (v ? S.snailN : S.snail)[up ? 0 : 1]; ctx.drawImage(sp.cv, sxp + sp.x, Math.round(sy + sp.y)); };
    snail.ctx = ctx; dayNight(nk, snail);

    // Bläschen aus dem Laub, schubweise
    ctx.fillStyle = nk > 0.5 ? 'rgba(170,180,170,0.45)' : 'rgba(235,225,190,0.55)';
    for (let e = 0; e < 4; e++) {
      if (Math.sin(t * 0.09 + e * 2.7) < 0.35) continue;
      const ex = w * (0.18 + nz(e * 4.4) * 0.7);
      for (let b = 0; b < 5; b++) {
        const vy = 38 + nz(e * 3 + b) * 20, y = Math.round(floorY - ((t * vy + b * 61) % (floorY * 0.85)));
        const x = Math.round(ex + Math.sin(t * 2.2 + b * 1.9) * 3), s = 2 + (b % 2);
        ctx.fillRect(x, y, s, 1); ctx.fillRect(x - 1, y + 1, 1, s - 1);
        ctx.fillRect(x + s, y + 1, 1, s - 1); ctx.fillRect(x, y + s, s, 1);
      }
    }

    // Nachts: Leuchtsporen steigen vom Stumpf auf
    if (nk > 0.01) {
      ctx.save();
      ctx.globalAlpha = nk;
      ctx.fillStyle = 'rgba(160,255,210,0.85)';
      for (let i = 0; i < 28; i++) {
        const life = 14 + nz(i * 2.2) * 10, k = ((t + nz(i * 3.1) * life) % life) / life;
        if (Math.sin(k * Math.PI) < 0.2) continue;
        const x = G.sx + (nz(i * 1.7) - 0.5) * G.sW * 1.6 + Math.sin(t * 0.7 + i) * 10;
        const y = G.sTop + G.sH * 0.6 - k * G.sH * 0.9;
        ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
      }
      ctx.restore();
    }

    // Schwebeteilchen (tags hell, nachts kaum)
    ctx.fillStyle = 'rgba(240,210,150,' + (0.32 * (1 - 0.7 * nk)).toFixed(3) + ')';
    for (let i = 0; i < 130; i++) {
      const x = (nz(i * 1.7) * w + t * (1 + nz(i) * 2) + Math.sin(t * 0.3 + i) * 8) % w;
      const y = nz(i * 2.9) * floorY + Math.sin(t * 0.21 + i * 1.3) * 12;
      ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
    }

    // Augen in der Höhle: alle ~25 s für ein paar Sekunden, mit Blinzeln
    const ec = (t + 7) % 25;
    if (ec < 4 && !(ec > 1.8 && ec < 1.95)) {
      ctx.fillStyle = nk > 0.3 ? '#bfffd0' : '#f2e08a';
      const ex = Math.round(G.hx - 6 + Math.sin(t * 0.5) * 3), ey = Math.round(G.hy + 2);
      ctx.fillRect(ex, ey, 3, 3); ctx.fillRect(ex + 9, ey, 3, 3);
    }
  }

  // Lichtnetz auf dem Laubboden (Layer zwischen Sand und Deko)
  function floorFx(ctx, env) {
    if (PQ.state.S.bg !== 'amazon' || !cache) return;
    const [a, b] = cache.caus, t = env.tsec, nk = nightK(t);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const base = 1 - 0.85 * nk, mixK = 0.5 + 0.5 * Math.sin(t * 0.45);
    ctx.globalAlpha = base * mixK;
    ctx.drawImage(a.cv, Math.round(a.x + Math.sin(t * 0.21) * 30), a.y);
    ctx.globalAlpha = base * (1 - mixK);
    ctx.drawImage(b.cv, Math.round(b.x + Math.sin(t * 0.17 + 2) * 30), b.y);
    if (nk > 0.01) {                                  // nachts auch den Boden abdunkeln
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = nk;
      ctx.fillStyle = NIGHT_TINT;
      ctx.fillRect(0, a.y, env.w, env.h - a.y);
    }
    ctx.restore();
  }

  PQ.backgrounds.MOTIFS.amazon = motif;
  PQ.backgrounds.ground = ground;

  return {
    floorFx,
    // Für Tests/Screenshots: Nacht erzwingen (0..1) oder null = Gerätezeit
    setNight: (v) => { nightOverride = v; },
  };
})();
