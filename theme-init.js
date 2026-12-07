/* Mode sombre : appliqué avant l'affichage pour éviter un flash de page claire */
try {
  if (localStorage.getItem("theme") === "sombre") document.documentElement.setAttribute("data-theme", "sombre");
} catch (e) {}
