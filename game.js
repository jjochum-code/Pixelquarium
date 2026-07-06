// Pixelquarium — game logic (vanilla JS, no dependencies, works from file://)
(function () {
'use strict';
const D = window.PQ_DATA;
const $ = (id) => document.getElementById(id);

// ---------- i18n ----------
const T = {
  de: {
    shop: 'Pack-Shop', settings: 'Optionen', shopTitle: 'Fisch-Packs',
    feed: 'Füttern', close: 'Schließen', ok: 'Weiter', revealTitle: 'Neue Fische!',
    growth: 'Wachstum', income: 'Einkommen', sellFor: 'Verkaufen für',
    shiny: 'SHINY', export: 'Export', import: 'Import', reset: 'Spielstand löschen', confirm: 'Sicher? Nochmal klicken',
    lang: 'Sprache: Deutsch', paletteB: 'Farben: Bunt & Knallig', paletteP: 'Farben: Pastell & Soft',
    soundOn: 'Sound: An', soundOff: 'Sound: Aus',
    tankFull: 'Aquarium voll! Verkaufe Fische.', notEnough: 'Nicht genug Münzen!',
    offline: 'Willkommen zurück! Offline verdient: ', sold: 'Verkauft: +', fed: 'Fütterungszeit! 60s Wachstums-Boost',
    imported: 'Spielstand geladen!', badFile: 'Datei ungültig.', fishLabel: 'Fische',
    packBasic: 'Basis-Pack', packDeluxe: 'Deluxe-Pack', packPremium: 'Premium-Pack',
    descBasic: '3 Fische. Meist gewöhnlich, mit etwas Glück mehr.',
    descDeluxe: '3 Fische. Gute Chancen auf Selten & Episch.',
    descPremium: '3 Fische. Nur Selten oder besser. Beste Shiny-Chance!',
    adult: 'Ausgewachsen',
  },
  en: {
    shop: 'Pack Shop', settings: 'Options', shopTitle: 'Fish Packs',
    feed: 'Feed', close: 'Close', ok: 'Continue', revealTitle: 'New fish!',
    growth: 'Growth', income: 'Income', sellFor: 'Sell for',
    shiny: 'SHINY', export: 'Export', import: 'Import', reset: 'Delete save', confirm: 'Sure? Click again',
    lang: 'Language: English', paletteB: 'Colors: Bright & Bold', paletteP: 'Colors: Pastel & Soft',
    soundOn: 'Sound: On', soundOff: 'Sound: Off',
    tankFull: 'Tank is full! Sell some fish.', notEnough: 'Not enough coins!',
    offline: 'Welcome back! Earned offline: ', sold: 'Sold: +', fed: 'Feeding time! 60s growth boost',
    imported: 'Save loaded!', badFile: 'Invalid file.', fishLabel: 'Fish',
    packBasic: 'Basic Pack', packDeluxe: 'Deluxe Pack', packPremium: 'Premium Pack',
    descBasic: '3 fish. Mostly common, maybe lucky.',
    descDeluxe: '3 fish. Good odds for Rare & Epic.',
    descPremium: '3 fish. Rare or better only. Best shiny odds!',
    adult: 'Adult',
  },
};

const PACKS = [
  { id: 'basic',   price: 100,  color: '#5fd068', shinyC: 0.02, prevRar: ['common', 'uncommon', 'rare'],
    odds: { common: 0.62, uncommon: 0.25, rare: 0.09, epic: 0.03, legendary: 0.009, mythic: 0.001 } },
  { id: 'deluxe',  price: 900,  color: '#4aa8ff', shinyC: 0.04, prevRar: ['uncommon', 'rare', 'epic'],
    odds: { common: 0.28, uncommon: 0.34, rare: 0.24, epic: 0.10, legendary: 0.032, mythic: 0.008 } },
  { id: 'premium', price: 6000, color: '#c05aff', shinyC: 0.08, prevRar: ['rare', 'epic', 'legendary'],
    odds: { common: 0, uncommon: 0.22, rare: 0.35, epic: 0.26, legendary: 0.13, mythic: 0.04 } },
];

const TANK_CAP = 15;
const PLANT_DEFAULTS = [0.4, 0.35, 0.45, 0.3, 0.4];

// ---------- state ----------
let S = { coins: 250, fish: [], plants: PLANT_DEFAULTS.slice(), lang: 'de', palette: 'bright', sound: true, boostUntil: 0 };
let uid = 1, selId = null, confirmReset = false, toastTo = null, ac = null;
const sim = { anim: new Map(), bubbles: [], pellets: [], fx: [], rects: [], plantRects: [] };
const spriteCache = new Map();
const cv = $('cv');
const ctx = cv.getContext('2d');

// ---------- helpers ----------
const t = () => T[S.lang];
const fmt = (n) => Math.floor(n).toLocaleString(S.lang === 'de' ? 'de-DE' : 'en-US');
const fmtInc = (v) => (v < 10 ? v.toFixed(2).replace('.', S.lang === 'de' ? ',' : '.') : fmt(v)) + '/s';
const dispName = (f) => f.nm || (S.lang === 'de' ? D.SPECIES_BY_ID[f.sp].de : D.SPECIES_BY_ID[f.sp].en);
const fishInc = (f) => D.SPECIES_BY_ID[f.sp].inc * (0.15 + 0.85 * f.g) * (f.sh ? 8 : 1);
const sellValue = (f) => Math.round(D.SPECIES_BY_ID[f.sp].sell * (0.25 + 0.75 * f.g)) * (f.sh ? 10 : 1);
const totalInc = () => S.fish.reduce((s, f) => s + fishInc(f), 0);
const feedCost = () => Math.max(20, 15 * S.fish.length);

function sprite(spId, sh) {
  const key = spId + (sh ? '!' : '');
  if (!spriteCache.has(key)) spriteCache.set(key, D.makeSprite(D.SPECIES_BY_ID[spId], sh));
  return spriteCache.get(key);
}

// ---------- persistence ----------
function save() {
  localStorage.setItem('pixelquarium.save', JSON.stringify({
    v: 1, coins: S.coins, fish: S.fish, plants: S.plants, lang: S.lang, palette: S.palette,
    sound: S.sound, boostUntil: S.boostUntil, uid, last: Date.now(),
  }));
}
function load() {
  let sv = null;
  try { sv = JSON.parse(localStorage.getItem('pixelquarium.save')); } catch (e) {}
  if (sv && Array.isArray(sv.fish)) {
    uid = sv.uid || (sv.fish.length + 1);
    S = {
      coins: sv.coins || 0,
      fish: sv.fish.filter((f) => D.SPECIES_BY_ID[f.sp]),
      plants: Array.isArray(sv.plants) ? sv.plants.concat(PLANT_DEFAULTS.slice(sv.plants.length)) : PLANT_DEFAULTS.slice(),
      lang: sv.lang || 'de', palette: sv.palette || 'bright',
      sound: sv.sound !== false, boostUntil: sv.boostUntil || 0,
    };
    if (sv.last) {
      const dtP = Math.min((Date.now() - sv.last) / 1000, 48 * 3600);
      S.plants = S.plants.map((g) => Math.min(1, g + dtP / 21600));
      if (S.fish.length) {
        const dt = Math.min((Date.now() - sv.last) / 1000, 8 * 3600);
        S.fish.forEach((f) => { f.g = Math.min(1, f.g + dt / D.SPECIES_BY_ID[f.sp].grow); });
        const earned = Math.floor(totalInc() * dt * 0.3);
        if (earned > 0) { S.coins += earned; setTimeout(() => toast(t().offline + fmt(earned)), 600); }
      }
    }
  } else {
    grantPack(PACKS[0], true); // first run: free starter pack
  }
}

// ---------- sound (WebAudio, generated) ----------
function sfx(kind) {
  if (!S.sound) return;
  try {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime;
    const tone = (f0, f1, dur, vol, type) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'square'; o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
      g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + dur);
    };
    if (kind === 'blip') tone(500, 700, 0.08, 0.05);
    else if (kind === 'bubble') { tone(180, 520, 0.12, 0.05, 'sine'); tone(240, 660, 0.16, 0.03, 'sine'); }
    else if (kind === 'coin') { tone(880, 880, 0.07, 0.06); setTimeout(() => tone(1320, 1320, 0.12, 0.06), 70); }
    else if (kind === 'feed') { tone(300, 200, 0.1, 0.05); tone(420, 300, 0.14, 0.04); }
    else if (kind === 'deny') tone(200, 110, 0.18, 0.06, 'sawtooth');
    else if (kind === 'reveal') { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, f, 0.14, 0.05), i * 90)); }
  } catch (e) {}
}

