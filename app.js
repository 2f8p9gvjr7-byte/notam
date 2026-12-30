var toastTimer = null; // déclaré en tête : toast() peut servir dès le démarrage
/* Décodeur Q-code NOTAM — interface.
   IMPORTANT : à chaque modification de l'appli, augmenter APP_VERSION ici
   ET VERSION dans sw.js (mêmes valeurs). C'est ce changement qui déclenche
   la mise à jour automatique sur les téléphones. */
const APP_VERSION = "4.9.75";

const $ = (s) => document.querySelector(s);
document.getElementById("version").textContent = "Version " + APP_VERSION;
let jsPDFpret = null; // déclaré ici : le tri peut être lancé dès le démarrage
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------- Dates en heure de Paris ---------- */
const TZ = "Europe/Paris";
const fJour = (ms) => new Date(ms).toLocaleDateString("fr-FR", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
const fHeure = (ms) => new Date(ms).toLocaleTimeString("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const fUTC = (ms) => new Date(ms).toISOString().slice(11, 16);
const fDate = (ms) => ms === Infinity ? "permanent" : `${fJour(ms)} ${fHeure(ms)}`;
const fDateLongue = (ms) => new Date(ms).toLocaleDateString("fr-FR", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }) + " à " + fHeure(ms);
function fPlage(a, b) {
  if (b === Infinity) return `${fDate(a)} → permanent`;
  return fJour(a) === fJour(b - 1) ? `${fJour(a)} · ${fHeure(a)} → ${fHeure(b)}` : `${fDate(a)} → ${fDate(b)}`;
}

/* ---------- Onglets ---------- */
/* 3 onglets : Briefing (trier), Carte, Outils (décoder, lexique, chercher, codes) */
const OUTILS = ["decoder", "lexique", "chercher", "liste"];
let dernierOutil = "decoder";
try { const o = localStorage.getItem("outil"); if (OUTILS.includes(o)) dernierOutil = o; } catch (e) {}
document.querySelectorAll(".onglets button").forEach((b) => {
  b.addEventListener("click", () => ouvrirOnglet(b.dataset.tab === "outils" ? dernierOutil : b.dataset.tab));
});
document.querySelectorAll(".sous-onglets button").forEach((b) => {
  b.addEventListener("click", () => ouvrirOnglet(b.dataset.outil));
});
function ouvrirOnglet(nom) {
  if (!document.getElementById("tab-" + nom)) nom = "trier";
  const outil = OUTILS.includes(nom);
  if (outil) { dernierOutil = nom; try { localStorage.setItem("outil", nom); } catch (e) {} }
  document.querySelectorAll(".onglets button").forEach((x) => x.classList.toggle("actif", outil ? x.dataset.tab === "outils" : x.dataset.tab === nom));
  document.querySelector(".sous-onglets").hidden = !outil;
  document.querySelectorAll(".sous-onglets button").forEach((x) => x.classList.toggle("actif", x.dataset.outil === nom));
  document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("actif", x.id === "tab-" + nom));
  try { localStorage.setItem("onglet", nom); } catch (e) {}
  if (nom === "carte" && window.majCarte) window.majCarte();
}

/* ---------- Saisie ---------- */
const saisie = $("#saisie");
const EXEMPLES = ["QRRCA", "QRTTT", "QRTCA", "QWBLW", "QWPLW", "QOLAS", "QACAH", "QATCH", "QMRLC", "QOBCE"];
const EXEMPLE_NOTAM = `LFFA-W1750/26
DU: 19 08 2026 04:31 AU: 24 10 2026 16:26
A) LFGB
Q) LFEE / QWBLW / IV / M / AW / 025/050 / 4744N00726E005
D) SR-1000 1200-SS
E) VOLTIGE SUR AD MULHOUSE-HABSHEIM:
AXE 020/200 LONGUEUR 2000M CENTRE SUR ARP: 474414N 0072547E
INFO: BALE INFO 130.905MHZ
HABSHEIM A/A 125.255MHZ
F) 2500FT AMSL
G) 5000FT AMSL`;

$("#exemples").innerHTML = EXEMPLES.map((c) => `<button data-c="${c}">${c}</button>`).join("") +
  `<button data-ex="1">Exemple NOTAM complet</button>`;
$("#exemples").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  saisie.value = b.dataset.ex ? EXEMPLE_NOTAM : b.dataset.c;
  afficher();
});
saisie.addEventListener("input", afficher);
$("#effacer").addEventListener("click", () => { saisie.value = ""; afficher(); saisie.focus(); });
$("#coller").addEventListener("click", async () => {
  try {
    const t = await navigator.clipboard.readText();
    if (t) { saisie.value = t; afficher(); }
  } catch (e) { toast("Touchez la bulle « Coller » qui apparaît, ou appui long dans le champ → Coller", 4500); saisie.focus(); }
});

function ajusterChamp() {
  const long = saisie.value.length > 14 || saisie.value.includes("\n");
  saisie.classList.toggle("long", long);
  saisie.style.height = "auto";
  saisie.style.height = Math.min(saisie.scrollHeight + 2, long ? 220 : 80) + "px";
  saisie.style.overflowY = saisie.scrollHeight > 220 ? "auto" : "hidden";
}

let minuterie = null;
function afficher() {
  const v = saisie.value;
  ajusterChamp();
  try { localStorage.setItem("derniere", v); } catch (e) {}
  clearInterval(minuterie);
  const zone = $("#resultat");
  if (!v.trim()) { zone.innerHTML = ""; return; }

  if (estNotamComplet(v)) {
    const blocs = decouperBriefing(v);
    if (blocs.length > 1) {
      zone.innerHTML = "";
      saisie.value = "";
      try { localStorage.setItem("derniere", ""); } catch (e) {}
      tTexte.value = v;
      ouvrirOnglet("trier");
      trier();
      window.scrollTo(0, 0);
      toast(`${blocs.length} NOTAM collés : je les trie pour vous`, 3000);
      return;
    }
    const un = blocs.length === 1 ? blocs[0] : v;
    zone.innerHTML = htmlNotam(un);
    minuterie = setInterval(() => { if (!document.hidden) zone.innerHTML = htmlNotam(un); }, 60000);
    return;
  }
  const r = decoder(v);
  if (!r) { zone.innerHTML = `<div class="erreur">Code non reconnu. Tapez 2 à 4 lettres (avec ou sans Q), ou collez le NOTAM entier.</div>`; return; }
  zone.innerHTML = htmlCode(r) + htmlLigneQ(r);
}

/* ---------- Carte du code Q ---------- */
function htmlCode(r) {
  if (r.erreur) return `<div class="erreur">${esc(r.erreur)}</div>`;
  const s = r.sujet, e = r.etat;
  const etatMin = r.etatTxt && !/^[A-Z]{2}/.test(r.etatTxt) ? r.etatTxt.charAt(0).toLowerCase() + r.etatTxt.slice(1) : r.etatTxt;
  const resume = r.sujetTxt && r.etatTxt ? `${esc(r.sujetTxt)} — ${esc(etatMin)}` : esc(r.sujetTxt || "");
  let html = `<div class="carte">
    <div class="code"><span class="q">Q</span><span class="s">${esc(s)}</span><span class="e">${esc(e || "··")}</span></div>
    <p class="resume">${resume}</p>
    <div class="ligne"><div class="k f">${esc(s[0] || "")}</div><div class="v">${esc(r.famille || "Famille inconnue")}<small>1re lettre : la grande famille</small></div></div>
    <div class="ligne"><div class="k s">${esc(s)}</div><div class="v">${esc(r.sujetTxt || "—")}<small>2e et 3e lettres : de quoi parle le NOTAM</small></div></div>`;
  if (e.length === 2) {
    html += `<div class="ligne"><div class="k e">${esc(e)}</div><div class="v">${esc(r.etatTxt)}<small>4e et 5e lettres : ce qui se passe</small></div></div>`;
  }
  if (r.conseil) {
    const alerte = e === "CA" || e === "LC" || e === "AS" || e === "AU";
    html += `<div class="conseil${alerte ? " alerte" : ""}">${esc(r.conseil)}</div>`;
  }
  return html + `</div>`;
}

function htmlLigneQ(r) {
  if (!r || !r.ligne) return "";
  const L = r.ligne;
  return `<div class="carte details"><h3>Reste de la ligne Q)</h3><dl>
    ${L.fir ? `<dt>FIR</dt><dd>${esc(L.fir)}</dd>` : ""}
    ${L.trafic ? `<dt>Trafic concerné</dt><dd>${esc(L.trafic)}</dd>` : ""}
    ${L.objet.length ? `<dt>Objet</dt><dd>${L.objet.map(esc).join("<br>")}</dd>` : ""}
    ${L.portee ? `<dt>Portée</dt><dd>${esc(L.portee)}</dd>` : ""}
    ${L.bas || L.haut ? `<dt>Limites (indicatives, voir F et G)</dt><dd>${esc(L.bas)} → ${esc(L.haut)}</dd>` : ""}
    ${L.position ? `<dt>Centre${L.rayon ? " et rayon" : ""}</dt><dd>${esc(L.position)}${L.rayon ? " — rayon " + esc(L.rayon) : ""}</dd>` : ""}
  </dl></div>`;
}

