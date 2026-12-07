/* =========================================================
   MODE SOMBRE + TRANSITION « PIRATAGE »
   Au clic sur l'interrupteur, des lignes de code tombent sur la page
   (pluie façon Matrix), recouvrent l'écran, le thème change en dessous,
   puis la pluie s'écoule et révèle la nouvelle page. ~1,3 s au total.
   ========================================================= */
(() => {
  const racine = document.documentElement;
  const bouton = document.getElementById("theme-switch");
  if (!bouton) return;

  const CLE = "theme";
  const reduit = window.matchMedia("(prefers-reduced-motion: reduce)");
  const metaCouleur = document.querySelector('meta[name="theme-color"]');
  let enCours = false;

  const estSombre = () => racine.getAttribute("data-theme") === "sombre";

  function appliquer(sombre) {
    if (sombre) racine.setAttribute("data-theme", "sombre");
    else racine.removeAttribute("data-theme");
    bouton.setAttribute("aria-checked", String(sombre));
    if (metaCouleur) metaCouleur.setAttribute("content", sombre ? "#070d0a" : "#0f1a15");
    try { localStorage.setItem(CLE, sombre ? "sombre" : "clair"); } catch (e) {}
  }

  // état initial (déjà posé par theme-init.js, on synchronise juste l'interrupteur)
  bouton.setAttribute("aria-checked", String(estSombre()));

  bouton.addEventListener("click", () => {
    if (enCours) return;
    const versSombre = !estSombre();
    bouton.setAttribute("aria-checked", String(versSombre)); // l'interrupteur bascule tout de suite
    if (reduit.matches) { appliquer(versSombre); return; }
    pluie(versSombre);
  });

  /* ----- La pluie de code ----- */
  const FRAGMENTS = [
    "sudo rm -rf /", "nmap -sV 10.0.0.1", "0xDEADBEEF", "root@kali:~#", "chmod 777", "SELECT * FROM users;",
    "' OR 1=1 --", "<script>alert(1)</script>", "ssh root@target", "exploit/multi/handler", "hashcat -m 0",
    "nc -lvnp 4444", "cat /etc/shadow", "FLAG{h4ck3d}", "01001000 01000001", "ACCESS_GRANTED", "whoami",
    "curl -X POST", "base64 -d", "john --wordlist", "msfconsole", "ping -c 4", "{}[]();<>/=$#"
  ];
  const ALPHABET = FRAGMENTS.join("").replace(/\s/g, "") + "アイウエオカキクケコサシスセソタチツテト0123456789";

  function pluie(versSombre) {
    enCours = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const L = window.innerWidth, H = window.innerHeight;
    const mobile = L < 700;
    const taille = mobile ? 14 : 16;            // taille d'un caractère
    const cols = Math.ceil(L / taille);
    const lignes = Math.ceil(H / taille) + 1;

    const canvas = document.createElement("canvas");
    canvas.className = "pluie-code";
    canvas.setAttribute("aria-hidden", "true");
    canvas.width = L * dpr; canvas.height = H * dpr;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.font = `600 ${taille - 2}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textBaseline = "top";

    const DESCENTE = 620;   // temps pour que la pluie couvre l'écran
    const RETRAIT = 560;    // temps pour qu'elle s'écoule
    const PAUSE = 140;      // écran couvert, le thème change
    const total = DESCENTE + PAUSE + RETRAIT;

    // chaque colonne : un fragment de code, un léger décalage de départ, une vitesse
    const colonnes = Array.from({ length: cols }, () => {
      const frag = FRAGMENTS[(Math.random() * FRAGMENTS.length) | 0].replace(/\s/g, "_");
      const debut = (Math.random() * frag.length) | 0;
      return {
        texte: Array.from({ length: lignes }, (_, i) => frag[(debut + i) % frag.length]),
        retard: Math.random() * 0.35,           // fraction de la phase
        retard2: Math.random() * 0.35
      };
    });

    const message = versSombre ? "> ACCÈS ROOT ACCORDÉ · mode sombre activé" : "> SYSTÈME RESTAURÉ · mode clair";
    let change = false;
    const t0 = performance.now();

    function image(maintenant) {
      const t = maintenant - t0;
      ctx.clearRect(0, 0, L, H);

      for (let c = 0; c < cols; c++) {
        const col = colonnes[c];
        // tête de la pluie (descente) et queue (retrait), en pixels
        const p1 = Math.min(1, Math.max(0, (t / DESCENTE - col.retard) / (1 - col.retard * 0.9)));
        const tete = p1 * (H + taille * 6);
        const p2 = Math.min(1, Math.max(0, ((t - DESCENTE - PAUSE) / RETRAIT - col.retard2) / (1 - col.retard2 * 0.9)));
        const queue = p2 * (H + taille * 8);
        if (tete <= queue) continue;

        const x = c * taille;
        // le rideau sombre derrière les caractères
        ctx.fillStyle = "#030806";
        ctx.fillRect(x, queue, taille + 1, Math.min(tete, H) - queue);

        const premiere = Math.max(0, Math.floor(queue / taille));
        const derniere = Math.min(lignes - 1, Math.floor(tete / taille));
        for (let r = premiere; r <= derniere; r++) {
          const y = r * taille;
          const dist = (tete - y) / taille;    // distance à la tête, en caractères
          let ch = col.texte[r];
          if (Math.random() < 0.04) ch = ALPHABET[(Math.random() * ALPHABET.length) | 0];
          if (dist < 1.2) ctx.fillStyle = "#eafff4";           // tête blanche
          else if (dist < 6) ctx.fillStyle = "#34d399";
          else ctx.fillStyle = `rgba(16, 185, 129, ${Math.max(0.28, 0.9 - dist / 40)})`;
          ctx.fillText(ch, x + 2, y);
        }
      }

      // le changement de thème, caché sous la pluie
      if (!change && t >= DESCENTE) { appliquer(versSombre); change = true; }

      // message au centre pendant que l'écran est couvert
      if (t > DESCENTE * 0.7 && t < DESCENTE + PAUSE + RETRAIT * 0.45) {
        const fs = mobile ? 13 : 17;
        ctx.font = `600 ${fs}px "JetBrains Mono", ui-monospace, monospace`;
        const lw = Math.min(ctx.measureText(message).width + 36, L - 24);
        ctx.fillStyle = "rgba(3, 8, 6, 0.92)";
        ctx.fillRect((L - lw) / 2, H / 2 - fs * 1.4, lw, fs * 2.8);
        ctx.strokeStyle = "#34d399";
        ctx.strokeRect((L - lw) / 2 + 0.5, H / 2 - fs * 1.4 + 0.5, lw - 1, fs * 2.8 - 1);
        ctx.fillStyle = "#34d399";
        ctx.textAlign = "center";
        ctx.fillText(message, L / 2, H / 2 - fs * 0.55, L - 48);
        ctx.textAlign = "start";
        ctx.font = `600 ${taille - 2}px "JetBrains Mono", ui-monospace, monospace`;
      }

      if (t < total) requestAnimationFrame(image);
      else { canvas.remove(); enCours = false; }
    }
    requestAnimationFrame(image);
  }
})();