// ---------- packs ----------
function rollRarity(odds) {
  let r = Math.random(), acc = 0;
  for (const k of Object.keys(odds)) { acc += odds[k]; if (r < acc) return k; }
  return 'common';
}
function grantPack(pack, free) {
  const newFish = [];
  for (let i = 0; i < 3; i++) {
    const rar = rollRarity(pack.odds);
    const pool = D.SPECIES.filter((s) => s.rarity === rar);
    const sp = pool[Math.floor(Math.random() * pool.length)];
    newFish.push({ id: 'f' + (uid++), sp: sp.id, sh: Math.random() < pack.shinyC, nm: '', g: 0, lb: 0 });
  }
  if (!free) S.coins -= pack.price;
  S.fish = S.fish.concat(newFish);
  closeModal('shop-modal');
  showReveal(newFish);
  save(); updateHUD();
  sfx('reveal');
}
function buyPack(pack) {
  if (S.fish.length + 3 > TANK_CAP) { toast(t().tankFull); sfx('deny'); return; }
  if (S.coins < pack.price) { toast(t().notEnough); sfx('deny'); return; }
  grantPack(pack, false);
}

// ---------- UI: HUD & static labels ----------
function updateHUD() {
  $('coins').textContent = fmt(S.coins);
  $('fishcount').textContent = t().fishLabel + ': ' + S.fish.length + '/' + TANK_CAP;
  $('btn-shop').textContent = t().shop;
  $('btn-feed').textContent = t().feed + ' (' + fmt(feedCost()) + ')';
  $('btn-settings').textContent = t().settings;
  document.documentElement.lang = S.lang;
}