/* ---------- NOTAM complet ---------- */
function htmlNotam(texte) {
  const n = lireChamps(texte);
  const st = evaluerNotam(n);
  const renvoi = n.q && n.q.etat === "TT";
  let html = "";

  // 1. Statut
  let cls = st.etat, gros = "", detail = "";
  const prochaine = st.prochaines && st.prochaines[0];
  if (st.etat === "inconnu") {
    gros = "DATES NON TROUVÉES";
    detail = "Collez le NOTAM avec ses dates (DU / AU, ou champs B et C).";
  } else if (st.etat === "expire") {
    gros = "EXPIRÉ";
    detail = `Fin de validité : ${fDate(st.fin)}`;
  } else if (renvoi && st.etat !== "futur") {
    cls = "renvoi";
    gros = "SIMPLE RENVOI (TRIGGER)";
    detail = "Ce NOTAM est valide mais n'active rien : cherchez le NOTAM d'activation (état CA) de la zone.";
  } else if (st.etat === "actif") {
    gros = "EN VIGUEUR MAINTENANT";
    detail = st.courante[1] === Infinity ? "Permanent" : `Jusqu'à ${fDate(st.courante[1])}`;
    if (n.horaires && prochaine) detail += `<br>Plage suivante : ${fPlage(prochaine[0], prochaine[1])}`;
  } else if (st.etat === "futur") {
    gros = "PAS ENCORE EN VIGUEUR";
    detail = prochaine ? `Début : ${fPlage(prochaine[0], prochaine[1])}` : `Début : ${fDate(st.debut)}`;
  } else {
    gros = "PAS EN VIGUEUR EN CE MOMENT";
    detail = prochaine ? `Prochaine plage : ${fPlage(prochaine[0], prochaine[1])}` : "Plus de plage prévue avant la fin de validité.";
  }
  html += `<div class="statut-notam ${cls}"><div class="gros">${gros}</div><div class="detail">${detail}</div>
    <div class="heure">Vérifié à ${fHeure(st.now)} (heure de Paris) · actualisé chaque minute</div></div>`;

  if (n.id) html += `<p class="titre-id">${esc(n.id)}</p>`;

  // 2. Code Q
  if (n.q) html += htmlCode(n.q);

  // 3. Validité et horaires
  if (st.debut != null) {
    html += `<div class="carte details"><h3>Validité (heure de Paris)</h3><dl>
      <dt>Du</dt><dd>${fDateLongue(st.debut)} <small>(${fUTC(st.debut)} UTC)</small></dd>
      <dt>Au</dt><dd>${st.fin === Infinity ? "Permanent" : fDateLongue(st.fin) + ` <small>(${fUTC(st.fin)} UTC)</small>`}${n.estime ? " — date estimée, peut être prolongée" : ""}</dd>`;
    if (n.horaires) {
      const brut = n.sourceHoraires === "D" ? n.champs.D : "";
      html += `<dt>Horaires ${n.sourceHoraires === "D" ? "(champ D, en UTC)" : "(lus dans le texte E)"}</dt>
        <dd>${brut ? `<span class="texte-e">${esc(brut)}</span>` : "voir le texte ci-dessous"}</dd>`;
      if (st.prochaines && (st.prochaines.length || st.courante)) {
        const liste = [];
        if (st.courante && st.courante[1] !== Infinity) liste.push(`<li>En cours → ${fDate(st.courante[1])}</li>`);
        st.prochaines.forEach(([a, b]) => liste.push(`<li>${fPlage(a, b)}</li>`));
        html += `<dt>Prochaines plages</dt><dd><ul class="plages">${liste.join("")}</ul></dd>`;
      }
    } else if (n.champs.D) {
      html += `<dt>Horaires (champ D)</dt><dd><span class="texte-e">${esc(n.champs.D)}</span></dd>`;
    } else {
      html += `<dt>Horaires</dt><dd>Pas de champ D : en vigueur en continu sur toute la période.</dd>`;
    }
    html += `</dl>`;
    if (n.horaires && n.horaires.partiel) html += `<p class="note">⚠ Une partie de l'horaire n'a pas été comprise : lisez le champ D.</p>`;
    if (n.sourceHoraires === "E") html += `<p class="note">⚠ Horaires repérés automatiquement dans le texte : vérifiez-les.</p>`;
    if (n.champs.D && !n.horaires) html += `<p class="note">⚠ Horaire non interprété : statut calculé sur les seules dates de validité. Lisez le champ D.</p>`;
    if (st.soleilApprox) html += `<p class="note">Lever / coucher du soleil calculés pour le centre de la France (position non trouvée).</p>`;
    html += `</div>`;
  }

  // 4. Limites
  if (n.champs.F || n.champs.G) {
    html += `<div class="carte details"><h3>Limites verticales</h3><dl>
      ${n.champs.G ? `<dt>Plafond (G)</dt><dd>${esc(lireLimite(n.champs.G))}</dd>` : ""}
      ${n.champs.F ? `<dt>Plancher (F)</dt><dd>${esc(lireLimite(n.champs.F))}</dd>` : ""}
    </dl></div>`;
  }

  // 5. Texte E avec abréviations
  if (n.champs.E) {
    const { html: eh, trouvees } = surligner(n.champs.E);
    html += `<div class="carte"><h3 class="liste-titre">Texte du NOTAM (E)</h3><div class="texte-e">${eh}</div>
      <p class="note">Touchez un mot souligné pour sa signification.</p></div>`;
    if (trouvees.length) {
      html += `<div class="carte"><h3 class="liste-titre">Abréviations de ce NOTAM</h3>${trouvees.map((k) =>
        `<div class="item"><b>${esc(k)}</b><span>${esc(LEXIQUE[k])}</span></div>`).join("")}</div>`;
    }
  }

  // 6. Reste de la ligne Q
  html += htmlLigneQ(n.q);
  return html;
}

