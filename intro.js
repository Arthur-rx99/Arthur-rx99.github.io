/* =========================================================
   INTRO : arrivée de loin → approche du grand écran → plongée dedans.
   La vitre affiche une copie de l'accueil réduite à l'échelle « s » ;
   en zoomant de 1/s autour du centre de la vitre, elle recouvre
   exactement la vraie page, qui prend le relais sans raccord visible.
   Passer : clic, touche, molette, glisser, ou le bouton « Passer ».
   ========================================================= */
(() => {
  const racine = document.documentElement;
  if (!racine.classList.contains("intro-on")) return;
  const intro = document.getElementById("intro");
  if (!intro || !intro.animate) { terminer(); return; }
  intro.classList.add("intro-js");

  const cw = intro.clientWidth, H = intro.clientHeight;
  const portrait = cw < H;
  const s = portrait ? 0.52 : 0.5;            // taille de la vitre par rapport à la page
  const sw = cw * s, sh = H * s;
  const sx = (cw - sw) / 2, sy = (H - sh) / 2; // vitre centrée dans la pièce
  const b = Math.max(7, sw * 0.022);           // bordure de l'écran
  const menton = b * 2.4;
  const piedL = sw * (portrait ? 0.16 : 0.11), piedH = sh * (portrait ? 0.1 : 0.17);
  const socleL = sw * (portrait ? 0.62 : 0.36), socleH = Math.max(8, sh * 0.035);
  const bas = sy + sh + b + menton + piedH + socleH; // bas du socle
  const decalage = ((sy - b) + bas) / 2 - H / 2;     // pour centrer tout le moniteur

  /* ----- construction de la scène ----- */
  const px = (v) => Math.round(v * 10) / 10 + "px";
  const el = (tag, cls, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; parent && parent.appendChild(n); return n; };

  const monde = el("div", "intro-monde", intro);
  monde.setAttribute("aria-hidden", "true");
  monde.style.setProperty("--bureau-y", px(bas));
  el("div", "intro-mur", monde);
  el("div", "intro-sol", monde);
  el("div", "intro-bureau", monde);

  const pied = el("div", "intro-pied", monde);
  Object.assign(pied.style, { top: px(sy + sh + b + menton - 2), width: px(piedL), height: px(piedH + 4) });
  const socle = el("div", "intro-socle", monde);
  Object.assign(socle.style, { top: px(bas - socleH), width: px(socleL), height: px(socleH) });

  const moniteur = el("div", "intro-moniteur", monde);
  Object.assign(moniteur.style, { left: px(sx - b), top: px(sy - b), width: px(sw + 2 * b), height: px(sh + b + menton), borderRadius: px(b * 1.2) });
  const mentonEl = el("div", "intro-menton", moniteur);
  mentonEl.style.height = px(menton);
  mentonEl.style.fontSize = px(Math.max(7, menton * 0.36));
  mentonEl.innerHTML = '<span>&lt;AR/&gt;</span><span class="intro-led"></span>';

  const vitre = el("div", "intro-vitre", monde);
  Object.assign(vitre.style, { left: px(sx), top: px(sy), width: px(sw), height: px(sh) });
  const page = el("div", "intro-page", vitre);
  Object.assign(page.style, { width: cw + "px", height: H + "px", transform: `scale(${s})` });

  // 1) le terminal de connexion
  const term = el("div", "intro-term", page);
  const lignes = [
    ['<span class="p">visiteur@web:~$</span> ', "ssh arthur-roux.fr"],
    ["", "Connexion établie. Bienvenue."],
    ['<span class="p">arthur@portfolio:~$</span> ', "./ouvrir --plein-ecran"],
  ];
  const ps = lignes.map(() => el("p", "", term));
  const curseur = el("span", "curseur");

  // 2) la copie de l'accueil, figée
  const copie = el("div", "intro-copie", page);
  copie.inert = true;
  const hero = document.getElementById("accueil");
  ["nav", "theme-switch"].forEach((id) => { const n = document.getElementById(id); if (n) copie.appendChild(n.cloneNode(true)); });
  if (hero) {
    const sec = el("section", "hero", copie);
    const contenu = hero.querySelector(".hero-content");
    if (contenu) sec.appendChild(contenu.cloneNode(true));
  }
  copie.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  copie.querySelectorAll("[data-term-ouvrir]").forEach((n) => n.removeAttribute("data-term-ouvrir"));
  const reflet = el("div", "intro-reflet", vitre);

  // bouton « passer »
  const passer = el("button", "intro-passer", intro);
  passer.type = "button";
  passer.innerHTML = "Passer l'intro <kbd>Échap</kbd>";

  /* ----- la chorégraphie ----- */
  const T_APPROCHE = 1500, T_PAUSE = 250, T_PLONGEE = 950, T_FONDU = 320;
  const proche = `translate(0px, ${px(-decalage)}) scale(1)`;
  const loin = `translate(0px, ${px(H * 0.04)}) scale(0.3)`;
  const dedans = `translate(0px, 0px) scale(${1 / s})`;

  const anims = [];
  const minuteurs = [];
  const plus = (a) => { anims.push(a); return a; };
  const apres = (ms, f) => minuteurs.push(setTimeout(f, ms));

  const total = T_APPROCHE + T_PAUSE + T_PLONGEE;
  plus(monde.animate([
    // l'approche : douce au départ, freinée à l'arrivée
    { transform: loin, opacity: 0.45, offset: 0, easing: "cubic-bezier(0.45, 0, 0.2, 1)" },
    { transform: proche, opacity: 1, offset: T_APPROCHE / total },
    // un temps d'arrêt devant l'écran, puis la plongée
    { transform: proche, opacity: 1, offset: (T_APPROCHE + T_PAUSE) / total, easing: "cubic-bezier(0.65, 0, 0.25, 1)" },
    { transform: dedans, opacity: 1, offset: 1 },
  ], { duration: total, fill: "forwards" }));

  // le texte du terminal se tape pendant l'approche
  function taper(i, debut) {
    const [prefixe, texte] = lignes[i];
    const p = ps[i];
    let n = 0;
    const vitesse = i === 1 ? 0 : 26;
    apres(debut, function pas() {
      p.innerHTML = prefixe + texte.slice(0, n).replace(/</g, "&lt;");
      p.appendChild(curseur);
      if (vitesse && n < texte.length) { n++; apres(vitesse, pas); }
      else if (!vitesse) p.innerHTML = '<span class="ok">✓</span> ' + texte;
    });
  }
  taper(0, 120);
  taper(1, 720);
  taper(2, 900);

  // à l'arrivée devant l'écran : la page « s'ouvre » sur la vitre
  plus(copie.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: T_APPROCHE - 60, fill: "forwards", easing: "ease-out" }));
  plus(reflet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T_PLONGEE * 0.8, delay: T_APPROCHE + T_PAUSE, fill: "forwards", easing: "ease-in" }));

  apres(T_APPROCHE + T_PAUSE + T_PLONGEE, () => sortir(T_FONDU));

  /* ----- sortie (fin normale ou « passer ») ----- */
  let fini = false;
  function sortir(duree) {
    if (fini) return;
    fini = true;
    minuteurs.forEach(clearTimeout);
    retirerEcouteurs();
    const f = intro.animate([{ opacity: getComputedStyle(intro).opacity }, { opacity: 0 }], { duration: duree, easing: "ease-out", fill: "forwards" });
    // la vraie page reprend la main dès le début du fondu (les champs se découvrent)
    racine.classList.add("intro-faite");
    racine.classList.remove("intro-on");
    intro.style.display = "block";
    intro.style.position = "fixed"; intro.style.inset = "0"; intro.style.zIndex = "2000";
    f.onfinish = () => { anims.forEach((a) => a.cancel()); intro.remove(); };
  }
  function terminer() {
    racine.classList.remove("intro-on");
    if (intro) intro.remove();
  }

  const passerVite = () => sortir(260);
  const surTouche = (e) => { if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return; passerVite(); };
  const bloquer = (e) => { e.preventDefault(); passerVite(); };
  intro.addEventListener("pointerdown", passerVite);
  passer.addEventListener("click", passerVite);
  addEventListener("keydown", surTouche, true);
  addEventListener("wheel", bloquer, { passive: false, capture: true });
  addEventListener("touchmove", bloquer, { passive: false, capture: true });
  function retirerEcouteurs() {
    removeEventListener("keydown", surTouche, true);
    removeEventListener("wheel", bloquer, { capture: true });
    removeEventListener("touchmove", bloquer, { capture: true });
  }

  try { sessionStorage.setItem("intro-vue", "1"); } catch (e) {}
})();
