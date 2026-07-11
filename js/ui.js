// Pixelquarium — DOM/UI: HUD, Toast, Modals, Shop, Reveal, Detail-Panel,
// Optionen. Der einzige Ort, der Elemente per getElementById anfasst.
// Die UI reagiert auf Events ('hud', 'toast', 'reveal', …) — Logik lebt in
// js/economy.js und js/state.js.
window.PQ = window.PQ || {};

PQ.ui = (function () {
  const C = PQ.config, E = PQ.events;
  const S = PQ.state.S, session = PQ.state.session;
  const eco = PQ.economy, FS = PQ.fishsim;
  const { t, fmt, fmtInc } = PQ.i18n;
  const D = () => window.PQ_DATA;
  const $ = (id) => document.getElementById(id);

  const dispName = (f) => eco.dispName(f);
  let toastTo = null;

  // ---------- HUD ----------
  function updateHUD() {
    $('coins').textContent = fmt(S.coins);
    $('fishcount').textContent = t('fishLabel') + ': ' + S.fish.length + '/' + eco.tankCap();
    $('btn-shop').textContent = t('shop');
    $('btn-feed').textContent = t('feed') + ' (' + fmt(eco.feedCost()) + ')';
    $('btn-settings').textContent = t('settings');
    $('btn-reset').textContent = session.confirmResetTop ? t('confirmShort') : t('resetShort');
    document.documentElement.lang = PQ.i18n.lang();
  }

  // ---------- Toast ----------
  function toast(msg) {
    clearTimeout(toastTo);
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    toastTo = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  // ---------- Modals ----------
  function openModal(id) { $(id).classList.remove('hidden'); }
  function closeModal(id) { $(id).classList.add('hidden'); }

  function badge(text, bg, extraClass) {
    const b = document.createElement('div');
    b.className = 'badge' + (extraClass ? ' ' + extraClass : '');
    if (bg) b.style.background = bg;
    b.textContent = text;
    return b;
  }

  // ---------- Shop (rendert aus PQ.config.PACKS) ----------
  function openShop() {
    $('shop-title').textContent = t('shopTitle');
    $('shop-close').textContent = t('close');
    const wrap = $('packs');
    wrap.innerHTML = '';
    for (const p of C.PACKS) {
      const card = document.createElement('div');
      card.className = 'pack';
      const prev = document.createElement('div');
      prev.className = 'pack-preview';
      prev.style.borderColor = p.color;
      p.prevRar.forEach((rid, i) => {
        const pool = D().SPECIES.filter((x) => x.rarity === rid);
        const img = document.createElement('img');
        img.src = D().spriteDataUrl(pool[(i * 7) % pool.length], false, 2);
        img.alt = '';
        prev.appendChild(img);
      });
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = t('pack' + p.id[0].toUpperCase() + p.id.slice(1));
      const desc = document.createElement('div');
      desc.className = 'desc';
      desc.textContent = t('desc' + p.id[0].toUpperCase() + p.id.slice(1));
      // Risiko-Hinweis: Chance auf mindestens einen Raubfisch im Pack
      const risk = document.createElement('div');
      risk.className = 'risk';
      risk.textContent = '⚠ ' + t('predRisk') + ': ' + Math.round(eco.packPredRisk(p) * 100) + '%';
      const btn = document.createElement('button');
      btn.className = 'btn yellow';
      btn.textContent = fmt(p.price);
      btn.onclick = () => eco.buyPack(p);
      card.append(prev, name, desc, risk, btn);
      wrap.appendChild(card);
    }
    renderItems();
    openModal('shop-modal');
    E.emit('sfx', 'blip');
  }

  // ---- Itemshop (rendert aus PQ.config.ITEMS) ----
  function renderItems() {
    $('items-title').textContent = t('itemsTitle');
    $('items-hint').textContent = t('itemsHint');
    const wrap = $('items');
    wrap.innerHTML = '';
    for (const it of C.ITEMS) {
      const idU = it.id[0].toUpperCase() + it.id.slice(1);
      const card = document.createElement('div');
      card.className = 'item';
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = t('item' + idU);
      const kind = document.createElement('div');
      kind.className = 'kind';
      kind.textContent = t(it.type === 'deco' ? 'deco' : 'upgrade');
      const desc = document.createElement('div');
      desc.className = 'desc';
      desc.textContent = t('itemDesc' + idU);
      const btn = document.createElement('button');
      btn.className = 'btn yellow';
      const placed = it.type === 'deco' ? !!(S.decoPos && S.decoPos[it.id]) : true;
      if (eco.hasItem(it.id) && placed) {
        btn.textContent = '✓ ' + t('owned');
        btn.disabled = true;
      } else if (eco.hasItem(it.id)) { // gekaufte, entfernte Deko wieder platzieren
        btn.textContent = t('place');
        btn.onclick = () => { eco.placeDeco(it.id); E.emit('sfx', 'blip'); renderItems(); };
      } else {
        btn.textContent = fmt(it.price);
        btn.onclick = () => { eco.buyItem(it.id); renderItems(); };
      }
      card.append(name, kind, desc, btn);
      wrap.appendChild(card);
    }
  }

  // ---------- Reveal (neue Fische) ----------
  function showReveal(newFish) {
    closeModal('shop-modal');
    $('reveal-title').textContent = t('revealTitle');
    $('reveal-close').textContent = t('ok');
    const wrap = $('reveal-cards');
    wrap.innerHTML = '';
    newFish.forEach((f, i) => {
      const sp = D().SPECIES_BY_ID[f.sp];
      const rar = D().RARITY_BY_ID[sp.rarity];
      const card = document.createElement('div');
      card.className = 'reveal-card';
      card.style.border = '4px solid ' + rar.color;
      card.style.animationDelay = (i * 0.35) + 's';
      const img = document.createElement('img');
      img.src = D().spriteDataUrl(sp, eco.shinyOn(f));
      img.alt = '';
      const name = document.createElement('div');
      name.className = 'name';
      // Art (und ob Shiny/Raubfisch) bleibt geheim, bis der Fisch ausgewachsen ist
      name.textContent = dispName(f);
      card.append(img, name, badge(rar[PQ.i18n.lang()] || rar.en, rar.color));
      wrap.appendChild(card);
    });
    openModal('reveal-modal');
  }

  // ---------- Fisch-Detail-Panel ----------
  function openSel(f) {
    session.selId = f.id;
    const sp = D().SPECIES_BY_ID[f.sp];
    const rar = D().RARITY_BY_ID[sp.rarity];
    const img = document.createElement('img');
    img.src = D().spriteDataUrl(sp, eco.shinyOn(f), 5, eco.dmgLevel(f));
    img.alt = '';
    $('sel-img').innerHTML = '';
    $('sel-img').appendChild(img);
    $('sel-name').value = dispName(f);
    const badges = $('sel-badges');
    badges.innerHTML = '';
    badges.appendChild(badge(rar[PQ.i18n.lang()] || rar.en, rar.color));
    // Raubfisch- und Shiny-Status werden erst sichtbar, wenn ausgewachsen
    if (sp.pred && f.g >= 1) badges.appendChild(badge(t('predator'), null, 'pred'));
    if (eco.shinyOn(f)) badges.appendChild(badge(t('shiny'), null, 'shiny'));
    $('l-growth').textContent = t('growth');
    $('l-income').textContent = t('income');
    updateSel();
    $('sel-panel').classList.remove('hidden');
  }
  function updateSel() {
    const f = S.fish.find((x) => x.id === session.selId);
    if (!f) { closeSel(); return; }
    $('sel-grow').textContent = f.g >= 1 ? t('adult') : Math.floor(f.g * 100) + '%';
    $('sel-growbar').style.width = Math.floor(f.g * 100) + '%';
    $('sel-inc').textContent = fmtInc(eco.fishInc(f));
    $('sel-sell').textContent = t('sellFor') + ' ' + fmt(eco.sellValue(f));
    // Sprite aktualisieren (Bissspuren / Shiny-Enthüllung)
    const imgEl = $('sel-img').querySelector('img');
    if (imgEl) imgEl.src = D().spriteDataUrl(D().SPECIES_BY_ID[f.sp], eco.shinyOn(f), 5, eco.dmgLevel(f));
    // Zustand nur zeigen, wenn der Fisch angebissen wurde
    const hp = f.hp === undefined ? 1 : f.hp;
    $('hp-row').classList.toggle('hidden', hp >= 1);
    $('l-hp').textContent = t('hp');
    $('sel-hp').textContent = Math.floor(hp * 100) + '%';
  }
  function closeSel() {
    session.selId = null;
    $('sel-panel').classList.add('hidden');
  }

  // ---------- Tank-Klicks & Deko-Drag ----------
  let decoDrag = null;       // { id, ox, oy, moved }
  let suppressClick = false; // Klick nach einem Drag ignorieren
  function canvasPt(e) {
    const rect = PQ.renderer.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function onDecoDown(e) {
    if (e.button !== 0) return;
    const p = canvasPt(e);
    const d = FS.decoAt(p.x, p.y);
    if (!d) return;
    const cv = PQ.renderer.canvas;
    const anchor = S.decoPos[d.id];
    decoDrag = { id: d.id, ox: anchor.x * cv.width - p.x, oy: anchor.y * cv.height - p.y, moved: false };
    e.preventDefault();
  }
  function onDecoMove(e) {
    if (!decoDrag) return;
    const cv = PQ.renderer.canvas;
    const p = canvasPt(e);
    decoDrag.moved = true;
    S.decoPos[decoDrag.id] = {
      x: Math.max(0.04, Math.min(0.96, (p.x + decoDrag.ox) / cv.width)),
      y: Math.max(0.25, Math.min(1, (p.y + decoDrag.oy) / cv.height)),
    };
  }
  function onDecoUp() {
    if (!decoDrag) return;
    if (decoDrag.moved) {
      PQ.state.save();
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
    }
    decoDrag = null;
  }
  function onTankContext(e) { // Rechtsklick auf Deko: aus dem Tank nehmen
    const p = canvasPt(e);
    const d = FS.decoAt(p.x, p.y);
    if (d) {
      e.preventDefault();
      eco.removeDeco(d.id);
    }
  }
  function onTankClick(e) {
    if (suppressClick) return;
    const p = canvasPt(e);
    const x = p.x, y = p.y;
    const hit = FS.fishAt(x, y);
    if (hit) {
      const f = S.fish.find((ff) => ff.id === hit.id);
      if (!f) return;
      eco.clickFish(f, hit);
      openSel(f);
      return;
    }
    const pr = FS.plantAt(x, y);
    if (pr) { // Pflanze segmentweise zurückschneiden — mehrere Klicks nötig
      E.emit('fx', { x, y: y - 8, txt: '✂', t: 1 });
      const cur = S.plants[pr.i] !== undefined ? S.plants[pr.i] : 0.4;
      S.plants[pr.i] = Math.max(C.ECON.plantTrimTo, cur - C.ECON.plantTrimStep);
      PQ.state.save();
      E.emit('sfx', 'blip');
      closeSel();
      return;
    }
    FS.spawnBubbles(x, y, 3);
    closeSel();
    E.emit('sfx', 'bubble');
  }

  // ---------- Optionen ----------
  function updateSettings() {
    $('settings-title').textContent = t('settings');
    $('set-lang').textContent = t('lang');
    $('set-palette').textContent = S.palette === 'bright' ? t('paletteB') : t('paletteP');
    $('set-sound').textContent = S.sound ? t('soundOn') : t('soundOff');
    $('set-export').textContent = t('export');
    $('set-import').textContent = t('import');
    $('set-reset').textContent = session.confirmReset ? t('confirm') : t('reset');
    $('set-close').textContent = t('close');
  }
  function refreshAll() { // nach Sprachwechsel / Import
    updateSettings();
    updateHUD();
    if (session.selId) {
      const f = S.fish.find((x) => x.id === session.selId);
      if (f) openSel(f); else closeSel();
    }
  }

  // Kompletter Neustart: Spielstand löschen + Gratis-Starterpack
  function doReset() {
    PQ.state.reset();
    closeSel();
    closeModal('settings-modal');
    updateSettings();
    eco.grantPack(C.PACKS[0], true);
  }

  // ---------- Verkabelung ----------
  function init() {
    // Events aus der Logik
    E.on('hud', () => { updateHUD(); if (session.selId) updateSel(); });
    E.on('toast', toast);
    E.on('reveal', showReveal);
    E.on('offline', (earned) => setTimeout(() => toast(t('offline') + fmt(earned)), 600));

    // Topbar
    $('btn-shop').onclick = openShop;
    $('btn-feed').onclick = () => eco.feedAll();
    $('btn-settings').onclick = () => { updateSettings(); openModal('settings-modal'); E.emit('sfx', 'blip'); };
    // Reset direkt in der Topbar (mit Doppelklick-Bestätigung)
    $('btn-reset').onclick = () => {
      if (!session.confirmResetTop) {
        session.confirmResetTop = true;
        updateHUD();
        E.emit('sfx', 'deny');
        setTimeout(() => { session.confirmResetTop = false; updateHUD(); }, 3000);
        return;
      }
      session.confirmResetTop = false;
      doReset();
    };

    // Tank
    PQ.renderer.canvas.addEventListener('click', onTankClick);
    PQ.renderer.canvas.addEventListener('mousedown', onDecoDown);
    window.addEventListener('mousemove', onDecoMove);
    window.addEventListener('mouseup', onDecoUp);
    PQ.renderer.canvas.addEventListener('contextmenu', onTankContext);

    // Detail-Panel
    $('sel-close').onclick = closeSel;
    $('sel-sell').onclick = () => { if (session.selId && eco.sellFish(session.selId)) closeSel(); };
    $('sel-name').addEventListener('input', (e) => {
      const f = S.fish.find((x) => x.id === session.selId);
      if (f) { f.nm = e.target.value; PQ.state.save(); }
    });

    // Modals
    $('shop-close').onclick = () => closeModal('shop-modal');
    $('reveal-close').onclick = () => { closeModal('reveal-modal'); E.emit('sfx', 'blip'); };
    $('shop-modal').addEventListener('click', (e) => { if (e.target === $('shop-modal')) closeModal('shop-modal'); });
    $('settings-modal').addEventListener('click', (e) => { if (e.target === $('settings-modal')) closeModal('settings-modal'); });

    // Optionen
    $('set-close').onclick = () => closeModal('settings-modal');
    $('set-lang').onclick = () => { S.lang = PQ.i18n.nextLang(); PQ.state.save(); refreshAll(); };
    $('set-palette').onclick = () => { S.palette = S.palette === 'bright' ? 'pastel' : 'bright'; PQ.state.save(); updateSettings(); };
    $('set-sound').onclick = () => { S.sound = !S.sound; PQ.state.save(); updateSettings(); };
    $('set-export').onclick = () => PQ.state.exportSave();
    $('set-import').onclick = () => $('import-file').click();
    $('import-file').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const rd = new FileReader();
      rd.onload = () => {
        closeSel();
        if (PQ.state.importJSON(rd.result)) { refreshAll(); toast(t('imported')); }
        else toast(t('badFile'));
      };
      rd.readAsText(file);
      e.target.value = '';
    });
    $('set-reset').onclick = () => {
      if (!session.confirmReset) {
        session.confirmReset = true;
        updateSettings();
        setTimeout(() => { session.confirmReset = false; updateSettings(); }, 3000);
        return;
      }
      session.confirmReset = false;
      doReset();
    };

    updateHUD();
  }

  return { init, toast, openSel, closeSel, updateHUD };
})();
