/* =========================================================
   MODE SOMBRE
   L'interrupteur bascule le thème ; la nouvelle page apparaît en cercle
   depuis le bouton (View Transitions), sinon en simple fondu.
   Par défaut, le thème suit l'appareil (et change avec lui en direct).
   Un clic sur l'interrupteur est gardé dans localStorage ; s'il revient
   au même thème que l'appareil, on oublie le choix et on resuit l'appareil.
   ========================================================= */
(() => {
  const racine = document.documentElement;
  const bouton = document.getElementById("theme-switch");
  if (!bouton) return;

  const reduit = window.matchMedia("(prefers-reduced-motion: reduce)");
  const systemeSombre = window.matchMedia("(prefers-color-scheme: dark)");
  const metaCouleur = document.querySelector('meta[name="theme-color"]');
  const estSombre = () => racine.getAttribute("data-theme") === "sombre";

  function afficher(sombre) {
    if (sombre) racine.setAttribute("data-theme", "sombre");
    else racine.removeAttribute("data-theme");
    bouton.setAttribute("aria-checked", String(sombre));
    if (metaCouleur) metaCouleur.setAttribute("content", sombre ? "#0a120e" : "#f2f4ef");
    document.dispatchEvent(new Event("changement-theme"));
  }

  // choix du visiteur : gardé seulement s'il diffère du réglage de l'appareil
  function appliquer(sombre) {
    afficher(sombre);
    try {
      if (sombre === systemeSombre.matches) localStorage.removeItem("theme");
      else localStorage.setItem("theme", sombre ? "sombre" : "clair");
    } catch (e) {}
  }

  function choixGarde() {
    try { return localStorage.getItem("theme"); } catch (e) { return null; }
  }

  afficher(estSombre());

  // l'appareil passe en clair / sombre (ex. le soir) : on suit, sauf choix du visiteur
  systemeSombre.addEventListener("change", (e) => {
    if (!choixGarde()) afficher(e.matches);
  });

  bouton.addEventListener("click", () => {
    const sombre = !estSombre();
    if (reduit.matches) { appliquer(sombre); return; }

    // navigateurs récents : la nouvelle page s'ouvre en cercle depuis l'interrupteur
    if (document.startViewTransition) {
      const r = bouton.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const rayon = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const t = document.startViewTransition(() => appliquer(sombre));
      t.ready.then(() => {
        racine.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rayon}px at ${x}px ${y}px)`] },
          { duration: 550, easing: "cubic-bezier(0.23, 1, 0.32, 1)", pseudoElement: "::view-transition-new(root)" }
        );
      }).catch(() => {});
      return;
    }

    // sinon : fondu des couleurs
    racine.classList.add("theme-fondu");
    appliquer(sombre);
    setTimeout(() => racine.classList.remove("theme-fondu"), 400);
  });
})();