// ---------- UI: toast ----------
function toast(msg) {
  clearTimeout(toastTo);
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  toastTo = setTimeout(() => el.classList.add('hidden'), 2800);
}

// ---------- UI: modals ----------
function openModal(id) { $(id).classList.remove('hidden'); }
function closeModal(id) { $(id).classList.add('hidden'); }

function openShop() {
  $('shop-title').textContent = t().shopTitle;
  $('shop-close').textContent = t().close;
  const wrap = $('packs');
  wrap.innerHTML = '';
  for (const p of PACKS) {
    const card = document.createElement('div');
    card.className = 'pack';
    const prev = document.createElement('div');
    prev.className = 'pack-preview';
    prev.style.borderColor = p.color;
    p.prevRar.forEach((rid, i) => {
      const pool = D.SPECIES.filter((x) => x.rarity === rid);
      const img = document.createElement('img');
      img.src = D.spriteDataUrl(pool[(i * 7) % pool.length], false, 2);
      img.alt = '';
      prev.appendChild(img);
    });
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = t()['pack' + p.id[0].toUpperCase() + p.id.slice(1)];
    const desc = document.createElement('div');
    desc.className = 'desc';
    desc.textContent = t()['desc' + p.id[0].toUpperCase() + p.id.slice(1)];
    const btn = document.createElement('button');
    btn.className = 'btn yellow';
    btn.textContent = fmt(p.price);
    btn.onclick = () => buyPack(p);
    card.append(prev, name, desc, btn);
    wrap.appendChild(card);
  }
  openModal('shop-modal');
  sfx('blip');
}

