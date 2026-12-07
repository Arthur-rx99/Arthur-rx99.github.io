/* Thème appliqué avant l'affichage (pas de flash).
   Par défaut le site suit le réglage clair / sombre de l'appareil ;
   si le visiteur a choisi avec l'interrupteur, son choix l'emporte. */
try {
  const choix = localStorage.getItem("theme");
  const sombre = choix ? choix === "sombre" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  if (sombre) document.documentElement.setAttribute("data-theme", "sombre");
} catch (e) {}
