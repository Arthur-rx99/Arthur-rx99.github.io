/* =========================================================
   INTRO 3D : la caméra tourne autour du bureau puis plonge dans l'écran.
   La scène (intro3d/) est modélisée et éclairée dans Blender : la lumière est
   déjà calculée dans les textures, il ne reste qu'à les afficher en WebGL.
   Le canvas est posé AU-DESSUS d'une vraie copie de l'accueil et laisse un trou
   à la place de la dalle : la page est donc réellement dans l'écran, et la fin
   de la plongée la dépose pile sur la vraie page.
   Passer : clic, touche, molette, glisser, ou le bouton « Passer ».
   Pour refaire la scène : scripts/intro-3d/.
   ========================================================= */
(() => {
  const racine = document.documentElement;
  if (!racine.classList.contains("intro-on")) return;
  const intro = document.getElementById("intro");
  if (!intro || !intro.animate || !window.introScene) { terminer(); return; }
  intro.classList.add("intro-js");
  const sombre = racine.dataset.theme === "sombre";

  /* ----- repères de la scène, en mètres (mêmes valeurs que scripts/intro-3d/scene.py) ----- */
  const DALLE = { l: 0.8, h: 0.5, y: 0.06, z: 1.145 };
  const TASSE = [-0.6, -0.02, 0.825];
  const ECHELLE = 6000;

  const cw = intro.clientWidth, H = intro.clientHeight;
  const portrait = cw / H < 1.15;
  const champ = (portrait ? 50 : 32) * Math.PI / 180;   // angle de vue vertical
  const P = Math.max(cw, H * 1.6);                       // largeur de la dalle à l'arrivée : elle couvre la fenêtre
  const PH = P / 1.6;

  /* ----- construction ----- */
  const anims = [];
  const plus = (a) => { anims.push(a); return a; };
  const px = (v) => Math.round(v * 10) / 10 + "px";
  const el = (tag, cls, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; parent && parent.appendChild(n); return n; };

  // la dalle, dessinée à sa taille finale puis réduite : la page reste nette à l'arrivée
  const vitre = el("div", "intro-vitre", intro);
  vitre.setAttribute("aria-hidden", "true");
  Object.assign(vitre.style, { width: P + "px", height: PH + "px" });

  // 1) copie de l'accueil, au centre de la dalle
  const copie = el("div", "intro-copie", vitre);
  copie.inert = true;
  el("div", "hero intro-fond", copie);
  const page = el("div", "intro-page", copie);
  Object.assign(page.style, { width: cw + "px", height: H + "px", left: (P - cw) / 2 + "px", top: (PH - H) / 2 + "px" });
  ["nav", "theme-switch"].forEach((id) => { const n = document.getElementById(id); if (n) page.appendChild(n.cloneNode(true)); });
  const hero = document.getElementById("accueil");
  const contenu = hero && hero.querySelector(".hero-content");
  if (contenu) el("section", "hero", page).appendChild(contenu.cloneNode(true));
  // theme.js n'a pas encore réglé l'interrupteur : la copie doit déjà montrer le bon côté
  copie.querySelectorAll(".theme-switch").forEach((n) => n.setAttribute("aria-checked", String(sombre)));
  copie.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  copie.querySelectorAll("[data-term-ouvrir]").forEach((n) => n.removeAttribute("data-term-ouvrir"));

  // 2) une fenêtre de terminal qui se connecte
  const term = el("div", "intro-term", vitre);
  term.style.fontSize = px(P * 0.021);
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

  const toile = el("canvas", "intro-toile", intro);
  toile.setAttribute("aria-hidden", "true");
  const passer = el("button", "intro-passer", intro);
  passer.type = "button";
  passer.innerHTML = "Passer l'intro <kbd>Échap</kbd>";

  /* ----- petites matrices 4×4 (rangées par colonnes) ----- */
  const mul = (a, b) => {
    const r = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++)
      r[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3];
    return r;
  };
  const norme = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const point = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function camera(pos, cible, roulis) {
    const f = 1 / Math.tan(champ / 2), n = 0.05, l = 20;
    const proj = [f * H / cw, 0, 0, 0, 0, f, 0, 0, 0, 0, (l + n) / (n - l), -1, 0, 0, 2 * l * n / (n - l), 0];
    const z = norme([pos[0] - cible[0], pos[1] - cible[1], pos[2] - cible[2]]);
    const x0 = norme(croix([0, 0, 1], z)), y0 = croix(z, x0);
    const c = Math.cos(roulis), s = Math.sin(roulis);
    const x = x0.map((v, i) => v * c + y0[i] * s), y = y0.map((v, i) => v * c - x0[i] * s);
    const vue = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -point(x, pos), -point(y, pos), -point(z, pos), 1];
    return { m: mul(proj, vue), x, y };
  }

  /* ----- la chorégraphie : un seul mouvement, sans arrêt -----
     La caméra arrive de trois quarts, en hauteur, tourne autour du bureau en
     avançant, se retrouve face à l'écran et continue droit dedans. La distance
     diminue à vitesse constante (échelle logarithmique) puis freine à l'arrivée. */
  const DUREE = 3600, T_FONDU = 350;
  const D1 = (H / 2) / Math.tan(champ / 2) * DALLE.l / P;         // la dalle couvre exactement la fenêtre
  const D0 = portrait ? 4.2 : 3.2;
  const lisse = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const zoom = (t) => 0.35 * (1 - (1 - t) * (1 - t)) + 0.65 * t * t * (3 - 2 * t);
  const distance = (t) => D0 * Math.pow(D1 / D0, zoom(t));
  function pose(t) {
    const g = Math.pow(1 - Math.min(1, zoom(t) / 0.78), 2);       // 1 → 0 : l'orbite finit avant d'entrer
    const d = distance(t), a = -0.86 * g, e = 0.46 * g;
    const v = lisse(zoom(t) / 0.7);                               // on vise le bureau, puis la dalle
    const cible = [0.06 * (1 - v), DALLE.y * v - 0.05 * (1 - v), 0.86 + (DALLE.z - 0.86) * v];
    return camera([
      cible[0] + d * Math.sin(a) * Math.cos(e),
      cible[1] - d * Math.cos(a) * Math.cos(e),
      cible[2] + d * Math.sin(e)], cible, 0.035 * g);
  }
  const quand = (d) => { for (let i = 0; i <= 200; i++) if (distance(i / 200) <= d) return DUREE * i / 200; return DUREE; };

  // place la page HTML exactement dans la dalle 3D
  function poserVitre(m) {
    const k = DALLE.l / P, ox = -DALLE.l / 2, oz = DALLE.z + DALLE.h / 2;
    const col = (x, y, z, w) => {
      const X = m[0] * x + m[4] * y + m[8] * z + m[12] * w, Y = m[1] * x + m[5] * y + m[9] * z + m[13] * w;
      const W = m[3] * x + m[7] * y + m[11] * z + m[15] * w;
      return [(X + W) * cw / 2, (W - Y) * H / 2, W];
    };
    const a = col(k, 0, 0, 0), b = col(0, 0, -k, 0), c = col(ox, DALLE.y, oz, 1), w = c[2];
    vitre.style.transform = `matrix3d(${[a[0], a[1], 0, a[2], b[0], b[1], 0, b[2], 0, 0, w, 0, c[0], c[1], 0, w].map((v) => (v / w).toFixed(9)).join(",")})`;
  }

  /* ----- affichage WebGL ----- */
  let gl, U, plages, vao, vaoLibre, volutes;
  function programme(vs, fs) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  function preparer([brut, ...images]) {
    gl = toile.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 absent");
    const r = Math.min(devicePixelRatio || 1, 2);
    toile.width = Math.round(cw * r); toile.height = Math.round(H * r);
    gl.viewport(0, 0, toile.width, toile.height);

    // mode : 0 objets, 1 pièce (sol quadrillé, fondu au loin), 2 trou de la dalle, 3 vapeur
    const p = programme(`
      layout(location=0) in vec3 pos; layout(location=1) in vec2 uv;
      uniform mat4 cam; uniform float echelle; out vec2 vUv; out vec3 vPos;
      void main() { vUv = uv; vPos = pos * echelle; gl_Position = cam * vec4(vPos, 1.); }`, `
      in vec2 vUv; in vec3 vPos; uniform sampler2D tex; uniform int mode; uniform vec3 fond; uniform vec4 grille; uniform float temps;
      out vec4 c;
      float bruit(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
      void main() {
        if (mode == 2) { c = vec4(0.); return; }
        if (mode == 3) {
          float y = vUv.y, x = vUv.x - .5, a = 0.;
          for (int i = 0; i < 3; i++) {
            float f = float(i), cx = (f - 1.) * .13 + (.05 + .13 * y) * sin(y * (6. + f) - temps * (2.1 + f * .3) + f * 2.1);
            a += smoothstep(.03 + .1 * y, 0., abs(x - cx)) * (.6 + .4 * sin(y * 9. - temps * 3. + f * 1.7));
          }
          a *= smoothstep(0., .12, y) * pow(1. - y, 1.6) * .16; c = vec4(vec3(a), a); return;
        }
        vec3 t = texture(tex, vUv).rgb;
        if (mode == 1) {
          if (vPos.y < .799) {
            vec2 g = vPos.xy / .3, e = max(fwidth(g), 1e-4), d = abs(fract(g - .5) - .5) / e;
            float l = max(1. - min(d.x / 1.2, 1.), 1. - min(d.y / 1.2, 1.)) * min(1., .16 / max(e.x, e.y));
            t = mix(t, grille.rgb, l * grille.a * smoothstep(3.6, .6, length(vPos.xy - vec2(0., -.4))));
          }
          t = mix(t, fond, max(smoothstep(1.8, 4.6, abs(vPos.x)), smoothstep(1.7, 3.1, vPos.z)));
        }
        c = vec4(t + (bruit(gl_FragCoord.xy) - .5) / 200., 1.);
      }`);
    gl.useProgram(p);
    U = {}; ["cam", "echelle", "tex", "mode", "fond", "grille", "temps"].forEach((n) => { U[n] = gl.getUniformLocation(p, n); });
    gl.uniform3fv(U.fond, sombre ? [0.016, 0.031, 0.024] : [0.875, 0.898, 0.867]);
    gl.uniform4fv(U.grille, sombre ? [0.2, 0.83, 0.6, 0.3] : [0.03, 0.44, 0.29, 0.26]);

    // géométrie : en-tête (sommets, indices, 3 plages), sommets, indices
    const t = new Uint32Array(brut, 0, 8), oct = t[0] * 12;
    plages = [[t[2], t[3]], [t[4], t[5]], [t[6], t[7]]];
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(brut, 32, oct), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 12, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 12, 8);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(brut, 32 + oct, t[1] * 2), gl.STATIC_DRAW);

    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    images.forEach((im, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      im.close();
    });
    volutes = gl.createBuffer(); vaoLibre = gl.createVertexArray();
    gl.bindVertexArray(vaoLibre); gl.bindBuffer(gl.ARRAY_BUFFER, volutes);
    gl.bufferData(gl.ARRAY_BUFFER, 40 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(...(sombre ? [0.016, 0.031, 0.024] : [0.875, 0.898, 0.867]), 1);
  }
  const rect = new Float32Array(40);

  function dessiner(ms) {
    const { m, x } = pose(Math.min(1, ms / DUREE));
    poserVitre(m);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.cam, false, m);
    gl.uniform1f(U.temps, ms / 1000);
    // le trou de la dalle et le panneau de vapeur (toujours face à la caméra)
    const { l, h, y, z } = DALLE, w = 0.055, [tx, ty, tz] = TASSE;
    rect.set([-l / 2, y, z - h / 2, 0, 0, l / 2, y, z - h / 2, 1, 0, -l / 2, y, z + h / 2, 0, 1, l / 2, y, z + h / 2, 1, 1,
      tx - x[0] * w, ty - x[1] * w, tz, 0, 0, tx + x[0] * w, ty + x[1] * w, tz, 1, 0,
      tx - x[0] * w, ty - x[1] * w, tz + 0.2, 0, 1, tx + x[0] * w, ty + x[1] * w, tz + 0.2, 1, 1]);
    gl.bindVertexArray(vaoLibre);
    gl.bindBuffer(gl.ARRAY_BUFFER, volutes);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, rect);
    gl.uniform1f(U.echelle, 1);
    gl.uniform1i(U.mode, 2);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(vao);
    gl.uniform1f(U.echelle, 1 / ECHELLE);
    [2, 1, 0].forEach((i) => {
      gl.uniform1i(U.mode, i === 0 ? 1 : 0);
      gl.uniform1i(U.tex, i);
      gl.drawElements(gl.TRIANGLES, plages[i][1], gl.UNSIGNED_SHORT, plages[i][0] * 2);
    });
    gl.bindVertexArray(vaoLibre);
    gl.uniform1f(U.echelle, 1);
    gl.uniform1i(U.mode, 3);
    gl.enable(gl.BLEND); gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLE_STRIP, 4, 4);
    gl.disable(gl.BLEND); gl.depthMask(true);
  }

  /* ----- ce qui se passe sur l'écran pendant le trajet ----- */
  function animerEcran() {
    const tAccueil = quand(portrait ? 1.8 : 1.75);
    const glisse = [{ transform: "translateX(0)" }, { transform: "translateX(101%)" }];
    const taper = (i, debut) => {
      const [, texte, vitesse] = lignes[i], { ligne, cache } = caches[i];
      plus(ligne.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: debut, fill: "both" }));
      plus(cache.animate(glisse, vitesse
        ? { duration: texte.length * vitesse, delay: debut, fill: "both", easing: `steps(${texte.length}, end)` }
        : { duration: 1, delay: debut, fill: "both" }));
    };
    taper(0, 250); taper(1, 850); taper(2, 1000);
    plus(curseur.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: 1000 + lignes[2][1].length * 26, fill: "both" }));
    // l'accueil remplace le terminal en fondu, sans que la caméra ralentisse
    plus(term.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, delay: tAccueil - 100, fill: "forwards", easing: "ease-in-out" }));
    plus(copie.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: tAccueil, fill: "both", easing: "ease-in-out" }));
    plus(reflet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: quand(1.25), fill: "forwards", easing: "ease-in" }));
    anims.forEach((a) => a.pause());
  }

  /* ----- lecture : une seule horloge pour le canvas, la page et le terminal ----- */
  let fini = false, temps = 0, avant = 0;
  function aller(ms) {
    temps = ms;
    anims.forEach((a) => { a.currentTime = ms; });
    dessiner(ms);
  }
  function image(t) {
    if (fini) return;
    // une image en retard ralentit la caméra au lieu de la faire sauter
    if (avant) temps += Math.min(t - avant, 40);
    avant = t;
    aller(Math.min(temps, DUREE));
    if (temps >= DUREE) sortir(T_FONDU); else requestAnimationFrame(image);
  }
  const auPlus = (ms, p) => Promise.race([p, new Promise((_, non) => setTimeout(() => non(new Error("trop long")), ms))]);
  const polices = document.fonts ? Promise.race([document.fonts.ready, new Promise((ok) => setTimeout(ok, 900))]) : null;
  // connexion trop lente ou pas de WebGL : on montre le site, sans intro
  Promise.all([auPlus(3500, window.introScene), polices]).then(([scene]) => {
    if (fini) return;
    preparer(scene);
    animerEcran();
    aller(0); // première image : tout est envoyé à la carte graphique avant de partir
    intro.classList.add("intro-prete");
    requestAnimationFrame(() => requestAnimationFrame(image));
  }).catch(() => sortir(260));
  toile.addEventListener("webglcontextlost", () => sortir(200));

  /* ----- sortie (fin normale ou « passer ») ----- */
  function sortir(duree) {
    if (fini) return;
    fini = true;
    retirerEcouteurs();
    intro.classList.add("intro-sortie"); // reste affichée pendant le fondu
    racine.classList.add("intro-faite");
    racine.classList.remove("intro-on");  // la vraie page reprend la main (les champs se découvrent)
    const f = intro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: duree, easing: "ease-out", fill: "forwards" });
    f.onfinish = () => {
      anims.forEach((a) => a.cancel());
      const perdre = gl && gl.getExtension("WEBGL_lose_context");
      intro.remove();
      if (perdre) perdre.loseContext(); // rend la mémoire graphique
    };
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
  addEventListener("resize", passerVite);
  function retirerEcouteurs() {
    removeEventListener("keydown", surTouche, true);
    removeEventListener("wheel", bloquer, { capture: true });
    removeEventListener("touchmove", bloquer, { capture: true });
    removeEventListener("resize", passerVite);
  }

  try { sessionStorage.setItem("intro-vue", "1"); } catch (e) {}
})();