/* ---------- Surlignage des abréviations ---------- */
const CLES_SURLIGNAGE = Object.keys(LEXIQUE)
  .filter((k) => k.length >= 2 && !LEX_SANS_SURLIGNAGE.has(k))
  .sort((a, b) => b.length - a.length)
  .map((k) => k.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&"));
const RE_ABR = new RegExp("(^|[^A-Z])(" + CLES_SURLIGNAGE.join("|") + ")(?=[^A-Z]|$)", "g");

function surligner(texte) {
  let out = "", pos = 0;
  const trouvees = [];
  texte.replace(RE_ABR, (tout, avant, cle, idx) => {
    const debut = idx + avant.length;
    out += esc(texte.slice(pos, debut)) + `<span class="abr" data-k="${esc(cle)}">${esc(cle)}</span>`;
    pos = debut + cle.length;
    if (!trouvees.includes(cle)) trouvees.push(cle);
    return tout;
  });
  out += esc(texte.slice(pos));
  return { html: out, trouvees };
}
$("#resultat").addEventListener("click", (e) => {
  const a = e.target.closest(".abr");
  if (a) toast(`${a.dataset.k} : ${LEXIQUE[a.dataset.k]}`, 3500);
});

/* ---------- Trier un briefing ---------- */
const tDep = $("#tDep"), tDur = $("#tDur"), tAlt = $("#tAlt"), tTexte = $("#tTexte");
const pad = (x) => String(x).padStart(2, "0");
function valeurLocale(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function departMaintenant() { tDep.value = valeurLocale(Math.floor(Date.now() / 300000) * 300000); trier(); }

const RAISONS = {
  creneau: "Pas en vigueur pendant votre vol",
  altitude: "Au-dessus de votre altitude",
  tt: "Simples renvois vers un SUP AIP (trigger)",
  ifr: "Concernent seulement l'IFR",
  admin: "Administratif (téléphones, gestionnaires…)",
  checklist: "Listes récapitulatives",
  couloir: "Hors de votre couloir NOTAM"
};

function htmlNotamCourt(n, idx, raison) {
  try { return htmlNotamCourtInterne(n, idx, raison); }
  catch (e) {
    return `<div class="notam${estCoche(n) ? "" : " decoche"}" data-i="${idx}"><div class="haut"><label class="coche"><input type="checkbox" data-coche ${estCoche(n) ? "checked" : ""}></label></div><div class="titre">${esc(n.id || "NOTAM")} — non interprété, à lire vous-même</div>
      <div class="extrait">${esc((n.texte || "").slice(0, 200))}</div><div class="plus">▾ Touchez pour lire le NOTAM en entier</div></div>`;
  }
}
function htmlNotamCourtInterne(n, idx, raison) {
  const q = n.q && !n.q.erreur ? n.q : null;
  const f = q ? q.sujet[0] : "";
  const titre = q ? `${q.sujetTxt}${q.etatTxt ? " — " + q.etatTxt.charAt(0).toLowerCase() + q.etatTxt.slice(1) : ""}` : "Code non lu";
  let quand = "";
  if (n.alerteSup) quand = n.alerteSup;
  else if (n.avis) quand = n.avis;
  else if (n.pendantVol === null) quand = "⚠ Dates non trouvées : à vérifier";
  else if (n.pendantVol && n.pendantVol.length) {
    const [a, b] = [n.pendantVol[0][0], n.pendantVol[n.pendantVol.length - 1][1]];
    const toutLeVol = n.pendantVol.length === 1 && a <= trier.t1 && b >= trier.t2;
    quand = toutLeVol ? "En vigueur pendant tout le vol"
      : "En vigueur " + n.pendantVol.map(([x, y]) => `${fHeure(x)} → ${fHeure(y)}`).join(", ");
  }
  if (n.avisAlt) quand += (quand ? " · " : "") + n.avisAlt;
  const lim = n.champs.F || n.champs.G ? `${n.champs.F || "?"} → ${n.champs.G || "?"}` : "";
  const extrait = (n.champs.E || "").replace(/\s+/g, " ").slice(0, 160);
  return `<div class="notam f-${f}${estCoche(n) ? "" : " decoche"}" data-i="${idx}">
    <div class="haut"><label class="coche" aria-label="Inclure dans le PDF"><input type="checkbox" data-coche ${estCoche(n) ? "checked" : ""}></label><span class="qc">${q ? `Q<span class="s">${q.sujet}</span><span class="e">${q.etat}</span>` : "—"}</span>
      <span class="ou">${esc(n.id || "")}${n.champs.A ? " · " + esc(n.champs.A.split(/\s+/)[0]) : ""}</span></div>
    <div class="titre">${esc(titre)}</div>
    ${quand ? `<div class="quand">${quand}</div>` : ""}
    ${lim ? `<div class="raison">Limites : ${esc(lim)}</div>` : ""}
    ${raison ? `<div class="raison">${esc(raison)}</div>` : ""}
    <div class="extrait">${esc(extrait)}</div>
    <div class="plus">▾ Touchez pour lire le NOTAM en entier</div>
  </div>`;
}

/* Détail déplié sur place, sans quitter la liste */
function htmlDeplie(n) {
  if (n.illisible) return `<div class="deplie"><div class="texte-e">${esc(n.texte)}</div><div class="liens"><button data-act="fermer">▴ Replier</button></div></div>`;
  const fin = n.perm || n.fin == null ? Infinity : n.fin;
  let h = `<div class="deplie"><dl>`;
  if (n.debut != null) h += `<dt>Validité (heure de Paris)</dt><dd>Du ${fDate(n.debut)} au ${fin === Infinity ? "permanent" : fDate(fin)}${n.estime ? " (estimée)" : ""}</dd>`;
  if (n.champs.D) h += `<dt>Horaires (champ D, en UTC)</dt><dd class="texte-e">${esc(n.champs.D)}</dd>`;
  if (n.champs.F || n.champs.G) h += `<dt>Limites</dt><dd>${esc(lireLimite(n.champs.F) || "?")}<br>→ ${esc(lireLimite(n.champs.G) || "?")}</dd>`;
  h += `</dl>`;
  if (n.champs.E) h += `<div class="texte-e">${surligner(n.champs.E).html}</div>`;
  h += `<div class="liens"><button data-act="fermer">▴ Replier</button><button data-act="analyse">Analyse complète →</button></div></div>`;
  return h;
}

/* Reprend automatiquement les réglages de l'en-tête du PIB SOFIA (une fois par briefing collé). */
function choisirDuree(min) {
  if (![...tDur.options].some((o) => +o.value === min)) {
    const o = document.createElement("option");
    o.value = min;
    o.textContent = Math.floor(min / 60) + " h" + (min % 60 ? " " + pad(min % 60) : "");
    tDur.appendChild(o);
  }
  tDur.value = String(min);
}
let entete = null;
function appliquerEntete(texte) {
  entete = lireEntetePIB(texte);
  if (!entete) return;
  // Un nouveau briefing (autre heure de production) remet toujours les réglages de SOFIA ;
  // recoller le même briefing garde ce que vous avez changé à la main.
  const sig = [entete.production, entete.depart, entete.dureeMin, entete.plafondFt].join("|");
  let deja = null;
  try { deja = localStorage.getItem("tEntete"); } catch (e) {}
  if (deja === sig && tDep.value && !isNaN(new Date(tDep.value).getTime())) return;   // même briefing, réglages déjà en place
  tDep.value = valeurLocale(entete.depart);
  if (entete.dureeMin) choisirDuree(entete.dureeMin);
  if (entete.plafondFt) tAlt.value = entete.plafondFt;
  try { localStorage.setItem("tEntete", sig); } catch (e) {}
  toast("Réglages repris du briefing SOFIA", 3000);
}

let listeTriee = [];
let dernierTri = null;

/* Cases à cocher : par défaut « À lire » = coché, écartés = décoché ; l'utilisateur peut changer. */
let choix = {};          // id du NOTAM → true / false (choix manuel)
let choixSig = "";       // briefing auquel ces choix se rapportent
const cleNotam = (n) => n.id || (n.texte || "").slice(0, 80);
const estCoche = (n) => (cleNotam(n) in choix ? choix[cleNotam(n)] : n.groupe === "garder");
function chargerChoix(texte) {
  const sig = texte.length + ":" + texte.slice(0, 200);
  if (sig === choixSig) return;
  choixSig = sig; choix = {};
  try {
    const c = JSON.parse(localStorage.getItem("tChoix") || "null");
    if (c && c.sig === sig) choix = c.choix || {};
  } catch (e) {}
}
function sauverChoix() { try { localStorage.setItem("tChoix", JSON.stringify({ sig: choixSig, choix })); } catch (e) {} }
const IC = (i) => `<svg class="ico"><use href="#i-${i}"/></svg>`;
function majCompteur() {
  const nb = listeTriee.filter(estCoche).length;
  const b = $("#btnPdf");
  if (b && !b.disabled) b.innerHTML = `${IC("pdf")}PDF (${nb})`;
  const c = $("#nbCoches");
  if (c) c.textContent = nb;
  const l = $("#btnLire");
  if (l) l.innerHTML = `${IC("livre")}Lire (${nb})`;
  // 4.9.39 — même numéro et même couleur que sur la carte (numérotation des NOTAM cochés)
  let k = 0;
  listeTriee.forEach((n, i) => {
    const carte = document.querySelector(`#tResultat .notam[data-i="${i}"] .haut`);
    if (!carte) return;
    let p = carte.querySelector(".num-carte");
    if (!estCoche(n)) { if (p) p.remove(); return; }
    k++;
    if (!p) { p = document.createElement("span"); p.className = "num-carte"; p.title = "Numéro sur la carte"; carte.querySelector(".coche").after(p); }
    p.textContent = k;
    p.style.background = window.couleurNotam ? window.couleurNotam(n) : "#546e7a";
  });
}

/* RTBA actif pendant le vol, d'après le NOTAM SOFIA « ZONES AIRFORCE RTBA ACT ».
   4.9.46 — couche AZBA/RTBA sur la carte (Couches), sans capture d'écran : l'API de la carte
   AZBA du SIA n'est pas publique (accès authentifié, réutilisation sur autorisation écrite),
   on s'appuie donc sur le NOTAM officiel collé depuis SOFIA, tracés FFVP déjà embarqués. */
function rtbaPendant(r, t1, t2) { return rtbaDuBriefing(r, t1, t2); }   // 4.9.49 : lit aussi r.rtbaNotams (codes.js)
/* 4.9.48 — AZBA récupérée séparément du briefing de route : le couloir étroit (ex. 5 NM)
   qui limite les NOTAM peut faire sortir le NOTAM RTBA (son cercle Q est régional).
   On colle donc à part une requête SOFIA large (ou le NOTAM RTBA seul) ; l'appli n'en
   garde que les créneaux RTBA, sans ajouter un seul NOTAM à la liste. */
let azbaSepare = null;
try { azbaSepare = JSON.parse(localStorage.getItem("cAzbaSepare") || "null"); } catch (e) {}
let azbaSepareCache = { cle: "", res: null };
function creneauxAzbaSepare(t1, t2) {
  if (!azbaSepare || !azbaSepare.texte) return { zones: {}, notams: 0 };
  const cle = azbaSepare.quand + "|" + t1 + "|" + t2;
  if (azbaSepareCache.cle !== cle) azbaSepareCache = { cle, res: lireRTBATexte(azbaSepare.texte, t1, t2) };
  return azbaSepareCache.res;
}
function rtbaTout(r, t1, t2) {
  const z = rtbaPendant(r, t1, t2);
  const sep = creneauxAzbaSepare(t1, t2).zones;
  Object.entries(sep).forEach(([nom, plages]) => {
    const l = (z[nom] = z[nom] || []);
    plages.forEach((p) => { if (!l.some((q) => q[0] === p[0] && q[1] === p[1])) l.push(p); });
    l.sort((a, b) => a[0] - b[0]);
  });
  return z;
}
window.azbaSepare = {
  info: () => azbaSepare,
  creneaux: creneauxAzbaSepare,
  ajouter: (texte) => {
    const d = dernierTri, t1 = d ? d.t1 : Date.now(), t2 = d ? d.t2 : Date.now() + 36 * 3600000;
    const res = lireRTBATexte(texte, t1, t2);
    if (!res.notams) return null;
    azbaSepare = { texte, quand: Date.now() };
    azbaSepareCache = { cle: "", res: null };
    try { localStorage.setItem("cAzbaSepare", JSON.stringify(azbaSepare)); } catch (e) {}
    if (typeof trier === "function") trier();
    return res;
  },
  effacer: () => {
    azbaSepare = null; azbaSepareCache = { cle: "", res: null };
    try { localStorage.removeItem("cAzbaSepare"); } catch (e) {}
    if (typeof trier === "function") trier();
  },
};
// 4.9.43 — quand aucune branche RTBA n'est active pendant le vol, on le dit (et on dit pourquoi)
function htmlRTBAvide(r, t1, t2, entete) {
  const tous = [...r.garder, ...Object.values(r.ecarter).flat()];
  const notams = (r.rtbaNotams && r.rtbaNotams.length ? r.rtbaNotams : tous.filter((n) => /RTBA/i.test((n.champs && n.champs.E) || "")));
  const fins = notams.map((n) => (n.fin && isFinite(n.fin) ? n.fin : n.debut)).filter((x) => x != null);
  // 4.9.49 : le collage séparé ne compte que s'il couvre le créneau (sinon : ancien collage, pas une garantie)
  const sep = azbaSepare ? creneauxAzbaSepare(t1, t2) : null;
  if (sep && sep.couvert != null) fins.push(sep.couvert);
  const couvert = fins.length ? Math.max(...fins) : null;
  if (sep && sep.sansDates && couvert == null)
    return `<div class="rtba-ligne rtba-attente">${IC("alerte")} <b>RTBA : aucune branche active</b> dans le texte collé séparément le ${fDate(azbaSepare.quand)}, mais il n'a pas de dates : vérifiez qu'il est bien du jour du vol.</div>`;
  const prod = entete && entete.production ? entete.production : Date.now();
  if ((couvert != null && t1 > couvert) || (couvert == null && !rtbaPublie(prod, t1))) {
    return `<div class="rtba-ligne rtba-attente">${IC("alerte")} <b>RTBA : activations pas encore publiées pour votre créneau.</b> `
      + `Elles paraissent la veille à partir de 17 h : refaites le briefing SOFIA ce soir-là ou le matin du vol.`
      + (couvert != null ? `<br><small>Activations connues jusqu'au ${fDate(couvert)}.</small>` : "") + `</div>`;
  }
  if (couvert != null) return `<div class="rtba-ligne rtba-calme">${IC("coche")} RTBA : aucune branche active pendant votre vol.</div>`;
  return `<div class="rtba-ligne rtba-attente">${IC("alerte")} <b>RTBA : aucun NOTAM RTBA dans ce briefing</b> : soit le RTBA n'est pas activé ce jour-là, soit votre briefing SOFIA est trop étroit (demandez-lui 30 NM et réglez ici le Couloir NOTAM). Vérifiez sur la carte <b>AZBA</b>.</div>`;
}
function htmlRTBA(z) {
  const noms = Object.keys(z || {});
  if (!noms.length) return "";
  // branches regroupées par horaires identiques : « R45A, B, C 10:00→12:00 »
  const groupes = new Map();
  noms.forEach((n) => { const k = z[n].map(([a, b]) => `${fHeure(Math.max(a, dernierTri ? 0 : a))}→${fHeure(b)}`).join(", "); (groupes.get(k) || groupes.set(k, []).get(k)).push(n); });
  const court = (liste) => liste.map((n, i) => { const m = n.match(/^(R\d+)(.*)$/); return i && m && liste[0].startsWith(m[1]) ? m[2] : n; }).join(", ");
  // Le NOTAM RTBA de SOFIA liste les branches actives sans leur tracé. L'appli croise ces noms avec les tracés
  // des zones R (fichier FFVP) et votre route ; pour une branche dont le tracé est inconnu, on vérifie à la main.
  const plage = (n) => z[n].map(([a, b]) => `${fHeure(a)}→${fHeure(b)}`).join(", ");
  const nm = (x) => (x < 10 ? x.toFixed(1).replace(".", ",") : String(Math.round(x)));
  const azba = `<a href="https://www.sia.aviation-civile.gouv.fr/schedules" target="_blank" rel="noopener" class="rtba-btn">Ouvrir la carte AZBA officielle</a>`;
  const v = typeof window.rtbaVerdict === "function" ? window.rtbaVerdict(noms) : null;
  if (v) {
    const coupe = noms.filter((n) => v[n].connu && v[n].coupe);
    const proche = noms.filter((n) => v[n].connu && !v[n].coupe && v[n].dist < 3);
    const loin = noms.filter((n) => v[n].connu && !v[n].coupe && v[n].dist >= 3).sort((a, b) => v[a].dist - v[b].dist);
    const inconnu = noms.filter((n) => !v[n].connu);
    const quoi = noms.length && v[noms[0]].local ? "votre zone de vol local" : "votre route";
    let h = "";
    if (coupe.length) h += `<div class="rtba-ligne">⛔ <b>RTBA actif sur ${quoi}</b> : ${coupe.map((n) => `<b>${esc(n)}</b> ${plage(n)}`).join(" · ")} <small>(heure de Paris). Contournement obligatoire pendant l'activité.</small><div class="rtba-actions">${azba}</div></div>`;
    if (proche.length) h += `<div class="rtba-ligne rtba-proche">⚠ <b>RTBA actif tout près</b> : ${proche.map((n) => `<b>${esc(n)}</b> à ${nm(v[n].dist)} NM${v[n].local ? " du bord de votre zone" : ""}, ${plage(n)}`).join(" · ")} <small>(heure de Paris)</small></div>`;
    if (inconnu.length) {
      const cle = "rtbaVu|" + inconnu.slice().sort().join(",") + "|" + (dernierTri ? dernierTri.t1 : "");
      let vu = false; try { vu = localStorage.getItem("cRtbaVu") === cle; } catch (e) {}
      h += vu ? `<div class="rtba-ligne rtba-vu">✓ ${esc(inconnu.join(", "))} vérifié${inconnu.length > 1 ? "s" : ""} sur la carte AZBA <a href="#" data-rtba="revoir">revoir</a></div>`
        : `<div class="rtba-ligne">⚠ <b>RTBA actif, tracé inconnu de l'appli</b> : ${inconnu.map((n) => `<b>${esc(n)}</b> ${plage(n)}`).join(" · ")} <small>: vérifiez sur la carte AZBA.</small><div class="rtba-actions">${azba}<button class="rtba-btn" data-rtba="ok" data-cle="${esc(cle)}">Vérifié : hors de ma route</button></div></div>`;
    }
    if (!coupe.length && !proche.length && loin.length) h += `<div class="rtba-ligne rtba-vu">✓ RTBA actifs pendant votre vol (${esc(loin.slice(0, 4).join(", "))}${loin.length > 4 ? "…" : ""}) : aucun ne touche ${quoi}, le plus proche (${esc(loin[0])}) à ${nm(v[loin[0]].dist)} NM${v[loin[0]].local ? " du bord de votre zone" : ""}.</div>`;
    else if (loin.length) h += `<div class="rtba-loin">Autres RTBA actifs, loin de ${quoi} : ${esc(loin.join(", "))}</div>`;
    return h;
  }
  // Pas encore de route : vérification à la main
  const cle = "rtbaVu|" + noms.slice().sort().join(",") + "|" + (dernierTri ? dernierTri.t1 : "");
  let vu = false;
  try { vu = localStorage.getItem("cRtbaVu") === cle; } catch (e) {}
  if (vu) return `<div class="rtba-ligne rtba-vu">✓ RTBA vérifiés sur la carte AZBA : hors de votre route <a href="#" data-rtba="revoir">revoir</a></div>`;
  return `<div class="rtba-ligne">⚠ <b>RTBA actifs en France pendant votre vol</b> : ${[...groupes].map(([k, l]) => `<b>${esc(court(l))}</b> ${k}`).join(" · ")} <small>(heure de Paris). Tracez votre route dans Carte pour que l'appli vérifie, ou contrôlez sur la carte AZBA.</small>`
    + `<div class="rtba-actions">${azba}<button class="rtba-btn" data-rtba="ok" data-cle="${esc(cle)}">Vérifié : hors de ma route</button></div></div>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-rtba]");
  if (!b) return;
  e.preventDefault();
  try {
    if (b.dataset.rtba === "ok") localStorage.setItem("cRtbaVu", b.dataset.cle);
    else localStorage.removeItem("cRtbaVu");
  } catch (err) {}
  const bloc = document.querySelector("#tResultat .rtba-bloc"); if (bloc) { const h = htmlRTBA(dernierTri && dernierTri.rtba); if (h) bloc.innerHTML = h; }
  const rc = document.getElementById("rtbaCarte"); if (rc) { rc.innerHTML = htmlRTBA(dernierTri && dernierTri.rtba); rc.hidden = !rc.innerHTML; }
});
/* 4.9.63 — effacer le briefing : « Annuler » pendant 8 secondes */
let texteEfface = "", minuterieAnnuler = null;
function masquerAnnulation() { clearTimeout(minuterieAnnuler); texteEfface = ""; $("#annulation").hidden = true; }
function effacerBriefing() {
  const avant = tTexte.value;
  tTexte.value = ""; trier();
  if (!avant.trim()) return;
  texteEfface = avant;
  $("#toast").classList.remove("visible");
  $("#annulation").hidden = false;
  clearTimeout(minuterieAnnuler);
  minuterieAnnuler = setTimeout(masquerAnnulation, 8000);
}
$("#btnAnnuler").addEventListener("click", () => {
  const t = texteEfface;
  masquerAnnulation();
  if (!t) return;
  tTexte.value = t; trier();
  if (window.majCarte && document.getElementById("tab-carte").classList.contains("actif")) window.majCarte();
});
/* 4.9.74 — QNH prévu pour le vol (Open-Meteo), seulement si un NOTAM ou une zone en FL est proche du plafond.
   Envoyé : les points de la route arrondis à 0,1° (environ 10 km) et l'heure du vol. Rien d'autre. */
const Qnh = {
  mem: null, essai: null,
  cle(t1, t2) { return (typeof window.sigRoute === "function" ? window.sigRoute() : "") + "|" + t1 + "|" + t2; },
  lire(t1, t2) {
    if (!this.mem) { try { this.mem = JSON.parse(localStorage.getItem("qnhVol") || "null"); } catch (e) {} }
    const m = this.mem;
    if (!m || m.cle !== this.cle(t1, t2) || !(m.hpa > 930 && m.hpa < 1060)) return null;
    if (Date.now() - m.quand > 12 * 3600000) return null;   // trop vieux, prévu ou saisi (4.9.75)
    return m;
  },
  garder(m) { this.mem = m; try { localStorage.setItem("qnhVol", JSON.stringify(m)); } catch (e) {} },
  async demander(t1, t2) {
    const cle = this.cle(t1, t2), m = this.lire(t1, t2), marge = margePression(t1, Date.now());
    if (m && (m.saisi || Date.now() - m.quand < 3 * 3600000)) return;
    if (this.essai && this.essai.cle === cle && Date.now() - this.essai.quand < 10 * 60000) return;
    const rt = typeof window.routeCouloir === "function" ? window.routeCouloir() : null;
    if (marge == null || t2 < Date.now() - 86400000 || !rt || !rt.pts.length || (rt.inconnus && rt.inconnus.length)) return;
    this.essai = { cle, quand: Date.now() };
    // points de la route + milieu de chaque branche
    const P = [];
    rt.pts.forEach((p, i) => { if (i) P.push([(p.lat + rt.pts[i - 1].lat) / 2, (p.lon + rt.pts[i - 1].lon) / 2]); P.push([p.lat, p.lon]); });
    const uniques = [...new Set(P.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)))].slice(0, 25).map((x) => x.split(","));
    const h = (t) => new Date(t).toISOString().slice(0, 13) + ":00";
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + uniques.map((x) => x[0]).join(",") + "&longitude=" + uniques.map((x) => x[1]).join(",") +
      "&hourly=pressure_msl&timeformat=unixtime&timezone=GMT&start_hour=" + h(t1) + "&end_hour=" + h(t2 + 3600000);
    let hpa = null;
    const stop = new AbortController(), minuteur = setTimeout(() => stop.abort(), 12000);
    try { const rep = await fetch(url, { signal: stop.signal }); if (rep.ok) hpa = lirePressions(await rep.json(), t1, t2); } catch (e) {}
    clearTimeout(minuteur);
    if (this.essai) this.essai.fini = true;
    if (this.cle(t1, t2) !== cle) return;                              // vol changé entre-temps
    if (hpa != null) this.garder({ cle, hpa: Math.round(hpa * 10) / 10, marge, quand: Date.now() });
    this.refaire();
  },
  refaire() { trier(); if (typeof window.rafraichirCarte === "function") window.rafraichirCarte(); },
  /* 4.9.75 — l'iPhone garde l'appli ouverte d'un jour à l'autre : au retour, le QNH est relu et le tri refait */
  auRetour() {
    if (document.hidden || !dernierTri || !tTexte.value.trim()) return;
    if (document.activeElement && document.activeElement.id === "qnhVal") return;
    const { t1, t2, r } = dernierTri, m = this.lire(t1, t2);
    if (!r.besoinQNH) { if (typeof window.rafraichirCarte === "function" && this.mem && !m) window.rafraichirCarte(); return; }
    if (!m) { this.essai = null; this.refaire(); } else this.demander(t1, t2);
  },
  html(t1, t2, nb, alt) {
    if (!nb) return alt < 90000 ? `<div class="creneau" id="qnhLigne">${IC("avion")}<span>QNH : sans effet sur ce tri. Aucun NOTAM ne commence en FL entre ${alt.toLocaleString("fr-FR")} et ${(alt + 2000).toLocaleString("fr-FR")} ft.</span></div>` : "";
    const m = this.lire(t1, t2), qui = nb > 1 ? `${nb} NOTAM commencent` : "1 NOTAM commence";
    const saisie = `<span class="qnh-saisie"><input id="qnhVal" type="number" inputmode="numeric" min="940" max="1055" placeholder="QNH" aria-label="QNH en hPa"><button id="qnhOk">OK</button></span>`;
    if (m) return `<div class="creneau" id="qnhLigne">${IC("avion")}<span>QNH ${m.saisi ? "saisi" : "prévu pour votre vol"} : <b>${Math.round(m.hpa)} hPa</b>${m.saisi ? "" : ` (<a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>, le plus bas sur la route)`}. Appliqué aux planchers en FL. <a href="#" id="qnhChanger">${m.saisi ? "Revenir à la prévision" : "Corriger"}</a>${m.saisi ? "" : `<span id="qnhZone" hidden>${saisie}</span>`}</span></div>`;
    const enCours = this.essai && this.essai.cle === this.cle(t1, t2) && Date.now() - this.essai.quand < 13000 && !this.essai.fini;
    const loin = margePression(t1, Date.now()) == null;
    return `<div class="creneau" id="qnhLigne">${IC("alerte")}<span>${qui} en FL juste au-dessus de votre plafond. ${loin ? "QNH pas encore prévisible (vol dans plus de 4 jours)" : enCours ? "Recherche du QNH…" : "QNH non récupéré"} : marge de 1 000 ft appliquée. ${enCours ? "" : saisie}</span></div>`;
  },
  brancher(zone, t1, t2) {
    const ok = zone.querySelector("#qnhOk"), val = zone.querySelector("#qnhVal"), ch = zone.querySelector("#qnhChanger");
    if (ok) {
      const valider = () => {
        const v = +val.value;
        if (!(v >= 940 && v <= 1055)) { toast("QNH entre 940 et 1055 hPa", 3000); return; }
        this.garder({ cle: this.cle(t1, t2), hpa: v, marge: 2, quand: Date.now(), saisi: true }); this.refaire();
      };
      ok.addEventListener("click", valider);
      val.addEventListener("keydown", (e) => { if (e.key === "Enter") valider(); });
    }
    if (ch) ch.addEventListener("click", (e) => {
      e.preventDefault();
      if (this.mem && this.mem.saisi) { this.garder(null); this.essai = null; this.refaire(); return; }
      zone.querySelector("#qnhZone").hidden = false; val.focus();
    });
  },
};
/* pour la coupe verticale (carte.js) */
window.qnhVol = () => (dernierTri ? Qnh.lire(dernierTri.t1, dernierTri.t2) : null);
window.demanderQNH = () => { if (dernierTri) Qnh.demander(dernierTri.t1, dernierTri.t2); };

function trier() {
  try { trierInterne(); if (typeof majPliage === "function") majPliage(); }
  catch (err) {
    $("#tResultat").innerHTML = `<div class="erreur">Le tri n'a pas pu se faire (${esc(err && err.message || err)}).<br>Vérifiez en bas de l'écran que la version est bien ${APP_VERSION}, puis fermez et rouvrez l'appli.</div>`;
  }
}
function trierInterne() {
  const zone = $("#tResultat");
  const texte = tTexte.value;
  if (texte.trim()) appliquerEntete(texte);
  try {
    localStorage.setItem("tDur", tDur.value);
    localStorage.setItem("tAlt", tAlt.value);
    localStorage.setItem("tTexte", texte);
    localStorage.setItem("tDep", tDep.value);
  } catch (e) {}
  // 4.9.63 : briefing effacé = plus de NOTAM non plus sur la carte (avant : ceux du briefing effacé y restaient)
  if (!texte.trim()) { zone.innerHTML = ""; listeTriee = []; dernierTri = null; entete = null; return; }
  masquerAnnulation();
  const dep = new Date(tDep.value).getTime();
  const dur = +tDur.value, alt = +tAlt.value || 99999;
  if (isNaN(dep)) { zone.innerHTML = `<div class="erreur">${entete ? "Indiquez l'heure de départ." : "Heure de départ introuvable dans le texte collé : touchez « Départ maintenant » ou réglez-la ci-dessus. Si le problème revient, vérifiez que vous avez copié la page du briefing (liste des NOTAM) et pas le formulaire."}</div>`; return; }

  const r = trierBriefing(texte, dep, dur, alt, Qnh.lire(dep, dep + dur * 60000));
  if (r.besoinQNH) Qnh.demander(dep, dep + dur * 60000);
  if (!r.total) {
    zone.innerHTML = `<div class="erreur">Aucun NOTAM reconnu. Copiez la page SOFIA en entier (les numéros du type LFFA-R1234/26 doivent apparaître).</div>`;
    return;
  }
  trier.t1 = dep; trier.t2 = dep + dur * 60000;
  chargerChoix(texte);
  // 4.9.48 — les NOTAM RTBA sortent de la liste et des marqueurs (cercle régional énorme) :
  // ils alimentent la couche AZBA et le verdict ci-dessous, rien d'autre.
  separerRTBA(r);
  // 4.9.57 — couloir NOTAM plus étroit que celui demandé à SOFIA : on peut faire UN briefing SOFIA
  // large (le RTBA y est sûrement) et ne garder à lire que les NOTAM proches de la route.
  // Prudence : écarté seulement si TOUT le cercle de la ligne Q est hors du couloir ;
  // sans position, ou rayon > 50 NM, le NOTAM reste à lire.
  const cNm = +(($("#tCouloir") || {}).value || 0);
  // 4.9.60 — route relue APRÈS l'en-tête du briefing collé, et couloir non appliqué si la route est douteuse
  const routeC = typeof window.routeCouloir === "function" ? window.routeCouloir() : null;
  appliquerCouloir(r, cNm, routeC);
  trier.routeSig = typeof window.sigRoute === "function" ? window.sigRoute() : null;
  let etatCouloir = "";
  if (cNm > 0 && typeof window.routeCouloir === "function") {
    const non = (t) => `<div class="creneau vieux" id="couloirEtat">${IC("alerte")}<span><b>Couloir NOTAM non appliqué</b> : ${t} Aucun NOTAM n'a été écarté pour la distance.</span></div>`;
    if (r.couloirMotif === "inconnu") etatCouloir = non(`point de route inconnu (${esc(routeC.inconnus.join(", "))}).`);
    else if (r.couloirMotif) etatCouloir = non("trajet introuvable dans le briefing collé.");
    else etatCouloir = `<div class="creneau" id="couloirEtat">${IC("route")}<span>Couloir de ${cNm} NM autour de ${routeC.local ? `votre zone de vol local (${esc(routeC.pts[0].nom)}, ${routeC.rayonLocal} NM)` : esc(routeC.pts.map((p) => p.nom).join(" → "))}</span></div>`;
  }
  r.garder.forEach((n) => { n.groupe = "garder"; });
  for (const [cle, arr] of Object.entries(r.ecarter)) arr.forEach((n) => { n.groupe = cle; });
  listeTriee = [];
  const ajouter = (n, raison) => { listeTriee.push(n); return htmlNotamCourt(n, listeTriee.length - 1, raison); };
  const nbEcartes = r.total - r.garder.length - (r.rtbaNotams ? r.rtbaNotams.length : 0);

  let html = `<div class="bilan">
    <div class="kpis"><div class="kpi lire"><b>${r.garder.length}</b><span>à lire</span></div><div class="kpi"><b>${nbEcartes}</b><span>écarté${nbEcartes > 1 ? "s" : ""}</span></div><div class="kpi"><b>${r.total - (r.rtbaNotams ? r.rtbaNotams.length : 0)}</b><span>au total</span></div></div>
    ${entete && entete.production && Date.now() - entete.production > 12 * 3600000 ? `<div class="creneau vieux">${IC("alerte")}Briefing produit il y a ${Math.round((Date.now() - entete.production) / 3600000) >= 48 ? Math.floor((Date.now() - entete.production) / 86400000) + " jours" : Math.round((Date.now() - entete.production) / 3600000) + " h"} : refaites-le sur SOFIA avant de voler.</div>` : ""}
    ${!cNm && r.garder.length > 20 ? `<button class="cn-astuce" id="cnAstuce">${IC("route")}<span><b>${r.garder.length} NOTAM à lire</b> : réduisez la liste avec le <b>Couloir NOTAM</b> (5 NM par exemple)</span></button>` : ""}
    ${etatCouloir}
    ${Qnh.html(dep, dep + dur * 60000, r.besoinQNH, alt)}
    <!--RTBA-->
    <details class="bilan-details"><summary>Détails</summary>
    ${entete && (entete.de || entete.vers) ? `<div class="creneau">${IC("route")}Briefing SOFIA ${esc(entete.de || "")} → ${esc(entete.vers || "")}${entete.production ? " · produit le " + fDate(entete.production) : ""}</div>` : ""}
    <div class="creneau">${IC("horloge")}Vol du ${fJour(trier.t1)} · ${fHeure(trier.t1)} → ${fHeure(trier.t2)} (heure de Paris), jusqu'à ${alt.toLocaleString("fr-FR")} ft</div>
    <div class="creneau">${IC("coche")}<span>Cochez / décochez les NOTAM : <b id="nbCoches">0</b> iront dans le PDF.</span></div>
    <p class="note">Le tri est une aide : en cas de doute, un NOTAM reste dans « À lire ». Les limites d'altitude du tri viennent de la ligne Q) et sont approximatives. Touchez un NOTAM pour le détail.</p>
    </details>
    <div class="bilan-btns"><button id="btnLire" class="btn-lire">${IC("livre")}Lire</button>
    <button id="btnPdf" class="btn-pdf">${IC("pdf")}PDF</button></div>
  </div>`;
  dernierTri = { r, t1: trier.t1, t2: trier.t2, alt, entete, rtba: rtbaTout(r, trier.t1, trier.t2) };
  const lr = htmlRTBA(dernierTri.rtba) || htmlRTBAvide(r, trier.t1, trier.t2, entete);
  html = html.replace("<!--RTBA-->", lr ? '<div class="rtba-bloc">' + lr + "</div>" : "");
  chargerJsPDF();

  // 4.9.42 — listes repliées : on n'affiche que le bilan, la liste se déroule à la demande
  html += r.garder.length
    ? `<details class="liste-notam" id="listeALire"><summary>Voir la liste des ${r.garder.length} NOTAM à lire</summary>${r.garder.map((n) => ajouter(n)).join("")}</details>`
    : `<p class="note">Rien ne vous concerne sur ce créneau.</p>`;

  if (nbEcartes) html += `<details class="liste-notam" id="listeEcartes"><summary>Voir les ${nbEcartes} NOTAM écartés</summary>`;
  for (const [cle, arr] of Object.entries(r.ecarter)) {
    if (!arr.length) continue;
    html += `<details class="ecartes"><summary>${esc(RAISONS[cle])} (${arr.length})</summary>${arr.map((n) => {
      let raison = "";
      if (cle === "couloir" && n.horsCouloir != null) raison = `À ${n.horsCouloir < 10 ? n.horsCouloir.toFixed(1).replace(".", ",") : Math.round(n.horsCouloir)} NM de votre ${routeC && routeC.local ? "zone de vol local" : "route"} (bord du cercle)`;
      if (cle === "altitude" && n.basFt) raison = n.basFL ? `Commence au ${n.basFL}, environ ${n.basFt.toLocaleString("fr-FR")} ft au QNH du vol` : `Commence à ${n.basFt.toLocaleString("fr-FR")} ft environ`;
      if (cle === "creneau") {
        const st = evaluerNotam(n, trier.t1);
        const p = st.prochaines && st.prochaines[0];
        raison = p ? `Plage suivante : ${fPlage(p[0], p[1])}` : st.etat === "expire" ? "Expiré" : "";
      }
      return ajouter(n, raison);
    }).join("")}</details>`;
  }
  if (nbEcartes) html += `</details>`;
  zone.innerHTML = html;
  zone.querySelectorAll(".liste-notam").forEach((d) => {
    const cle = "tListe_" + d.id;
    try { d.open = localStorage.getItem(cle) === "1"; } catch (e) {}
    d.addEventListener("toggle", () => { try { localStorage.setItem(cle, d.open ? "1" : "0"); } catch (e) {} });
  });
  Qnh.brancher(zone, dep, dep + dur * 60000);
  const ast = zone.querySelector("#cnAstuce");
  if (ast) ast.addEventListener("click", () => { const c = $("#tCouloir"); c.closest("label").scrollIntoView({ behavior: "smooth", block: "center" }); c.closest("label").classList.add("cn-flash"); setTimeout(() => { c.closest("label").classList.remove("cn-flash"); c.focus(); }, 700); });
  const det = zone.querySelector(".bilan-details");
  if (det) { try { det.open = localStorage.getItem("tDetails") === "1"; } catch (e) {} det.addEventListener("toggle", () => { try { localStorage.setItem("tDetails", det.open ? "1" : "0"); } catch (e) {} }); }
  majCompteur();
  if (window.majCarte && !document.getElementById("tab-carte").hidden && document.getElementById("tab-carte").classList.contains("actif")) window.majCarte();
}

[tDep, tDur, tAlt].forEach((el) => el.addEventListener("change", trier));
tAlt.addEventListener("input", trier);
// 4.9.57 — couloir NOTAM mémorisé
{ const c = $("#tCouloir"); try { const v = localStorage.getItem("tCouloir"); if (v != null) c.value = v; } catch (e) {}
  c.addEventListener("change", () => { try { localStorage.setItem("tCouloir", c.value); } catch (e) {} trier(); if (typeof window.rafraichirCarte === "function") window.rafraichirCarte(); }); }
tTexte.addEventListener("input", trier);
$("#tMaintenant").addEventListener("click", departMaintenant);
$("#tEffacer").addEventListener("click", effacerBriefing);
// 4.9.40 — texte collé replié : une ligne « Briefing collé · N NOTAM », le texte reste consultable
let texteDeplie = false;
function majPliage() {
  const plein = tTexte.value.trim().length > 0;
  if (!plein) texteDeplie = false;
  $("#tChamp").hidden = plein && !texteDeplie;
  $("#tColle").hidden = !plein;
  const n = dernierTri && dernierTri.r ? dernierTri.r.total : 0;
  $("#tColleTxt").textContent = `Briefing collé · ${n} NOTAM`;
  $("#tVoirTexte").textContent = texteDeplie ? "Masquer le texte" : "Voir le texte";
}
$("#tVoirTexte").addEventListener("click", () => { texteDeplie = !texteDeplie; majPliage(); });
$("#tEffacer2").addEventListener("click", effacerBriefing);
$("#tColler").addEventListener("click", async () => {
  try {
    const t = await navigator.clipboard.readText();
    if (t) { tTexte.value = t; trier(); }
  } catch (e) { toast("Touchez la bulle « Coller » qui apparaît, ou appui long dans le champ → Coller", 4500); tTexte.focus(); }
});
// 4.9.50 — bouton RTBA en haut : coller d'un geste la copie SOFIA large, l'appli n'en garde que le RTBA
if ($("#btnRtba")) $("#btnRtba").addEventListener("click", async () => {
  let t = "";
  try { t = await navigator.clipboard.readText(); }
  catch (e) {
    // presse-papiers refusé : on ouvre le cadre de collage manuel dans l'onglet Carte
    const onglet = document.querySelector('.onglets button[data-tab="carte"]'); if (onglet) onglet.click();
    const p = $("#azbaImport"); if (p) { p.hidden = false; setTimeout(() => { p.scrollIntoView({ behavior: "smooth", block: "start" }); $("#azbaTexte").focus(); }, 80); }
    toast("Appui long dans le cadre → Coller, puis « Récupérer l'AZBA »", 4500);
    return;
  }
  if (!t || !t.trim()) { toast("Presse-papiers vide : dans SOFIA, faites un briefing large du jour du vol puis « Copier SOFIA »", 5500); return; }
  const res = window.azbaSepare && window.azbaSepare.ajouter(t);
  if (!res) { toast("Aucun NOTAM RTBA dans cette copie. Soit le RTBA n'est pas activé ce jour-là, soit la copie ne couvre pas la zone. Vérifiez sur la carte AZBA (bouton AZBA).", 7000); return; }
  const nb = Object.keys(res.zones).length;
  if (res.sansDates) toast(nb ? `Texte RTBA sans dates : ${nb} branche${nb > 1 ? "s" : ""} retenue${nb > 1 ? "s" : ""}. Vérifiez qu'il est bien du jour du vol.` : "Texte RTBA sans dates : rien d'actif à vos heures. Vérifiez qu'il est bien du jour du vol.", 6500);
  else toast(nb ? `RTBA récupéré : ${nb} branche${nb > 1 ? "s" : ""} active${nb > 1 ? "s" : ""} pendant votre vol. Aucun NOTAM ajouté à la liste.`
           : (res.couvert != null && res.couvert < (dernierTri ? dernierTri.t1 : Date.now()) ? "NOTAM RTBA trop ancien : il ne couvre pas votre vol." : "RTBA récupéré : aucune branche active pendant votre vol. Aucun NOTAM ajouté à la liste."), 5500);
  if (typeof window.rafraichirCarte === "function") window.rafraichirCarte();
});
let positionTri = 0;
$("#tResultat").addEventListener("click", (e) => {
  if (e.target.closest("#btnPdf") || e.target.closest(".coche")) return;
  if (e.target.closest("#btnLire")) { ouvrirLecture(); return; }
  const abr = e.target.closest(".abr");
  if (abr) { toast(`${abr.dataset.k} : ${LEXIQUE[abr.dataset.k]}`, 3500); return; }
  const c = e.target.closest(".notam");
  if (!c) return;
  const n = listeTriee[+c.dataset.i];
  if (!n) return;
  const act = e.target.closest("button") && e.target.closest("button").dataset.act;
  if (act === "analyse") {
    positionTri = window.scrollY;
    saisie.value = n.texte;
    ouvrirOnglet("decoder");
    afficher();
    $("#retour").hidden = false;
    window.scrollTo(0, 0);
    return;
  }
  if (act === "fermer" || (c.classList.contains("ouvert") && !e.target.closest(".deplie"))) {
    c.classList.remove("ouvert");
    const d = c.querySelector(".deplie"); if (d) d.remove();
    return;
  }
  if (c.classList.contains("ouvert")) return; // clic dans le texte déplié : on ne replie pas
  c.classList.add("ouvert");
  c.insertAdjacentHTML("beforeend", htmlDeplie(n));
});

$("#tResultat").addEventListener("change", (e) => {
  const cb = e.target.closest("[data-coche]");
  if (!cb) return;
  const c = cb.closest(".notam");
  const n = listeTriee[+c.dataset.i];
  if (!n) return;
  choix[cleNotam(n)] = cb.checked;
  c.classList.toggle("decoche", !cb.checked);
  sauverChoix();
  majCompteur();
  if (window.majCarte) window.majCarte();
});

/* ---------- Lecture à l'écran des NOTAM cochés ---------- */
function htmlLecture() {
  const { t1, t2, alt, entete: en } = dernierTri;
  const retenus = listeTriee.filter(estCoche);
  let h = `<h2>NOTAM retenus (${retenus.length})</h2>
    <div class="entete">${en && (en.de || en.vers) ? esc((en.de || "") + " → " + (en.vers || "")) + " · " : ""}vol du ${fJour(t1)} · ${fHeure(t1)} → ${fHeure(t2)} (heure de Paris) · jusqu'à ${alt.toLocaleString("fr-FR")} ft</div>`;
  if (!retenus.length) return h + `<p class="note">Aucun NOTAM coché.</p>`;
  retenus.forEach((n, i) => {
    const q = n.q && !n.q.erreur ? n.q : null;
    const f = q ? q.sujet[0] : "";
    let quand = "";
    if (n.alerteSup) quand = n.alerteSup;
    else if (n.avis) quand = n.avis;
    else if (n.pendantVol === null) quand = "⚠ Dates non trouvées : à vérifier";
    else if (n.pendantVol && n.pendantVol.length) {
      const tout = n.pendantVol.length === 1 && n.pendantVol[0][0] <= t1 && n.pendantVol[0][1] >= t2;
      quand = tout ? "En vigueur pendant tout le vol" : "En vigueur " + n.pendantVol.map(([a, b]) => `${fHeure(a)} → ${fHeure(b)}`).join(", ");
    }
    if (n.avisAlt) quand += (quand ? " · " : "") + n.avisAlt;
    const fin = n.perm || n.fin == null ? Infinity : n.fin;
    h += `<div class="lect f-${f}">
      <div class="n">${i + 1}. ${esc(n.id || "NOTAM")}${n.champs && n.champs.A ? " · " + esc(n.champs.A) : ""}${q ? " · " + q.code : ""}</div>
      ${q ? `<div class="t">${esc(q.sujetTxt)}${q.etatTxt ? " — " + esc(q.etatTxt.charAt(0).toLowerCase() + q.etatTxt.slice(1)) : ""}</div>` : ""}
      ${n.groupe && n.groupe !== "garder" ? `<div class="info"><span>Ajouté manuellement</span></div>` : ""}
      ${quand ? `<div class="quand">${quand}</div>` : ""}
      ${!n.illisible && n.debut != null ? `<div class="info"><span>Validité :</span> du ${fDate(n.debut)} au ${fin === Infinity ? "permanent" : fDate(fin)}</div>` : ""}
      ${!n.illisible && n.champs.D ? `<div class="info"><span>Horaires (UTC) :</span> ${esc(n.champs.D)}</div>` : ""}
      ${!n.illisible && (n.champs.F || n.champs.G) ? `<div class="info"><span>Limites :</span> ${esc(n.champs.F || "?")} → ${esc(n.champs.G || "?")}</div>` : ""}
      <div class="texte-e">${n.illisible ? esc(n.texte) : surligner(n.champs.E || "").html}</div>
    </div>`;
  });
  return h;
}
let positionAvantLecture = 0;
function ouvrirLecture() {
  if (!dernierTri) return;
  positionAvantLecture = window.scrollY;
  $("#lectureContenu").innerHTML = htmlLecture();
  $("#lecture").hidden = false;
  $("#lecture").scrollTop = 0;
  document.body.style.overflow = "hidden";
}
function fermerLecture() {
  $("#lecture").hidden = true;
  document.body.style.overflow = "";
  window.scrollTo(0, positionAvantLecture);
}
$("#lectureRetour").addEventListener("click", fermerLecture);
$("#lecturePdf").addEventListener("click", () => { const b = $("#btnPdf"); if (b) b.click(); });
$("#lectureContenu").addEventListener("click", (e) => {
  const abr = e.target.closest(".abr");
  if (abr) toast(`${abr.dataset.k} : ${LEXIQUE[abr.dataset.k]}`, 3500);
});

/* Retour au tri depuis l'analyse complète */
$("#btnRetour").addEventListener("click", () => {
  $("#retour").hidden = true;
  ouvrirOnglet("trier");
  requestAnimationFrame(() => window.scrollTo(0, positionTri));
});
saisie.addEventListener("input", () => { $("#retour").hidden = true; });

/* Restauration des réglages du tri */
try {
  if (localStorage.getItem("tDur")) choisirDuree(+localStorage.getItem("tDur"));
  if (localStorage.getItem("tAlt")) tAlt.value = localStorage.getItem("tAlt");
  if (localStorage.getItem("tTexte")) tTexte.value = localStorage.getItem("tTexte");
  const d = localStorage.getItem("tDep");
  // Un briefing est enregistré : on garde SON heure de départ, même ancienne (sinon on trierait
  // un vieux briefing sur l'heure du jour). Sans briefing, une heure trop ancienne est remplacée par maintenant.
  if (d && (tTexte.value.trim() || new Date(d).getTime() > Date.now() - 12 * 3600000)) tDep.value = d;
} catch (e) {}
if (!tDep.value) tDep.value = valeurLocale(Math.floor(Date.now() / 300000) * 300000);
trier();

/* ---------- PDF des NOTAM à lire (hors connexion, via jsPDF) ---------- */
function chargerJsPDF() {
  if (jsPDFpret) return jsPDFpret;
  jsPDFpret = new Promise((ok, ko) => {
    if (window.jspdf) return ok();
    const sc = document.createElement("script");
    sc.src = "./jspdf.min.js";
    sc.onload = () => ok();
    sc.onerror = () => { jsPDFpret = null; ko(); };
    document.head.appendChild(sc);
  });
  return jsPDFpret;
}

/* Les polices standard du PDF ne connaissent pas certains signes : on les remplace. */
const pdfTxt = (t) => String(t || "")
  .replace(/[  ]/g, " ").replace(/→/g, "->").replace(/≈/g, "~").replace(/[‘’]/g, "'")
  .replace(/[“”«»]/g, '"').replace(/[^\x00-\xFF€…–—·•Œœ'"]/g, "");

function construirePDF() {
  const { r, t1, t2, alt, entete: en } = dernierTri;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const M = 15, L = 180, BAS = 282;
  let y = M;

  const place = (h) => { if (y + h > BAS) { doc.addPage(); y = M; } };
  const ecrire = (texte, { taille = 10, gras = false, police = "helvetica", couleur = [20, 20, 20], retrait = 0, interligne = 1.25 } = {}) => {
    doc.setFont(police, gras ? "bold" : "normal");
    doc.setFontSize(taille);
    doc.setTextColor(...couleur);
    const lignes = doc.splitTextToSize(pdfTxt(texte), L - retrait);
    const h = taille * 0.3528 * interligne;
    for (const l of lignes) { place(h); doc.text(l, M + retrait, y + h * 0.8); y += h; }
  };
  const trait = (couleur = [190, 190, 190]) => { place(4); doc.setDrawColor(...couleur); doc.setLineWidth(0.3); doc.line(M, y + 1.5, M + L, y + 1.5); y += 4; };
  const DATEH = (ms) => `${fDate(ms)} (${fUTC(ms)} UTC)`;

  // En-tête
  ecrire("Briefing NOTAM" + (en && (en.de || en.vers) ? ` — ${en.de || ""} -> ${en.vers || ""}` : ""), { taille: 18, gras: true });
  y += 1;
  ecrire(`Vol : ${DATEH(t1)} -> ${DATEH(t2)}`, { taille: 10 });
  ecrire(`Altitude maximale : ${alt.toLocaleString("fr-FR")} ft   ·   Heures en heure de Paris`, { taille: 10 });
  const retenus = listeTriee.filter(estCoche);
  const nonRetenus = listeTriee.filter((n) => !estCoche(n));
  ecrire(`${retenus.length} NOTAM retenus · ${nonRetenus.length} non retenus sur ${r.total}   ·   Édité le ${fDate(Date.now())}`, { taille: 10, couleur: [90, 90, 90] });
  trait([245, 166, 35]);

  // NOTAM retenus (cochés)
  ecrire("NOTAM RETENUS", { taille: 13, gras: true, couleur: [200, 120, 0] });
  y += 1;
  if (!retenus.length) ecrire("Aucun NOTAM coché.", { taille: 10 });
  retenus.forEach((n, i) => {
    if (n.illisible) {
      ecrire(`${i + 1}. ${n.id || "NOTAM"} — non interprété, texte brut :`, { taille: 11, gras: true });
      ecrire(n.texte, { taille: 9, police: "courier", retrait: 3, interligne: 1.3 });
      trait(); return;
    }
    const q = n.q && !n.q.erreur ? n.q : null;
    place(18);
    ecrire(`${i + 1}. ${n.id || "NOTAM"}   ·   ${n.champs.A || ""}   ·   ${q ? q.code : ""}`, { taille: 11, gras: true });
    if (q) ecrire(`${q.sujetTxt}${q.etatTxt ? " — " + q.etatTxt : ""}`, { taille: 10, gras: true, couleur: [60, 60, 60] });
    if (n.groupe !== "garder") ecrire(`Ajouté manuellement (tri : ${RAISONS[n.groupe] || "écarté"})`, { taille: 9, couleur: [90, 90, 90] });
    if (n.avisAlt) ecrire(n.avisAlt.replace("⚠ ", "ATTENTION : "), { taille: 9.5, gras: true, couleur: [180, 0, 0] });
    if (n.alerteSup) ecrire(n.alerteSup.replace("⚠ ", "ATTENTION : "), { taille: 9.5, gras: true, couleur: [180, 0, 0] });
    else if (n.avis) ecrire(n.avis.replace("⚠ ", "ATTENTION : "), { taille: 9.5, gras: true, couleur: [180, 0, 0] });
    else if (n.pendantVol === null) ecrire("Dates non trouvées : à vérifier", { taille: 9.5, couleur: [180, 0, 0] });
    else if (n.pendantVol && n.pendantVol.length) {
      const tout = n.pendantVol.length === 1 && n.pendantVol[0][0] <= t1 && n.pendantVol[0][1] >= t2;
      ecrire(tout ? "En vigueur pendant tout le vol" : "En vigueur pendant le vol : " + n.pendantVol.map(([a, b]) => `${fHeure(a)} -> ${fHeure(b)}`).join(", "), { taille: 9.5, gras: true, couleur: [200, 90, 0] });
    }
    const fin = n.perm || n.fin == null ? Infinity : n.fin;
    if (n.debut != null) ecrire(`Validité : du ${fDate(n.debut)} au ${fin === Infinity ? "permanent" : fDate(fin)}${n.estime ? " (estimée)" : ""}`, { taille: 9.5 });
    if (n.champs.D) ecrire(`Horaires (D, UTC) : ${n.champs.D}`, { taille: 9.5 });
    if (n.champs.F || n.champs.G) ecrire(`Limites : ${lireLimite(n.champs.F) || "?"} -> ${lireLimite(n.champs.G) || "?"}`, { taille: 9.5 });
    if (n.champs.E) { y += 1; ecrire(n.champs.E, { taille: 9, police: "courier", couleur: [30, 30, 30], retrait: 3, interligne: 1.3 }); }
    trait();
  });

  // Non retenus (liste courte, pour mémoire)
  const parGroupe = {};
  nonRetenus.forEach((n) => { (parGroupe[n.groupe] = parGroupe[n.groupe] || []).push(n); });
  const groupes = Object.entries(parGroupe);
  if (groupes.length) {
    y += 2;
    ecrire("NOTAM NON RETENUS (pour mémoire)", { taille: 12, gras: true, couleur: [90, 90, 90] });
    for (const [cle, arr] of groupes) {
      y += 1;
      ecrire(`${cle === "garder" ? "Décochés manuellement" : RAISONS[cle]} (${arr.length})`, { taille: 10, gras: true, couleur: [90, 90, 90] });
      arr.forEach((n) => {
        const q = n.q && !n.q.erreur ? n.q : null;
        ecrire(`• ${n.id || ""} · ${n.champs.A || ""} · ${q ? q.code + " " + q.sujetTxt : ""}`, { taille: 9, couleur: [90, 90, 90], retrait: 3 });
      });
    }
  }

  // Pied de page
  const nb = doc.getNumberOfPages();
  for (let i = 1; i <= nb; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(130, 130, 130);
    doc.text(pdfTxt("Q-code NOTAM v" + APP_VERSION + " — aide au tri, ne remplace pas le briefing officiel"), M, 292);
    doc.text(`page ${i}/${nb}`, M + L, 292, { align: "right" });
  }
  return doc;
}

$("#tResultat").addEventListener("click", async (e) => {
  const b = e.target.closest("#btnPdf");
  if (!b || !dernierTri) return;
  b.disabled = true;
  try {
    if (!window.jspdf) { b.textContent = "Préparation…"; await chargerJsPDF(); }
    const doc = construirePDF();
    const d = new Date(dernierTri.t1);
    const en = dernierTri.entete || {};
    const nom = `NOTAM_${en.de ? en.de + "-" + (en.vers || "") + "_" : ""}${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.pdf`;
    const blob = doc.output("blob");
    const fichier = new File([blob], nom, { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
      try { await navigator.share({ files: [fichier] }); }
      catch (err) { if (err && err.name !== "AbortError") throw err; }
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  } catch (err) {
    toast("Impossible de créer le PDF", 3500);
  } finally {
    b.disabled = false; majCompteur();
  }
});

/* ---------- Chercher un code ---------- */
$("#mot").addEventListener("input", () => {
  const { sujets, etats } = rechercher($("#mot").value);
  const zone = $("#resultatsMot");
  if ($("#mot").value.trim().length < 3) { zone.innerHTML = ""; return; }
  if (!sujets.length && !etats.length) { zone.innerHTML = `<div class="erreur">Aucun code trouvé. Essayez aussi l'onglet Lexique.</div>`; return; }
  const bloc = (titre, arr, type) => arr.length ? `<div class="groupe"><h2>${titre}</h2>${arr.map(([k, v]) =>
    `<div class="item cliquable" data-${type}="${k}"><b>${k}</b><span>${esc(v)}</span></div>`).join("")}</div>` : "";
  zone.innerHTML = bloc("Sujets (2e-3e lettres)", sujets, "s") + bloc("États (4e-5e lettres)", etats, "e");
});
$("#resultatsMot").addEventListener("click", (ev) => {
  const it = ev.target.closest(".item");
  if (it && it.dataset.s) { saisie.value = "Q" + it.dataset.s; ouvrirOnglet("decoder"); afficher(); }
});

/* ---------- Lexique ---------- */
function afficherLexique() {
  const res = chercherLexique($("#abrev").value);
  $("#resultatsLex").innerHTML = res.length
    ? res.map(([k, v]) => `<div class="item"><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join("")
    : `<div class="erreur">Abréviation inconnue du lexique.</div>`;
}
$("#abrev").addEventListener("input", afficherLexique);
afficherLexique();

/* ---------- Liste complète des codes ---------- */
(function construireListe() {
  const parFamille = {};
  for (const [k, v] of Object.entries(SUJETS)) (parFamille[k[0]] = parFamille[k[0]] || []).push([k, v]);
  let html = `<p class="aide">Sujets (2e et 3e lettres), par famille</p>`;
  for (const [f, arr] of Object.entries(parFamille)) {
    html += `<details class="groupe"><summary>${f} — ${esc(FAMILLES[f] || "")}</summary>${arr.map(([k, v]) =>
      `<div class="item"><b>${k}</b><span>${esc(v)}</span></div>`).join("")}</details>`;
  }
  const familleEtat = { A: "Disponibilité", C: "Changements", H: "Dangers / conditions", L: "Limitations", T: "Trigger", X: "Autre" };
  const parEtat = {};
  for (const [k, v] of Object.entries(ETATS)) (parEtat[k[0]] = parEtat[k[0]] || []).push([k, v]);
  html += `<p class="aide" style="margin-top:18px">États (4e et 5e lettres)</p>`;
  for (const [f, arr] of Object.entries(parEtat)) {
    html += `<details class="groupe"><summary>${f}· — ${esc(familleEtat[f] || "")}</summary>${arr.map(([k, v]) =>
      `<div class="item"><b>${k}</b><span>${esc(v)}</span></div>`).join("")}</details>`;
  }
  $("#liste").innerHTML = html;
})();

/* ---------- Indicateur de version et de connexion ---------- */
$("#version").textContent = "Version " + APP_VERSION;
function majStatut() {
  const st = $("#statut");
  st.classList.toggle("horsligne", !navigator.onLine);
  st.textContent = "●";
  st.title = navigator.onLine ? "En ligne" : "Hors ligne";
}
window.addEventListener("online", majStatut);
document.addEventListener("visibilitychange", () => Qnh.auRetour());
window.addEventListener("online", () => { Qnh.essai = null; Qnh.auRetour(); });
window.addEventListener("offline", majStatut);
majStatut();

function toast(msg, duree) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("visible"), duree || 3500);
}

/* Après un rechargement dû à une mise à jour, on l'annonce. */
try {
  const avant = localStorage.getItem("version");
  if (avant && avant !== APP_VERSION) toast("✓ Mise à jour installée : v" + APP_VERSION);
  localStorage.setItem("version", APP_VERSION);
} catch (e) {}

/* ---------- Restauration ---------- */
try {
  const d = localStorage.getItem("derniere");
  if (d) { saisie.value = d; afficher(); }
  ouvrirOnglet("trier");   // l'appli s'ouvre toujours sur le Briefing
} catch (e) {}

/* ---------- Service worker : hors connexion + mise à jour automatique ----------
   Après un déploiement Vercel, l'appli se met à jour seule à la prochaine
   ouverture (ou au retour au premier plan), puis se recharge. */
if ("serviceWorker" in navigator) {
  let rechargement = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (rechargement) return;
    rechargement = true;
    location.reload();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then((reg) => {
      reg.update();
      document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update(); });
      setInterval(() => reg.update(), 30 * 60 * 1000);
    }).catch(() => {});
  });
}

/* Mode d'emploi */
$("#btnAide").addEventListener("click", () => { $("#aide").hidden = false; document.body.style.overflow = "hidden"; $("#aide").scrollTop = 0; });
$("#aideFermer").addEventListener("click", () => { $("#aide").hidden = true; document.body.style.overflow = ""; });