function showReveal(newFish) {
  $('reveal-title').textContent = t().revealTitle;
  $('reveal-close').textContent = t().ok;
  const wrap = $('reveal-cards');
  wrap.innerHTML = '';
  newFish.forEach((f, i) => {
    const sp = D.SPECIES_BY_ID[f.sp];
    const rar = D.RARITY_BY_ID[sp.rarity];
    const card = document.createElement('div');
    card.className = 'reveal-card';
    card.style.border = '4px solid ' + rar.color;
    card.style.animationDelay = (i * 0.35) + 's';
    const img = document.createElement('img');
    img.src = D.spriteDataUrl(sp, f.sh);
    img.alt = '';
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = S.lang === 'de' ? sp.de : sp.en;
    const badge = document.createElement('div');
    badge.className = 'badge';
    badge.style.background = rar.color;
    badge.textContent = rar[S.lang];
    card.append(img, name, badge);
    if (f.sh) {
      const shiny = document.createElement('div');
      shiny.className = 'badge shiny';
      shiny.textContent = t().shiny;
      card.appendChild(shiny);
    }
    wrap.appendChild(card);
  });
  openModal('reveal-modal');
}

// ---------- UI: fish detail panel ----------
function openSel(f) {
  selId = f.id;
  const sp = D.SPECIES_BY_ID[f.sp];
  const rar = D.RARITY_BY_ID[sp.rarity];
  const img = document.createElement('img');
  img.src = D.spriteDataUrl(sp, f.sh, 5);
  img.alt = '';
  $('sel-img').innerHTML = '';
  $('sel-img').appendChild(img);
  $('sel-name').value = dispName(f);
  const badges = $('sel-badges');
  badges.innerHTML = '';
  const b = document.createElement('div');
  b.className = 'badge';
  b.style.background = rar.color;
  b.textContent = rar[S.lang];
  badges.appendChild(b);
  if (f.sh) {
    const sb = document.createElement('div');
    sb.className = 'badge shiny';
    sb.textContent = t().shiny;
    badges.appendChild(sb);
  }
  $('l-growth').textContent = t().growth;
  $('l-income').textContent = t().income;
  updateSel();
  $('sel-panel').classList.remove('hidden');
}
function updateSel() {
  const f = S.fish.find((x) => x.id === selId);
  if (!f) { closeSel(); return; }
  $('sel-grow').textContent = f.g >= 1 ? t().adult : Math.floor(f.g * 100) + '%';
  $('sel-growbar').style.width = Math.floor(f.g * 100) + '%';
  $('sel-inc').textContent = fmtInc(fishInc(f));
  $('sel-sell').textContent = t().sellFor + ' ' + fmt(sellValue(f));
}
function closeSel() { selId = null; $('sel-panel').classList.add('hidden'); }

// ---------- interactions ----------
function feedAll() {
  if (!S.fish.length) return;
  const cost = feedCost();
  if (S.coins < cost) { toast(t().notEnough); sfx('deny'); return; }
  for (let i = 0; i < 14; i++) {
    sim.pellets.push({ x: 40 + Math.random() * (cv.width - 80), y: -10 - Math.random() * 60, vy: 22 + Math.random() * 18 });
  }
  S.coins -= cost;
  S.boostUntil = Date.now() + 60000;
  save(); updateHUD();
  toast(t().fed);
  sfx('feed');
}
function sellFish(id) {
  const f = S.fish.find((x) => x.id === id);
  if (!f) return;
  const v = sellValue(f);
  sim.anim.delete(id);
  S.coins += v;
  S.fish = S.fish.filter((x) => x.id !== id);
  closeSel();
  save(); updateHUD();
  toast(t().sold + fmt(v));
  sfx('coin');
}
cv.addEventListener('click', (e) => {
  const rect = cv.getBoundingClientRect();
  const x = e.clientX - rect.left, y = e.clientY - rect.top;
  let hit = null;
  for (const r of sim.rects) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) hit = r;
  }
  if (hit) {
    const f = S.fish.find((ff) => ff.id === hit.id);
    if (!f) return;
    const now = Date.now();
    if (now - (f.lb || 0) > 30000) {
      const bonus = Math.max(1, Math.round(fishInc(f) * 10));
      sim.fx.push({ x: hit.x + hit.w / 2, y: hit.y, txt: '+' + fmt(bonus), t: 1 });
      S.coins += bonus;
      f.lb = now;
      save(); updateHUD();
      sfx('coin');
    } else {
      sfx('blip');
    }
    openSel(f);
    return;
  }
  // trim plant? (visual only)
  const pr = sim.plantRects.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  if (pr) {
    sim.fx.push({ x, y: y - 8, txt: '✂', t: 1 });
    S.plants[pr.i] = 0.15;
    save();
    sfx('blip');
    closeSel();
    return;
  }
  for (let i = 0; i < 3; i++) sim.bubbles.push({ x: x + (Math.random() - 0.5) * 14, y, r: 1.5 + Math.random() * 2.5, vy: 28 + Math.random() * 20 });
  closeSel();
  sfx('bubble');
});

