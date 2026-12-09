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

  /* ----- objets du bureau, dessinés en vectoriel (nets à tous les zooms) ----- */
  // grande monstera dans un pot en céramique mate
  const SVG_PLANTE = `<svg viewBox="0 0 220 300" aria-hidden="true">
  <defs>
    <linearGradient id="ip-pot" x1="0" x2="1"><stop offset="0" stop-color="#9aa39d"/><stop offset=".35" stop-color="#e9ece8"/><stop offset=".6" stop-color="#d3d8d4"/><stop offset="1" stop-color="#7d8781"/></linearGradient>
    <linearGradient id="ip-bord" x1="0" x2="1"><stop offset="0" stop-color="#b9c0bb"/><stop offset=".4" stop-color="#f6f8f6"/><stop offset="1" stop-color="#9aa39d"/></linearGradient>
    <radialGradient id="ip-terre" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#3b2a1e"/><stop offset="1" stop-color="#1c130d"/></radialGradient>
    <linearGradient id="ip-f1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fbf7d"/><stop offset=".55" stop-color="#23824e"/><stop offset="1" stop-color="#135a33"/></linearGradient>
    <linearGradient id="ip-f2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3fa86b"/><stop offset=".6" stop-color="#1c6d40"/><stop offset="1" stop-color="#0e4627"/></linearGradient>
    <linearGradient id="ip-f3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e9058"/><stop offset="1" stop-color="#0b3a20"/></linearGradient>
    <mask id="ip-trous" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
      <rect width="100" height="100" fill="#fff"/>
      <g fill="#000">
        <path d="M2 34 L44 44 L4 40Z"/><path d="M4 55 L45 58 L8 62Z"/><path d="M12 74 L46 70 L17 80Z"/><path d="M9 18 L42 32 L14 14Z"/>
        <path d="M98 34 L56 44 L96 40Z"/><path d="M96 55 L55 58 L92 62Z"/><path d="M88 74 L54 70 L83 80Z"/><path d="M91 18 L58 32 L86 14Z"/>
        <ellipse cx="38" cy="50" rx="3" ry="1.6" transform="rotate(10 38 50)"/><ellipse cx="62" cy="50" rx="3" ry="1.6" transform="rotate(-10 62 50)"/>
        <ellipse cx="39" cy="66" rx="2.6" ry="1.4"/><ellipse cx="61" cy="66" rx="2.6" ry="1.4"/>
      </g>
    </mask>
    <g id="ip-feuille">
      <path mask="url(#ip-trous)" d="M50 99 C26 96 4 80 2 52 C0 26 20 4 46 3 C48 3 49 6 50 9 C51 6 52 3 54 3 C80 4 100 26 98 52 C96 80 74 96 50 99Z"/>
      <path d="M50 97 C49 70 50 35 50 9" fill="none" stroke="#9ee0b8" stroke-opacity=".55" stroke-width="1.3"/>
      <g fill="none" stroke="#9ee0b8" stroke-opacity=".22" stroke-width=".8">
        <path d="M50 28 C40 26 26 20 14 15"/><path d="M50 28 C60 26 74 20 86 15"/>
        <path d="M50 45 C38 42 24 40 6 37"/><path d="M50 45 C62 42 76 40 94 37"/>
        <path d="M50 62 C38 60 24 60 7 59"/><path d="M50 62 C62 60 76 60 93 59"/>
        <path d="M50 78 C40 77 28 78 16 78"/><path d="M50 78 C60 77 72 78 84 78"/>
      </g>
    </g>
  </defs>
  <g fill="none" stroke-linecap="round">
    <path d="M110 214 C104 170 70 140 44 104" stroke="#2f7a4c" stroke-width="3.2"/>
    <path d="M110 214 C114 168 140 128 170 96" stroke="#2a6e44" stroke-width="3.2"/>
    <path d="M110 214 C108 160 104 110 112 58" stroke="#348552" stroke-width="3.4"/>
    <path d="M110 214 C98 186 70 176 30 170" stroke="#2a6e44" stroke-width="2.8"/>
    <path d="M110 214 C124 188 158 178 194 172" stroke="#2f7a4c" stroke-width="2.8"/>
  </g>
  <use href="#ip-feuille" fill="url(#ip-f3)" transform="translate(-6 128) rotate(-62 50 50) scale(.78)"/>
  <use href="#ip-feuille" fill="url(#ip-f2)" transform="translate(148 126) rotate(58 50 50) scale(.74)"/>
  <use href="#ip-feuille" fill="url(#ip-f1)" transform="translate(-4 48) rotate(-34 50 50) scale(.95)"/>
  <use href="#ip-feuille" fill="url(#ip-f2)" transform="translate(124 40) rotate(30 50 50) scale(.9)"/>
  <use href="#ip-feuille" fill="url(#ip-f1)" transform="translate(58 -4) rotate(-6 50 50) scale(1.05)"/>
  <ellipse cx="110" cy="296" rx="62" ry="5" fill="#000" opacity=".45"/>
  <path d="M58 212 L162 212 L152 292 Q110 298 68 292Z" fill="url(#ip-pot)"/>
  <path d="M60 222 L160 222" stroke="#000" stroke-opacity=".08" stroke-width="2"/>
  <ellipse cx="110" cy="212" rx="54" ry="9" fill="url(#ip-bord)"/>
  <ellipse cx="110" cy="213" rx="47" ry="6.5" fill="url(#ip-terre)"/>
</svg>`;

  // tasse en céramique : café, crème, anse, logo, soucoupe
  const SVG_TASSE = `<svg viewBox="0 0 130 120" aria-hidden="true">
  <defs>
    <linearGradient id="ip-cer" x1="0" x2="1"><stop offset="0" stop-color="#8e9893"/><stop offset=".18" stop-color="#dfe5e1"/><stop offset=".42" stop-color="#ffffff"/><stop offset=".7" stop-color="#d6ddd8"/><stop offset="1" stop-color="#7c8681"/></linearGradient>
    <radialGradient id="ip-cafe" cx=".45" cy=".45" r=".6"><stop offset="0" stop-color="#c79a6a"/><stop offset=".35" stop-color="#8a5a33"/><stop offset=".7" stop-color="#4a2c17"/><stop offset="1" stop-color="#2a170b"/></radialGradient>
    <linearGradient id="ip-sou" x1="0" x2="1"><stop offset="0" stop-color="#9aa39d"/><stop offset=".45" stop-color="#f3f6f4"/><stop offset="1" stop-color="#8c9690"/></linearGradient>
  </defs>
  <ellipse cx="58" cy="108" rx="54" ry="9" fill="#000" opacity=".45"/>
  <ellipse cx="58" cy="104" rx="52" ry="10" fill="url(#ip-sou)"/>
  <ellipse cx="58" cy="102" rx="34" ry="5.5" fill="#000" opacity=".12"/>
  <path d="M92 36 C120 34 122 74 92 78" fill="none" stroke="url(#ip-cer)" stroke-width="9" stroke-linecap="round"/>
  <path d="M92 40 C113 40 114 70 92 73" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="2"/>
  <path d="M22 26 L94 26 L90 86 Q88 102 58 102 Q28 102 26 86Z" fill="url(#ip-cer)"/>
  <ellipse cx="58" cy="26" rx="36" ry="8.5" fill="#f4f7f5"/>
  <ellipse cx="58" cy="27" rx="32" ry="6.6" fill="url(#ip-cafe)"/>
  <ellipse cx="54" cy="26" rx="9" ry="2.2" fill="#e9c89c" opacity=".55"/>
  <text x="58" y="66" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700" fill="#08704a">&lt;AR/&gt;</text>
  <path d="M32 34 Q30 60 34 86" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>
</svg>`;

  // fumée du café : trois volutes qui montent (animées à part)
  const SVG_VOLUTE = `<svg viewBox="0 0 20 60" aria-hidden="true"><path d="M10 58 C2 48 18 40 10 30 C2 20 16 12 10 2" fill="none" stroke="#e8f2ec" stroke-width="3.2" stroke-linecap="round" opacity=".55"/></svg>`;

  // téléphone posé à plat, écran allumé (écran verrouillé)
  const SVG_TEL = `<svg viewBox="0 0 80 164" aria-hidden="true">
  <defs>
    <linearGradient id="ip-cadre" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c3cbc6"/><stop offset=".3" stop-color="#4b5450"/><stop offset=".7" stop-color="#2a302d"/><stop offset="1" stop-color="#9aa39d"/></linearGradient>
    <linearGradient id="ip-fond" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#0f3b29"/><stop offset=".5" stop-color="#071a12"/><stop offset="1" stop-color="#030a07"/></linearGradient>
    <radialGradient id="ip-aura" cx=".7" cy=".25" r=".6"><stop offset="0" stop-color="#34d399" stop-opacity=".45"/><stop offset="1" stop-color="#34d399" stop-opacity="0"/></radialGradient>
  </defs>
  <rect x="1" y="1" width="78" height="162" rx="13" fill="url(#ip-cadre)"/>
  <rect x="3" y="3" width="74" height="158" rx="11.5" fill="#050706"/>
  <rect x="5.5" y="5.5" width="69" height="153" rx="9.5" fill="url(#ip-fond)"/>
  <rect x="5.5" y="5.5" width="69" height="153" rx="9.5" fill="url(#ip-aura)"/>
  <rect x="30" y="10" width="20" height="5.5" rx="2.75" fill="#000"/>
  <text x="40" y="46" text-anchor="middle" font-family="Archivo, system-ui, sans-serif" font-size="21" font-weight="600" fill="#eaf6ef">12:08</text>
  <text x="40" y="56" text-anchor="middle" font-family="Archivo, system-ui, sans-serif" font-size="5.6" fill="#b8c8bf">mercredi 9 décembre</text>
  <rect x="10" y="96" width="60" height="16" rx="5" fill="#ffffff" fill-opacity=".12"/>
  <rect x="13.5" y="99.5" width="9" height="9" rx="2.4" fill="#34d399"/>
  <text x="16" y="106.6" font-family="JetBrains Mono, monospace" font-size="5.5" font-weight="700" fill="#06120c">&gt;_</text>
  <rect x="26" y="100.5" width="26" height="2.6" rx="1.3" fill="#eaf6ef" fill-opacity=".8"/>
  <rect x="26" y="105.5" width="38" height="2.2" rx="1.1" fill="#eaf6ef" fill-opacity=".4"/>
  <rect x="28" y="152" width="24" height="1.8" rx=".9" fill="#eaf6ef" fill-opacity=".7"/>
  <path d="M5.5 60 L74.5 20 L74.5 44 L5.5 84Z" fill="#fff" opacity=".05"/>
</svg>`;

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
  place(tasse, cw / 2 - sw * 0.5, bas - 14 * u, 18 * u, 16.6 * u);
  tasse.innerHTML = SVG_TASSE;
  [0, 1, 2].forEach((i) => {
    const v = el("div", "intro-volute", tasse);
    v.innerHTML = SVG_VOLUTE;
    v.style.left = (30 + i * 11) + "%";
    plus(v.animate([
      { transform: "translateY(0) scaleY(0.7)", opacity: 0 },
      { opacity: 0.8, offset: 0.3 },
      { transform: `translateY(${px(-8 * u)}) scaleY(1.15)`, opacity: 0 },
    ], { duration: 2000, delay: i * 520, iterations: Infinity, easing: "ease-out" }));
  });
  // une grande monstera en pot, à droite
  const plante = el("div", "intro-plante", monde);
  const pH = 46 * u, pL = pH * 220 / 300;
  place(plante, cw / 2 + sw * 0.47, bas + 3 * u - pH, pL, pH);
  plante.innerHTML = SVG_PLANTE;
  // un téléphone posé à plat, devant à gauche, écran allumé
  const tel = el("div", "intro-tel", monde);
  const telL = sw * 0.07;
  place(tel, cw / 2 - sw * 0.52, clavierY - clavierH * 0.25, telL, telL * 2.05);
  tel.innerHTML = SVG_TEL;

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
