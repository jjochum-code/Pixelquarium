// Pixelquarium — Screensaver-Schutz (Feature-Modul, siehe ARCHITECTURE.md)
// Bei aktivierter Option wird alle 1–2 Minuten (zufällig) ein Klick aufs
// Spielfeld simuliert (Blasen steigen auf) und zusätzlich — wo verfügbar —
// per Wake-Lock-API verhindert, dass der Bildschirm sich sperrt.
window.PQ = window.PQ || {};

PQ.screensaver = (function () {
  const S = PQ.state.S;
  let timer = null, lock = null;

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(fire, 60000 + Math.random() * 60000); // 1–2 min
  }
  function fire() {
    if (S.screensaver && PQ.renderer) {
      const cv = PQ.renderer.canvas;
      if (cv.width > 80 && cv.height > 160) {
        const x = 40 + Math.random() * (cv.width - 80);
        const y = 40 + Math.random() * (cv.height - 160);
        PQ.fishsim.spawnBubbles(x, y, 4);
        PQ.events.emit('sfx', 'bubble');
      }
    }
    schedule();
  }

  // Wake Lock: verhindert die Bildschirmsperre wirklich (simulierte Klicks
  // allein reichen dem Betriebssystem nicht). Fällt still zurück, wo nicht
  // unterstützt oder nicht erlaubt (z.B. file:// in manchen Browsern).
  async function acquire() {
    try {
      if (navigator.wakeLock && !lock) {
        lock = await navigator.wakeLock.request('screen');
        lock.addEventListener('release', () => { lock = null; });
      }
    } catch (e) { lock = null; }
  }
  function release() {
    if (lock) { lock.release(); lock = null; }
  }
  // Einstellung anwenden (Aufruf aus js/ui.js beim Umschalten und Boot)
  function apply() {
    if (S.screensaver) acquire(); else release();
  }
  // Wake Lock geht bei Tab-Wechsel verloren — beim Zurückkommen neu anfordern
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S.screensaver) acquire();
  });

  schedule();
  return { apply };
})();