// ---------- settings ----------
function updateSettings() {
  $('settings-title').textContent = t().settings;
  $('set-lang').textContent = t().lang;
  $('set-palette').textContent = S.palette === 'bright' ? t().paletteB : t().paletteP;
  $('set-sound').textContent = S.sound ? t().soundOn : t().soundOff;
  $('set-export').textContent = t().export;
  $('set-import').textContent = t().import;
  $('set-reset').textContent = confirmReset ? t().confirm : t().reset;
  $('set-close').textContent = t().close;
}
$('set-lang').onclick = () => { S.lang = S.lang === 'de' ? 'en' : 'de'; save(); updateSettings(); updateHUD(); if (selId) { const f = S.fish.find((x) => x.id === selId); if (f) openSel(f); } };
$('set-palette').onclick = () => { S.palette = S.palette === 'bright' ? 'pastel' : 'bright'; save(); updateSettings(); };
$('set-sound').onclick = () => { S.sound = !S.sound; save(); updateSettings(); };
$('set-export').onclick = () => {
  save();
  const blob = new Blob([localStorage.getItem('pixelquarium.save')], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'pixelquarium-save.json'; a.click();
  URL.revokeObjectURL(a.href);
};
$('set-import').onclick = () => $('import-file').click();
$('import-file').addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const sv = JSON.parse(rd.result);
      if (!Array.isArray(sv.fish)) throw new Error('bad');
      localStorage.setItem('pixelquarium.save', rd.result);
      sim.anim.clear();
      closeSel();
      load();
      updateHUD(); updateSettings();
      toast(t().imported);
    } catch (err) { toast(t().badFile); }
  };
  rd.readAsText(file);
  e.target.value = '';
});
$('set-reset').onclick = () => {
  if (!confirmReset) {
    confirmReset = true;
    updateSettings();
    setTimeout(() => { confirmReset = false; updateSettings(); }, 3000);
    return;
  }
  localStorage.removeItem('pixelquarium.save');
  sim.anim.clear();
  uid = 1;
  confirmReset = false;
  closeSel();
  S = { coins: 250, fish: [], plants: PLANT_DEFAULTS.slice(), lang: S.lang, palette: S.palette, sound: S.sound, boostUntil: 0 };
  closeModal('settings-modal');
  grantPack(PACKS[0], true);
};

// ---------- wire remaining buttons ----------
$('btn-shop').onclick = openShop;
$('btn-feed').onclick = feedAll;
$('btn-settings').onclick = () => { updateSettings(); openModal('settings-modal'); sfx('blip'); };
$('shop-close').onclick = () => closeModal('shop-modal');
$('reveal-close').onclick = () => { closeModal('reveal-modal'); sfx('blip'); };
$('set-close').onclick = () => closeModal('settings-modal');
$('sel-close').onclick = closeSel;
$('sel-sell').onclick = () => { if (selId) sellFish(selId); };
$('sel-name').addEventListener('input', (e) => {
  const f = S.fish.find((x) => x.id === selId);
  if (f) { f.nm = e.target.value; save(); }
});
$('shop-modal').addEventListener('click', (e) => { if (e.target === $('shop-modal')) closeModal('shop-modal'); });
$('settings-modal').addEventListener('click', (e) => { if (e.target === $('settings-modal')) closeModal('settings-modal'); });

// ---------- simulation step (0.5s) ----------
setInterval(() => {
  const dt = 0.5;
  const boost = Date.now() < S.boostUntil ? 3 : 1;
  S.coins += totalInc() * dt;
  S.plants = S.plants.map((g) => Math.min(1, g + dt / 21600));
  for (const f of S.fish) {
    if (f.g >= 1) continue;
    f.g = Math.min(1, f.g + (dt / D.SPECIES_BY_ID[f.sp].grow) * boost);
  }
  updateHUD();
  if (selId) updateSel();
}, 500);
setInterval(save, 5000);

