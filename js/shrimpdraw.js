// Pixelquarium — Garnelen zeichnen: Sprites, Gelege, Aquarium-Layer und das
// Aufzuchtbecken als eigene Ansicht ('shrimp').
// Der Körper entsteht prozedural aus Kreisen entlang eines gebogenen Rückens
// (Kopfbrust + sechs Hinterleibsringe + Schwanzfächer) und wird je Farbform,
// Muster, Intensität und Geschlecht EINMAL in ein kleines Canvas gemalt.
// Beinchen, Fühler, Schwimmbeine und Scherenbeinchen bewegen sich live.
window.PQ = window.PQ || {};

PQ.shrimpdraw = (function () {
  const S = PQ.state.S, session = PQ.state.session;
  const C = PQ.config, SC = C.SHRIMP;
  const SS = PQ.shrimpsim, ssim = SS.sim, FS = PQ.fishsim;
  const SH = () => PQ.shrimp;

  // ---- Sprite-Geometrie (Rasterpunkte, Blick nach rechts, Füße bei y = 17) ----
  const W = 28, H = 18, FEET = 17;
  const HEAD = { x: 18.8, y: 9.4, rx: 5.6, ry: 3.8 };
  const SEGS = [ // Hinterleibsringe: vorn → Schwanz (x, y, r) — Buckel in der Mitte
    [13.6, 8.2, 3.9], [10.8, 7.3, 3.9], [8.0, 7.5, 3.6],
    [5.7, 8.7, 3.2], [4.0, 10.6, 2.7], [3.0, 12.6, 2.2],
  ];
  const FAN = { x: 3.1, y: 13.9, r: 4.4, a0: 1.45, a1: 3.25 }; // Schwanzfächer (Winkelbereich, rad)

  // ---- Farben ----
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const css = (c, al) => 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (al === undefined ? 1 : al) + ')';
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const PALE = hex('#ddd6c6');
  // Farbsatz aus Farbform + Intensität: blasse Tiere sind durchscheinender
  function palette(m, q, pastel) {
    const fade = (1 - q) * 0.62;
    let c = m.col.map((h) => mix(hex(h), PALE, fade));
    if (pastel) c = c.map((x) => mix(x, [255, 255, 255], 0.18));
    return { base: c[0], light: c[1], dark: c[2] };
  }
  // effektive Intensität: Babys sind fast farblos und färben sich beim Wachsen
  const qEff = (s) => s.q * (0.35 + 0.65 * Math.min(1, s.g));

  // ---- Körper-Sprite (gepuffert) ----
  const bodyCache = new Map();
  function bodyKey(s, pastel) {
    const q = Math.round(qEff(s) * 10) / 10;
    const saddle = s.sx === 'f' && s.g >= 1 ? 1 : 0;
    return s.a.join('/') + '|' + (s.pt || 0) + '|' + q + '|' + saddle + '|' + (pastel ? 1 : 0);
  }
  function makeBody(s, pastel) {
    const key = bodyKey(s, pastel);
    let cv = bodyCache.get(key);
    if (cv) return cv;
    const ph = SH().pheno(s);
    const q = Math.round(qEff(s) * 10) / 10;
    const P1 = palette(ph.main, q, pastel);
    const P2 = ph.second ? palette(ph.second, q, pastel) : P1;
    const alpha = 0.62 + 0.38 * q;
    // Besitz-Raster: welches Teil liegt an diesem Punkt obenauf?
    // -2 = leer, -1 = Fächer, 0..5 = Ringe, 6 = Kopfbrust
    const own = [];
    for (let y = 0; y < H; y++) {
      own.push([]);
      for (let x = 0; x < W; x++) {
        const px = x + 0.5, py = y + 0.5;
        let o = -2;
        const fdx = px - FAN.x, fdy = py - FAN.y, fd = Math.hypot(fdx, fdy);
        const fa = Math.atan2(fdy, fdx), fan = (fa < 0 ? fa + Math.PI * 2 : fa);
        if (fd < FAN.r && fan > FAN.a0 && fan < FAN.a1) o = -1;
        for (let i = SEGS.length - 1; i >= 0; i--) {
          const [cx, cy, r] = SEGS[i];
          if (Math.hypot(px - cx, py - cy) < r) o = i;
        }
        const hx = (px - HEAD.x) / HEAD.rx, hy = (py - HEAD.y) / HEAD.ry;
        if (hx * hx + hy * hy < 1) o = 6;
        own[y].push(o);
      }
    }
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -2 : own[y][x]);
    cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const dot = (x, y, col, al) => { c.fillStyle = css(col, al === undefined ? alpha : al); c.fillRect(x, y, 1, 1); };
    const topRow = [];
    for (let x = 0; x < W; x++) { topRow[x] = -1; for (let y = 0; y < H; y++) if (own[y][x] >= 0) { topRow[x] = y; break; } }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const o = own[y][x];
        if (o === -2) continue;
        // hintere Ringe (und Fächer) bekommen bei zweifarbigen Tieren die zweite Farbe
        const P = o === -1 || (o >= 2 && o <= 5) ? P2 : P1;
        const edge = at(x - 1, y) === -2 || at(x + 1, y) === -2 || at(x, y - 1) === -2 || at(x, y + 1) === -2;
        if (o === -1) { // Schwanzfächer: hell, mit dunklen Strahlen und Rand
          const ang = Math.atan2(y + 0.5 - FAN.y, x + 0.5 - FAN.x);
          const rib = Math.abs(Math.sin(ang * 4.2)) < 0.28;
          dot(x, y, edge ? P.dark : rib ? mix(P.base, P.dark, 0.5) : P.light, alpha * 0.92);
          continue;
        }
        // Schattierung: oben Licht, unten Schatten
        let cy, r;
        if (o === 6) { cy = HEAD.y; r = HEAD.ry; } else { cy = SEGS[o][1]; r = SEGS[o][2]; }
        const dy = (y + 0.5 - cy) / r;
        let col = dy < -0.5 ? P.light : dy > 0.5 ? mix(P.base, P.dark, 0.55) : P.base;
        // Ringgrenzen: dort, wo der nächste (vordere) Ring beginnt
        if (o >= 0 && o < 6 && at(x + 1, y) === (o === 0 ? 6 : o - 1) && dy > -0.6) col = mix(P.base, P.dark, 0.75);
        // Muster
        if (s.pt === 1 && topRow[x] === y && x >= 4 && x <= 19) col = [255, 246, 224];          // Rückenstreifen
        if (s.pt === 2 && ((x * 7 + y * 13) % 9 === 0) && !edge) col = mix(P.light, [255, 255, 255], 0.5); // Tupfen
        if (s.pt === 2 && ((x * 5 + y * 11) % 13 === 0) && !edge) col = P.dark;
        let al = alpha;
        if (s.pt === 3 && (o === 1 || o === 2)) { col = [238, 244, 255]; al = 0.55; }        // Ringel: klarer Gürtel
        // Sattel: Eierstock der ausgewachsenen Weibchen, schimmert gelb durch
        if (s.sx === 'f' && s.g >= 1 && o === 6 && x >= 15 && x <= 18 && dy < -0.15) col = mix(col, [255, 226, 120], 0.75);
        if (edge) col = mix(col, P.dark, 0.7);
        dot(x, y, col, al);
      }
    }
    // Stirnhorn (Rostrum)
    for (const [x, y] of [[24, 8], [25, 8], [26, 7], [27, 7]]) dot(x, y, P1.dark, Math.max(alpha, 0.85));
    // Großes, rundes Knopfauge mit Glanzpunkt — macht sie so niedlich
    c.fillStyle = '#17131f';
    c.fillRect(20, 6, 4, 2);
    c.fillRect(21, 5, 2, 4);
    c.fillStyle = '#ffffff';
    c.fillRect(21, 6, 1, 1);
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.fillRect(22, 7, 1, 1);
    // rosa Bäckchen
    c.fillStyle = 'rgba(255,110,150,0.55)';
    c.fillRect(21, 10, 2, 1);
    if (bodyCache.size > 300) bodyCache.clear();
    bodyCache.set(key, cv);
    return cv;
  }

  // ---- Live-Teile: in Raster-Koordinaten, k = Pixel pro Rasterpunkt ----
  function line(c, x0, y0, x1, y1, k, col) {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.2));
    const sz = Math.max(1, Math.round(k * 0.7));
    c.fillStyle = col;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      c.fillRect(Math.round((x0 + (x1 - x0) * u) * k), Math.round((y0 + (y1 - y0) * u) * k), sz, sz);
    }
  }
  function curve(c, p0, p1, p2, k, col) {
    const n = 18, sz = Math.max(1, Math.round(k * 0.6));
    c.fillStyle = col;
    for (let i = 0; i <= n; i++) {
      const u = i / n, v = 1 - u;
      const x = v * v * p0[0] + 2 * v * u * p1[0] + u * u * p2[0];
      const y = v * v * p0[1] + 2 * v * u * p1[1] + u * u * p2[1];
      c.fillRect(Math.round(x * k), Math.round(y * k), sz, sz);
    }
  }
  // Zeichnet eine Garnele; Ursprung (0,0) = Fußpunkt Mitte, Blick nach rechts.
  // st = Animationszustand { leg, pick, ant, tsec, swim, berried }
  function drawShrimp(c, s, k, st, pastel) {
    const body = makeBody(s, pastel);
    const ph = SH().pheno(s);
    const P = palette(ph.main, qEff(s), pastel);
    const limb = css(mix(P.light, [255, 255, 255], 0.25), 0.75);
    const limbD = css(P.dark, 0.7);
    c.save();
    c.translate(-W / 2 * k, -FEET * k);
    // Fühler: zwei lange, die weit nach vorn und dann über den Rücken schwingen
    const sw = Math.sin(st.ant) * 1.6, sw2 = Math.sin(st.ant * 0.8 + 1.3) * 1.8;
    curve(c, [23.2, 7], [30 + sw, 1], [21 + sw * 2, -3], k, limbD);
    curve(c, [22.8, 7.3], [31 + sw2, 3], [27 + sw2 * 2, -2.5], k, limb);
    line(c, 24, 9, 27.4 + sw * 0.3, 8.6, k, limb); // kurze Fühlerchen
    // Laufbeinchen unter der Kopfbrust (vier sichtbare Paare)
    for (let i = 0; i < 4; i++) {
      const ax = 15.4 + i * 1.9;
      const swing = st.swim ? Math.sin(st.leg * 1.4 + i) * 1.2 : Math.sin(st.leg + i * 1.3) * 0.9;
      const lift = st.swim ? 1.6 : Math.max(0, Math.sin(st.leg + i * 1.3 + 1.6)) * 0.7;
      line(c, ax, 12.6, ax + 0.7 + swing * 0.4, 14.9 - lift * 0.5, k, limb);
      line(c, ax + 0.7 + swing * 0.4, 14.9 - lift * 0.5, ax + 0.3 + swing, FEET - 0.3 - lift, k, limb);
    }
    // Scherenbeinchen: zupfen beim Grasen am Boden
    const pk = Math.sin(st.pick) * 0.5 + 0.5;
    line(c, 22, 12.2, 24.2, 14 + pk * 2.2, k, limb);
    // Schwimmbeinchen unter dem Hinterleib
    for (let i = 0; i < 4; i++) {
      const [sx, sy, r] = SEGS[i];
      const fl = Math.sin(st.leg * (st.swim ? 2.2 : 1) + i * 0.9) * (st.swim ? 1.2 : 0.4);
      line(c, sx, sy + r - 0.4, sx - 0.6 + fl, sy + r + 1.1, k, limb);
    }
    // Eier unterm Schwanz (tragendes Weibchen)
    if (st.berried) {
      const egg = css(mix(P.light, [255, 236, 140], 0.45), 0.95);
      const eggD = css(P.dark, 0.6);
      const pts = [[7.4, 11.2], [8.8, 11.5], [10.2, 11.4], [11.6, 11.6], [8.1, 12.4], [9.5, 12.6], [10.9, 12.5], [8.8, 13.6], [10.2, 13.6]];
      const sz = Math.max(1, Math.round(k * 1.1));
      for (const [ex, ey] of pts) {
        c.fillStyle = eggD; c.fillRect(Math.round(ex * k), Math.round(ey * k) + 1, sz, sz);
        c.fillStyle = egg; c.fillRect(Math.round(ex * k), Math.round(ey * k), sz, sz);
      }
    }
    c.drawImage(body, 0, 0, W * k, H * k);
    c.restore();
  }

  // Standbild fürs Detailpanel
  function stillCanvas(s, k) {
    const cv = document.createElement('canvas');
    cv.width = Math.ceil((W + 8) * k); cv.height = Math.ceil((H + 8) * k);
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.translate(cv.width / 2 - 2 * k, (FEET + 6) * k);
    drawShrimp(c, s, k, { leg: 0.6, pick: 1, ant: 0.8, berried: s.br > 0 }, S.palette === 'pastel');
    return cv;
  }
  const dataUrl = (s, k) => stillCanvas(s, k).toDataURL();

  // Pixel pro Rasterpunkt: Babys sind winzig, Ausgewachsene gut sichtbar
  const scaleOf = (s, base) => base * (0.28 + 0.72 * Math.min(1, s.g)); // frisch geschlüpft: winzig

  // Alle Garnelen eines Ortes bewegen und zeichnen; füllt die Trefferflächen
  // Alle Garnelen eines Ortes bewegen; liefert die Liste fürs Zeichnen und
  // füllt die Trefferflächen (auch Versteckte bleiben anklickbar)
  function stepGroup(env, loc, pellets) {
    const items = [];
    for (const s of (S.shrimp || [])) {
      if (s.loc !== loc) continue;
      const k = scaleOf(s, env.base);
      const a = SS.update(s, { ...env, loc, pellets });
      a.w = W * k * 0.82; a.h = H * k * 0.7;
      items.push({ s, a, k });
    }
    items.sort((p, q) => q.k - p.k); // Große hinten, Babys vorn
    ssim.rects = items.map(({ s, a }) => {
      // Babys sind winzig: großzügige Trefferfläche, damit man sie erwischt
      const hw = Math.max(a.w, 34), hh = Math.max(a.h, 28);
      return { id: s.id, loc, x: a.x - hw / 2, y: a.y - a.h / 2 - hh / 2, w: hw, h: hh };
    });
    return items;
  }
  // Zeichnen: hidden = true malt nur die Versteckten (hinter Pflanzen/Deko),
  // sonst nur die Sichtbaren
  function paintGroup(c, env, items, hidden) {
    for (const { s, a, k } of items) {
      if (!!a.hidden !== hidden) continue;
      // Babys in Gefahr (draußen im Aquarium): zarter, pulsierender Schimmer
      if (!hidden && s.loc === 'main' && s.g < 1) {
        const pulse = 0.5 + 0.5 * Math.sin(env.tsec * 5 + a.leg);
        c.strokeStyle = 'rgba(255,170,215,' + (0.2 + 0.25 * pulse).toFixed(3) + ')';
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(a.x, a.y - a.h / 2, a.w * 0.7 + 4 + pulse * 2, a.h * 0.7 + 4 + pulse * 2, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.save();
      c.translate(Math.round(a.x), Math.round(a.y));
      if (a.face < 0) c.scale(-1, 1);
      // Haltung: beim Hochpaddeln Nase leicht nach oben, beim Fluchtsprung eingerollt
      const tilt = a.mode === 'flip' ? 0.35 : a.alt > 2 ? Math.max(-0.25, Math.min(0.2, -a.va * 0.004)) : 0;
      if (tilt) c.rotate(tilt);
      drawShrimp(c, s, k, {
        leg: a.leg, pick: a.pick, ant: a.ant, swim: a.alt > 2 || a.mode === 'hop',
        berried: s.br > 0,
      }, env.pastel);
      c.restore();
      if (s.gl && Math.random() < 0.05) FS.sim.fx.push({ x: a.x + (Math.random() - 0.5) * a.w, y: a.y - Math.random() * a.h, txt: '·', t: 0.5, spark: true });
      if (s.id === session.shrimpSel) {
        c.strokeStyle = '#ff9ad5'; c.lineWidth = 2; c.setLineDash([4, 3]);
        c.strokeRect(a.x - a.w / 2 - 4, a.y - a.h - 6, a.w + 8, a.h + 9);
        c.setLineDash([]);
      }
    }
  }

  // ---- Gelege am Boden ----
  function eggColor(cl) {
    const ph = SH().pheno(cl.ma);
    return mix(hex(ph.main.col[1]), [255, 232, 150], 0.5);
  }
  function drawEggs(c, env) {
    ssim.eggRects = [];
    for (const cl of S.shrimpEggs || []) {
      const x = Math.round(cl.x * env.w), y = env.sandY - 3;
      const col = eggColor(cl);
      const soon = cl.t <= SC.hatchWarnS;
      const cnt = 8 + cl.n * 3;
      let s = (parseInt(String(cl.id).replace(/\D/g, ''), 10) || 7) * 9301;
      const rng = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      // kleines Mooskissen als Unterlage
      c.fillStyle = env.pastel ? '#8fc59c' : '#2f8a4c';
      c.fillRect(x - 15, y - 1, 30, 4);
      c.fillRect(x - 11, y - 3, 22, 3);
      for (let i = 0; i < cnt; i++) {
        const ang = rng() * Math.PI, rad = Math.sqrt(rng());
        let ex = x + Math.cos(ang) * rad * 12 * (rng() < 0.5 ? -1 : 1);
        let ey = y - 3 - Math.sin(ang) * rad * 8;
        if (soon) { ex += Math.sin(env.tsec * 18 + i) * 0.8; ey += Math.cos(env.tsec * 15 + i * 2) * 0.6; }
        c.fillStyle = css(mix(col, [90, 70, 30], 0.35));
        c.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, 4, 4);
        c.fillStyle = css(col);
        c.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, 3, 3);
        c.fillStyle = 'rgba(255,255,255,0.8)';
        c.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, 1, 1);
        if (soon && i % 2 === 0) { c.fillStyle = '#1a1620'; c.fillRect(Math.round(ex) + 1, Math.round(ey), 1, 1); } // Äuglein!
      }
      if (soon && Math.random() < 0.04) FS.sim.fx.push({ x, y: y - 22, txt: '!', t: 0.8 });
      ssim.eggRects.push({ id: cl.id, x: x - 20, y: y - 22, w: 40, h: 28 });
    }
  }

  // ---- Layer im Aquarium ----
  // Verstecke: Pflanzen, Boden-Deko und Becken-Deko (Trefferflächen des letzten Frames)
  function mainHides(env) {
    const out = [];
    for (const r of FS.sim.plantRects) if (r.y + r.h > env.sandY - 30) out.push(r.x + r.w / 2);
    for (const r of FS.sim.decoRects) out.push(r.x + r.w / 2);
    for (const r of FS.sim.tankDecoRects) if (r.tank === 0) out.push(r.x + r.w / 2);
    return out;
  }
  let mainItems = [];
  // 'shrimphide' (vor der Deko): bewegen + Versteckte HINTER Pflanzen und Deko malen
  function drawMainHidden(c, env) {
    ssim.mainAt = Date.now();
    ssim.mainW = env.w;
    c.imageSmoothingEnabled = false;
    if (FS.sim.pellets.some((p) => p.gone)) FS.sim.pellets = FS.sim.pellets.filter((p) => !p.gone);
    const pellets = FS.sim.pellets.filter((p) => !(p.tank > 0));
    mainItems = stepGroup({ ...env, x0: 0, base: 2, maxAlt: env.sandY * 0.45, hides: mainHides(env) }, 'main', pellets);
    paintGroup(c, env, mainItems, true);
  }
  // 'shrimp' (vor den Fischen): Gelege und alle, die gerade draußen sind
  function drawMain(c, env) {
    c.imageSmoothingEnabled = false;
    drawEggs(c, env);
    paintGroup(c, env, mainItems, false);
  }

  // ---- Zuchtbecken: ein umgebautes Spezialbecken in der Becken-Ansicht ----
  // Der Renderer ruft das für die Zelle des Zuchtbeckens auf (box = Zellgeometrie).
  // Was im Becken steht, hängt vom gekauften Zubehör ab (S.shrimpGear).
  const nBubbles = [];
  const gear = (id) => SH().hasGear(id);
  function drawNurseryCell(c, env, box) {
    const { tsec, pastel, dt } = env;
    const x0 = box.x0, y0 = box.y0, tw = box.w, th = box.h;
    const sandY = y0 + th - 22;
    const prevHides = ssim.nursery && ssim.nursery.hides;
    ssim.nursery = { x0, y0, w: tw, h: th, sandY, hides: prevHides || [] };
    ssim.eggRects = [];
    c.save();
    c.beginPath(); c.rect(x0, y0, tw, th); c.clip();
    // Wasser: klar und leicht türkis — Kinderstube
    const top = pastel ? [160, 214, 226] : [52, 150, 196], bot = pastel ? [104, 160, 196] : [20, 74, 128];
    const bands = 10;
    for (let b = 0; b < bands; b++) {
      const k = b / (bands - 1);
      c.fillStyle = css(mix(top, bot, k));
      c.fillRect(x0, y0 + Math.floor(th * b / bands), tw, Math.ceil(th / bands) + 1);
    }
    // Lichtstrahlen
    c.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 4; i++) {
      const lx = x0 + tw * (0.1 + i * 0.24) + Math.sin(tsec * 0.3 + i) * 12;
      c.beginPath(); c.moveTo(lx, y0); c.lineTo(lx + 24, y0); c.lineTo(lx + 70, sandY); c.lineTo(lx + 32, sandY); c.closePath(); c.fill();
    }
    // Sand
    const s1 = pastel ? '#f2e3b8' : '#e3c47c', s2 = pastel ? '#e3d0a0' : '#c9a85a', s3 = pastel ? '#d6c294' : '#b8964c';
    for (let sx = x0; sx < x0 + tw; sx += 6) {
      const yo = Math.round(Math.sin(sx * 0.017) * 3 + Math.sin(sx * 0.043 + 1) * 2);
      c.fillStyle = s1; c.fillRect(sx, sandY - 4 + yo, 6, y0 + th - (sandY - 4 + yo));
      c.fillStyle = s2; c.fillRect(sx, sandY - 4 + yo, 6, 2);
    }
    c.fillStyle = s3;
    for (let sx = x0; sx < x0 + tw - 8; sx += 11) { const j = (sx * 7919) % 11; c.fillRect(sx + (j % 4), sandY + 5 + (j % 3) * 4, 3, 3); }
    drawNurseryDeco(c, x0, y0, tw, th, sandY, tsec, pastel, 'back');
    const base = Math.max(1.5, Math.min(2.6, th / 160));
    const items = stepGroup({ ...env, x0, w: tw, sandY, base, maxAlt: th * 0.5, hides: ssim.nursery.hides || [] }, 'nursery', ssim.pellets);
    paintGroup(c, env, items, true);               // Versteckte: hinter Moos und Röhrchen
    drawNurseryDeco(c, x0, y0, tw, th, sandY, tsec, pastel, 'front');
    // Futter
    SS.updatePellets(dt, sandY);
    for (const p of ssim.pellets) {
      c.fillStyle = '#8a5a2b'; c.fillRect(p.x, p.y, 3, 3);
      c.fillStyle = '#b07a3e'; c.fillRect(p.x, p.y, 2, 2);
    }
    paintGroup(c, env, items, false);              // alle, die gerade draußen sind
    // Blasen aus dem Schwammfilter
    const nb = ssim.nursery;
    if (gear('sponge') && nb.bubbleX) {
      if (Math.random() < dt * 6) nBubbles.push({ x: nb.bubbleX - 2 + Math.random() * 4, y: nb.bubbleY, r: 1 + Math.random() * 1.5, vy: 36 + Math.random() * 24 });
    }
    for (const b of nBubbles) { b.y -= b.vy * dt; b.x += Math.sin(b.y / 11) * 0.4; }
    for (let i = nBubbles.length - 1; i >= 0; i--) if (nBubbles[i].y < y0 + 6 || nBubbles[i].x < x0 || nBubbles[i].x > x0 + tw) nBubbles.splice(i, 1);
    c.fillStyle = 'rgba(255,255,255,0.45)';
    for (const b of nBubbles) c.fillRect(Math.round(b.x), Math.round(b.y), Math.ceil(b.r * 2), Math.ceil(b.r * 2));
    // Oberfläche
    c.fillStyle = 'rgba(255,255,255,0.28)';
    for (let sx = x0; sx < x0 + tw - 8; sx += 8) c.fillRect(sx, y0 + 4 + Math.sin(tsec * 1.5 + sx * 0.05) * 1.5, 8, 2);
    // Hinweis, solange das Becken leer ist
    const n = SH().nurseryCount();
    if (!n) {
      c.textAlign = 'center';
      c.fillStyle = 'rgba(13,19,48,0.55)';
      c.fillRect(x0 + 8, y0 + th * 0.36 - 22, tw - 16, 52);
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.font = '17px VT323, monospace';
      c.fillText(PQ.i18n.t('nurseryEmpty1'), x0 + tw / 2, y0 + th * 0.36, tw - 24);
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.font = '15px VT323, monospace';
      c.fillText(PQ.i18n.t('nurseryEmpty2'), x0 + tw / 2, y0 + th * 0.36 + 20, tw - 24);
    }
    c.restore();
    // Glasrahmen + Kopfzeile (eigener Name, sonst "Zuchtbecken")
    c.strokeStyle = '#070b1e'; c.lineWidth = 4;
    c.strokeRect(x0 - 2, y0 - 2, tw + 4, th + 4);
    const nm = (S.tankNames && S.tankNames[box.tank]) || PQ.i18n.t('nursery');
    c.font = '17px VT323, monospace';
    c.textAlign = 'left';
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.fillText('🦐 ' + nm + ' · ' + n + '/' + SC.nurseryCap + ' ✎', x0 + 8, y0 + 20);
  }

  // Stängelpflanzen im Hintergrund, Schwammfilter, Javamoos, Seemandelbaumblatt,
  // Kiesel und ein Keramikröhrchen — alles mit der Beckenhöhe mitskaliert (u)
  function drawNurseryDeco(c, x0, y0, tw, th, sandY, tsec, pastel, part) {
    const u = Math.max(0.5, Math.min(1.7, th / 520));
    const R = (v) => Math.round(v);
    if (part === 'front') { drawNurseryFront(c, x0, tw, sandY, tsec, pastel, u, R); return; }
    ssim.nursery.bubbleX = 0;
    // Stängelpflanzen (dunkler, weiter hinten)
    const stem = pastel ? ['#7fae95', '#6b9a82', '#93c2a8'] : ['#1f6b45', '#175636', '#2a8556'];
    const plants = gear('stems') ? [[0.14, 0.52], [0.2, 0.38], [0.41, 0.6], [0.55, 0.44], [0.69, 0.56], [0.93, 0.5], [0.97, 0.34]] : [];
    plants.forEach(([px, ph], pi) => {
      const bx = x0 + tw * px, hgt = th * ph;
      for (let yy = 0; yy < hgt; yy += 4) {
        const k = yy / hgt;
        const sway = Math.sin(tsec * 0.8 + pi * 1.7 + yy * 0.02) * 6 * k;
        c.fillStyle = stem[1];
        c.fillRect(R(bx + sway), R(sandY - yy - 4), 2, 5);
        if (yy % 12 === 0) {
          const lw = R((10 + 3 * Math.sin(yy * 0.3 + pi)) * u * (1 - k * 0.35));
          c.fillStyle = stem[(yy / 12) % 2 ? 0 : 2];
          c.fillRect(R(bx + sway - lw), R(sandY - yy - 7), lw, 4);
          c.fillRect(R(bx + sway + 2), R(sandY - yy - 9), lw, 4);
        }
      }
    });
    // Schwammfilter links: Schaumstoffzylinder auf Fuß, Steigrohr bis knapp unter die Oberfläche
    const fw = R(40 * u), fh = R(110 * u), fx = x0 + R(30 * u);
    if (gear('sponge')) {
    c.fillStyle = pastel ? '#9aa8a0' : '#2d3530';
    c.fillRect(fx - 4, sandY - 8, fw + 8, 8);
    c.fillStyle = pastel ? '#b9c7b0' : '#4b5a46';
    c.fillRect(fx, sandY - fh, fw, fh - 6);
    c.fillStyle = pastel ? '#a3b39a' : '#3a4836';
    for (let yy = sandY - fh + 4; yy < sandY - 10; yy += 6) {
      for (let xx = fx + 2 + (((yy - sandY) / 6) & 1) * 3; xx < fx + fw - 3; xx += 6) c.fillRect(xx, yy, 3, 3);
    }
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.fillRect(fx + 3, sandY - fh, 4, fh - 6);
    const tubeX = fx + R(fw / 2) - 4, tubeTop = y0 + 30; // unter der Kopfzeile
    c.fillStyle = pastel ? '#d6e2e8' : '#9fb3c4';
    c.fillRect(tubeX, tubeTop, 8, sandY - fh - tubeTop + 2);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.fillRect(tubeX + 1, tubeTop, 2, sandY - fh - tubeTop + 2);
    ssim.nursery.bubbleX = tubeX + 4; ssim.nursery.bubbleY = tubeTop;
    }
    // Kiesel
    const peb = pastel ? ['#c9c3d6', '#b4aec4', '#d9d4e2'] : ['#8a8496', '#6f6a7c', '#a39db0'];
    for (let i = 0; i < 14; i++) {
      const px = x0 + tw * ((i * 0.137 + 0.05) % 1), pw = R((6 + (i * 7) % 7) * u);
      c.fillStyle = peb[i % 3];
      c.fillRect(R(px), sandY - R(pw * 0.5) + 2, pw, R(pw * 0.6));
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.fillRect(R(px) + 1, sandY - R(pw * 0.5) + 2, R(pw * 0.4), 1);
    }
  }
  // Vordergrund: Moos, Blatt und Röhrchen — dahinter verstecken sich die Jungen
  function drawNurseryFront(c, x0, tw, sandY, tsec, pastel, u, R) {
    const hides = [];
    // Javamoos-Polster
    const moss = pastel ? ['#8fc59c', '#76ad84', '#a9d8b4'] : ['#2f8a4c', '#1f6a37', '#4fb36a'];
    for (const [mx, mw0, mh0] of gear('moss') ? [[0.29, 110, 34], [0.6, 140, 44], [0.84, 96, 30]] : []) {
      const cx = x0 + tw * mx, mw = R(mw0 * u), mh = mh0 * u;
      hides.push(cx - mw * 0.2, cx + mw * 0.2);
      for (let i = 0; i < mw; i += 3) {
        const env = Math.sin(Math.PI * i / mw);
        const hh = 4 + (0.55 + 0.45 * Math.abs(Math.sin(i * 0.37 + mx * 10))) * mh * env;
        const sway = Math.sin(tsec * 0.9 + i * 0.2) * 1.4;
        c.fillStyle = moss[(i / 3) % 3 | 0];
        c.fillRect(R(cx - mw / 2 + i + sway), R(sandY - hh), 3, Math.ceil(hh));
        if (i % 6 === 0) { c.fillStyle = moss[2]; c.fillRect(R(cx - mw / 2 + i + sway - 2), R(sandY - hh - 2), 5, 2); }
        if (i % 9 === 3) { c.fillStyle = moss[1]; c.fillRect(R(cx - mw / 2 + i + sway + 2), R(sandY - hh * 0.6), 4, 2); }
      }
    }
    // Seemandelbaumblatt auf dem Sand
    if (gear('leaf')) {
    const lx = x0 + tw * 0.45, ly = sandY + 2, ll = R(44 * u), lh = 11 * u;
    c.fillStyle = pastel ? '#c9a27c' : '#8a5428';
    for (let i = -ll; i <= ll; i++) {
      const hw = R(lh * Math.sqrt(Math.max(0, 1 - (i / (ll + 1)) * (i / (ll + 1)))));
      c.fillRect(R(lx + i), ly - hw, 1, hw * 2);
    }
    c.fillStyle = pastel ? '#a8805c' : '#5e3618';
    c.fillRect(R(lx - ll), ly - 1, ll * 2 + 6, 2);
    for (let i = -ll + 10; i <= ll - 10; i += 12) { c.fillRect(R(lx + i), ly - R(lh * 0.6), 1, R(lh * 0.55)); c.fillRect(R(lx + i + 3), ly + 1, 1, R(lh * 0.55)); }
    }
    // Keramikröhrchen zum Verstecken
    ssim.nursery.hides = hides;
    if (!gear('tube')) return;
    const tx = x0 + tw * 0.73, tl = R(70 * u), tr = R(24 * u);
    hides.push(tx + tl / 2);
    c.fillStyle = pastel ? '#e7b9a2' : '#b86a4a';
    c.fillRect(tx, sandY - tr, tl, tr);
    c.fillStyle = pastel ? '#f3d2c2' : '#d68a68';
    c.fillRect(tx, sandY - tr, tl, R(5 * u));
    c.fillStyle = pastel ? '#c99780' : '#8e4c32';
    for (let i = 8; i < tl - 8; i += 10) c.fillRect(tx + i, sandY - tr + R(9 * u), 4, 2);
    c.fillStyle = '#2a1a14';
    c.fillRect(tx + tl - R(9 * u), sandY - tr + R(5 * u), R(9 * u), tr - R(5 * u));
    c.fillRect(tx, sandY - tr + R(5 * u), R(5 * u), tr - R(5 * u));
  }

  // Layer und Ansicht anmelden
  PQ.renderer.registerLayer('shrimphide', drawMainHidden, 'deco');
  PQ.renderer.registerLayer('shrimp', drawMain, 'fish');

  return { drawShrimp, stillCanvas, dataUrl, makeBody, drawNurseryCell };
})();
