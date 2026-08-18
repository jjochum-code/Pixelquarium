// Pixelquarium — Boot-Sequenz
// Lädt Spielstand, verkabelt UI, startet Renderer und Timer.
(function () {
  'use strict';
  const C = PQ.config;

  const loaded = PQ.state.load();
  PQ.ui.init();
  PQ.renderer.start();
  PQ.screensaver.apply();

  if (!loaded) PQ.economy.grantPack(C.PACKS[0], true); // Erststart: Gratis-Pack
  else PQ.ui.maybeShowNews(); // bekannter Spielstand: Neuerungen dieser Version zeigen

  setInterval(() => PQ.economy.simStep(), C.SIM_MS);
  setInterval(() => PQ.state.save(), C.AUTOSAVE_MS);
  window.addEventListener('beforeunload', () => PQ.state.save());
})();