// ---------- canvas rendering ----------
function resize() {
  const p = cv.parentElement;
  cv.width = p.clientWidth;
  cv.height = p.clientHeight;
}
window.addEventListener('resize', resize);

function ensureAnim(f, w, h) {
  if (!sim.anim.has(f.id)) {
    // individual personality per fish: preferred depth, tempo, wobble
    sim.anim.set(f.id, {
      x: 60 + Math.random() * Math.max(60, w - 120), y: 60 + Math.random() * Math.max(60, h - 160),
      vx: (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 20), vy: 0,
      ph: Math.random() * 6.28, tw: 0,
      depth: 0.15 + Math.random() * 0.7,          // preferred depth band (0=top, 1=bottom)
      tempo: 0.6 + Math.random() * 0.9,           // individual speed multiplier
      wobble: 0.6 + Math.random() * 1.6,          // vertical sway strength
      wfreq: 0.7 + Math.random() * 1.4,           // sway frequency
      ty: null, tt: 0,                            // vertical excursion target + timer
    });
  }
  return sim.anim.get(f.id);
}

let lastT = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  if (cv.width !== cv.parentElement.clientWidth) resize();
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const w = cv.width, h = cv.height;
  if (w < 10 || h < 10) return;
  const pastel = S.palette === 'pastel';
  const tsec = now / 1000;

  // water bands (chunky pixel gradient)
  const top = pastel ? [143, 196, 232] : [47, 127, 224];
  const bot = pastel ? [91, 134, 201] : [16, 55, 140];
  const bands = 14;
  for (let i = 0; i < bands; i++) {
    const k = i / (bands - 1);
    ctx.fillStyle = 'rgb(' + Math.round(top[0] + (bot[0] - top[0]) * k) + ',' + Math.round(top[1] + (bot[1] - top[1]) * k) + ',' + Math.round(top[2] + (bot[2] - top[2]) * k) + ')';
    ctx.fillRect(0, Math.floor(h * i / bands), w, Math.ceil(h / bands) + 1);
  }
  // sand
  const sandY = h - 34;
  ctx.fillStyle = pastel ? '#f2e3b8' : '#e8c97a';
  ctx.fillRect(0, sandY, w, 34);
  ctx.fillStyle = pastel ? '#e3d0a0' : '#d4b25e';
  for (let x = 0; x < w; x += 12) ctx.fillRect(x + (Math.floor(x / 12) % 2) * 6, sandY + 6 + (Math.floor(x / 24) % 3) * 8, 6, 4);
  // rocks
  ctx.fillStyle = pastel ? '#b8bfd0' : '#7a86a3';
  ctx.fillRect(w * 0.72, sandY - 14, 34, 14);
  ctx.fillRect(w * 0.72 + 6, sandY - 20, 22, 8);
  // plants (swaying pixel stalks; growth is purely cosmetic — click to trim)
  const plantC = pastel ? '#8fd4a8' : '#2fae5d';
  const plantD = pastel ? '#6fb98d' : '#1f8a45';
  sim.plantRects = [];
  [0.12, 0.2, 0.55, 0.88].forEach((fx, pi) => {
    const px = Math.floor(w * fx);
    const g0 = S.plants[pi] !== undefined ? S.plants[pi] : 0.4;
    const segs = Math.max(2, Math.round(2 + g0 * (9 + (pi % 3) * 3)));
    sim.plantRects.push({ i: pi, x: px - 12, y: sandY - 12 - segs * 10, w: 32, h: segs * 10 + 12 });
    for (let sgi = 0; sgi < segs; sgi++) {
      const sway = Math.sin(tsec * 1.4 + pi * 2 + sgi * 0.5) * (sgi * 1.6);
      ctx.fillStyle = sgi % 2 ? plantC : plantD;
      ctx.fillRect(px + sway, sandY - 10 - sgi * 10, 8, 11);
      if (sgi > 1 && sgi % 2 === 0) {
        ctx.fillStyle = plantC;
        ctx.fillRect(px + sway - 7, sandY - 8 - sgi * 10, 7, 6);
        ctx.fillRect(px + sway + 8, sandY - 12 - sgi * 10, 7, 6);
      }
    }
  });

  // broad-leaf plant (darker green, wide arching leaves) — plant #5, cosmetic like the others
  {
    const px5 = Math.floor(w * 0.38);
    const g5 = S.plants[4] !== undefined ? S.plants[4] : 0.4;
    const hseg = Math.max(2, Math.round(2 + g5 * 5));
    const bC = pastel ? '#79b48e' : '#1f7a3d';
    const bD = pastel ? '#5f9a77' : '#14572a';
    const spread = hseg * 6 + 14;
    sim.plantRects.push({ i: 4, x: px5 - spread, y: sandY - 18 - hseg * 9, w: spread * 2, h: hseg * 9 + 18 });
    for (let k = 0; k < 5; k++) {
      const dir = (k - 2) / 2;
      const sway = Math.sin(tsec * 1.1 + k * 1.7) * 3;
      for (let s2 = 0; s2 < hseg; s2++) {
        const lx = px5 + dir * s2 * 6 + sway * (s2 / hseg);
        const ly = sandY - 8 - s2 * 9;
        const wd = s2 === hseg - 1 ? 8 : 13; // rounded tip
        ctx.fillStyle = s2 % 2 ? bC : bD;
        ctx.fillRect(Math.round(lx - wd / 2), ly, wd, 10);
      }
    }
  }

  // pellets
  for (const p of sim.pellets) {
    if (p.y < sandY - 5) { p.y += p.vy * dt; p.x += Math.sin(p.y / 9) * 0.4; }
    else { p.y = sandY - 5; p.rest = (p.rest || 0) + dt; }
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(p.x, p.y, 5, 5);
    ctx.fillStyle = '#b07a3e'; ctx.fillRect(p.x, p.y, 3, 2);
  }
  sim.pellets = sim.pellets.filter((p) => (p.rest || 0) < 25);

  // fish
  if (pastel) ctx.filter = 'saturate(0.75) brightness(1.05)';
  ctx.imageSmoothingEnabled = false;
  const rects = [];
  for (const f of S.fish) {
    const sp = D.SPECIES_BY_ID[f.sp];
    const a = ensureAnim(f, w, h);
    // wander / chase nearest pellet
    a.tw -= dt;
    let pel = null, pd = Infinity;
    for (const p of sim.pellets) {
      const dd = (p.x - a.x) * (p.x - a.x) + (p.y - a.y) * (p.y - a.y);
      if (dd < pd) { pd = dd; pel = p; }
    }
    if (pel) {
      a.vx += Math.sign(pel.x + 2 - a.x) * 120 * dt;
      a.vy += Math.sign(pel.y + 2 - a.y) * 90 * dt;
      a.vy = Math.max(-40, Math.min(40, a.vy));
    } else {
      // vertical wandering: pick a target depth, drift there, sometimes take excursions
      a.tt -= dt;
      if (a.ty === null || a.tt <= 0) {
        a.tt = 3 + Math.random() * 6;
        const base = 30 + a.depth * (sandY - 80);
        a.ty = Math.random() < 0.3
          ? 30 + Math.random() * (sandY - 80)          // occasional full-tank excursion
          : base + (Math.random() - 0.5) * h * 0.3;    // drift around own depth band
        a.ty = Math.max(30, Math.min(sandY - 30, a.ty));
      }
      a.vy += Math.sign(a.ty - a.y) * 24 * dt;
      a.vy = Math.max(-26, Math.min(26, a.vy));
      if (Math.abs(a.ty - a.y) < 8) a.vy *= (1 - 3 * dt);
      if (a.tw <= 0) { a.tw = 1.5 + Math.random() * 4; a.vx += (Math.random() - 0.5) * 34; }
      // gentle separation: push away from nearby fish so they don't clump
      for (const o of sim.rects) {
        if (o.id === f.id) continue;
        const ox = o.x + o.w / 2 - a.x, oy = o.y + o.h / 2 - a.y;
        const dist2 = ox * ox + oy * oy;
        if (dist2 < 3600 && dist2 > 1) {
          const push = 42 / Math.sqrt(dist2);
          a.vx -= ox * push * dt;
          a.vy -= oy * push * dt;
        }
      }
    }
    a.vx = Math.max(-70, Math.min(70, a.vx));
    a.x += a.vx * a.tempo * dt;
    a.y += a.vy * a.tempo * dt;
    a.y += Math.sin(tsec * a.wfreq + a.ph) * 7 * a.wobble * dt;
    // eat: mouth reaches pellet -> pellet disappears, munch fx
    if (pel && Math.sqrt(pd) < 10 + 8 * sp.size) {
      sim.pellets = sim.pellets.filter((p) => p !== pel);
      sim.fx.push({ x: a.x, y: a.y - 14, txt: '♥', t: 0.8 });
      for (let bi = 0; bi < 2; bi++) sim.bubbles.push({ x: a.x + (Math.random() - 0.5) * 10, y: a.y, r: 1 + Math.random() * 1.5, vy: 30 + Math.random() * 20 });
      sfx('bubble');
      if (f.g < 1) f.g = Math.min(1, f.g + 0.01);
    }
    const scale = 4.6 * sp.size * (0.55 + 0.45 * f.g);
    const fw = D.SPR_W * scale, fh = D.SPR_H * scale;
    if (a.x < fw / 2 + 6) { a.x = fw / 2 + 6; a.vx = Math.abs(a.vx); }
    if (a.x > w - fw / 2 - 6) { a.x = w - fw / 2 - 6; a.vx = -Math.abs(a.vx); }
    a.y = Math.max(fh / 2 + 8, Math.min(sandY - fh / 2 - 4, a.y));
    const img = sprite(f.sp, f.sh);
    ctx.save();
    ctx.translate(a.x, a.y);
    if (a.vx < 0) ctx.scale(-1, 1);
    ctx.drawImage(img, -fw / 2, -fh / 2, fw, fh);
    ctx.restore();
    if (f.id === selId) {
      ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.strokeRect(a.x - fw / 2 - 4, a.y - fh / 2 - 4, fw + 8, fh + 8);
      ctx.setLineDash([]);
    }
    if (f.sh && Math.random() < 0.06) sim.fx.push({ x: a.x + (Math.random() - 0.5) * fw, y: a.y + (Math.random() - 0.5) * fh, txt: '·', t: 0.5, spark: true });
    rects.push({ id: f.id, x: a.x - fw / 2, y: a.y - fh / 2, w: fw, h: fh });
  }
  ctx.filter = 'none';
  sim.rects = rects;

  // ambient bubbles
  if (Math.random() < 0.008) sim.bubbles.push({ x: Math.random() * w, y: sandY, r: 1.5 + Math.random() * 3, vy: 34 + Math.random() * 30 });
  for (const b of sim.bubbles) {
    b.y -= b.vy * dt; b.x += Math.sin(b.y / 14) * 0.5;
    ctx.fillStyle = 'rgba(255,255,255,' + Math.max(0.08, Math.min(0.4, (b.y / h) * 0.5)) + ')';
    ctx.fillRect(Math.round(b.x), Math.round(b.y), Math.ceil(b.r * 2), Math.ceil(b.r * 2));
  }
  sim.bubbles = sim.bubbles.filter((b) => b.y > -10);

  // floating fx
  ctx.font = '20px VT323, monospace'; ctx.textAlign = 'center';
  for (const fx of sim.fx) {
    fx.t -= dt; fx.y -= 26 * dt;
    ctx.fillStyle = fx.spark ? 'rgba(255,255,255,' + Math.max(0, fx.t * 2) + ')' : 'rgba(255,217,74,' + Math.max(0, fx.t) + ')';
    ctx.fillText(fx.txt, fx.x, fx.y);
  }
  sim.fx = sim.fx.filter((fx) => fx.t > 0);
}

// ---------- boot ----------
resize();
load();
updateHUD();
window.addEventListener('beforeunload', save);
requestAnimationFrame(tick);
})();
