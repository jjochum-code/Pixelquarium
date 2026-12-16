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
  // Laune als Text + Farbe (0..1) und Kurzgrund
  const moodLabel = (v) => v >= 0.9 ? t('moodVeryHappy') : v >= 0.7 ? t('moodHappy')
    : v >= 0.45 ? t('moodOk') : v >= 0.25 ? t('moodSad') : t('moodVerySad');
  const moodColor = (v) => v >= 0.7 ? '#5fd068' : v >= 0.45 ? '#ffd23f' : '#ff6b6b';
  const moodReason = (r) => r ? ({ hungry: t('moodHungry'), overfed: t('moodOverfed'), overgrown: t('moodOvergrown'), hurt: t('moodHurt') })[r] : '';
  const moodHint = (r) => r ? ({ hungry: t('moodHintHungry'), overfed: t('moodHintOverfed'), overgrown: t('moodHintOvergrown'), hurt: t('moodHintHurt') })[r] : '';
  function moodText(f) {
    const m = eco.moodOf(f);
    const rs = moodReason(m.reason);
    return { txt: moodLabel(m.v) + ' (' + Math.round(m.v * 100) + ' %)' + (rs ? ' — ' + rs : ''), col: moodColor(m.v), hint: moodHint(m.reason) };
  }
  // Beckenname: eigener Name (S.tankNames) oder "Becken N" / Haupttank
  const tankName = (tk) => tk === 0 ? t('mainTank') : ((S.tankNames && S.tankNames[tk]) || (tk === S.nurseryTank ? t('nursery') : t('becken') + ' ' + tk));
  let toastTo = null;

  // ---------- HUD ----------
  function updateHUD() {
    $('coins').textContent = fmt(S.coins);
    $('fishcount').textContent = t('fishLabel') + ': ' + eco.mainCount() + '/' + eco.tankCap();
    $('btn-shop').textContent = t('shop');
    $('btn-fishlist').textContent = t('myFish');
    $('btn-dex').textContent = t('fishdex');
    $('btn-feed').textContent = t('feed') + ' (' + fmt(eco.feedCost()) + ')';
    const mv = eco.avgMood();
    const ms = $('moodstat');
    ms.textContent = t('mood') + ': ' + moodLabel(mv);
    ms.style.color = moodColor(mv);
    ms.classList.toggle('hidden', !S.fish.length);
    $('btn-settings').textContent = t('settings');
    // Aquarium-Tab blinkt, solange Garnelenbabys dort in Gefahr sind
    const SH = PQ.shrimp;
    const danger = SH.list().some((x) => SH.vulnerable(x));
    $('tab-main').textContent = t('tabMain') + (danger ? ' 🦐!' : '');
    $('tab-main').classList.toggle('alert', danger);
    $('tab-main').title = danger ? t('tabShrimpTip') : '';
    $('tab-pred').textContent = t('tabPred');
    $('tab-main').classList.toggle('active', !session.view || session.view === 'main');
    $('tab-pred').classList.toggle('active', session.view === 'pred');
    document.documentElement.lang = PQ.i18n.lang();
  }

  // ---------- Toast ----------
  let pendingToast = null; // während das Reveal-Fenster offen ist, wartet ein Hinweis
  function toast(msg) {
    if (!$('reveal-modal').classList.contains('hidden')) { pendingToast = msg; return; }
    clearTimeout(toastTo);
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    toastTo = setTimeout(() => el.classList.add('hidden'), Math.max(2800, String(msg).length * 55)); // lange Hinweise länger zeigen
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

  // ---------- Shop ----------
  // Ein Fenster mit Reitern: Packs, Aquarium-Deko, Becken-Deko, Technik und
  // Garnelen. Jede Karte hat dasselbe Raster (Bild · Name · Art · Text · Knopf);
  // der Knopf zeigt klar, was geht: kaufen, zu teuer (mit Fehlbetrag),
  // gekauft, platzieren oder gesperrt (mit Grund).
  const SHOP_TABS = [
    { id: 'packs', icon: '🎴' },
    { id: 'deco', icon: '🪸' },
    { id: 'tank', icon: '🌿' },
    { id: 'tech', icon: '⚙️' },
    { id: 'shrimp', icon: '🦐' },
  ];
  const ITEM_ICON = {
    statue: '🗿', chest: '💰', skull: '💀', pineapple: '🍍', reef: '🪸', amazon: '🌳', plantfan: '🌿', plantgrass: '🌾',
    scallop: '🐚', filter: '🫧', tankXL: '📐', tankXXL: '🏗️', medkit: '🩹',
    sponge: '🧽', moss: '🌱', stems: '🎋', leaf: '🍂', tube: '🏺', nursery: '🦐',
  };
  const shopTabOf = (it) => (it.type === 'tankdeco' ? 'tank' : it.type === 'upgrade' ? 'tech' : 'deco');
  const shop = { tab: 'packs', tank: null };
  const capU = (s) => s[0].toUpperCase() + s.slice(1);

  function openShop() {
    renderShop();
    openModal('shop-modal');
    E.emit('sfx', 'blip');
  }
  function renderShop() {
    $('shop-title').textContent = t('shopTitleAll');
    $('shop-x').title = t('close');
    const tabs = $('shop-tabs');
    tabs.innerHTML = '';
    for (const tb of SHOP_TABS) {
      const b = document.createElement('button');
      b.className = 'shop-tab' + (shop.tab === tb.id ? ' active' : '');
      b.innerHTML = '<span class="ti"></span><span class="tl"></span>';
      b.querySelector('.ti').textContent = tb.icon;
      b.querySelector('.tl').textContent = t('shopTab' + capU(tb.id));
      b.onclick = () => { shop.tab = tb.id; E.emit('sfx', 'blip'); renderShop(); };
      tabs.appendChild(b);
    }
    const body = $('shop-body');
    body.innerHTML = '';
    $('shop-sub').textContent = '';
    if (shop.tab === 'packs') renderPackTab(body);
    else if (shop.tab === 'tank') renderTankTab(body);
    else if (shop.tab === 'shrimp') renderShrimpTab(body);
    else renderItemTab(body, shop.tab);
    updateShopCoins();
  }
  // Münzstand oben rechts + Knöpfe, die sich gerade (nicht) leisten lassen
  function updateShopCoins() {
    $('shop-coins').textContent = fmt(S.coins);
    for (const b of document.querySelectorAll('#shop-body .buy[data-price]')) {
      const price = +b.dataset.price, poor = S.coins < price;
      b.classList.toggle('poor', poor);
      const miss = b.parentElement.querySelector('.miss');
      if (miss) miss.textContent = poor ? t('shopMissing') + ' ' + fmt(Math.ceil(price - S.coins)) : '';
    }
  }

  // Karte: { img | icon, title, kind, desc, extra (Element), state }
  // state: { price, onBuy } | { owned: text } | { locked: text } | { action: text, onClick }
  function shopCard(o) {
    const card = document.createElement('div');
    card.className = 'scard' + (o.featured ? ' featured' : '') + (o.state.owned ? ' owned' : '');
    const pic = document.createElement('div');
    pic.className = 'spic';
    if (o.tint) pic.style.background = o.tint;
    if (o.img) { const im = document.createElement('img'); im.src = o.img; im.alt = ''; pic.appendChild(im); }
    else pic.textContent = o.icon || '✨';
    const name = document.createElement('div'); name.className = 'sname'; name.textContent = o.title;
    const kind = document.createElement('div'); kind.className = 'skind'; kind.textContent = o.kind;
    const desc = document.createElement('div'); desc.className = 'sdesc'; desc.textContent = o.desc;
    card.append(pic, name, kind, desc);
    if (o.extra) card.appendChild(o.extra);
    const foot = document.createElement('div');
    foot.className = 'sfoot';
    const b = document.createElement('button');
    const st = o.state;
    if (st.owned) { b.className = 'btn sbtn owned'; b.textContent = '✓ ' + st.owned; b.disabled = true; }
    else if (st.locked) { b.className = 'btn sbtn locked'; b.textContent = '🔒 ' + st.locked; b.disabled = true; }
    else if (st.action) { b.className = 'btn green sbtn'; b.textContent = st.action; b.onclick = st.onClick; }
    else {
      b.className = 'btn yellow sbtn buy';
      b.dataset.price = st.price;
      b.innerHTML = '<span class="coin-icon"></span>';
      b.appendChild(document.createTextNode(fmt(st.price)));
      b.onclick = () => {
        if (S.coins < st.price) { toast(t('notEnough')); E.emit('sfx', 'deny'); return; }
        st.onBuy();
        renderShop();
      };
      const miss = document.createElement('div'); miss.className = 'miss';
      foot.appendChild(b); foot.appendChild(miss);
      card.appendChild(foot);
      return card;
    }
    foot.appendChild(b);
    card.appendChild(foot);
    return card;
  }
  function grid(body) {
    const g = document.createElement('div');
    g.className = 'sgrid';
    body.appendChild(g);
    return g;
  }

  // ---- Reiter: Fisch-Packs ----
  function renderPackTab(body) {
    const free = eco.tankCap() - eco.mainCount();
    $('shop-sub').textContent = t('shopPacksSub')(C.ECON.packSize, Math.max(0, free), eco.tankCap());
    const g = grid(body);
    for (const p of C.PACKS) {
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
      const extra = document.createElement('div');
      extra.className = 'srisk';
      extra.textContent = '⚠ ' + t('predRisk') + ': ' + Math.round(eco.packPredRisk(p) * 100) + '%';
      const full = free < C.ECON.packSize;
      const card = shopCard({
        icon: '', title: t('pack' + capU(p.id)), kind: t('shopKindPack'), desc: t('desc' + capU(p.id)), extra,
        state: full ? { locked: t('shopTankFull') } : { price: p.price, onBuy: () => eco.buyPack(p) },
      });
      const pic = card.querySelector('.spic');
      pic.replaceWith(prev);
      g.appendChild(card);
    }
  }

  // ---- Reiter: Aquarium-Deko / Technik (aus PQ.config.ITEMS) ----
  function renderItemTab(body, tab) {
    $('shop-sub').textContent = tab === 'deco' ? t('itemsHint') : t('shopTechSub');
    const g = grid(body);
    const items = C.ITEMS.filter((it) => shopTabOf(it) === tab).slice().sort((a, b) => a.price - b.price);
    for (const it of items) {
      const idU = capU(it.id);
      let state;
      const placed = it.defaultPos ? !!(S.decoPos && S.decoPos[it.id]) : true;
      if (it.box) { // Seestern-Überraschungspaket: beliebig oft kaufbar
        const SFm = PQ.starfish, n = SFm.outList().length;
        const extra = document.createElement('div');
        extra.className = 'scount';
        extra.textContent = t('shopStarCount')(n, C.STARFISH.maxOut, SFm.list().length - n);
        g.appendChild(shopCard({
          img: SFm.giftUrl(2), featured: true, title: t('itemStarfish'), kind: t('shopKindSurprise'),
          desc: t('itemDescStarfish'), extra, state: { price: C.STARFISH.boxPrice, onBuy: () => SFm.buyBox() },
        }));
        continue;
      }
      if (it.type === 'bg' && eco.hasItem(it.id)) {
        const on = S.bg === it.id;
        state = { action: on ? '✓ ' + t('bgActive') + ' · ' + t('shopTurnOff') : t('bgActivate'), onClick: () => { eco.setBg(it.id); E.emit('sfx', 'blip'); renderShop(); } };
      } else if (eco.hasItem(it.id) && placed) state = { owned: t('owned') };
      else if (eco.hasItem(it.id)) state = { action: t('place'), onClick: () => { eco.placeDeco(it.id); E.emit('sfx', 'blip'); renderShop(); } };
      else if (it.requires && !eco.hasItem(it.requires)) state = { locked: t('shopNeedItem')(t('item' + capU(it.requires))) };
      else state = { price: it.price, onBuy: () => eco.buyItem(it.id) };
      const kind = t(it.type === 'bg' ? 'background' : it.type === 'deco' ? 'deco' : 'upgrade');
      g.appendChild(shopCard({
        icon: ITEM_ICON[it.id],
        featured: it.type === 'bg',
        title: t('item' + idU), kind, desc: t('itemDesc' + idU), state,
      }));
    }
  }

  // ---- Reiter: Becken-Deko — erst Becken wählen, dann kaufen ----
  function tankChoices() {
    const out = [0];
    for (let k = 1; k <= C.PRED_TANKS.count; k++) if (k !== S.nurseryTank) out.push(k);
    return out;
  }
  function renderTankTab(body) {
    const choices = tankChoices();
    if (shop.tank === null || choices.indexOf(shop.tank) < 0) shop.tank = choices[1] !== undefined ? choices[1] : 0;
    $('shop-sub').textContent = t('shopTankSub');
    const pick = document.createElement('div');
    pick.className = 'tankpick';
    for (const k of choices) {
      const b = document.createElement('button');
      b.className = 'tchip' + (shop.tank === k ? ' active' : '');
      b.textContent = k === 0 ? '🐠 ' + t('aquarium') : tankName(k);
      b.onclick = () => { shop.tank = k; E.emit('sfx', 'blip'); renderShop(); };
      pick.appendChild(b);
    }
    body.appendChild(pick);
    const g = grid(body);
    for (const it of C.ITEMS.filter((x) => x.type === 'tankdeco')) {
      const idU = capU(it.id), n = eco.tankDecoCount(shop.tank, it.id);
      const extra = document.createElement('div');
      extra.className = 'scount';
      extra.textContent = t('shopInTank')(n, it.max);
      let state;
      if (it.tanks === 'pred' && shop.tank === 0) state = { locked: t('shopOnlySpecial') };
      else if (n >= it.max) state = { owned: t('shopFull') };
      else state = { price: it.price, onBuy: () => eco.buyTankDeco(it.id, shop.tank) };
      g.appendChild(shopCard({ icon: ITEM_ICON[it.id], title: t('item' + idU), kind: t('tankDeco'), desc: t('itemDesc' + idU), extra, state }));
    }
  }

  // ---- Reiter: Garnelen — Zuchtbecken-Umbau und Zubehör ----
  function renderShrimpTab(body) {
    const SH = PQ.shrimp, SC = C.SHRIMP;
    $('shop-sub').textContent = SH.hasNursery() ? t('shopShrimpSubDone') : t('shopShrimpSub');
    const g = grid(body);
    let extra = null, state;
    if (SH.hasNursery()) state = { owned: t('becken') + ' ' + S.nurseryTank };
    else {
      extra = document.createElement('div');
      extra.className = 'tankpick small';
      const free = [];
      for (let k = 1; k <= C.PRED_TANKS.count; k++) if (!S.fish.some((f) => (f.tank || 0) === k)) free.push(k);
      if (!free.length) state = { locked: t('shopNoEmptyTank') };
      else {
        if (free.indexOf(shop.nursery) < 0) shop.nursery = free[0];
        for (let k = 1; k <= C.PRED_TANKS.count; k++) {
          const b = document.createElement('button');
          const busy = free.indexOf(k) < 0;
          b.className = 'tchip' + (shop.nursery === k ? ' active' : '');
          b.textContent = String(k);
          b.disabled = busy;
          b.title = busy ? t('nurseryNeedEmpty') : tankName(k);
          b.onclick = () => { shop.nursery = k; renderShop(); };
          extra.appendChild(b);
        }
        state = { price: SC.nurseryPrice, onBuy: () => SH.convertTank(shop.nursery) };
      }
    }
    g.appendChild(shopCard({ icon: ITEM_ICON.nursery, featured: !SH.hasNursery(), title: t('itemNursery'), kind: t('nurseryKind'), desc: t('itemDescNursery'), extra, state }));
    for (const gr of SC.gear) {
      const idU = capU(gr.id);
      const desc = t('gearDesc' + idU) + ' ' + t('gearGrow')(Math.round(gr.grow * 100)) + (gr.hide ? ' ' + t('gearHide') : '');
      const st = SH.hasGear(gr.id) ? { owned: t('owned') }
        : !SH.hasNursery() ? { locked: t('shopNeedNursery') }
        : { price: gr.price, onBuy: () => SH.buyGear(gr.id) };
      g.appendChild(shopCard({ icon: ITEM_ICON[gr.id], title: t('gear' + idU), kind: t('nurseryGear'), desc, state: st }));
    }
  }

  // ---------- "Was ist neu?" (einmal pro Spielversion) ----------
  function openNews() {
    const rn = C.RELEASE_NOTES;
    const items = rn[PQ.i18n.lang()] || rn.en;
    $('news-title').textContent = t('newsTitle');
    $('news-sub').textContent = t('newsSub')(rn.version);
    const list = $('news-list');
    list.innerHTML = '';
    for (const it of items) {
      const li = document.createElement('li');
      li.textContent = it;
      list.appendChild(li);
    }
    $('news-close').textContent = t('newsClose');
    openModal('news-modal');
  }
  function closeNews() {
    S.seenVer = C.GAME_VERSION;
    PQ.state.save();
    closeModal('news-modal');
    E.emit('sfx', 'blip');
  }
  // Nach dem Laden aufrufen: zeigt das Fenster nur beim ersten Start dieser Version
  function maybeShowNews() {
    if (S.seenVer === C.GAME_VERSION) return;
    openNews();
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
    closeShrimp(); closeSnail();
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
    if (eco.fancyOn(f)) badges.appendChild(badge(t('fancyBadge'), null, 'shiny'));
    $('l-growth').textContent = t('growth');
    $('l-income').textContent = t('income');
    $('l-tank').textContent = t('tankLabel');
    fillTankSelect(f);
    updateSel();
    $('sel-panel').classList.remove('hidden');
  }
  // Tank-Auswahl im Detail-Panel (Haupttank + Raubfischbecken 1–N)
  function fillTankSelect(f) {
    const sel = $('sel-tank');
    sel.innerHTML = '';
    const mk = (v, label) => {
      const o = document.createElement('option');
      o.value = String(v);
      o.textContent = label;
      sel.appendChild(o);
    };
    mk(0, t('mainTank'));
    for (let i = 1; i <= C.PRED_TANKS.count; i++) {
      if (i === S.nurseryTank) continue; // Zuchtbecken: nur Garnelen
      mk(i, tankName(i));
    }
    sel.value = String(f.tank || 0);
  }
  function updateSel() {
    const f = S.fish.find((x) => x.id === session.selId);
    if (!f) { closeSel(); return; }
    const sp = D().SPECIES_BY_ID[f.sp];
    // Raubfische im Raubfischbecken wachsen über 100 % hinaus
    const inPredTank = sp.pred && (f.tank || 0) > 0;
    $('sel-grow').textContent = f.g >= 1 && !inPredTank ? t('adult') : Math.floor(f.g * 100) + '%';
    $('sel-growbar').style.width = Math.min(100, Math.floor(f.g / (inPredTank ? C.PRED_TANKS.maxG : 1) * 100)) + '%';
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
    // Laune
    $('l-mood').textContent = t('mood');
    const mt = moodText(f);
    $('sel-mood').textContent = mt.txt;
    $('sel-mood').style.color = mt.col;
    $('mood-row').title = mt.hint;
    // Hunger-Anzeige für Raubfische im Becken (100 % = Mahlzeit fällig)
    const showHu = inPredTank && f.g >= 1;
    $('hu-row').classList.toggle('hidden', !showHu);
    if (showHu) {
      $('l-hu').textContent = t('hunger');
      $('sel-hu').textContent = Math.min(100, Math.floor((f.hu || 0) / C.PRED_TANKS.mealS * 100)) + '%';
    }
  }
  function closeSel() {
    session.selId = null;
    $('sel-panel').classList.add('hidden');
  }

  // ---------- Garnelen-Panel ----------
  const SHR = () => PQ.shrimp;
  const fmtTime = (sec) => {
    sec = Math.max(0, Math.ceil(sec));
    const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, ss = String(sec % 60).padStart(2, '0');
    return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : m + ':' + ss;
  };
  function openShrimp(s) {
    closeSel();
    closeSnail();
    session.shrimpSel = s.id;
    $('sh-name').value = SHR().dispName(s);
    $('l-sh-color').textContent = t('shColor');
    $('l-sh-grade').textContent = t('shGrade');
    $('l-sh-genes').textContent = t('shGenes');
    $('l-sh-growth').textContent = t('growth');
    $('l-sh-loc').textContent = t('shLoc');
    $('l-sh-inc').textContent = t('income');
    $('l-sh-breed').textContent = t('shBreed');
    updateShrimp(true);
    $('shrimp-panel').classList.remove('hidden');
  }
  let shImgKey = '';
  function updateShrimp(force) {
    const SH = SHR();
    const s = SH.find(session.shrimpSel);
    if (!s) { closeShrimp(); return; }
    // Bild nur neu malen, wenn sich etwas Sichtbares geändert hat
    const key = s.id + '|' + Math.round(s.g * 20) + '|' + (s.br > 0) + '|' + S.palette;
    if (force || key !== shImgKey) {
      shImgKey = key;
      const img = document.createElement('img');
      img.src = PQ.shrimpdraw.dataUrl(s, 5);
      img.alt = '';
      $('sh-img').innerHTML = '';
      $('sh-img').appendChild(img);
    }
    const badges = $('sh-badges');
    badges.innerHTML = '';
    if (SH.sexKnown(s)) badges.appendChild(badge(s.sx === 'm' ? '♂ ' + t('shMale') : '♀ ' + t('shFemale'), null, s.sx === 'm' ? 'male' : 'female'));
    else badges.appendChild(badge('? ' + t('shSexUnknown'), '#9fb4e8'));
    if (s.gl) badges.appendChild(badge('✦ ' + t('shGlitter'), null, 'glitter'));
    if (s.pt) badges.appendChild(badge(t(SH.PATTERNS[s.pt].key), '#d8e6ff'));
    badges.appendChild(badge(t('shGen') + ' ' + (s.gen || 0), '#c8f0d8'));
    $('sh-color').textContent = SH.morphName(s);
    $('sh-grade').textContent = t(SH.gradeKey(s.q)) + ' (' + Math.round(s.q * 100) + ' %)';
    $('sh-genes').textContent = SH.allelesText(s);
    $('sh-grow').textContent = s.g >= 1 ? t('adult') : Math.floor(s.g * 100) + '%';
    $('sh-growbar').style.width = Math.floor(Math.min(1, s.g) * 100) + '%';
    $('sh-loc').textContent = s.loc === 'main' ? t('aquarium') : t('nursery');
    $('sh-inc').textContent = s.loc === 'main' && s.g >= 1 ? fmtInc(SH.shrimpInc(s)) : '—';
    const bs = SH.breedState(s);
    $('sh-breed-row').classList.toggle('hidden', !bs);
    if (bs) $('sh-breed').textContent = t(bs.key) + (bs.s ? ' ' + fmtTime(bs.s) : '');
    // Hinweis + Umsetz-Knopf je nach Ort und Alter
    const mv = $('sh-move');
    mv.disabled = false;
    let hint;
    if (s.loc === 'nursery') {
      if (s.g >= 1) { mv.textContent = t('shToMain'); hint = t('shHintAdultNursery'); }
      else { mv.textContent = t('shTooSmallBtn'); mv.disabled = true; hint = t('shHintGrowing'); }
    } else if (s.g < 1) { mv.textContent = t('shRescueBtn'); hint = t('shHintDanger'); }
    else { mv.textContent = t('shToNursery'); hint = s.sx === 'm' ? t('shHintMale') : t('shHintFemale'); }
    $('sh-hint').textContent = hint;
    $('sh-sell').textContent = t('sellFor') + ' ' + fmt(SH.sellValue(s));
  }
  function closeShrimp() {
    session.shrimpSel = null;
    $('shrimp-panel').classList.add('hidden');
  }
  // ---------- Schnecken-Panel ----------
  function openSnail(s) {
    closeSel();
    closeShrimp();
    const SN = PQ.snails, sp = SN.spOf(s);
    session.snailSel = s.id;
    const img = document.createElement('img');
    img.src = SN.dataUrl(s, 10);
    img.alt = '';
    $('sn-img').innerHTML = '';
    $('sn-img').appendChild(img);
    $('sn-name').value = SN.nameOf(s);
    const rar = D().RARITY_BY_ID[sp.rar];
    $('sn-badges').innerHTML = '';
    $('sn-badges').appendChild(badge(rar[PQ.i18n.lang()] || rar.en, rar.color));
    $('l-sn-sp').textContent = t('species');
    $('sn-sp').textContent = SN.spName(s);
    $('l-sn-inc').textContent = t('income');
    $('sn-inc').textContent = fmtInc(SN.snailInc(s));
    $('sn-hint').textContent = t('snailHint');
    $('sn-sell').textContent = t('sellFor') + ' ' + fmt(SN.sellValue(s));
    $('snail-panel').classList.remove('hidden');
    E.emit('sfx', 'blip');
  }
  function closeSnail() {
    session.snailSel = null;
    $('snail-panel').classList.add('hidden');
    closeStar();
  }
  // ---------- Seestern-Panel ----------
  function starDetails(z) {
    const SFm = PQ.starfish, rid = SFm.rarity(z), rar = D().RARITY_BY_ID[rid];
    return { rar, rb: badge(rar[PQ.i18n.lang()] || rar.en, rar.color) };
  }
  function openStar(z) {
    closeSel();
    closeShrimp();
    closeSnail();
    const SFm = PQ.starfish;
    session.starSel = z.id;
    const img = document.createElement('img');
    img.src = SFm.dataUrl(z, 3);
    img.alt = '';
    $('sf-img').innerHTML = '';
    $('sf-img').appendChild(img);
    $('sf-name').value = SFm.nameOf(z);
    $('sf-badges').innerHTML = '';
    $('sf-badges').appendChild(starDetails(z).rb);
    $('l-sf-form').textContent = t('starFormL');
    $('sf-form').textContent = SFm.formName(z);
    $('l-sf-color').textContent = t('starColorL');
    $('sf-color').textContent = SFm.colorName(z);
    $('l-sf-pat').textContent = t('starPatL');
    $('sf-pat').textContent = SFm.patName(z);
    $('sf-hint').textContent = t('starHint')(C.STARFISH.maxOut);
    $('sf-store').textContent = '📦 ' + t('starStore');
    $('sf-sell').textContent = t('sellFor') + ' ' + fmt(SFm.sellValue(z));
    $('star-panel').classList.remove('hidden');
  }
  function closeStar() {
    session.starSel = null;
    $('star-panel').classList.add('hidden');
  }

  // ---------- Überraschungspaket ----------
  // Ablauf: Paket wackelt → Klick → Deckel fliegt weg, Strahlen, Seestern springt heraus
  // → Ins Aquarium / Einlagern / Verkaufen. Gekauft (und gespeichert) ist er da schon.
  const gift = { id: null, opened: false };
  function showGift(z) {
    closeModal('shop-modal');
    gift.id = z.id; gift.opened = false;
    const SFm = PQ.starfish;
    $('gift-title').textContent = t('giftTitle');
    $('gift-body').src = SFm.giftUrl(5, 'box');
    $('gift-lid').src = SFm.giftUrl(5, 'lid');
    $('gift-star').src = SFm.dataUrl(z, 4);
    $('gift-stage').classList.remove('open');
    $('gift-box').className = 'wobble';
    $('gift-info').classList.add('hidden');
    $('gift-btns').classList.add('hidden');
    $('gift-hint').textContent = t('giftTap');
    openModal('gift-modal');
    E.emit('sfx', 'blip');
  }
  function openGift() {
    if (gift.opened) return;
    const SFm = PQ.starfish, z = SFm.find(gift.id);
    if (!z) return;
    gift.opened = true;
    const box = $('gift-box');
    box.className = 'shake';
    E.emit('sfx', 'bubble');
    setTimeout(() => {
      const { rar, rb } = starDetails(z);
      $('gift-rays').style.setProperty('--ray', rar.color);
      $('gift-stage').classList.add('open');
      E.emit('sfx', 'reveal');
      $('gift-name').textContent = SFm.formName(z);
      $('gift-badges').innerHTML = '';
      $('gift-badges').appendChild(rb);
      $('gift-desc').textContent = SFm.colorName(z) + ' · ' + SFm.patName(z);
      $('gift-hint').textContent = SFm.canPutOut() ? '' : t('starTankFull')(C.STARFISH.maxOut);
      $('gift-in').textContent = '🐠 ' + t('starToTank');
      $('gift-in').disabled = !SFm.canPutOut();
      $('gift-store').textContent = '📦 ' + t('starStore');
      $('gift-sell').textContent = t('sellFor') + ' ' + fmt(SFm.sellValue(z));
      setTimeout(() => {
        $('gift-info').classList.remove('hidden');
        $('gift-btns').classList.remove('hidden');
      }, 700);
    }, 480);
  }
  function closeGift() {
    closeModal('gift-modal');
    gift.id = null;
  }
  // Klick auf Garnelen/Gelege im Aquarium bzw. im Aufzuchtbecken
  function shrimpClick(x, y, loc) {
    const SS = PQ.shrimpsim, SH = SHR();
    const hit = SS.shrimpAt(x, y);
    if (hit && hit.loc === loc) {
      const s = SH.find(hit.id);
      if (!s) return false;
      if (SH.vulnerable(s)) { // Baby in Gefahr: sofort retten
        E.emit('fx', { x, y: y - 12, txt: '✓', t: 1, pink: true });
        if (!SH.rescue(s.id)) openShrimp(s);
        else if (session.shrimpSel === s.id) updateShrimp(true);
        return true;
      }
      openShrimp(s);
      E.emit('sfx', 'blip');
      return true;
    }
    if (loc === 'main') {
      const eg = SS.eggAt(x, y);
      if (eg) {
        const cl = SH.eggs().find((c) => c.id === eg.id);
        if (cl) toast(t('eggInfo')(fmtTime(cl.t), cl.n));
        E.emit('sfx', 'blip');
        return true;
      }
    }
    return false;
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
    const td = FS.tankDecoAt(p.x, p.y); // Becken-Deko: frei im eigenen Becken verschiebbar
    if (td) {
      const item = eco.tankDecoList(td.tank, td.id)[td.i];
      if (item) {
        decoDrag = { tank: td.tank, id: td.id, i: td.i, x0: td.x0, wv: td.wv,
          ox: td.x0 + item.x * td.wv - p.x, moved: false };
        e.preventDefault();
        return;
      }
    }
    const d = FS.decoAt(p.x, p.y);
    if (!d) return;
    const cv = PQ.renderer.canvas;
    const anchor = S.decoPos[d.id];
    decoDrag = { id: d.id, ox: anchor.x * cv.width - p.x, moved: false };
    e.preventDefault();
  }
  // Deko darf nicht aus dem Becken ragen: Rand aus der echten Breite des Elements
  // (Trefferfläche des letzten Frames, sonst konservativer Standardwert)
  function clampDecoX(id, xNorm, cvW) {
    const rect = FS.sim.decoRects.find((d) => d.id === id);
    const m = ((rect ? rect.w / 2 : 60) + 2) / cvW;
    return Math.max(m, Math.min(1 - m, xNorm));
  }
  function onDecoMove(e) {
    if (!decoDrag) return;
    const cv = PQ.renderer.canvas;
    const p = canvasPt(e);
    decoDrag.moved = true;
    if (decoDrag.tank !== undefined) { // Becken-Deko bleibt im eigenen Becken
      const item = eco.tankDecoList(decoDrag.tank, decoDrag.id)[decoDrag.i];
      if (item) item.x = Math.max(0.06, Math.min(0.94, (p.x + decoDrag.ox - decoDrag.x0) / decoDrag.wv));
      return;
    }
    // Boden-Deko: x frei, y als minimale Z-Verschiebung innerhalb des Sandbands
    const sandTop = cv.height - 34;
    S.decoPos[decoDrag.id] = {
      x: clampDecoX(decoDrag.id, (p.x + decoDrag.ox) / cv.width, cv.width),
      y: Math.max(0, Math.min(1, (p.y - sandTop) / 26)),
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
    const td = FS.tankDecoAt(p.x, p.y); // Becken-Deko (Pflanzen, Muscheln)
    if (td) {
      e.preventDefault();
      eco.removeTankDeco(td.id, td.tank, td.i);
      return;
    }
    const d = FS.decoAt(p.x, p.y);
    if (d) {
      e.preventDefault();
      eco.removeDeco(d.id);
    }
  }
  // ---------- Becken umbenennen (Klick auf die Kopfzeile eines Spezialbeckens) ----------
  function showTankRename(cell) {
    const inp = $('tank-rename');
    inp.style.left = (cell.x0 + 4) + 'px';
    inp.style.top = (cell.y0 + 2) + 'px';
    inp.style.width = Math.min(220, cell.w - 8) + 'px';
    inp.value = (S.tankNames && S.tankNames[cell.tank]) || '';
    inp.placeholder = t('becken') + ' ' + cell.tank;
    inp.classList.remove('hidden');
    inp.focus();
    inp.select();
    const done = (saveIt) => {
      inp.onblur = null;
      inp.classList.add('hidden');
      if (saveIt) {
        const v = inp.value.trim();
        if (!S.tankNames) S.tankNames = {};
        if (v) S.tankNames[cell.tank] = v;
        else delete S.tankNames[cell.tank]; // leer = zurück zum Standardnamen
        PQ.state.save();
        E.emit('sfx', 'blip');
      }
    };
    inp.onblur = () => done(true);
    inp.onkeydown = (ev) => {
      if (ev.key === 'Enter') inp.blur();
      else if (ev.key === 'Escape') done(false);
    };
  }

  function onTankClick(e) {
    if (suppressClick) return;
    const p = canvasPt(e);
    const x = p.x, y = p.y;
    // Zuchtbecken (in der Becken-Ansicht): Garnele anklicken öffnet ihr Panel,
    // sonst hüpfen sie erschrocken; die Kopfzeile benennt das Becken um
    if (session.view === 'pred') {
      const nc = FS.sim.predCells.find((cl) => cl.nursery && x >= cl.x0 && x <= cl.x0 + cl.w && y >= cl.y0 && y <= cl.y0 + cl.h);
      if (nc) {
        if (shrimpClick(x, y, 'nursery')) return;
        if (y <= nc.y0 + 26) { showTankRename(nc); return; }
        PQ.shrimpsim.startle(x, y, 'nursery');
        closeShrimp();
        closeSel();
        E.emit('sfx', 'bubble');
        return;
      }
    }
    // Aquarium: Garnelenbabys und Gelege haben Vorrang (sie sind winzig), dann Schnecken
    if (session.view !== 'pred' && shrimpClick(x, y, 'main')) return;
    if (session.view !== 'pred') {
      const sn = PQ.snails.snailAt(x, y);
      const s = sn && PQ.snails.find(sn.id);
      if (s) { openSnail(s); return; }
      const z = PQ.starfish.at(x, y);
      if (z) { PQ.starfish.poke(z.id); openStar(z); return; }
    }
    // Spezialbecken: Klick auf die Kopfzeile öffnet das Umbenennen
    if (session.view === 'pred') {
      const cell = FS.sim.predCells.find((cl) => x >= cl.x0 && x <= cl.x0 + cl.w && y >= cl.y0 && y <= cl.y0 + 26);
      if (cell && !FS.fishAt(x, y)) { showTankRename(cell); return; }
    }
    // Wasserlinsen an der Oberfläche abfischen (Start-Cluster bleiben)
    if (session.view !== 'pred') {
      const wr = FS.weedAt(x, y);
      if (wr) {
        E.emit('fx', { x, y: y + 14, txt: '✂', t: 1 });
        eco.removeWeed(wr.i);
        closeSel();
        return;
      }
    }
    // Becken-Pflanzen segmentweise zurückschneiden (Muscheln bleiben unberührt)
    const td = FS.tankDecoAt(x, y);
    if (td && td.trim) {
      E.emit('fx', { x, y: y - 8, txt: '✂', t: 1 });
      eco.trimTankDeco(td.id, td.tank, td.i, x, y);
      closeSel();
      return;
    }
    const hit = FS.fishAt(x, y);
    if (hit) {
      const f = S.fish.find((ff) => ff.id === hit.id);
      if (!f) return;
      eco.clickFish(f, hit);
      openSel(f);
      return;
    }
    const pr = FS.plantAt(x, y);
    if (!pr && !FS.decoAt(x, y)) { // Klick aufs freie Wasser: Fische schrecken auf
      FS.startle(x, y, session.view === 'pred' ? undefined : 0);
      E.emit('sfx', 'blip');
    }
    if (pr) { // Pflanze segmentweise zurückschneiden — mehrere Klicks nötig
      E.emit('fx', { x, y: y - 8, txt: '✂', t: 1 });
      const cur = S.plants[pr.i] !== undefined ? S.plants[pr.i] : 0.4;
      S.plants[pr.i] = Math.max(C.ECON.plantTrimTo, cur - C.ECON.plantTrimStep);
      eco.trimReward(cur - S.plants[pr.i], x, y);
      PQ.state.save();
      closeSel();
      return;
    }
    FS.spawnBubbles(x, y, 3);
    closeSel();
    closeShrimp();
    closeSnail();
    if (session.view !== 'pred') { PQ.shrimpsim.startle(x, y, 'main'); PQ.snails.startle(x, y); }
    E.emit('sfx', 'bubble');
  }

  // ---------- Übersicht: Meine Fische (Liste mit Eigenschaften + Verkauf) ----------
  // Gefiltert wird per Klick auf die Spaltenwerte (Art, Wertigkeit, Tank);
  // die aktiven Filter erscheinen als Chips und lassen sich dort abwählen.
  const flFilter = { sp: null, rar: null, tank: null };
  function fishMatchesFilter(f) {
    const sp = D().SPECIES_BY_ID[f.sp];
    if (flFilter.rar && sp.rarity !== flFilter.rar) return false;
    if (flFilter.sp && f.sp !== flFilter.sp) return false;
    if (flFilter.tank !== null && (f.tank || 0) !== flFilter.tank) return false;
    return true;
  }
  function setFlFilter(key, val) {
    flFilter[key] = val;
    E.emit('sfx', 'blip');
    renderFlChips();
    renderFishList();
  }
  function renderFlChips() {
    const wrap = $('fl-filter');
    wrap.innerHTML = '';
    const lang = PQ.i18n.lang();
    const chips = [
      { key: 'sp', label: t('species'), val: flFilter.sp ? (lang === 'de' ? D().SPECIES_BY_ID[flFilter.sp].de : D().SPECIES_BY_ID[flFilter.sp].en) : null },
      { key: 'rar', label: t('rarityLabel'), val: flFilter.rar ? (D().RARITY_BY_ID[flFilter.rar][lang] || D().RARITY_BY_ID[flFilter.rar].en) : null },
      { key: 'tank', label: t('tankLabel'), val: flFilter.tank !== null ? tankName(flFilter.tank) : null },
    ];
    for (const ch of chips) {
      const el = document.createElement('button');
      el.className = 'fl-chip' + (ch.val !== null ? ' active' : '');
      el.textContent = ch.label + ': ' + (ch.val !== null ? ch.val + ' ✕' : t('allLabel'));
      el.onclick = () => setFlFilter(ch.key, null); // Chip-Klick setzt den Filter zurück
      wrap.appendChild(el);
    }
  }
  function renderFishList() {
    const wrap = $('fishlist');
    wrap.innerHTML = '';
    let shown = 0;
    for (const f of S.fish) {
      if (!fishMatchesFilter(f)) continue;
      shown++;
      const sp = D().SPECIES_BY_ID[f.sp];
      const rar = D().RARITY_BY_ID[sp.rarity];
      const row = document.createElement('div');
      row.className = 'fish-row';
      // Sprite
      const img = document.createElement('img');
      img.src = D().spriteDataUrl(sp, eco.shinyOn(f), 3, eco.dmgLevel(f));
      img.alt = '';
      // Name + Badges
      const info = document.createElement('div');
      info.className = 'finfo';
      const nm = document.createElement('div');
      nm.className = 'fname';
      nm.textContent = dispName(f);
      const badges = document.createElement('div');
      badges.className = 'fbadges';
      const rb = badge(rar[PQ.i18n.lang()] || rar.en, rar.color);
      rb.classList.add('clickable');
      rb.title = t('rarityLabel');
      rb.onclick = (e) => { e.stopPropagation(); setFlFilter('rar', sp.rarity); }; // Spalten-Klick filtert
      badges.appendChild(rb);
      if (sp.pred && f.g >= 1) badges.appendChild(badge(t('predator'), null, 'pred'));
      if (eco.shinyOn(f)) badges.appendChild(badge(t('shiny'), null, 'shiny'));
      if (eco.fancyOn(f)) badges.appendChild(badge(t('fancyBadge'), null, 'shiny'));
      info.append(nm, badges);
      // Eigenschaften (Art / Wertigkeit / Tank sind klickbare Filter-Spalten)
      const stats = document.createElement('div');
      stats.className = 'fstats';
      const inPredTank = sp.pred && (f.tank || 0) > 0;
      const stat = (k, v, onClick) => {
        const l = document.createElement('div');
        l.className = 'fstat' + (onClick ? ' clickable' : '');
        const kk = document.createElement('span');
        kk.textContent = k + ': ';
        const vv = document.createElement('b');
        vv.textContent = v;
        l.append(kk, vv);
        if (onClick) l.onclick = (e) => { e.stopPropagation(); onClick(); };
        stats.appendChild(l);
      };
      // Art erst filterbar, wenn aufgedeckt (ausgewachsen)
      stat(t('species'), f.g >= 1 ? (PQ.i18n.lang() === 'de' ? sp.de : sp.en) : '???',
        f.g >= 1 ? () => setFlFilter('sp', f.sp) : null);
      stat(t('growth'), f.g >= 1 && !inPredTank ? t('adult') : Math.floor(f.g * 100) + '%');
      stat(t('income'), fmtInc(eco.fishInc(f)));
      stat(t('perMin'), fmt(eco.fishInc(f) * 60) + t('perMinUnit'));
      stat(t('tankLabel'), tankName(f.tank || 0),
        () => setFlFilter('tank', f.tank || 0));
      const hp = f.hp === undefined ? 1 : f.hp;
      if (hp < 1) stat(t('hp'), Math.floor(hp * 100) + '%');
      const ml = moodText(f);
      stat(t('mood'), ml.txt);
      if (inPredTank && f.g >= 1) stat(t('hunger'), Math.min(100, Math.floor((f.hu || 0) / C.PRED_TANKS.mealS * 100)) + '%');
      // Verkaufen
      const sell = document.createElement('button');
      sell.className = 'btn red fsell';
      sell.textContent = t('sellFor') + ' ' + fmt(eco.sellValue(f));
      sell.onclick = (e) => {
        e.stopPropagation(); // Klick soll den Fisch nicht markieren
        if (eco.sellFish(f.id)) {
          if (session.selId === f.id) closeSel();
          renderFishList(); // Liste neu aufbauen (Filter bleibt)
        }
      };
      row.append(img, info, stats, sell);
      row.onclick = () => { // Fisch im richtigen Becken markieren
        closeModal('fishlist-modal');
        closeModal('settings-modal');
        const v = (f.tank || 0) > 0 ? 'pred' : 'main';
        session.view = v;
        PQ.renderer.setView(v);
        updateHUD();
        openSel(f);
        E.emit('sfx', 'blip');
      };
      wrap.appendChild(row);
    }
    if (!shown) {
      const empty = document.createElement('div');
      empty.className = 'hint';
      empty.textContent = t('noMatch');
      wrap.appendChild(empty);
    }
    renderStarList(wrap);
  }
  // Seesterne (im Aquarium und im Lager) unter den Fischen
  function renderStarList(wrap) {
    const SFm = PQ.starfish, stars = SFm.list();
    if (!stars.length) return;
    const head = document.createElement('div');
    head.className = 'fl-section';
    head.textContent = t('starsSection')(SFm.outList().length, C.STARFISH.maxOut, stars.length);
    wrap.appendChild(head);
    for (const z of stars.slice().sort((a, b) => (b.out ? 1 : 0) - (a.out ? 1 : 0))) {
      const row = document.createElement('div');
      row.className = 'fish-row star-row';
      const img = document.createElement('img');
      img.src = SFm.dataUrl(z, 2);
      img.alt = '';
      const info = document.createElement('div');
      info.className = 'finfo';
      const nm = document.createElement('div');
      nm.className = 'fname';
      nm.textContent = SFm.nameOf(z);
      const badges = document.createElement('div');
      badges.className = 'fbadges';
      badges.appendChild(starDetails(z).rb);
      info.append(nm, badges);
      const stats = document.createElement('div');
      stats.className = 'fstats';
      for (const [k, v] of [[t('starFormL'), SFm.formName(z)], [t('starColorL'), SFm.colorName(z)], [t('starPatL'), SFm.patName(z)],
        [t('starPlaceL'), z.out ? t('aquarium') : '📦 ' + t('starInStore')]]) {
        const l = document.createElement('div');
        l.className = 'fstat';
        const kk = document.createElement('span'); kk.textContent = k + ': ';
        const vv = document.createElement('b'); vv.textContent = v;
        l.append(kk, vv);
        stats.appendChild(l);
      }
      const btns = document.createElement('div');
      btns.className = 'fbtns';
      const mv = document.createElement('button');
      if (z.out) { mv.className = 'btn blue'; mv.textContent = '📦 ' + t('starStore'); mv.onclick = () => { SFm.store(z.id); if (session.starSel === z.id) closeStar(); renderFishList(); }; }
      else { mv.className = 'btn green'; mv.textContent = '🐠 ' + t('starTakeOut'); mv.disabled = !SFm.canPutOut(); mv.onclick = () => { if (SFm.putOut(z.id)) renderFishList(); }; }
      const sell = document.createElement('button');
      sell.className = 'btn red';
      sell.textContent = t('sellFor') + ' ' + fmt(SFm.sellValue(z));
      sell.onclick = () => { if (SFm.sell(z.id)) { if (session.starSel === z.id) closeStar(); renderFishList(); } };
      btns.append(mv, sell);
      row.append(img, info, stats, btns);
      wrap.appendChild(row);
    }
  }
  function openFishList() {
    $('fishlist-title').textContent = t('myFish');
    $('fishlist-hint').textContent = t('fishListHint');
    $('fishlist-close').textContent = t('close');
    flFilter.sp = null; flFilter.rar = null; flFilter.tank = null;
    renderFlChips();
    renderFishList();
    openModal('fishlist-modal');
    E.emit('sfx', 'blip');
  }

  // ---------- Fischdex: alle Arten, aufgedeckt sobald einmal ausgewachsen ----------
  function openDex() {
    const known = Object.keys(S.dex || {}).filter((k) => D().SPECIES_BY_ID[k]).length;
    const shinyKnown = D().SPECIES.filter((sp) => S.dex && S.dex['sh:' + sp.id]).length;
    const SH = PQ.shrimp;
    const shKnown = SH.MORPHS.filter((m) => SH.dexKnown(m.id)).length;
    const SN = PQ.snails;
    const snKnown = SN.SPECIES.filter((sp) => SN.dexKnown(sp.id)).length;
    $('dex-title').textContent = t('fishdex') + ' — ' + known + '/' + D().SPECIES.length + ' · ✦ ' + shinyKnown + ' · 🦐 ' + shKnown + '/' + SH.MORPHS.length + ' · 🐌 ' + snKnown + '/' + SN.SPECIES.length + ' · ⭐ ' + PQ.starfish.dexCount() + '/' + PQ.starfish.dexTotal();
    $('dex-hint').textContent = t('dexHint');
    $('dex-close').textContent = t('close');
    const wrap = $('dex-grid');
    wrap.innerHTML = '';
    for (const sp of D().SPECIES) {
      const isKnown = !!(S.dex && S.dex[sp.id]);
      const shinySeen = isKnown && !!S.dex['sh:' + sp.id]; // schon einmal einen ausgewachsenen Shiny gehabt
      const rar = D().RARITY_BY_ID[sp.rarity];
      const card = document.createElement('div');
      card.className = 'dex-card' + (isKnown ? '' : ' unknown') + (shinySeen ? ' shiny-seen' : '');
      card.style.borderColor = isKnown ? rar.color : '#232c55';
      if (shinySeen) card.title = t('dexShinySeen');
      const img = document.createElement('img');
      img.src = D().spriteDataUrl(sp, shinySeen, 2);
      img.alt = '';
      const nm = document.createElement('div');
      nm.className = 'fname';
      nm.textContent = isKnown ? (PQ.i18n.lang() === 'de' ? sp.de : sp.en) : '???';
      card.append(img, nm);
      if (isKnown) { // Steckbrief: Verhalten, Vorlieben, Geld
        const badges = document.createElement('div');
        badges.className = 'fbadges';
        badges.append(badge(rar[PQ.i18n.lang()] || rar.en, rar.color));
        badges.append(badge(PQ.fishlore.dielLabel(sp), sp.diel === 'night' ? '#7d8ff0' : sp.diel === 'crep' ? '#e0a04a' : '#f2d14a'));
        if (sp.pred) badges.append(badge(t('predator'), null, 'pred'));
        if (shinySeen) badges.append(badge('✦ ' + t('shiny'), null, 'shiny'));
        card.append(badges);
        const lore = document.createElement('div');
        lore.className = 'dex-lore';
        for (const line of PQ.fishlore.describe(sp)) {
          const p = document.createElement('p');
          p.textContent = line;
          lore.appendChild(p);
        }
        card.appendChild(lore);
      }
      wrap.appendChild(card);
    }
    renderShrimpDex(wrap);
    renderSnailDex(wrap);
    renderStarDex(wrap);
    openModal('dex-modal');
    E.emit('sfx', 'blip');
  }

  // Garnelen-Abschnitt im Fischdex: je Farbform eine Karte
  function renderShrimpDex(wrap) {
    const SH = PQ.shrimp, lang = PQ.i18n.lang();
    const head = document.createElement('div');
    head.className = 'dex-section';
    head.textContent = '🦐 ' + t('dexShrimp');
    const sub = document.createElement('div');
    sub.className = 'dex-section-hint';
    sub.textContent = t('dexShrimpHint');
    wrap.append(head, sub);
    const domKey = ['dexRecessive', 'dexMid', 'dexDominant'];
    const domCol = ['#ff9ad5', '#9fd0ff', '#f2d14a'];
    for (const m of SH.MORPHS) {
      const isKnown = SH.dexKnown(m.id);
      const card = document.createElement('div');
      card.className = 'dex-card' + (isKnown ? '' : ' unknown');
      card.style.borderColor = isKnown ? m.col[0] : '#232c55';
      const img = document.createElement('img');
      img.src = PQ.shrimpdraw.dataUrl({ id: 'dex-' + m.id, a: [m.id, m.id], pt: 0, gl: false, q: 0.9, g: 1, sx: 'm', br: 0 }, 4);
      img.alt = '';
      const nm = document.createElement('div');
      nm.className = 'fname';
      nm.textContent = isKnown ? (m[lang] || m.en) : '???';
      card.append(img, nm);
      if (isKnown) {
        const badges = document.createElement('div');
        badges.className = 'fbadges';
        badges.append(badge(t(domKey[m.dom]), domCol[m.dom]));
        badges.append(badge(t(m.w >= 10 ? 'dexWildCommon' : m.w >= 4 ? 'dexWildRare' : 'dexWildVeryRare'), '#c8f0d8'));
        card.append(badges);
        const lore = document.createElement('div');
        lore.className = 'dex-lore';
        for (const line of t('dexShrimpLore')(m.val, m.dom)) {
          const p = document.createElement('p');
          p.textContent = line;
          lore.appendChild(p);
        }
        card.appendChild(lore);
      }
      wrap.appendChild(card);
    }
  }

  // Schnecken-Abschnitt im Fischdex: je Art eine Karte
  function renderSnailDex(wrap) {
    const SN = PQ.snails, lang = PQ.i18n.lang();
    const head = document.createElement('div');
    head.className = 'dex-section snail';
    head.textContent = '🐌 ' + t('dexSnails');
    const sub = document.createElement('div');
    sub.className = 'dex-section-hint';
    sub.textContent = t('dexSnailsHint');
    wrap.append(head, sub);
    for (const sp of SN.SPECIES) {
      const isKnown = SN.dexKnown(sp.id);
      const rar = D().RARITY_BY_ID[sp.rar];
      const card = document.createElement('div');
      card.className = 'dex-card' + (isKnown ? '' : ' unknown');
      card.style.borderColor = isKnown ? rar.color : '#232c55';
      const img = document.createElement('img');
      img.src = SN.dataUrl({ sp: sp.id, v: 0 }, 6);
      img.alt = '';
      const nm = document.createElement('div');
      nm.className = 'fname';
      nm.textContent = isKnown ? (sp[lang] || sp.en) : '???';
      card.append(img, nm);
      if (isKnown) {
        const badges = document.createElement('div');
        badges.className = 'fbadges';
        badges.append(badge(rar[lang] || rar.en, rar.color));
        if (sp.vars.length > 1) badges.append(badge(t('dexSnailColors')(sp.vars.length), '#c8f0d8'));
        card.append(badges);
        const lore = document.createElement('div');
        lore.className = 'dex-lore';
        const fake = { sp: sp.id, v: 0 };
        for (const line of [t('snailLore_' + sp.id), t('dexSnailMoney')(fmtInc(SN.snailInc(fake)), fmt(SN.sellValue(fake)))]) {
          const p = document.createElement('p');
          p.textContent = line;
          lore.appendChild(p);
        }
        card.appendChild(lore);
      }
      wrap.appendChild(card);
    }
  }

  // Seesterne: Formen, Farben und Muster als eigene Karten (je einzeln entdeckt)
  function renderStarDex(wrap) {
    const SFm = PQ.starfish, SF = C.STARFISH;
    const head = document.createElement('div');
    head.className = 'dex-section star';
    head.textContent = '⭐ ' + t('dexStars');
    const sub = document.createElement('div');
    sub.className = 'dex-section-hint';
    sub.textContent = t('dexStarsHint');
    wrap.append(head, sub);
    const group = (title) => {
      const g = document.createElement('div');
      g.className = 'dex-subsection';
      g.textContent = title;
      wrap.appendChild(g);
    };
    const card = (kind, entry, sample, name, extraBadge, lore) => {
      const isKnown = SFm.dexKnown(kind, entry.id);
      const c = document.createElement('div');
      c.className = 'dex-card' + (isKnown ? '' : ' unknown');
      c.style.borderColor = isKnown ? '#e9a06a' : '#232c55';
      const img = document.createElement('img');
      img.src = SFm.dataUrl(sample, 2);
      img.alt = '';
      const nm = document.createElement('div');
      nm.className = 'fname';
      nm.textContent = isKnown ? name : '???';
      c.append(img, nm);
      if (isKnown) {
        const badges = document.createElement('div');
        badges.className = 'fbadges';
        if (extraBadge) badges.append(badge(extraBadge, '#c8e6ff'));
        badges.append(badge(t('dexStarPts')(entry.pts), entry.pts >= 3 ? '#ffb63d' : entry.pts >= 2 ? '#7fc8ff' : entry.pts >= 1 ? '#8ee08e' : '#a9b6c6'));
        c.append(badges);
        if (lore) {
          const l = document.createElement('div');
          l.className = 'dex-lore';
          const p = document.createElement('p');
          p.textContent = lore;
          l.appendChild(p);
          c.appendChild(l);
        }
      }
      wrap.appendChild(c);
    };
    group(t('dexStarForms'));
    for (const f of SF.forms) card('f', f, { f: f.id, c: 'red', p: 'plain' }, t('starForm_' + f.id), t('dexStarArms')(f.arms), t('starLore_' + f.id));
    group(t('dexStarColors'));
    for (const col of SF.colors) card('c', col, { f: 'classic', c: col.id, p: 'plain' }, t('starColor_' + col.id), null, null);
    group(t('dexStarPatterns'));
    for (const pt of SF.patterns) card('p', pt, { f: 'classic', c: 'orange', p: pt.id }, t('starPat_' + pt.id), null, null);
  }

  // ---------- Optionen ----------
  function updateSettings() {
    $('settings-title').textContent = t('settings');
    $('set-lang').textContent = t('lang');
    $('set-palette').textContent = S.palette === 'bright' ? t('paletteB') : t('paletteP');
    $('set-sound').textContent = S.sound ? t('soundOn') : t('soundOff');
    $('l-swimanim').textContent = t('swimAnim');
    $('set-swimanim').checked = S.swimAnim !== false;
    $('l-waterfx').textContent = t('waterFx');
    $('set-waterfx').checked = S.waterFx !== false;
    $('l-topbar').textContent = t('showTopbar');
    $('set-topbar').checked = !!S.showTopbar;
    $('l-exporthint').textContent = t('exportHintOpt');
    $('set-exporthint').checked = S.exportHint !== false;
    $('l-screensaver').textContent = t('screensaver');
    $('set-screensaver').checked = !!S.screensaver;
    $('set-export').textContent = t('export');
    $('set-import').textContent = t('import');
    $('set-reset').textContent = session.confirmReset ? t('confirm') : t('reset');
    $('set-close').textContent = t('close');
  }
  // Menüleiste: standardmäßig ausgeblendet (fährt am oberen Rand ein),
  // per Einstellung dauerhaft sichtbar. Die Beckenhöhe ändert sich dabei,
  // also das Canvas neu vermessen.
  function applyTopbar() {
    $('app').classList.toggle('autohide', !S.showTopbar);
    if (PQ.renderer && PQ.renderer.canvas) PQ.renderer.resize();
  }

  // Export-Erinnerung: erscheint, wenn der letzte Export (bzw. das letzte
  // Wegklicken) länger als C.EXPORT_HINT_MS her ist. Abschaltbar in den Optionen.
  function updateExportHint() {
    const since = Math.max(S.exportAt || 0, S.exportNagAt || 0);
    const show = S.exportHint !== false && Date.now() - since > PQ.config.EXPORT_HINT_MS;
    $('export-hint').classList.toggle('hidden', !show);
    if (!show) return;
    $('export-hint-text').textContent = t('exportHint');
    $('export-hint-btn').textContent = t('exportNow');
    $('export-hint-close').title = t('later');
  }
  function doExport() {
    PQ.state.exportSave();
    updateExportHint();
  }

  function refreshAll() { // nach Sprachwechsel / Import
    closeShrimp(); closeSnail();
    applyTopbar();
    updateExportHint();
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
    E.on('hud', () => { updateHUD(); if (!$('shop-modal').classList.contains('hidden')) updateShopCoins(); if (session.selId) updateSel(); if (session.shrimpSel) updateShrimp(); });
    E.on('toast', toast);
    E.on('reveal', showReveal);
    E.on('offline', (earned) => setTimeout(() => toast(t('offline') + fmt(earned)), 600));

    // Topbar
    applyTopbar();
    $('btn-shop').onclick = openShop;
    $('btn-fishlist').onclick = openFishList;
    $('btn-dex').onclick = openDex;
    $('btn-feed').onclick = () => eco.feedAll();
    // Tank-Ansicht umschalten (Aquarium / Raubfischbecken)
    const setViewTab = (v) => {
      session.view = v;
      PQ.renderer.setView(v);
      closeSel();
      closeShrimp();
      closeSnail();
      updateHUD();
      E.emit('sfx', 'blip');
    };
    $('tab-main').onclick = () => setViewTab('main');
    $('tab-pred').onclick = () => setViewTab('pred');
    $('btn-settings').onclick = () => { updateSettings(); openModal('settings-modal'); E.emit('sfx', 'blip'); };

    // Tank
    PQ.renderer.canvas.addEventListener('click', onTankClick);
    PQ.renderer.canvas.addEventListener('mousedown', onDecoDown);
    window.addEventListener('mousemove', onDecoMove);
    window.addEventListener('mouseup', onDecoUp);
    PQ.renderer.canvas.addEventListener('contextmenu', onTankContext);

    // Detail-Panel
    $('news-close').onclick = closeNews;
    $('sel-close').onclick = closeSel;
    $('sel-sell').onclick = () => { if (session.selId && eco.sellFish(session.selId)) closeSel(); };
    $('sel-name').addEventListener('input', (e) => {
      const f = S.fish.find((x) => x.id === session.selId);
      if (f) { f.nm = e.target.value; PQ.state.save(); }
    });
    $('sel-tank').addEventListener('change', (e) => {
      const f = S.fish.find((x) => x.id === session.selId);
      if (!f) return;
      if (!eco.assignTank(f.id, parseInt(e.target.value, 10))) e.target.value = String(f.tank || 0);
    });

    // Garnelen-Panel
    $('sh-close').onclick = closeShrimp;
    $('sh-name').addEventListener('input', (e) => {
      const s = PQ.shrimp.find(session.shrimpSel);
      if (s) { s.nm = e.target.value; PQ.state.save(); }
    });
    $('sh-move').onclick = () => {
      const s = PQ.shrimp.find(session.shrimpSel);
      if (!s) return;
      const ok = PQ.shrimp.vulnerable(s) ? PQ.shrimp.rescue(s.id) : PQ.shrimp.move(s.id, s.loc === 'main' ? 'nursery' : 'main');
      if (ok) closeShrimp();
    };
    $('sh-sell').onclick = () => { if (session.shrimpSel && PQ.shrimp.sell(session.shrimpSel)) closeShrimp(); };

    // Schnecken-Panel
    $('sn-close').onclick = closeSnail;
    $('sn-name').addEventListener('input', (e) => {
      const s = PQ.snails.find(session.snailSel);
      if (s) { s.nm = e.target.value; PQ.state.save(); }
    });
    $('sn-sell').onclick = () => { if (session.snailSel && PQ.snails.sell(session.snailSel)) closeSnail(); };

    // Seestern-Panel und Überraschungspaket
    $('sf-close').onclick = closeStar;
    $('sf-name').addEventListener('input', (e) => {
      const z = PQ.starfish.find(session.starSel);
      if (z) { z.nm = e.target.value; PQ.state.save(); }
    });
    $('sf-store').onclick = () => { if (session.starSel && PQ.starfish.store(session.starSel)) closeStar(); };
    $('sf-sell').onclick = () => { if (session.starSel && PQ.starfish.sell(session.starSel)) closeStar(); };
    E.on('star-gift', showGift);
    $('gift-box').onclick = openGift;
    $('gift-in').onclick = () => { if (PQ.starfish.putOut(gift.id)) { closeGift(); session.view = 'main'; PQ.renderer.setView('main'); updateHUD(); } };
    $('gift-store').onclick = () => { E.emit('toast', '⭐ ' + PQ.starfish.nameOf(PQ.starfish.find(gift.id)) + t('starStoredToast')); E.emit('sfx', 'blip'); closeGift(); };
    $('gift-sell').onclick = () => { if (PQ.starfish.sell(gift.id)) closeGift(); };

    // Modals
    $('shop-x').onclick = () => closeModal('shop-modal');
    $('reveal-close').onclick = () => {
      closeModal('reveal-modal');
      E.emit('sfx', 'blip');
      if (pendingToast) { const m = pendingToast; pendingToast = null; toast(m); }
    };
    $('shop-modal').addEventListener('click', (e) => { if (e.target === $('shop-modal')) closeModal('shop-modal'); });
    $('settings-modal').addEventListener('click', (e) => { if (e.target === $('settings-modal')) closeModal('settings-modal'); });

    // Optionen
    $('set-close').onclick = () => closeModal('settings-modal');
    $('fishlist-close').onclick = () => closeModal('fishlist-modal');
    $('dex-close').onclick = () => closeModal('dex-modal');
    $('fishlist-modal').addEventListener('click', (e) => { if (e.target === $('fishlist-modal')) closeModal('fishlist-modal'); });
    $('dex-modal').addEventListener('click', (e) => { if (e.target === $('dex-modal')) closeModal('dex-modal'); });
    $('set-lang').onclick = () => { S.lang = PQ.i18n.nextLang(); PQ.state.save(); refreshAll(); };
    $('set-palette').onclick = () => { S.palette = S.palette === 'bright' ? 'pastel' : 'bright'; PQ.state.save(); updateSettings(); };
    $('set-sound').onclick = () => { S.sound = !S.sound; PQ.state.save(); updateSettings(); };
    $('set-swimanim').addEventListener('change', (e) => {
      S.swimAnim = e.target.checked;
      PQ.state.save();
      E.emit('sfx', 'blip');
    });
    $('set-waterfx').addEventListener('change', (e) => {
      S.waterFx = e.target.checked;
      PQ.state.save();
      E.emit('sfx', 'blip');
    });
    $('set-topbar').addEventListener('change', (e) => {
      S.showTopbar = e.target.checked;
      PQ.state.save();
      applyTopbar();
      E.emit('sfx', 'blip');
    });
    $('set-screensaver').addEventListener('change', (e) => {
      S.screensaver = e.target.checked;
      PQ.state.save();
      PQ.screensaver.apply();
      E.emit('sfx', 'blip');
    });
    $('set-export').onclick = doExport;
    $('set-exporthint').addEventListener('change', (e) => {
      S.exportHint = e.target.checked;
      PQ.state.save();
      updateExportHint();
      E.emit('sfx', 'blip');
    });
    $('export-hint-btn').onclick = doExport;
    $('export-hint-close').onclick = () => { S.exportNagAt = Date.now(); PQ.state.save(); updateExportHint(); };
    updateExportHint();
    setInterval(updateExportHint, 30000);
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

  return { init, toast, openSel, closeSel, updateHUD, maybeShowNews };
})();
