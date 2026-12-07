// Pixelquarium — minimaler Event-Bus
// Entkoppelt Logik von UI: Module emittieren Events, statt sich gegenseitig
// direkt aufzurufen. Neue Features hängen sich per on() an, ohne bestehenden
// Code zu ändern.
//
// Verwendete Events (Payload):
//   'sfx'          (kind)        Sound abspielen
//   'toast'        (msg)         Toast anzeigen
//   'hud'          ()            HUD/Detail-Panel aktualisieren
//   'reveal'       (fish[])      Neue Fische aus Pack anzeigen
//   'fish-removed' (id)          Fisch verkauft/entfernt
//   'fx'           ({x,y,txt,t}) Schwebender Text-Effekt im Tank
//   'feed'         ()            Pellets spawnen
//   'offline'      (earned)      Offline-Einnahmen beim Laden
//   'anim-reset'   ()            Alle Animationszustände verwerfen (Import/Reset)
//   'item-bought'  ({id,tank,x}) Item gekauft (kann Garnelen-Eier einschleppen)
//   'shrimp-hatched' ({ids,x})   Gelege geschlüpft (Babys starten am Gelege)
//   'shrimp-moved' (id)          Garnele umgesetzt (Aquarium <-> Aufzucht)
//   'shrimp-removed' (id)        Garnele gefressen/verkauft
//   'shrimp-mated' ({f,m})       Paarung im Aquarium (Herzchen)
window.PQ = window.PQ || {};

PQ.events = (function () {
  const handlers = new Map();
  return {
    on(ev, fn) {
      if (!handlers.has(ev)) handlers.set(ev, []);
      handlers.get(ev).push(fn);
      return () => { // Unsubscribe-Funktion
        const arr = handlers.get(ev);
        const i = arr.indexOf(fn);
        if (i >= 0) arr.splice(i, 1);
      };
    },
    emit(ev, data) {
      const arr = handlers.get(ev);
      if (arr) for (const fn of arr.slice()) fn(data);
    },
  };
})();
