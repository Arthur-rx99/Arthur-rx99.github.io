/* =========================================================
   LE FIL AUTOMATIQUE DE LA VEILLE
   Lit data/veille.json (écrit chaque matin par la GitHub Action
   .github/workflows/veille.yml) et affiche les derniers articles.
   Tout passe par textContent : rien de ce qui vient des flux n'est
   interprété comme du HTML.
   ========================================================= */
(() => {
  const liste = document.getElementById("fil-liste");
  const etat = document.getElementById("fil-etat");
  const plus = document.getElementById("fil-plus");
  if (!liste) return;

  const PAS = 6;
  let affiches = PAS;
  let articles = [];

  const jour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });
  const jourCourt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

  function el(tag, classe, texte) {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (texte) n.textContent = texte;
    return n;
  }

  function ligne(a) {
    const li = el("li", "fil-item");
    const date = a.date ? new Date(a.date) : null;

    const meta = el("div", "fil-meta");
    if (date) {
      const t = el("time", "date", jourCourt.format(date));
      t.dateTime = a.date;
      meta.append(t);
    }
    meta.append(el("span", "fil-source", a.source));

    const corps = el("div", "fil-corps");
    const lien = el("a", "fil-lien", a.titre);
    lien.href = a.lien;
    lien.target = "_blank";
    lien.rel = "noopener noreferrer";
    if (a.langue && a.langue !== "fr") {
      lien.hreflang = a.langue;
      const langue = el("span", "fil-langue", a.langue.toUpperCase());
      langue.title = "Article en anglais";
      lien.append(" ", langue);
    }
    corps.append(lien);
    if (a.extrait) corps.append(el("p", "fil-extrait", a.extrait));

    li.append(meta, corps, el("span", "fil-axe", a.axe));
    return li;
  }

  function afficher() {
    liste.replaceChildren(...articles.slice(0, affiches).map(ligne));
    plus.hidden = affiches >= articles.length;
  }

  plus.addEventListener("click", () => {
    affiches += PAS;
    afficher();
  });

  fetch("data/veille.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      // on ne garde que des liens https bien formés
      articles = (d.articles || []).filter((a) => a && a.titre && /^https:\/\//.test(a.lien));
      if (!articles.length) {
        liste.replaceChildren(el("li", "fil-vide", "Aucun article pour l'instant : le fil se remplit au prochain passage du robot."));
        return;
      }
      const sources = (d.etat || []).filter((s) => s.ok).length;
      if (d.miseAJour) {
        etat.textContent = `Mis à jour automatiquement le ${jour.format(new Date(d.miseAJour))}${sources ? ` · ${sources} flux lus` : ""}`;
      }
      afficher();
    })
    .catch(() => {
      liste.replaceChildren(el("li", "fil-vide", "Le fil n'a pas pu être chargé pour le moment."));
    });
})();
