// Pixelquarium — Seestern (Itemshop, 'starfish'): ein lebendiges Deko-Stück.
// Er liegt auf dem Sand, gleitet gemächlich auf seinen Saugfüßchen umher, sucht
// liegengebliebenes Futter, klettert ab und zu an die Frontscheibe (dann sieht
// man seine Unterseite mit den wuselnden Füßchen) und winkt, wenn man ihn anklickt.
//
// Gezeichnet wird jedes Bild neu in ein kleines Raster (R × R Punkte), das dann
// mit Faktor K pixelgenau vergrößert wird. Die Kanten werden hart geschnitten,
// damit er wie echte Pixelart aussieht. Auf dem Sand wird die Form flach
// gestaucht (Draufsicht von schräg vorn), an der Scheibe zeigt er sich ganz.
window.PQ = window.PQ || {};

PQ.starfish = (function () {
  const S = PQ.state.S, E = PQ.events;
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const owned = () => (S.items || []).indexOf('starfish') >= 0;

  // ---- Aussehen ----
  // Farben bewusst gedämpft, damit er zur übrigen Deko unter Wasser passt.
  const R = 52;            // Rastergröße
  const K = 2;             // Pixel je Rasterpunkt
  const ARMS = 5;
  const COL = {
    top:    { dark: '#561820', shade: '#93302c', base: '#bf4a36', mid: '#d0603d', light: '#e2915e', knob: '#ecc79a', disc: '#d6743f', eye: '#2a0c12', blush: '#cf6a86' },
    under:  { dark: '#6e3a30', shade: '#b38670', base: '#c9a084', mid: '#d6b69c', light: '#e2cdb8', groove: '#9c624e', feet: '#e4d6c6', mouth: '#5a2620' },
  };
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const softHex = (h) => { const c = hex(h).map((v) => Math.round(v + (255 - v) * 0.22)); return 'rgb(' + c.join(',') + ')'; };

  const buf = document.createElement('canvas');
  buf.width = R; buf.height = R;
  const bc = buf.getContext('2d', { willReadFrequently: true });

  // Mittellinie eines Arms: Punkte von der Scheibe bis zur Spitze.
  // curl biegt den Arm (wächst zur Spitze hin), lift hebt die Spitze (Winken).
  function armPath(k, st) {
    const a0 = st.rot + k * Math.PI * 2 / ARMS;
    const pts = [];
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const ang = a0 + st.curl[k] * s * s;
      const r = 3.6 + s * st.len[k];
      const lift = st.lift[k] * s * s;            // Spitze hebt sich: kürzer in der Projektion
      pts.push({ s, x: Math.cos(ang) * r * (1 - lift * 0.35), y: Math.sin(ang) * r * (1 - lift * 0.35) });
    }
    return pts;
  }
  const width = (s) => 7.6 * Math.pow(1 - s, 0.8) + 1.5;

  // Rendert den Seestern in den Puffer. sq = Stauchung in y (1 = frontal)
  function render(st, sq, under, pastel) {
    const P = under ? COL.under : COL.top;
    const col = (key) => (pastel ? softHex(P[key]) : P[key]);
    bc.clearRect(0, 0, R, R);
    const cx = R / 2, cy = R / 2;
    const arms = [];
    for (let k = 0; k < ARMS; k++) arms.push(armPath(k, st));
    const blob = (x, y, r, c) => {
      bc.fillStyle = c;
      bc.beginPath();
      bc.ellipse(cx + x, cy + y * sq, r, Math.max(0.6, r * sq), 0, 0, Math.PI * 2);
      bc.fill();
    };
    // 1) Umriss, 2) Schattenseite, 3) Grundfarbe (zum Licht oben links versetzt),
    // 4) Licht auf dem Armrücken — so wirken die Arme rund und plastisch
    for (const pts of arms) for (const p of pts) blob(p.x, p.y, width(p.s) / 2 + 1, col('dark'));
    blob(0, 0, 7.2, col('dark'));
    for (const pts of arms) for (const p of pts) blob(p.x, p.y, width(p.s) / 2, col('shade'));
    blob(0, 0, 6.2, col('shade'));
    for (const pts of arms) for (const p of pts) blob(p.x - 0.6, p.y - 0.6, width(p.s) / 2 * 0.8, col('base'));
    blob(-0.6, -0.6, 5.2, col('base'));
    for (const pts of arms) for (const p of pts) if (p.s < 0.9) blob(p.x - 0.7, p.y - 0.8, width(p.s) / 4, col('mid'));
    if (!under) blob(-0.4, -0.4, 3.6, col('disc'));
    // Kanten hart schneiden (keine Kantenglättung = echte Pixel)
    const img = bc.getImageData(0, 0, R, R), d = img.data;
    for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 110 ? 255 : 0;
    bc.putImageData(img, 0, 0);
    const dot = (x, y, c, w) => { bc.fillStyle = c; bc.fillRect(Math.round(cx + x), Math.round(cy + y * sq), w || 1, 1); };
    if (!under) {
      // Oberseite: Lichtkante, Noppen in Reihen, gelbe Mitte mit Muster
      for (const pts of arms) {
        for (const p of pts) if (p.s > 0.08 && p.s < 0.8 && Math.round(p.s * 16) % 3 === 0) dot(p.x - 1, p.y - 1, col('light'));
        for (const sI of [0.28, 0.5, 0.72]) {
          const p = pts[Math.round(sI * 16)];
          dot(p.x, p.y, col('knob'));
        }
        const tip = pts[pts.length - 1];
        dot(tip.x, tip.y, col('light'));
      }
      // Gesicht: Knopfaugen mit Glanzpunkt, rosa Bäckchen, kleines Lächeln — blinzelt ab und zu
      const blink = (st.t % 4.2) < 0.14;
      for (const ex of [-3, 2]) {
        if (blink) dot(ex, -1, col('eye'), 2);
        else { dot(ex, -2, col('eye'), 2); dot(ex, -1, col('eye'), 2); dot(ex, -2, '#ffffff'); }
      }
      dot(-5, 1, col('blush'), 2); dot(4, 1, col('blush'), 2);
      dot(-1, 1, col('eye')); dot(0, 2, col('eye')); dot(1, 1, col('eye'));
    } else {
      // Unterseite: Rinne in jedem Arm, beidseits wuselnde Saugfüßchen, Mund in der Mitte
      for (let k = 0; k < ARMS; k++) {
        const pts = arms[k];
        for (const p of pts) if (p.s > 0.1 && p.s < 0.92) dot(p.x, p.y, col('groove'));
        for (let i = 2; i < pts.length - 1; i += 2) {
          const p = pts[i], q = pts[i + 1];
          const nx = -(q.y - p.y), ny = q.x - p.x, nl = Math.hypot(nx, ny) || 1;
          const wig = Math.sin(st.t * 9 + i * 1.7 + k) * 0.6;
          const off = width(p.s) / 2 - 0.6 + wig * 0.4;
          dot(p.x + nx / nl * off, p.y + ny / nl * off, col('feet'));
          dot(p.x - nx / nl * off, p.y - ny / nl * off, col('feet'));
        }
      }
      dot(-1, -1, col('mouth'), 3); dot(-1, 0, col('mouth'), 3); dot(-1, 1, col('mouth'), 3);
      dot(0, 0, col('groove'));
    }
    return buf;
  }

  // ---- Zustand und Verhalten (nur zur Laufzeit) ----
  const st = {
    x: 0, y: 0, mode: 'rest', mt: 4, face: 1,
    rot: -Math.PI / 2, rotV: 0, t: 0,
    sq: 0.58,                 // 0.58 = flach auf dem Sand, 1 = an der Scheibe
    glassY: 0, under: false,
    curl: [0, 0, 0, 0, 0], len: [15, 15, 15, 15, 15], lift: [0, 0, 0, 0, 0],
    wave: 0, pel: null, init: false,
  };
  let hit = null;

  function nearestPellet(env) {
    let best = null, bd = 320;
    for (const p of PQ.fishsim.sim.pellets) {
      if (p.gone || p.tank > 0 || !(p.rest > 0)) continue;
      const d = Math.abs(p.x - st.x);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  function next(env) {
    const r = Math.random();
    if (r < 0.4) { st.mode = 'crawl'; st.mt = rand(10, 24); st.face = Math.random() < 0.5 ? -1 : 1; }
    else if (r < 0.62) { st.mode = 'toGlass'; st.mt = 2.4; st.glassY = rand(env.sandY * 0.35, env.sandY - 70); }
    else { st.mode = 'rest'; st.mt = rand(8, 20); }
  }
  function update(env) {
    const dt = env.dt;
    if (!st.init) { st.init = true; st.x = rand(0.2, 0.8) * env.w; st.y = env.sandY + 5; }
    st.t += dt;
    st.mt -= dt;
    const onSand = env.sandY + 5;
    const moving = st.mode === 'crawl' || st.mode === 'toPellet' || st.mode === 'up' || st.mode === 'down';
    // Arme: ruhig atmen; beim Gleiten läuft eine Welle reihum durch die Arme
    for (let k = 0; k < ARMS; k++) {
      const breathe = Math.sin(st.t * 0.7 + k * 1.3) * 0.18;
      const walk = moving ? Math.sin(st.t * 2.4 - k * 1.25) * 0.32 : 0;
      st.curl[k] += ((breathe + walk) - st.curl[k]) * Math.min(1, dt * 3);
      st.len[k] = 15 + Math.sin(st.t * 0.9 + k * 2.1) * 0.6 + (moving ? Math.sin(st.t * 2.4 - k * 1.25 + 1) * 0.8 : 0);
      st.lift[k] += (0 - st.lift[k]) * Math.min(1, dt * 2);
    }
    // Winken: ein Arm hebt sich und schwingt
    if (st.wave > 0) {
      st.wave -= dt;
      const k = 0;
      st.lift[k] = 0.9;
      st.curl[k] = Math.sin(st.t * 10) * 0.7;
      st.rotV += Math.sin(st.t * 6) * dt * 0.4;
    }
    st.rot += st.rotV * dt;
    st.rotV *= 1 - Math.min(1, dt * 0.8);
    const sp = 7;
    switch (st.mode) {
      case 'rest':
        if (Math.random() < dt * 0.25) { const p = nearestPellet(env); if (p) { st.pel = p; st.mode = 'toPellet'; st.mt = 60; } }
        if (st.mt <= 0) next(env);
        break;
      case 'crawl':
        st.x += st.face * sp * dt;
        st.rotV += st.face * dt * 0.02;
        if (Math.random() < dt * 0.3) { const p = nearestPellet(env); if (p) { st.pel = p; st.mode = 'toPellet'; st.mt = 60; } }
        if (st.mt <= 0) next(env);
        break;
      case 'toPellet': {
        const p = st.pel;
        if (!p || p.gone) { st.mode = 'rest'; st.mt = rand(3, 6); break; }
        const dx = p.x - st.x;
        if (Math.abs(dx) < 4) { st.mode = 'eat'; st.mt = 3.5; }
        else { st.face = dx > 0 ? 1 : -1; st.x += st.face * sp * 1.2 * dt; }
        if (st.mt <= 0) { st.mode = 'rest'; st.mt = 5; }
        break;
      }
      case 'eat':
        // Seesterne stülpen ihren Magen über das Futter — hier: Arme ziehen sich zusammen
        for (let k = 0; k < ARMS; k++) st.len[k] -= 1.2;
        if (st.mt <= 0) {
          if (st.pel && !st.pel.gone) {
            st.pel.gone = true;
            E.emit('fx', { x: st.x, y: st.y - 14, txt: '♥', t: 1, pink: true });
          }
          st.pel = null; st.mode = 'rest'; st.mt = rand(6, 12);
        }
        break;
      case 'toGlass': // an die Frontscheibe treten: aufrichten
        st.sq = Math.min(1, st.sq + dt * 0.25);
        st.y += (onSand - 12 - st.y) * Math.min(1, dt * 1.5);
        if (st.sq >= 1) { st.under = true; st.mode = 'up'; }
        break;
      case 'up':
        st.y -= sp * dt;
        st.rotV += Math.sin(st.t * 0.5) * dt * 0.03;
        if (st.y <= st.glassY) { st.mode = 'glass'; st.mt = rand(18, 40); }
        break;
      case 'glass':
        if (st.mt <= 0) st.mode = 'down';
        break;
      case 'down':
        st.y += sp * 1.2 * dt;
        if (st.y >= onSand - 12) { st.y = onSand - 12; st.mode = 'fromGlass'; }
        break;
      case 'fromGlass': // zurück auf den Sand: flachlegen
        st.under = st.sq > 0.75;
        st.sq = Math.max(0.58, st.sq - dt * 0.25);
        st.y += (onSand - st.y) * Math.min(1, dt * 1.5);
        if (st.sq <= 0.58) { st.under = false; st.mode = 'rest'; st.mt = rand(6, 14); }
        break;
    }
    if (st.mode !== 'up' && st.mode !== 'glass' && st.mode !== 'down' && st.mode !== 'toGlass' && st.mode !== 'fromGlass') st.y = onSand;
    const half = 30;
    if (st.x < half) { st.x = half; st.face = 1; }
    if (st.x > env.w - half) { st.x = env.w - half; st.face = -1; }
  }

  // An der Scheibe (Unterseite sichtbar) liegt er VOR den Fischen
  const onGlass = () => st.under;
  function paint(c, env) {
    const img = render(st, st.sq, st.under, env.pastel);
    c.imageSmoothingEnabled = false;
    const w = R * K;
    // weicher Schatten auf dem Sand
    if (!st.under) {
      c.fillStyle = 'rgba(40,30,10,0.18)';
      c.beginPath(); c.ellipse(st.x, env.sandY + 10, 30, 6, 0, 0, Math.PI * 2); c.fill();
    }
    c.drawImage(img, Math.round(st.x - w / 2), Math.round(st.y - w / 2), w, w);
    const hh = Math.max(30, 40 * st.sq);
    hit = { x: st.x - 40, y: st.y - hh, w: 80, h: hh * 2 };
  }
  function drawSand(c, env) {
    if (!owned()) { hit = null; return; }
    update(env);
    if (!onGlass()) paint(c, env);
  }
  function drawGlass(c, env) {
    if (owned() && onGlass()) paint(c, env);
  }
  // Klick: winken (und ein kleines Funkeln)
  function at(x, y) {
    return !!(hit && x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h);
  }
  function poke() {
    st.wave = 1.6;
    if (st.mode === 'rest' || st.mode === 'crawl') st.mt = Math.max(st.mt, 2);
    E.emit('fx', { x: st.x + 22, y: st.y - 26, txt: '✦', t: 1, spark: true });
    E.emit('fx', { x: st.x - 6, y: st.y - 30, txt: '♥', t: 1.2, pink: true });
    E.emit('sfx', 'rescue');
  }
  // Vorschaubild (Shop): frontal, ruhend
  function dataUrl(k) {
    const demo = { rot: -Math.PI / 2, t: 1, curl: [0.12, -0.1, 0.15, -0.12, 0.08], len: [15, 15, 15, 15, 15], lift: [0, 0, 0, 0, 0] };
    const img = render(demo, 1, false, S.palette === 'pastel');
    const cv = document.createElement('canvas');
    cv.width = R * k; cv.height = R * k;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(img, 0, 0, R * k, R * k);
    return cv.toDataURL();
  }

  E.on('anim-reset', () => { st.init = false; st.mode = 'rest'; st.sq = 0.58; st.under = false; });
  PQ.renderer.registerLayer('starfish', drawSand, 'fish');          // auf dem Sand: hinter den Fischen
  PQ.renderer.registerLayer('starfishglass', drawGlass, 'bubbles'); // an der Scheibe: vor den Fischen

  return { at, poke, dataUrl, owned, state: st };
})();
