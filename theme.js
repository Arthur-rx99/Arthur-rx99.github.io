/* =========================================================
   MODE SOMBRE
   L'interrupteur bascule le thème ; la nouvelle page apparaît en cercle
   depuis le bouton (View Transitions), sinon en simple fondu.
   Le choix est gardé dans localStorage.
   ========================================================= */
(() => {
  const racine = document.documentElement;
  const bouton = document.getElementById("theme-switch");
  if (!bouton) return;

  const reduit = window.matchMedia("(prefers-reduced-motion: reduce)");
  const metaCouleur = document.querySelector('meta[name="theme-color"]');
  const estSombre = () => racine.getAttribute("data-theme") === "sombre";

  function appliquer(sombre) {
    if (sombre) racine.setAttribute("data-theme", "sombre");
    else racine.removeAttribute("data-theme");
    bouton.setAttribute("aria-checked", String(sombre));
    if (metaCouleur) metaCouleur.setAttribute("content", sombre ? "#0a120e" : "#0f1a15");
    try { localStorage.setItem("theme", sombre ? "sombre" : "clair"); } catch (e) {}
    document.dispatchEvent(new Event("changement-theme"));
  }

  bouton.setAttribute("aria-checked", String(estSombre()));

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
