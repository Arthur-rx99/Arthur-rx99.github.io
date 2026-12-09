/* Intro « on entre dans l'écran » : décidée avant l'affichage (pas de flash).
   Jouée une fois par visite (onglet), pas si on arrive sur une ancre (#contact…)
   ni si le visiteur préfère réduire les animations. ?intro la force (pour la revoir). */
try {
  const forcee = /[?&]intro\b/.test(location.search);
  const dejaVue = sessionStorage.getItem("intro-vue") === "1";
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (forcee || (!dejaVue && !location.hash && !calme)) {
    document.documentElement.classList.add("intro-on");
  }
} catch (e) {}
