// Pixelquarium — Seesterne: lebendige Deko aus dem Überraschungspaket.
// Jeder Kauf öffnet ein Paket mit einem zufälligen Seestern (Form × Farbe ×
// Muster → Seltenheit). Seesterne liegen im Aquarium (höchstens
// STARFISH.maxOut gleichzeitig) oder im Lager; beides jederzeit umschaltbar,
// verkaufen geht überall. Gespeichert in S.stars = [{ id, f, c, p, nm, out }].
//
// Im Aquarium gleiten sie gemächlich über den Sand, futtern liegengebliebene
// Pellets, klettern ab und zu an die Frontscheibe (dann sieht man die
// Unterseite mit den wuselnden Füßchen) und winken, wenn man sie anklickt.
//
// Gezeichnet wird jedes Bild neu in ein kleines Raster (R × R Punkte), das dann
// mit Faktor K pixelgenau vergrößert wird. Kanten werden hart geschnitten,
// damit es wie echte Pixelart aussieht. Auf dem Sand wird die Form flach
// gestaucht (Draufsicht von schräg vorn), an der Scheibe zeigt er sich ganz.
window.PQ = window.PQ || {};

PQ.starfish = (function () {
  const S = PQ.state.S, E = PQ.events, C = PQ.config, SF = C.STARFISH;
  const t = (k) => PQ.i18n.t(k);
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const list = () => (S.stars = S.stars || []);
  const find = (id) => list().find((x) => x.id === id);
  const outList = () => list().filter((x) => x.out);
  const owned = () => outList().length > 0;

  // ---- Katalog: Form, Farbe, Muster → Seltenheit und Wert ----
  const formOf = (s) => SF.forms.find((x) => x.id === s.f) || SF.forms[0];
  const colorOf = (s) => SF.colors.find((x) => x.id === s.c) || SF.colors[0];
  const patOf = (s) => SF.patterns.find((x) => x.id === s.p) || SF.patterns[0];
  function rarity(s) {
    const pts = formOf(s).pts + colorOf(s).pts + patOf(s).pts;
    let r = SF.tiers[0][1];
    for (const [min, id] of SF.tiers) if (pts >= min) r = id;
    return r;
  }
  const sellValue = (s) => Math.round(SF.sell[rarity(s)] * C.ECON.sellScale);
  const formName = (s) => t('starForm_' + formOf(s).id);
  const colorName = (s) => t('starColor_' + colorOf(s).id);
  const patName = (s) => t('starPat_' + patOf(s).id);
  const nameOf = (s) => s.nm || formName(s);
  function pick(arr) {
    let r = Math.random() * arr.reduce((a, x) => a + x.w, 0);
    for (const x of arr) { r -= x.w; if (r <= 0) return x; }
    return arr[0];
  }

  // ---- Farben: aus einer Grundfarbe die ganze Palette ableiten ----
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); return toHex(A.map((v, i) => v + (B[i] - v) * k)); };
  const lum = (h) => { const c = hex(h); return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; };
  const palCache = {};
  function palette(colorId, pastel) {
    const key = colorId + (pastel ? 'p' : '');
    if (palCache[key]) return palCache[key];
    const cd = SF.colors.find((x) => x.id === colorId) || SF.colors[0];
    const b = cd.base, u = mix(b, '#efd9c2', 0.62);
    const P = {
      top: {
        dark: mix(b, '#1a0810', 0.62), shade: mix(b, '#000000', 0.22), base: b, mid: mix(b, '#ffffff', 0.12),
        light: mix(b, '#ffe8c8', 0.4), knob: cd.knob || mix(b, '#fff4dc', 0.62), disc: mix(b, '#ffb070', 0.22),
        // Musterfarbe: auf dunklen Grundfarben hell, auf hellen dunkel — Hauptsache Kontrast
        accent: cd.accent || (lum(b) < 115 ? mix(b, '#fff0d8', 0.55) : mix(b, '#2a1020', 0.55)), tip: mix(b, '#fff4e0', 0.62),
        eye: '#2a0c12', blush: mix(b, '#ff7fa8', 0.5), glint: '#fff6c8',
      },
      under: {
        dark: mix(u, '#2a1414', 0.5), shade: mix(u, '#000000', 0.15), base: u, mid: mix(u, '#ffffff', 0.2),
        groove: mix(u, '#5a2620', 0.35), feet: mix(u, '#ffffff', 0.5), mouth: '#5a2620',
      },
    };
    if (pastel) for (const side of ['top', 'under']) for (const k in P[side]) P[side][k] = mix(P[side][k], '#ffffff', 0.22);
    return (palCache[key] = P);
  }

  // ---- Zeichnen ----
  const R = 52;            // Rastergröße
  const K = 2;             // Pixel je Rasterpunkt
  const buf = document.createElement('canvas');
  buf.width = R; buf.height = R;
  const bc = buf.getContext('2d', { willReadFrequently: true });

  // Mittellinie eines Arms: Punkte von der Scheibe bis zur Spitze.
  // curl biegt den Arm (wächst zur Spitze hin), lift hebt die Spitze (Winken).
  function armPath(k, n, st, fm) {
    const a0 = st.rot + k * Math.PI * 2 / n;
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const s = i / 16;
      const ang = a0 + st.curl[k] * s * s;
      const r = fm.disc * 0.5 + s * st.len[k];
      const lift = st.lift[k] * s * s;
      pts.push({ s, x: Math.cos(ang) * r * (1 - lift * 0.35), y: Math.sin(ang) * r * (1 - lift * 0.35) });
    }
    return pts;
  }

  // Rendert einen Seestern in den Puffer. sq = Stauchung in y (1 = frontal)
  function render(star, st, sq, under, pastel) {
    const fm = formOf(star), pat = patOf(star).id, n = fm.arms;
    const P = palette(star.c, pastel)[under ? 'under' : 'top'];
    const width = (s) => fm.fw * Math.pow(1 - s, fm.ex) + 1.5;
    bc.clearRect(0, 0, R, R);
    const cx = R / 2, cy = R / 2;
    const arms = [];
    for (let k = 0; k < n; k++) arms.push(armPath(k, n, st, fm));
    const blob = (x, y, r, c) => {
      bc.fillStyle = c;
      bc.beginPath();
      bc.ellipse(cx + x, cy + y * sq, r, Math.max(0.6, r * sq), 0, 0, Math.PI * 2);
      bc.fill();
    };
    // 1) Umriss, 2) Schattenseite, 3) Grundfarbe (zum Licht oben links versetzt),
    // 4) Muster, 5) Licht auf dem Armrücken — so wirken die Arme rund und plastisch
    for (const pts of arms) for (const p of pts) blob(p.x, p.y, width(p.s) / 2 + 1, P.dark);
    blob(0, 0, fm.disc + 1, P.dark);
    for (const pts of arms) for (const p of pts) blob(p.x, p.y, width(p.s) / 2, P.shade);
    blob(0, 0, fm.disc, P.shade);
    for (const pts of arms) for (const p of pts) blob(p.x - 0.6, p.y - 0.6, width(p.s) / 2 * 0.8, P.base);
    blob(-0.6, -0.6, fm.disc - 1, P.base);
    for (const pts of arms) for (const p of pts) if (p.s < 0.9) blob(p.x - 0.7, p.y - 0.8, width(p.s) / 4, P.mid);
    if (!under) { // Muster über dem Glanzlicht, aber innerhalb der Silhouette
      if (pat === 'bands') for (const pts of arms) for (const p of pts) if (p.s > 0.14 && Math.floor(p.s * 6.5) % 2 === 1) blob(p.x - 0.3, p.y - 0.3, width(p.s) / 2 * 0.9, P.accent);
      if (pat === 'tips') for (const pts of arms) for (const p of pts) if (p.s > 0.58) blob(p.x - 0.3, p.y - 0.3, width(p.s) / 2 * 0.9, P.tip);
    }
    if (!under) blob(-0.4, -0.4, fm.disc * 0.5, P.disc);
    const img = bc.getImageData(0, 0, R, R), d = img.data;
    for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 110 ? 255 : 0;
    bc.putImageData(img, 0, 0);
    const dot = (x, y, c, w) => { bc.fillStyle = c; bc.fillRect(Math.round(cx + x), Math.round(cy + y * sq), w || 1, 1); };
    if (!under) {
      // Oberseite: Lichtkante, Noppen in Reihen (bzw. Tupfen), Gesicht
      arms.forEach((pts, k) => {
        for (const p of pts) if (p.s > 0.08 && p.s < 0.8 && Math.round(p.s * 16) % 3 === 0) dot(p.x - 1, p.y - 1, P.light);
        const knobs = pat === 'spots' ? [0.2, 0.36, 0.52, 0.68, 0.84] : [0.28, 0.5, 0.72];
        knobs.forEach((sI, j) => {
          const p = pts[Math.round(sI * 16)];
          const side = pat === 'spots' ? ((j + k) % 2 ? 1 : -1) * width(p.s) * 0.18 : 0;
          if (pat === 'spots') { const w2 = p.s < 0.6 ? 2 : 1; for (let yy = 0; yy < w2; yy++) dot(p.x + side, p.y + side + yy / sq, P.accent, w2); }
          else dot(p.x, p.y, P.knob);
        });
        const tip = pts[pts.length - 1];
        dot(tip.x, tip.y, pat === 'tips' ? P.knob : P.light);
      });
      if (pat === 'spots') { dot(-5, -4, P.accent, 2); dot(4, -4, P.accent, 2); dot(-1, 4, P.accent, 2); }
      // Glitzern (goldene Seesterne)
      if (colorOf(star).shiny) {
        arms.forEach((pts, k) => {
          const i = 3 + Math.floor((st.t * 3 + k * 2.3) % 12);
          if (Math.sin(st.t * 5 + k * 1.7) > 0.2) dot(pts[i].x - 1, pts[i].y - 1, P.glint);
        });
      }
      // Gesicht: Knopfaugen mit Glanzpunkt, Bäckchen, kleines Lächeln — blinzelt ab und zu
      const blink = ((st.t + st.blinkOff) % 4.2) < 0.14;
      for (const ex of [-3, 2]) {
        if (blink) dot(ex, -1, P.eye, 2);
        else { dot(ex, -2, P.eye, 2); dot(ex, -1, P.eye, 2); dot(ex, -2, '#ffffff'); }
      }
      dot(-5, 1, P.blush, 2); dot(4, 1, P.blush, 2);
      dot(-1, 1, P.eye); dot(0, 2, P.eye); dot(1, 1, P.eye);
    } else {
      // Unterseite: Rinne in jedem Arm, beidseits wuselnde Saugfüßchen, Mund in der Mitte
      arms.forEach((pts, k) => {
        for (const p of pts) if (p.s > 0.1 && p.s < 0.92) dot(p.x, p.y, P.groove);
        for (let i = 2; i < pts.length - 1; i += 2) {
          const p = pts[i], q = pts[i + 1];
          const nx = -(q.y - p.y), ny = q.x - p.x, nl = Math.hypot(nx, ny) || 1;
          const wig = Math.sin(st.t * 5 + i * 1.7 + k) * 0.6;
          const off = width(p.s) / 2 - 0.6 + wig * 0.4;
          dot(p.x + nx / nl * off, p.y + ny / nl * off, P.feet);
          dot(p.x - nx / nl * off, p.y - ny / nl * off, P.feet);
        }
      });
      dot(-1, -1, P.mouth, 3); dot(-1, 0, P.mouth, 3); dot(-1, 1, P.mouth, 3);
      dot(0, 0, P.groove);
    }
    return buf;
  }

  // ---- Laufzeit-Zustand je Seestern (nicht gespeichert) ----
  const rt = {};
  function newRt(star, env) {
    const fm = formOf(star), n = fm.arms;
    return {
      x: rand(0.15, 0.85) * env.w, y: env.sandY + 5, mode: 'rest', mt: rand(3, 10), face: 1,
      rot: -Math.PI / 2 + rand(-0.3, 0.3), rotV: 0, t: rand(0, 10), blinkOff: rand(0, 4),
      sq: 0.58, glassY: 0, under: false,
      curl: new Array(n).fill(0), len: new Array(n).fill(fm.len), lift: new Array(n).fill(0),
      wave: 0, pel: null, hit: null,
    };
  }
  function nearestPellet(st) {
    let best = null, bd = 260;
    for (const p of PQ.fishsim.sim.pellets) {
      if (p.gone || p.tank > 0 || !(p.rest > 0)) continue;
      const d = Math.abs(p.x - st.x);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  function next(st, env) {
    const r = Math.random();
    if (r < 0.4) { st.mode = 'crawl'; st.mt = rand(16, 34); st.face = Math.random() < 0.5 ? -1 : 1; }
    else if (r < 0.58) { st.mode = 'toGlass'; st.mt = 0; st.glassY = rand(env.sandY * 0.35, env.sandY - 70); }
    else { st.mode = 'rest'; st.mt = rand(14, 32); }
  }
  function update(star, st, env) {
    const dt = env.dt, fm = formOf(star), n = fm.arms;
    st.t += dt;
    st.mt -= dt;
    const onSand = env.sandY + 5;
    const sp = SF.speed;
    const moving = st.mode === 'crawl' || st.mode === 'toPellet' || st.mode === 'up' || st.mode === 'down';
    // Arme: ruhig atmen; beim Gleiten läuft eine langsame Welle reihum durch die Arme
    for (let k = 0; k < n; k++) {
      const ph = k * 6.28 / n;
      const breathe = Math.sin(st.t * 0.45 + ph * 1.3) * 0.16;
      const walk = moving ? Math.sin(st.t * 1.2 - ph) * 0.26 : 0;
      st.curl[k] += ((breathe + walk) - st.curl[k]) * Math.min(1, dt * 2);
      st.len[k] = fm.len + Math.sin(st.t * 0.55 + ph * 2.1) * 0.5 + (moving ? Math.sin(st.t * 1.2 - ph + 1) * 0.6 : 0);
      st.lift[k] += (0 - st.lift[k]) * Math.min(1, dt * 2);
    }
    // Winken: ein Arm hebt sich und schwingt
    if (st.wave > 0) {
      st.wave -= dt;
      st.lift[0] = 0.9;
      st.curl[0] = Math.sin(st.t * 8) * 0.7;
      st.rotV += Math.sin(st.t * 5) * dt * 0.3;
    }
    st.rot += st.rotV * dt;
    st.rotV *= 1 - Math.min(1, dt * 0.8);
    switch (st.mode) {
      case 'rest':
        if (Math.random() < dt * 0.12) { const p = nearestPellet(st); if (p) { st.pel = p; st.mode = 'toPellet'; st.mt = 120; } }
        if (st.mt <= 0) next(st, env);
        break;
      case 'crawl':
        st.x += st.face * sp * dt;
        st.rotV += st.face * dt * 0.01;
        if (Math.random() < dt * 0.15) { const p = nearestPellet(st); if (p) { st.pel = p; st.mode = 'toPellet'; st.mt = 120; } }
        if (st.mt <= 0) next(st, env);
        break;
      case 'toPellet': {
        const p = st.pel;
        if (!p || p.gone) { st.mode = 'rest'; st.mt = rand(4, 8); break; }
        const dx = p.x - st.x;
        if (Math.abs(dx) < 4) { st.mode = 'eat'; st.mt = 5; }
        else { st.face = dx > 0 ? 1 : -1; st.x += st.face * sp * 1.15 * dt; }
        if (st.mt <= 0) { st.mode = 'rest'; st.mt = 8; }
        break;
      }
      case 'eat':
        // Seesterne stülpen ihren Magen über das Futter — hier: Arme ziehen sich zusammen
        for (let k = 0; k < n; k++) st.len[k] -= 1.2;
        if (st.mt <= 0) {
          if (st.pel && !st.pel.gone) {
            st.pel.gone = true;
            E.emit('fx', { x: st.x, y: st.y - 14, txt: '♥', t: 1, pink: true });
          }
          st.pel = null; st.mode = 'rest'; st.mt = rand(10, 20);
        }
        break;
      case 'toGlass': // an die Frontscheibe treten: aufrichten
        st.sq = Math.min(1, st.sq + dt * 0.12);
        st.y += (onSand - 12 - st.y) * Math.min(1, dt);
        if (st.sq >= 1) { st.under = true; st.mode = 'up'; }
        break;
      case 'up':
        st.y -= sp * dt;
        st.rotV += Math.sin(st.t * 0.3) * dt * 0.02;
        if (st.y <= st.glassY) { st.mode = 'glass'; st.mt = rand(30, 70); }
        break;
      case 'glass':
        if (st.mt <= 0) st.mode = 'down';
        break;
      case 'down':
        st.y += sp * 1.1 * dt;
        if (st.y >= onSand - 12) { st.y = onSand - 12; st.mode = 'fromGlass'; }
        break;
      case 'fromGlass': // zurück auf den Sand: flachlegen
        st.under = st.sq > 0.75;
        st.sq = Math.max(0.58, st.sq - dt * 0.12);
        st.y += (onSand - st.y) * Math.min(1, dt);
        if (st.sq <= 0.58) { st.under = false; st.mode = 'rest'; st.mt = rand(10, 20); }
        break;
    }
    if (st.mode !== 'up' && st.mode !== 'glass' && st.mode !== 'down' && st.mode !== 'toGlass' && st.mode !== 'fromGlass') st.y = onSand;
    const half = 30;
    if (st.x < half) { st.x = half; st.face = 1; }
    if (st.x > env.w - half) { st.x = env.w - half; st.face = -1; }
  }

  function paint(star, st, c, env) {
    const img = render(star, st, st.sq, st.under, env.pastel);
    c.imageSmoothingEnabled = false;
    const w = R * K;
    if (!st.under) { // weicher Schatten auf dem Sand
      c.fillStyle = 'rgba(40,30,10,0.18)';
      c.beginPath(); c.ellipse(st.x, env.sandY + 10, 30, 6, 0, 0, Math.PI * 2); c.fill();
    }
    c.drawImage(img, Math.round(st.x - w / 2), Math.round(st.y - w / 2), w, w);
    const hh = Math.max(30, 40 * st.sq);
    st.hit = { x: st.x - 40, y: st.y - hh, w: 80, h: hh * 2 };
  }
  // Auf dem Sand: hinter den Fischen. An der Scheibe (Unterseite sichtbar): davor.
  function drawSand(c, env) {
    const live = outList();
    for (const id in rt) if (!live.some((s) => s.id === id)) delete rt[id];
    for (const star of live) {
      const st = rt[star.id] || (rt[star.id] = newRt(star, env));
      update(star, st, env);
      if (!st.under) paint(star, st, c, env);
    }
  }
  function drawGlass(c, env) {
    for (const star of outList()) { const st = rt[star.id]; if (st && st.under) paint(star, st, c, env); }
  }

  // ---- Klick: liefert den angeklickten Seestern (an der Scheibe zuerst) ----
  function at(x, y) {
    const live = outList().slice().sort((a, b) => (rt[b.id] && rt[b.id].under ? 1 : 0) - (rt[a.id] && rt[a.id].under ? 1 : 0));
    for (const s of live) {
      const h = rt[s.id] && rt[s.id].hit;
      if (h && x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return s;
    }
    return null;
  }
  function poke(id) {
    const st = rt[id];
    if (!st) return;
    st.wave = 1.8;
    if (st.mode === 'rest' || st.mode === 'crawl') st.mt = Math.max(st.mt, 3);
    E.emit('fx', { x: st.x + 22, y: st.y - 26, txt: '✦', t: 1, spark: true });
    E.emit('fx', { x: st.x - 6, y: st.y - 30, txt: '♥', t: 1.2, pink: true });
    E.emit('sfx', 'rescue');
  }

  // ---- Fischdex: Form, Farbe und Muster werden einzeln entdeckt ----
  function noteDex(z) {
    if (!S.dex) S.dex = {};
    S.dex['star:f:' + z.f] = true; S.dex['star:c:' + z.c] = true; S.dex['star:p:' + z.p] = true;
  }
  // kind: 'f' | 'c' | 'p'. Gilt auch für Seesterne aus älteren Spielständen.
  function dexKnown(kind, id) {
    if (S.dex && S.dex['star:' + kind + ':' + id]) return true;
    if (list().some((z) => z[kind] === id)) { noteDex(list().find((z) => z[kind] === id)); return true; }
    return false;
  }
  const dexTotal = () => SF.forms.length + SF.colors.length + SF.patterns.length;
  const dexCount = () => SF.forms.filter((x) => dexKnown('f', x.id)).length + SF.colors.filter((x) => dexKnown('c', x.id)).length + SF.patterns.filter((x) => dexKnown('p', x.id)).length;

  // ---- Besitz: kaufen, einsetzen, einlagern, verkaufen ----
  function roll() {
    let id;
    do id = 'z' + PQ.state.nextId().slice(1); while (find(id)); // IDs nie doppelt vergeben
    return { id, f: pick(SF.forms).id, c: pick(SF.colors).id, p: pick(SF.patterns).id, nm: '', out: false };
  }
  // Kauf: Münzen ab, der Seestern liegt sofort sicher im Lager — das Paket zeigt ihn dann
  function buyBox() {
    if (S.coins < SF.boxPrice) { E.emit('toast', t('notEnough')); E.emit('sfx', 'deny'); return null; }
    S.coins -= SF.boxPrice;
    const s = roll();
    list().push(s);
    noteDex(s);
    PQ.state.save();
    E.emit('hud');
    E.emit('sfx', 'coin');
    E.emit('star-gift', s);
    return s;
  }
  const canPutOut = () => outList().length < SF.maxOut;
  function putOut(id) {
    const s = find(id);
    if (!s || s.out) return false;
    if (!canPutOut()) { E.emit('toast', t('starTankFull')(SF.maxOut)); E.emit('sfx', 'deny'); return false; }
    s.out = true;
    // Was ins Aquarium kommt, kann Garnelen-Eier oder Schnecken einschleppen
    E.emit('item-bought', { id: 'starfish', tank: 0 });
    PQ.state.save();
    E.emit('hud');
    E.emit('sfx', 'blip');
    return true;
  }
  function store(id) {
    const s = find(id);
    if (!s || !s.out) return false;
    s.out = false;
    delete rt[id];
    PQ.state.save();
    E.emit('toast', '⭐ ' + nameOf(s) + t('starStoredToast'));
    E.emit('hud');
    E.emit('sfx', 'blip');
    return true;
  }
  function sell(id) {
    const s = find(id);
    if (!s) return false;
    const v = sellValue(s);
    S.stars = list().filter((x) => x.id !== id);
    delete rt[id];
    S.coins += v;
    PQ.state.save();
    E.emit('toast', t('sold') + PQ.i18n.fmt(v));
    E.emit('hud');
    E.emit('sfx', 'coin');
    return true;
  }

  // ---- Bilder für die UI (Shop, Panel, Lager, Paket) ----
  function dataUrl(star, k, under) {
    const fm = formOf(star), n = fm.arms;
    const demo = {
      rot: -Math.PI / 2, t: 1, blinkOff: 0,
      curl: Array.from({ length: n }, (_, i) => [0.12, -0.1, 0.15, -0.12, 0.08][i % 5]),
      len: new Array(n).fill(fm.len), lift: new Array(n).fill(0),
    };
    const img = render(star, demo, 1, !!under, S.palette === 'pastel');
    const cv = document.createElement('canvas');
    cv.width = R * k; cv.height = R * k;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(img, 0, 0, R * k, R * k);
    return cv.toDataURL();
  }
  // Geschenkpaket in Pixelart. part: 'box' = nur Karton, 'lid' = nur Deckel mit Schleife
  function giftUrl(k, part) {
    const W = 40, H = 34;
    const cv = document.createElement('canvas');
    cv.width = W * k; cv.height = H * k;
    const c = cv.getContext('2d');
    const px = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x * k, y * k, w * k, h * k); };
    const O = '#2a1640', B = '#7a4fb0', BS = '#5e3a8c', BL = '#9a70d0', G = '#f2c94c', GS = '#c99a2a', GL = '#fff0a8', DOT = '#e9c8ff';
    if (part !== 'lid') { // Karton mit Tupfen und Band
      px(4, 15, 32, 19, O);
      px(5, 15, 30, 18, B);
      px(5, 15, 2, 18, BL);
      px(30, 15, 5, 18, BS);
      for (const [x, y] of [[9, 19], [12, 27], [26, 21], [28, 29], [8, 30], [24, 26], [10, 23]]) px(x, y, 1, 1, DOT);
      px(17, 15, 6, 18, G); px(21, 15, 2, 18, GS); px(17, 15, 1, 18, GL);
    }
    if (part !== 'box') { // Deckel mit Schleife
      px(2, 9, 36, 7, O);
      px(3, 9, 34, 6, B);
      px(3, 9, 34, 1, BL);
      px(3, 13, 34, 2, BS);
      px(16, 9, 8, 6, G); px(22, 9, 2, 6, GS); px(16, 9, 1, 6, GL);
      px(9, 2, 9, 7, O); px(22, 2, 9, 7, O);
      px(10, 3, 7, 5, G); px(23, 3, 7, 5, G);
      px(12, 4, 4, 3, GS); px(24, 4, 4, 3, GS);
      px(10, 3, 2, 1, GL); px(23, 3, 2, 1, GL);
      px(17, 3, 6, 7, O); px(18, 4, 4, 5, G); px(18, 4, 1, 2, GL);
      px(14, 9, 3, 3, GS); px(23, 9, 3, 3, GS);
    }
    return cv.toDataURL();
  }

  E.on('anim-reset', () => { for (const id in rt) delete rt[id]; });
  PQ.renderer.registerLayer('starfish', drawSand, 'fish');
  PQ.renderer.registerLayer('starfishglass', drawGlass, 'bubbles');

  return {
    list, find, outList, owned, rarity, sellValue, nameOf, formName, colorName, patName,
    at, poke, buyBox, canPutOut, putOut, store, sell, dataUrl, giftUrl, dexKnown, dexCount, dexTotal,
    runtime: rt, // Laufzeit-Zustand je Seestern (für Tests/Screenshots)
  };
})();
