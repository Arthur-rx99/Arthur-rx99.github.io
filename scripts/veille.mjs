// =========================================================
// VEILLE AUTOMATIQUE : le phishing à l'ère de l'IA
// Lancé chaque jour par .github/workflows/veille.yml (Node 20, aucune dépendance).
// 1. lit les flux RSS / Atom de sources fiables,
// 2. garde les articles qui parlent de phishing et de ses variantes,
// 3. fusionne avec data/veille.json (historique) et réécrit le fichier.
// Le site lit ensuite data/veille.json (veille.js) : aucun appel externe côté visiteur.
// =========================================================
import { readFile, writeFile } from "node:fs/promises";

const FICHIER = new URL("../data/veille.json", import.meta.url);
const MAX_PAR_LANGUE = 30;    // taille de l'historique gardé, par langue
const MAX_AGE_JOURS = 120;    // on oublie ce qui est plus vieux

export const SOURCES = [
  { nom: "CERT-FR", url: "https://cert.cyber.gouv.fr/cti/feed/", langue: "fr", cyber: true },
  { nom: "CERT-FR", url: "https://cert.cyber.gouv.fr/actualite/feed/", langue: "fr", cyber: true },
  { nom: "Cybermalveillance.gouv.fr", url: "https://www.cybermalveillance.gouv.fr/feed/atom-flux-actualites", langue: "fr" },
  { nom: "ZATAZ", url: "https://www.zataz.com/feed/", langue: "fr", cyber: true },
  { nom: "Le Monde Informatique", url: "https://www.lemondeinformatique.fr/flux-rss/thematique/securite/rss.xml", langue: "fr" },
  { nom: "BleepingComputer", url: "https://www.bleepingcomputer.com/feed/", langue: "en", cyber: true },
  { nom: "The Hacker News", url: "https://feeds.feedburner.com/TheHackersNews", langue: "en", cyber: true },
  { nom: "Malwarebytes", url: "https://www.malwarebytes.com/blog/feed/index.xml", langue: "en" },
  { nom: "KnowBe4", url: "https://blog.knowbe4.com/rss.xml", langue: "en" },
];

// mots-clés (sans accents, en minuscules) et l'axe de veille qu'ils signalent
export const AXES = [
  { axe: "Quishing", mots: ["quishing", "qr code", "qr-code", "code qr", "codes qr"] },
  { axe: "Smishing", mots: ["smishing", "sms frauduleux", "faux sms", "sms phishing"] },
  { axe: "Vishing", mots: ["vishing", "voice phishing", "clonage de voix", "voix clonee", "voice clon", "cloned voice", "deepfake"] },
  { axe: "MFA", mots: ["evilginx", "adversary-in-the-middle", "aitm", "mfa bypass", "contournement de la mfa", "double authentification", "session cookie", "cookie de session"] },
  { axe: "Défenses", mots: ["passkey", "fido2", "dmarc", "anti-phishing", "anti-hameconnage"] },
  { axe: "IA", mots: ["ai-generated phishing", "ai phishing", "phishing genere par ia", "phishing par ia", "llm phishing", "ai-powered phishing"] },
  { axe: "Phishing", mots: ["phishing", "hameconnage", "spear-phishing", "phishing kit", "phishing-as-a-service", "phaas", "credential harvesting", "faux site", "page de connexion frauduleuse", "business email compromise", "fraude au president"] },
];

// actu cyber générale : pour les flux qui ne parlent pas que de sécurité, il faut un de ces mots
export const MOTS_CYBER = ["cyber", "ransomware", "rancongiciel", "vulnerab", "faille", "piratage", "pirate", "hacker", "fuite de donnees", "data breach", "breach", "malware", "logiciel malveillant", "cve-", "zero-day", "0-day", "exploit", "backdoor", "porte derobee", "ddos", "espionnage", "spyware", "logiciel espion", "infostealer", "botnet", "patch", "correctif", "attaque"];

const sansAccents = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const ENTITES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…", ndash: "–", mdash: "—", laquo: "«", raquo: "»", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç" };
export function nettoyer(t = "") {
  return t
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITES[n.toLowerCase()] ?? m)
    .replace(/<[^>]+>/g, " ")          // balises révélées après décodage (&lt;p&gt;)
    .replace(/\s+/g, " ")
    .trim();
}

function balise(bloc, ...noms) {
  for (const nom of noms) {
    const m = bloc.match(new RegExp(`<${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</${nom}>`, "i"));
    if (m) return m[1];
  }
  return "";
}

