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
  const anims = [], minuteurs = [];
  const plus = (a) => { anims.push(a); return a; };
  const apres = (ms, f) => minuteurs.push(setTimeout(f, ms));

  const px = (v) => Math.round(v * 10) / 10 + "px";
  const el = (tag, cls, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; parent && parent.appendChild(n); return n; };
  const place = (n, x, y, w, h) => Object.assign(n.style, { left: px(x), top: px(y), width: px(w), height: px(h) });

  el("div", "intro-mur", intro).setAttribute("aria-hidden", "true");
  // le sol vit sur son propre plan : il suit la caméra mais n'est pas agrandi
  // jusqu'au bout (sinon le navigateur doit peindre une texture immense)
  const plan = el("div", "intro-monde", intro);
  plan.setAttribute("aria-hidden", "true");
  plan.style.setProperty("--bureau-y", px(horizon));
  el("div", "intro-sol", plan);
  const monde = el("div", "intro-monde", intro);
  monde.setAttribute("aria-hidden", "true");
  const halo = el("div", "intro-halo", monde);
  place(halo, sx - sw * 0.35, sy - sh * 0.35, sw * 1.7, sh * 1.7);
  // le bureau : plateau épais vu en perspective, chant avec bande LED, piètement métal
  const arriere = bas - sh * 0.08, avant = clavierY + clavierH + sh * 0.14;
  const plateauL = sw * (portrait ? 1.3 : 1.55), chant = Math.max(6, sh * 0.055);
  const piedsH = sh * 0.8, pbL = Math.max(5, sw * 0.028);
  [-1, 1].forEach((cote) => {
    const pb = el("div", "intro-pied-bureau", monde);
    place(pb, cw / 2 + cote * plateauL * 0.43 - pbL / 2, avant + chant - 2, pbL, piedsH);
  });
  const traverse = el("div", "intro-traverse", monde);
  place(traverse, cw / 2 - plateauL * 0.43, avant + chant + piedsH * 0.12, plateauL * 0.86, Math.max(3, pbL * 0.5));
  const led = el("div", "intro-led-bureau", monde);   // bande LED sous le plateau
  place(led, cw / 2 - plateauL * 0.5, avant + chant - 2, plateauL, sh * 0.35);
  const plateau = el("div", "intro-plateau", monde);
  place(plateau, cw / 2 - plateauL / 2, arriere, plateauL, avant - arriere);
  const chantEl = el("div", "intro-chant", monde);
  place(chantEl, cw / 2 - plateauL / 2, avant, plateauL, chant);
  const lueur = el("div", "intro-lueur", monde);   // lumière de l'écran sur le bureau
  place(lueur, sx - sw * 0.2, horizon - sh * 0.05, sw * 1.4, sh * 0.7);

  // tapis de bureau sous le clavier et la souris
  const tapisL = clavierL * 1.42, tapisH = clavierH * 1.75, tapisY = clavierY - clavierH * 0.32;
  const tapis = el("div", "intro-tapis", monde);
  place(tapis, cw / 2 - tapisL / 2 + sw * 0.03, tapisY, tapisL, tapisH);

  const pied = el("div", "intro-pied", monde);
  place(pied, cw / 2 - piedL / 2, sy + sh + b + menton - 2, piedL, piedH + 3);
  const socle = el("div", "intro-socle", monde);
  place(socle, cw / 2 - socleL / 2, bas, socleL, socleH);
  const ombre = el("div", "intro-ombre", monde);
  place(ombre, cw / 2 - socleL * 0.7, bas - socleH, socleL * 1.4, socleH * 4);

  // une tasse fumante à gauche
  const u = sh / 100;
  const tasse = el("div", "intro-tasse", monde);
  place(tasse, cw / 2 - sw * 0.43, bas - 10.5 * u, 8.5 * u, 11.5 * u);
  el("i", "intro-anse", tasse);
  [0, 1].forEach((i) => {
    const v = el("i", "intro-vapeur", tasse);
    v.style.left = (30 + i * 22) + "%";
    plus(v.animate([
      { transform: "translateY(0) scaleX(1)", opacity: 0 },
      { opacity: 0.55, offset: 0.35 },
      { transform: `translateY(${px(-9 * u)}) scaleX(1.6)`, opacity: 0 },
    ], { duration: 1600, delay: i * 700, iterations: Infinity, easing: "ease-out" }));
  });
  // une petite plante à droite
  const plante = el("div", "intro-plante", monde);
  place(plante, cw / 2 + sw * 0.4, bas - 21 * u, 11 * u, 21 * u);
  for (let i = 0; i < 6; i++) {
    const f = el("i", "intro-feuille", plante);
    f.style.transform = `rotate(${-60 + i * 24}deg)`;
  }
  el("i", "intro-pot", plante);
  // un téléphone posé à plat, devant à gauche
  const tel = el("div", "intro-tel", monde);
  place(tel, cw / 2 - sw * 0.5, clavierY + clavierH * 0.15, sw * 0.075, clavierH * 0.75);

  const clavier = el("div", "intro-clavier", monde);
  place(clavier, cw / 2 - clavierL / 2, clavierY, clavierL, clavierH);
  // la souris, sur le tapis à droite du clavier
  const souris = el("div", "intro-souris", monde);
  place(souris, cw / 2 + clavierL / 2 + sw * 0.045, clavierY + clavierH * 0.12, sw * 0.032, clavierH * 0.62);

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
  const caches = lignes.map(([prefixe, texte]) => {
    const ligne = el("p", "", corps);
    ligne.innerHTML = prefixe;
    const txt = el("span", "intro-txt", ligne);
    txt.textContent = texte;
    return { ligne, cache: el("span", "intro-cache", txt) };
  });
  const curseur = el("span", "curseur", corps.lastChild);

  const reflet = el("div", "intro-reflet", vitre);

  const passer = el("button", "intro-passer", intro);
  passer.type = "button";
  passer.innerHTML = "Passer l'intro <kbd>Échap</kbd>";

  /* ----- la chorégraphie : un seul mouvement de caméra, sans arrêt -----
     La caméra tourne autour de l'écran (arrivée de trois quarts, en hauteur)
     tout en avançant, se retrouve face à lui et continue droit dedans.
     Le zoom avance à vitesse constante en échelle logarithmique puis freine
     jusqu'à l'arrêt complet pile quand la vitre recouvre la page.
     Le trajet est calculé ici puis confié au navigateur (animation fluide). */
  const DUREE = 2900, T_FONDU = 450, N = 90;
  const k = portrait ? 0.55 : 1;
  const S0 = portrait ? 0.42 : 0.36;
  const lisse = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  // part déjà lancé, garde de l'élan au milieu, s'arrête en douceur à l'arrivée
  const zoom = (t) => 0.35 * (1 - (1 - t) * (1 - t)) + 0.65 * t * t * (3 - 2 * t);
  const echelle = (t) => Math.exp(Math.log(S0) + (Math.log(Z) - Math.log(S0)) * zoom(t));
  const pose = (t, max = Infinity) => {
    const sc = Math.min(max, echelle(t));
    const g = 1 - Math.pow(1 - Math.min(1, zoom(t) / 0.72), 2); // orbite terminée avant d'entrer
    const centre = sc <= 1 ? 1 : 1 - lisse((sc - 1) / (Z - 1)); // le moniteur centré, puis la vitre
    const x = cw * 0.3 * k * (1 - g);
    const y = -decalage * Math.min(sc, 1) * centre - H * 0.1 * (1 - g);
    return `translate(${px(x)}, ${px(y)}) rotateY(${(-48 * (1 - g)).toFixed(3)}deg) rotateX(${(14 * (1 - g)).toFixed(3)}deg) rotateZ(${(2.5 * (1 - g)).toFixed(3)}deg) scale(${sc.toFixed(5)})`;
  };
  const images = [], imagesSol = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    images.push({ transform: pose(t), opacity: Math.min(1, 0.25 + t * 6) });
    imagesSol.push({ transform: pose(t, 1.4), opacity: Math.min(1, 0.25 + t * 6) * (1 - lisse((echelle(t) - 1) / 0.4)) });
  }
  // instant (en ms) où l'échelle atteint une valeur donnée
  const quand = (sc) => { for (let i = 0; i <= 200; i++) if (echelle(i / 200) >= sc) return DUREE * i / 200; return DUREE; };


  plus(monde.animate(images, { duration: DUREE, easing: "linear", fill: "forwards" }));
  plus(plan.animate(imagesSol, { duration: DUREE, easing: "linear", fill: "forwards" }));

  // le terminal se tape pendant l'orbite
  const tAccueil = quand(portrait ? 0.95 : 0.8);
  const glisse = [{ transform: "translateX(0)" }, { transform: "translateX(101%)" }];
  function taper(i, debut) {
    const [, texte, vitesse] = lignes[i];
    const { ligne, cache } = caches[i];
    plus(ligne.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: debut, fill: "both" }));
    plus(cache.animate(glisse, vitesse
      ? { duration: texte.length * vitesse, delay: debut, fill: "both", easing: `steps(${texte.length}, end)` }
      : { duration: 1, delay: debut, fill: "both" }));
  }
  const t1 = Math.min(560, tAccueil - 420), t2 = Math.min(680, tAccueil - 300);
  taper(0, 80);
  taper(1, t1);
  taper(2, t2);
  plus(curseur.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: t2 + lignes[2][1].length * 26, fill: "both" }));

  // l'accueil remplace le terminal en fondu, sans que la caméra ralentisse
  plus(term.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 360, delay: tAccueil, fill: "forwards", easing: "ease-in-out" }));
  plus(copie.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: tAccueil - 60, fill: "both", easing: "ease-in-out" }));
  // balayage, reflet et halo s'effacent dès que la vitre grandit : page nette à l'arrivée
  const tVitre = quand(1.05);
  plus(reflet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: tVitre, fill: "forwards", easing: "ease-in" }));
  plus(halo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: tVitre, fill: "forwards" }));

  // la vraie page prend le relais juste avant l'arrêt (la différence n'est plus visible)
  // on attend les polices (sinon le texte de l'écran change en plein vol, ce qui saccade)
  // puis deux images pour que tout soit peint avant de lancer la caméra
  anims.forEach((a) => a.pause());
  let lance = false;
  const demarrer = () => {
    if (lance || fini) return;
    lance = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (fini) return;
      anims.forEach((a) => a.play());
      apres(DUREE * 0.95, () => sortir(T_FONDU));
    }));
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(demarrer);
  else demarrer();
  setTimeout(demarrer, 900); // pas plus d'attente que ça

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
