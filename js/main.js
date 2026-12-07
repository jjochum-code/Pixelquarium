// Pixelquarium — Boot-Sequenz
// Lädt Spielstand, verkabelt UI, startet Renderer und Timer.
(function () {
  'use strict';
  const C = PQ.config;

  // Wirft irgendetwas beim Start, bleibt sonst ein weißer Bildschirm zurück und
  // der Grund steht nur in der Konsole. Darum den Fehler sichtbar einblenden —
  // der Spielstand ist dabei unangetastet, ein Reload nach dem Fix genügt.
  function bootFailed(err) {
    console.error('Pixelquarium: Start fehlgeschlagen', err);
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:999;display:flex;align-items:center;'
      + 'justify-content:center;padding:24px;background:#0b1020;color:#ffd6d6;'
      + "font-family:'VT323',monospace;font-size:22px;text-align:center;line-height:1.4";
    box.textContent = 'Pixelquarium konnte nicht starten: ' + (err && err.message ? err.message : err)
      + ' — der Spielstand ist unversehrt.';
    document.body.appendChild(box);
  }

  try {
    const loaded = PQ.state.load();
    PQ.ui.init();
    PQ.renderer.start();
    PQ.screensaver.apply();

    if (!loaded) PQ.economy.grantPack(C.PACKS[0], true); // Erststart: Gratis-Pack
    else PQ.ui.maybeShowNews(); // bekannter Spielstand: Neuerungen dieser Version zeigen

    setInterval(() => PQ.economy.simStep(), C.SIM_MS);
    setInterval(() => PQ.shrimp.simStep(), C.SIM_MS); // Garnelen: Gelege, Wachstum, Zucht
    setInterval(() => PQ.state.save(), C.AUTOSAVE_MS);
    window.addEventListener('beforeunload', () => PQ.state.save());
  } catch (err) {
    bootFailed(err);
  }
})();