function lienAtom(bloc) {
  const liens = [...bloc.matchAll(/<link\b([^>]*)\/?>/gi)].map((m) => m[1]);
  const alt = liens.find((a) => /rel=["']alternate["']/i.test(a)) ?? liens.find((a) => !/rel=/i.test(a)) ?? liens[0];
  const href = alt?.match(/href=["']([^"']+)["']/i);
  return href ? href[1] : nettoyer(balise(bloc, "link"));
}

// lit un flux RSS 2.0 ou Atom, renvoie [{ titre, lien, date, resume }]
export function lireFlux(xml) {
  const atom = /<feed[\s>]/i.test(xml) && !/<rss[\s>]/i.test(xml);
  const blocs = [...xml.matchAll(atom ? /<entry[\s>][\s\S]*?<\/entry>/gi : /<item[\s>][\s\S]*?<\/item>/gi)].map((m) => m[0]);
  return blocs.map((b) => ({
    titre: nettoyer(balise(b, "title")),
    lien: (atom ? lienAtom(b) : nettoyer(balise(b, "link")) || nettoyer(balise(b, "guid"))).trim(),
    date: lireDate(nettoyer(balise(b, "pubDate", "published", "updated", "dc:date"))),
    resume: nettoyer(balise(b, "description", "summary", "content")),
  }));
}

export function lireDate(t) {
  if (!t) return null;
  // Cybermalveillance publie « 2026-12-09 10:00:36 » sans fuseau : on le lit en heure de Paris (UTC+1 en hiver)
  const brute = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(t) ? t.replace(" ", "T") + "+01:00" : t;
  const d = new Date(brute);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function classer(article, source = {}) {
  const texte = sansAccents(`${article.titre} ${article.resume}`);
  const titre = sansAccents(article.titre);
  // le mot doit apparaître dans le titre, ou au moins deux fois dans le texte, pour éviter les hors-sujet
  for (const { axe, mots } of AXES) {
    for (const mot of mots) {
      if (titre.includes(mot)) return axe;
    }
  }
  for (const { axe, mots } of AXES) {
    const n = mots.reduce((s, mot) => s + texte.split(mot).length - 1, 0);
    if (n >= 2) return axe;
  }
  if (source.cyber || MOTS_CYBER.some((m) => titre.includes(m))) return "Actu cyber";
  return null;
}

const couper = (t, n) => (t.length <= n ? t : t.slice(0, t.lastIndexOf(" ", n)).replace(/[\s,;:.–-]+$/, "") + "…");

async function telecharger(source) {
  const r = await fetch(source.url, {
    headers: { "user-agent": "veille-portfolio (GitHub Actions; +https://arthur-rx99.github.io/)", accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" },
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

export function fusionner(anciens, nouveaux, maintenant = new Date()) {
  const limite = maintenant.getTime() - MAX_AGE_JOURS * 864e5;
  const parLien = new Map();
  for (const a of [...nouveaux, ...anciens]) {
    if (!a.lien || parLien.has(a.lien)) continue;
    if (a.date && new Date(a.date).getTime() < limite) continue;
    parLien.set(a.lien, a);
  }
  const tries = [...parLien.values()].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  // on garde un historique par langue, en gardant de la place pour le phishing
  const garder = [];
  for (const langue of ["fr", "en"]) {
    const l = tries.filter((a) => a.langue === langue);
    const phishing = l.filter((a) => a.axe !== "Actu cyber").slice(0, MAX_PAR_LANGUE / 2);
    const actu = l.filter((a) => a.axe === "Actu cyber").slice(0, MAX_PAR_LANGUE - phishing.length);
    garder.push(...phishing, ...actu);
  }
  return garder.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

async function main() {
  let anciens = [];
  try { anciens = JSON.parse(await readFile(FICHIER, "utf8")).articles ?? []; } catch { /* premier lancement */ }

  const nouveaux = [];
  const etat = [];
  for (const source of SOURCES) {
    try {
      const articles = lireFlux(await telecharger(source));
      let gardes = 0;
      for (const a of articles) {
        if (!a.titre || !/^https:\/\//.test(a.lien)) continue;
        const axe = classer(a, source);
        if (!axe) continue;
        gardes++;
        nouveaux.push({ titre: a.titre, lien: a.lien, source: source.nom, langue: source.langue, date: a.date, axe, extrait: a.resume.length >= 60 ? couper(a.resume, 220) : "" });
      }
      etat.push({ source: source.nom, url: source.url, ok: true, lus: articles.length, gardes });
      console.log(`✓ ${source.nom} (${source.url}) : ${articles.length} lus, ${gardes} gardés`);
    } catch (e) {
      etat.push({ source: source.nom, url: source.url, ok: false, erreur: String(e.message ?? e) });
      console.warn(`✗ ${source.nom} (${source.url}) : ${e.message ?? e}`);
    }
  }

  const articles = fusionner(anciens, nouveaux);
  const avant = JSON.stringify(anciens);
  if (JSON.stringify(articles) === avant) {
    console.log("Rien de nouveau.");
    return;
  }
  const sources = [...new Set(SOURCES.map((s) => s.nom))];
  await writeFile(FICHIER, JSON.stringify({ miseAJour: new Date().toISOString(), sources, etat, articles }, null, 2) + "\n");
  console.log(`data/veille.json : ${articles.length} articles.`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
