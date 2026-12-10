/* =========================================================
   LE FIL AUTOMATIQUE DE LA VEILLE
   Lit data/veille.json (écrit chaque matin par la GitHub Action
   .github/workflows/veille.yml) et affiche 3 articles en français
   et 3 en anglais : le phishing récent d'abord, puis l'actu cyber.
   Tout passe par textContent : rien de ce qui vient des flux n'est
   interprété comme du HTML.
   ========================================================= */
(() => {
  const listes = document.querySelectorAll(".fil-liste[data-langue]");
  const etat = document.getElementById("fil-etat");
  if (!listes.length) return;

  const PAR_LANGUE = 3;
  const PHISHING_RECENT_JOURS = 30;
  const jour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });
  const jourCourt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
  const SVG = "http://www.w3.org/2000/svg";

  function el(tag, classe, texte) {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (texte) n.textContent = texte;
    return n;
  }

  function fleche() {
    const rond = el("span", "fil-fleche");
    rond.setAttribute("aria-hidden", "true");
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", "M4 12L12 4M6 4h6v6");
    svg.append(path);
    rond.append(svg);
    return rond;
  }

  // le phishing des 30 derniers jours passe d'abord, on complète avec l'actu cyber
  function choisir(articles, langue) {
    const limite = Date.now() - PHISHING_RECENT_JOURS * 864e5;
    const l = articles.filter((a) => a.langue === langue);
    const phishing = l.filter((a) => a.axe !== "Actu cyber" && a.date && new Date(a.date).getTime() >= limite);
    const choisis = phishing.slice(0, PAR_LANGUE);
    for (const a of l) {
      if (choisis.length >= PAR_LANGUE) break;
      if (!choisis.includes(a)) choisis.push(a);
    }
    return choisis.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }

  function ligne(a, i) {
    const li = el("li");
    const lien = el("a", "fil-ligne");
    lien.href = a.lien;
    lien.target = "_blank";
    lien.rel = "noopener noreferrer";
    if (a.langue) lien.hreflang = a.langue;

    const txt = el("span", "fil-txt");
    const meta = el("span", "fil-meta", a.source);
    if (a.date) meta.append(el("span", "fil-point", "·"), document.createTextNode(jourCourt.format(new Date(a.date))));
    txt.append(meta, el("span", "fil-titre-art", a.titre));

    const tag = el("span", a.axe === "Actu cyber" ? "fil-tag" : "fil-tag fil-tag-phishing", a.axe === "Actu cyber" ? "Actu cyber" : a.axe);
    lien.append(el("span", "fil-num", String(i + 1).padStart(2, "0")), txt, tag, fleche());
    li.append(lien);
    return li;
  }

  fetch("data/veille.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      const articles = (d.articles || []).filter((a) => a && a.titre && /^https:\/\//.test(a.lien));
      listes.forEach((liste) => {
        const choix = choisir(articles, liste.dataset.langue);
        liste.replaceChildren(...(choix.length ? choix.map(ligne) : [el("li", "fil-vide", "Rien de neuf pour l'instant.")]));
      });
      if (d.miseAJour) etat.textContent = `Mis à jour le ${jour.format(new Date(d.miseAJour))}`;
    })
    .catch(() => {
      listes.forEach((liste) => liste.replaceChildren(el("li", "fil-vide", "Le fil n'a pas pu être chargé pour le moment.")));
    });
})();
