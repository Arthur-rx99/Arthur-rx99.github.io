/* =========================================================
   INTRO : survol en diagonale → arrivée face au grand écran → plongée dedans.
   La vitre affiche une copie de l'accueil, réduite à l'échelle ;
   en fin de plongée la vitre recouvre la page et la copie tombe
   exactement sur la vraie page, qui prend le relais sans raccord.
   Passer : clic, touche, molette, glisser, ou le bouton « Passer ».
   ========================================================= */
(() => {
  const racine = document.documentElement;
  if (!racine.classList.contains("intro-on")) return;
  const intro = document.getElementById("intro");
  if (!intro || !intro.animate) { terminer(); return; }
  intro.classList.add("intro-js");

  const cw = intro.clientWidth, H = intro.clientHeight;
  const portrait = cw / H < 1.15;

  /* ----- géométrie -----
     Ordinateur : la vitre a les proportions de la fenêtre (copie exacte).
     Téléphone : vraie dalle 16:10 ; la page du téléphone est la bande centrale
     de la vitre, que la plongée finit par remplir. */
  let sw, sh;
  if (portrait) { sw = Math.min(cw * 0.88, H * 0.55); sh = sw * 0.625; }
  else { const s0 = 0.5; sw = cw * s0; sh = H * s0; }
  const Z = Math.max(cw / sw, H / sh);           // zoom final de la plongée
  const p = 1 / Z;                                // échelle de la page dans la vitre
  const sx = (cw - sw) / 2, sy = (H - sh) / 2;   // vitre centrée
  const b = Math.max(4, sw * 0.014);              // bordure fine
  const menton = Math.max(11, sw * 0.045);         // menton avec <AR/> et voyant
  const piedH = sh * 0.15, piedL = sw * 0.1;
  const socleL = sw * 0.36, socleH = Math.max(4, sh * 0.022);
  const bas = sy + sh + b + menton + piedH;       // haut du socle = surface du bureau
  const clavierL = sw * 0.62, clavierH = sh * 0.13, clavierY = bas + socleH + sh * 0.06;
  const horizon = sy + sh + b + menton + piedH * 0.15;
  const decalage = ((sy - b) + clavierY + clavierH * 0.5) / 2 - H / 2;

  /* ----- construction ----- */
  const px = (v) => Math.round(v * 10) / 10 + "px";
  const el = (tag, cls, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; parent && parent.appendChild(n); return n; };
  const place = (n, x, y, w, h) => Object.assign(n.style, { left: px(x), top: px(y), width: px(w), height: px(h) });

  el("div", "intro-mur", intro).setAttribute("aria-hidden", "true");
  const monde = el("div", "intro-monde", intro);
  monde.setAttribute("aria-hidden", "true");
  monde.style.setProperty("--bureau-y", px(horizon));

  el("div", "intro-sol", monde);
  const halo = el("div", "intro-halo", monde);
  place(halo, sx - sw * 0.35, sy - sh * 0.35, sw * 1.7, sh * 1.7);
  const lueur = el("div", "intro-lueur", monde);   // lumière de l'écran sur le bureau
  place(lueur, sx - sw * 0.2, horizon - sh * 0.05, sw * 1.4, sh * 0.7);

  const pied = el("div", "intro-pied", monde);
  place(pied, cw / 2 - piedL / 2, sy + sh + b + menton - 2, piedL, piedH + 3);
  const socle = el("div", "intro-socle", monde);
  place(socle, cw / 2 - socleL / 2, bas, socleL, socleH);
  const ombre = el("div", "intro-ombre", monde);
  place(ombre, cw / 2 - socleL * 0.7, bas - socleH, socleL * 1.4, socleH * 4);

  const clavier = el("div", "intro-clavier", monde);
  place(clavier, cw / 2 - clavierL / 2, clavierY, clavierL, clavierH);

  const moniteur = el("div", "intro-moniteur", monde);
  place(moniteur, sx - b, sy - b, sw + 2 * b, sh + b + menton);
  moniteur.style.borderRadius = px(Math.max(6, b * 1.3));
  const cam = el("span", "intro-cam", moniteur);
  cam.style.top = px(b / 2 - 1.5);
  const mentonEl = el("div", "intro-menton", moniteur);
  mentonEl.style.height = px(menton);
  mentonEl.style.fontSize = px(Math.max(6, menton * 0.34));
  mentonEl.innerHTML = '<span>&lt;AR/&gt;</span><span class="intro-led"></span>';

  const vitre = el("div", "intro-vitre", monde);
  place(vitre, sx, sy, sw, sh);

  // 1) fond de l'accueil sur toute la dalle + copie de l'accueil à l'échelle
  const copie = el("div", "intro-copie", vitre);
  copie.inert = true;
  el("div", "hero intro-fond", copie);
  const page = el("div", "intro-page", copie);
  Object.assign(page.style, { width: cw + "px", height: H + "px", left: px((sw - cw * p) / 2), top: px((sh - H * p) / 2), transform: `scale(${p})` });
  ["nav", "theme-switch"].forEach((id) => { const n = document.getElementById(id); if (n) page.appendChild(n.cloneNode(true)); });
  const hero = document.getElementById("accueil");
  const contenu = hero && hero.querySelector(".hero-content");
  if (contenu) el("section", "hero", page).appendChild(contenu.cloneNode(true));
  copie.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  copie.querySelectorAll("[data-term-ouvrir]").forEach((n) => n.removeAttribute("data-term-ouvrir"));

  // 2) le bureau de l'écran : une fenêtre de terminal qui se connecte
  const term = el("div", "intro-term", vitre);
  term.style.fontSize = px(Math.max(6.5, sw * 0.019));
  const fen = el("div", "intro-fenetre", term);
  el("div", "intro-barre", fen).innerHTML = "<i></i><i></i><i></i><span>arthur@portfolio: ~</span>";
  const corps = el("div", "intro-corps", fen);
  const lignes = [
    ['<span class="p">visiteur@web</span>:<span class="c">~</span>$ ', "ssh arthur-roux.fr", 26],
    ['<span class="ok">✓</span> ', "Connexion établie : bienvenue.", 0],
    ['<span class="p">arthur@portfolio</span>:<span class="c">~</span>$ ', "./ouvrir --plein-ecran", 26],
  ];
  const ps = lignes.map(() => el("p", "", corps));
  const curseur = el("span", "curseur");

  const reflet = el("div", "intro-reflet", vitre);

  const passer = el("button", "intro-passer", intro);
  passer.type = "button";
  passer.innerHTML = "Passer l'intro <kbd>Échap</kbd>";

  /* ----- la chorégraphie -----
     La caméra arrive du haut à gauche, en survol, se redresse face à l'écran
     (aucune rotation à l'arrivée : la plongée reste exacte), puis plonge. */
  const T_APPROCHE = 1700, T_PAUSE = 140, T_PLONGEE = 1050, T_FONDU = 420;
  const total = T_APPROCHE + T_PAUSE + T_PLONGEE;
  const k = portrait ? 0.6 : 1; // survol plus serré sur téléphone
  const pose = (x, y, ry, rx, rz, sc) => `translate(${px(x)}, ${px(y)}) rotateY(${ry}deg) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${sc})`;
  const loin = pose(-cw * 0.46 * k, -H * 0.34, 38, 24, -7, 0.3);
  const survol = pose(-cw * 0.17 * k, -H * 0.1 - decalage * 0.6, 17, 10, -2.5, 0.62);
  const proche = pose(0, -decalage, 0, 0, 0, 1);
  const dedans = pose(0, 0, 0, 0, 0, Z);

  const anims = [], minuteurs = [];
  const plus = (a) => { anims.push(a); return a; };
  const apres = (ms, f) => minuteurs.push(setTimeout(f, ms));

  plus(monde.animate([
    { transform: loin, opacity: 0.35, offset: 0, easing: "cubic-bezier(0.3, 0, 0.6, 1)" },
    { transform: survol, opacity: 1, offset: (T_APPROCHE * 0.55) / total, easing: "cubic-bezier(0.25, 0.6, 0.3, 1)" },
    { transform: proche, opacity: 1, offset: T_APPROCHE / total },
    { transform: proche, opacity: 1, offset: (T_APPROCHE + T_PAUSE) / total, easing: "cubic-bezier(0.6, 0, 0.12, 1)" },
    { transform: dedans, opacity: 1, offset: 1 },
  ], { duration: total, fill: "forwards" }));

  // le terminal se tape pendant le survol
  function taper(i, debut) {
    const [prefixe, texte, vitesse] = lignes[i];
    const ligne = ps[i];
    let n = vitesse ? 0 : texte.length;
    apres(debut, function pas() {
      ligne.innerHTML = prefixe + texte.slice(0, n);
      if (vitesse) ligne.appendChild(curseur);
      if (vitesse && n < texte.length) { n++; apres(vitesse, pas); }
    });
  }
  taper(0, 150);
  taper(1, 820);
  taper(2, 1000);

  // face à l'écran : la fenêtre se ferme, l'accueil apparaît, on plonge
  // (fondu enchaîné pendant la fin de l'approche : pas d'arrêt sec)
  plus(term.animate([{ opacity: 1, transform: "none", filter: "blur(0)" }, { opacity: 0, transform: "scale(1.04)", filter: "blur(3px)" }], { duration: 380, delay: T_APPROCHE - 300, fill: "forwards", easing: "ease-in-out" }));
  plus(copie.animate([{ opacity: 0, transform: "scale(0.98)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: T_APPROCHE - 260, fill: "both", easing: "ease-out" }));
  // balayage, reflet et halo s'effacent pendant la plongée : on arrive sur une page nette
  plus(reflet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T_PLONGEE * 0.3, delay: T_APPROCHE + T_PAUSE, fill: "forwards", easing: "ease-in" }));
  plus(halo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T_PLONGEE * 0.6, delay: T_APPROCHE + T_PAUSE, fill: "forwards" }));

  apres(total, () => sortir(T_FONDU));

  /* ----- sortie (fin normale ou « passer ») ----- */
  let fini = false;
  function sortir(duree) {
    if (fini) return;
    fini = true;
    minuteurs.forEach(clearTimeout);
    retirerEcouteurs();
    intro.classList.add("intro-sortie"); // reste affichée pendant le fondu
    racine.classList.add("intro-faite");
    racine.classList.remove("intro-on");  // la vraie page reprend la main (les champs se découvrent)
    const f = intro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: duree, easing: "ease-out", fill: "forwards" });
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
