/* =========================================================
   LE RADAR DE LA VEILLE
   Lit data/veille.json (écrit chaque matin par la GitHub Action
   .github/workflows/veille.yml) et place 3 articles français (à gauche)
   et 3 anglais (à droite) sur un radar : plus une cible est proche
   du centre, plus l'article est récent. Le phishing passe en premier,
   l'actu cyber complète.
   Tout passe par textContent : rien de ce qui vient des flux n'est
   interprété comme du HTML.
   ========================================================= */
(() => {
  const zone = document.getElementById("radar-cibles");
  if (!zone) return;
  const $ = (id) => document.getElementById(id);
  const etat = $("fil-etat");
  const ui = { meta: $("cible-meta"), titre: $("cible-titre"), lien: $("cible-lien"), prec: $("cible-prec"), suiv: $("cible-suiv") };

  // le cas « à la une » : épinglé sur le radar, il ouvre le mail reconstitué
  const UNE = {
    titre: "Madison Square Garden\u00a0: une bague de champion gratuite… qui était un piège",
    lien: "https://www.nbcnewyork.com/news/local/knicks-employees-championship-rings-phishing-test-email/6562553/",
    source: "NBC New York",
    langue: "en",
    date: "2026-10-23T12:00:00Z",
    axe: "Phishing",
    une: true,
  };
  const dialogue = document.getElementById("mail-msg");
  const boutonMail = document.getElementById("cible-mail");
  const compteur = document.querySelector(".cible-compteur");

  const PAR_LANGUE = 3;
  const PHISHING_RECENT_JOURS = 30;
  const AUTO_MS = 8000;
  const reduit = window.matchMedia("(prefers-reduced-motion: reduce)");
  const jour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });

  let cibles = [];
  let actif = 0;
  let minuteur = null;
  let manuel = false;   // dès que le visiteur choisit, on arrête le défilement auto
  let visible = false;
  let survol = false;

  const el = (tag, classe, texte) => {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (texte) n.textContent = texte;
    return n;
  };

  // le phishing des 30 derniers jours d'abord, puis l'actu cyber
  function choisir(articles, langue) {
    const limite = Date.now() - PHISHING_RECENT_JOURS * 864e5;
    const l = articles.filter((a) => a.langue === langue);
    const choix = l.filter((a) => a.axe !== "Actu cyber" && a.date && new Date(a.date).getTime() >= limite).slice(0, PAR_LANGUE);
    for (const a of l) {
      if (choix.length >= PAR_LANGUE) break;
      if (!choix.includes(a)) choix.push(a);
    }
    return choix.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }

  // distance au centre selon l'âge : anneau 1 = 24 h, anneau 2 = 3 jours, anneau 3 = 7 jours et plus
  function rayon(date) {
    const jours = date ? Math.max(0, (Date.now() - new Date(date).getTime()) / 864e5) : 7;
    if (jours <= 1) return 0.12 + jours * 0.2;
    if (jours <= 3) return 0.34 + ((jours - 1) / 2) * 0.3;
    return Math.min(0.66 + ((jours - 3) / 4) * 0.26, 0.9);
  }

  // FR à gauche, EN à droite, trois secteurs chacun
  const ANGLES = { fr: [140, 180, 220], en: [40, 0, -40] };

  function placer(a, i, langue) {
    const r = rayon(a.date) * 50;
    const angle = ANGLES[langue][i] * (Math.PI / 180);
    return { x: 50 + r * Math.cos(angle), y: 50 - r * Math.sin(angle) };
  }

  // le titre se « décode » : les caractères aléatoires laissent place au vrai texte
  const SIGNES = "▓▒░#$%&@<>/\\01";
  let decodage = 0;
  function ecrireTitre(texte) {
    cancelAnimationFrame(decodage);
    ui.titre.replaceChildren();
    const lecteur = el("span", "sr-only", texte);
    const visuel = el("span");
    visuel.setAttribute("aria-hidden", "true");
    ui.titre.append(lecteur, visuel);
    if (reduit.matches) { visuel.textContent = texte; return; }
    const debut = performance.now();
    const duree = Math.min(500, 200 + texte.length * 4);
    const pas = (t) => {
      const p = Math.min(1, (t - debut) / duree);
      const n = Math.floor(texte.length * p);
      let s = texte.slice(0, n);
      for (let i = n; i < texte.length; i++) s += texte[i] === " " ? " " : SIGNES[(Math.random() * SIGNES.length) | 0];
      visuel.textContent = s;
      if (p < 1) decodage = requestAnimationFrame(pas);
    };
    decodage = requestAnimationFrame(pas);
  }

  function montrer(i, depuisClavier = false) {
    actif = (i + cibles.length) % cibles.length;
    const { a, bouton } = cibles[actif];
    cibles.forEach((c, j) => {
      c.bouton.setAttribute("aria-selected", String(j === actif));
      c.bouton.tabIndex = j === actif ? 0 : -1;
    });
    if (depuisClavier) bouton.focus();
    compteur.textContent = a.une ? "★ À la une" : `Article ${cibles.filter((c) => !c.a.une).indexOf(cibles[actif]) + 1} sur ${cibles.filter((c) => !c.a.une).length}`;
    boutonMail.hidden = !a.une;
    const type = el("span", a.axe === "Actu cyber" ? "cible-type" : "cible-type cible-type-phishing", a.axe === "Actu cyber" ? "Actu cyber" : `Phishing · ${a.axe}`.replace("Phishing · Phishing", "Phishing"));
    ui.meta.replaceChildren(type, document.createTextNode(` ${a.langue === "fr" ? "en français" : "en anglais"} · ${a.source}${a.date ? ` · ${jour.format(new Date(a.date))}` : ""}`));
    ecrireTitre(a.titre);
    ui.lien.href = a.lien;
    ui.lien.hreflang = a.langue || "";
  }

  function relancer() {
    clearTimeout(minuteur);
    if (manuel || reduit.matches || !visible || survol || cibles.length < 2) return;
    minuteur = setTimeout(() => { montrer(actif + 1); relancer(); }, AUTO_MS);
  }

  function choisirManuel(i, clavier) {
    manuel = true;
    clearTimeout(minuteur);
    montrer(i, clavier);
  }

  function construire(articles) {
    const liste = [];
    for (const langue of ["fr", "en"]) {
      choisir(articles, langue).forEach((a, i) => liste.push({ a, pos: placer(a, i, langue) }));
    }
    if (liste.length) liste.unshift({ a: UNE, pos: { x: 50 + 46 * Math.cos(1.15), y: 50 - 46 * Math.sin(1.15) } });
    if (!liste.length) {
      ui.meta.textContent = "Aucune cible détectée pour l'instant.";
      return;
    }
    cibles = liste.map(({ a, pos }, i) => {
      const bouton = el("button", a.une ? "blip blip-une" : a.axe === "Actu cyber" ? "blip" : "blip blip-phishing");
      bouton.type = "button";
      bouton.setAttribute("role", "tab");
      bouton.setAttribute("aria-controls", "cible");
      const numero = a.une ? "★" : String(i);
      bouton.setAttribute("aria-label", `${a.une ? "À la une" : `Article ${i}`} · ${a.source} · ${a.titre}`);
      bouton.style.left = `${pos.x}%`;
      bouton.style.top = `${pos.y}%`;
      bouton.style.setProperty("--delai", `${i * 140}ms`);
      bouton.append(el("span", "blip-num", numero));
      bouton.addEventListener("click", () => choisirManuel(i));
      zone.append(bouton);
      return { a, pos, bouton };
    });
    montrer(0);
    relancer();
  }

  zone.addEventListener("keydown", (e) => {
    const sens = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (sens) { e.preventDefault(); choisirManuel(actif + sens, true); }
    if (e.key === "Home") { e.preventDefault(); choisirManuel(0, true); }
    if (e.key === "End") { e.preventDefault(); choisirManuel(cibles.length - 1, true); }
  });
  if (dialogue && boutonMail) {
    boutonMail.addEventListener("click", () => { manuel = true; clearTimeout(minuteur); dialogue.showModal(); });
    document.getElementById("mail-fermer").addEventListener("click", () => dialogue.close());
    dialogue.addEventListener("click", (e) => { if (e.target === dialogue) dialogue.close(); });
    dialogue.addEventListener("close", () => boutonMail.focus());
  }
  ui.prec.addEventListener("click", () => choisirManuel(actif - 1));
  ui.suiv.addEventListener("click", () => choisirManuel(actif + 1));

  const fil = document.getElementById("fil");
  fil.addEventListener("pointerenter", () => { survol = true; clearTimeout(minuteur); });
  fil.addEventListener("pointerleave", () => { survol = false; relancer(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; relancer(); }, { threshold: 0.35 }).observe(fil);

  fetch("data/veille.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      const articles = (d.articles || []).filter((a) => a && a.titre && /^https:\/\//.test(a.lien));
      if (d.miseAJour) etat.textContent = `Dernier scan le ${jour.format(new Date(d.miseAJour))}`;
      construire(articles);
    })
    .catch(() => { ui.meta.textContent = "Le radar n'a pas pu charger les articles pour le moment."; });
})();
