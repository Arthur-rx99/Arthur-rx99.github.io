/* Intro « on entre dans l'écran » : décidée avant l'affichage (pas de flash).
   Jouée une fois par visite (onglet), pas si on arrive sur une ancre (#contact…)
   ni si le visiteur préfère réduire les animations. ?intro la force (pour la revoir).
   Si elle se joue, la scène 3D commence à se charger tout de suite. */
try {
  const forcee = /[?&]intro\b/.test(location.search);
  const dejaVue = sessionStorage.getItem("intro-vue") === "1";
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (forcee || (!dejaVue && !location.hash && !calme)) {
    const racine = document.documentElement;
    racine.classList.add("intro-on");
    const theme = racine.dataset.theme === "sombre" ? "sombre" : "clair";
    const lire = (f) => fetch("intro3d/" + f).then((r) => { if (!r.ok) throw new Error(f); return r; });
    window.introScene = Promise.all([
      lire("scene.bin").then((r) => new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()),
      ...["piece", "bureau", "objets"].map((n) => lire(`${n}-${theme}.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b))),
    ]);
    window.introScene.catch(() => {}); // l'échec est traité dans intro.js
  }
} catch (e) {}
