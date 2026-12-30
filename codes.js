/* Décodeur NOTAM Q-code — données et logique de décodage.
   Source : OACI Doc 8126 (codes NOTAM), libellés traduits en français. */

const FAMILLES = {
  A: "Organisation de l'espace aérien (ATM)",
  C: "Communications et surveillance (radar)",
  F: "Installations et services d'aérodrome",
  G: "Services GNSS",
  I: "ILS / MLS",
  L: "Balisage lumineux",
  M: "Aire de mouvement et d'atterrissage",
  N: "Aides radio à la navigation",
  O: "Autres informations",
  P: "Procédures ATM",
  R: "Restrictions d'espace aérien",
  S: "Services de la circulation aérienne (ATS)",
  W: "Avertissements à la navigation",
  X: "Autre (texte en clair)"
};

const SUJETS = {
  // A — Organisation de l'espace aérien
  AA: "Altitude minimale",
  AC: "Zone de contrôle (CTR)",
  AD: "Zone d'identification de défense aérienne (ADIZ)",
  AE: "Région de contrôle (CTA)",
  AF: "Région d'information de vol (FIR)",
  AH: "Région supérieure de contrôle (UTA)",
  AL: "Niveau de vol minimal utilisable",
  AN: "Route de navigation de surface (RNAV)",
  AO: "Région de contrôle océanique (OCA)",
  AP: "Point de compte rendu",
  AR: "Route ATS",
  AT: "Région de contrôle terminale (TMA)",
  AU: "Région supérieure d'information de vol (UIR)",
  AV: "Région supérieure à service consultatif",
  AX: "Intersection",
  AZ: "Zone de circulation d'aérodrome (ATZ)",
  // C — Communications et surveillance
  CA: "Fréquence air-sol",
  CB: "ADS-B (surveillance dépendante automatique en diffusion)",
  CC: "ADS-C (surveillance dépendante automatique en contrat)",
  CD: "CPDLC (liaison de données contrôleur-pilote)",
  CE: "Radar de surveillance en route",
  CG: "Système d'approche contrôlée du sol (GCA)",
  CL: "Système d'appel sélectif (SELCAL)",
  CM: "Radar de surface (SMR)",
  CP: "Radar d'approche de précision (PAR)",
  CR: "Élément radar de surveillance du PAR",
  CS: "Radar secondaire (SSR)",
  CT: "Radar de surveillance de région terminale (TAR)",
  // F — Installations et services
  FA: "Aérodrome",
  FB: "Appareil de mesure du frottement",
  FC: "Équipement de mesure du plafond",
  FD: "Système de guidage d'accostage",
  FE: "Oxygène",
  FF: "Sauvetage et lutte contre l'incendie (SSLIA)",
  FG: "Contrôle des mouvements au sol",
  FH: "Hélistation / plateforme d'hélicoptères",
  FI: "Dégivrage des aéronefs",
  FJ: "Huiles",
  FL: "Indicateur de direction d'atterrissage",
  FM: "Service météorologique",
  FO: "Système de dissipation du brouillard",
  FP: "Héliport",
  FS: "Équipement de déneigement",
  FT: "Transmissomètre (mesure de la RVR)",
  FU: "Disponibilité du carburant",
  FW: "Indicateur de direction du vent (manche à air)",
  FZ: "Douane / immigration",
  // G — GNSS
  GA: "Opérations GNSS propres à l'aérodrome",
  GW: "Opérations GNSS de zone",
  // I — ILS / MLS
  IC: "ILS",
  ID: "DME associé à l'ILS",
  IG: "Alignement de descente (glide) ILS",
  II: "Radioborne intérieure (ILS)",
  IL: "Radiophare d'alignement de piste (localizer) ILS",
  IM: "Radioborne intermédiaire (ILS)",
  IN: "Localizer non associé à un ILS",
  IO: "Radioborne extérieure (ILS)",
  IS: "ILS catégorie I",
  IT: "ILS catégorie II",
  IU: "ILS catégorie III",
  IW: "MLS",
  IX: "Locator extérieur (ILS)",
  IY: "Locator intermédiaire (ILS)",
  // L — Balisage lumineux
  LA: "Rampe d'approche (ALS)",
  LB: "Phare d'aérodrome",
  LC: "Feux d'axe de piste",
  LD: "Feux indicateurs de direction d'atterrissage",
  LE: "Feux de bord de piste",
  LF: "Feux à éclats séquentiels",
  LG: "Balisage commandé par le pilote (PCL)",
  LH: "Feux de piste haute intensité",
  LI: "Feux d'identification de fin de piste",
  LJ: "Feux d'alignement de piste",
  LK: "Éléments CAT II de la rampe d'approche",
  LL: "Feux de piste basse intensité",
  LM: "Feux de piste moyenne intensité",
  LP: "PAPI",
  LR: "Ensemble du balisage de l'aire d'atterrissage",
  LS: "Feux de prolongement d'arrêt",
  LT: "Feux de seuil",
  LU: "Indicateur de trajectoire d'approche hélicoptère",
  LV: "VASIS",
  LW: "Balisage d'héliport",
  LX: "Feux d'axe de voie de circulation",
  LY: "Feux de bord de voie de circulation",
  LZ: "Feux de zone de toucher des roues",
  // M — Aire de mouvement
  MA: "Aire de mouvement",
  MB: "Résistance de la chaussée",
  MC: "Prolongement dégagé (clearway)",
  MD: "Distances déclarées",
  MG: "Système de guidage au sol",
  MH: "Dispositif d'arrêt de piste",
  MK: "Aire de stationnement",
  MM: "Marques de jour",
  MN: "Aire de trafic (parking avions)",
  MO: "Barre d'arrêt",
  MP: "Postes de stationnement",
  MR: "Piste",
  MS: "Prolongement d'arrêt (stopway)",
  MT: "Seuil",
  MU: "Raquette de retournement",
  MW: "Bande de piste / accotement",
  MX: "Voie de circulation (taxiway)",
  MY: "Voie de sortie rapide",
  // N — Aides radio
  NA: "Toutes les aides radio à la navigation",
  NB: "NDB",
  NC: "DECCA",
  ND: "DME",
  NF: "Radioborne en éventail",
  NL: "Locator",
  NM: "VOR/DME",
  NN: "TACAN",
  NO: "OMEGA",
  NT: "VORTAC",
  NV: "VOR",
  NX: "Station radiogoniométrique (VDF)",
  // O — Autres informations
  OA: "Service d'information aéronautique (SIA)",
  OB: "Obstacle",
  OE: "Conditions d'entrée des aéronefs",
  OL: "Balisage lumineux d'obstacle",
  OR: "Centre de coordination de sauvetage (RCC)",
  // P — Procédures
  PA: "Arrivée normalisée aux instruments (STAR)",
  PB: "Arrivée VFR normalisée",
  PC: "Procédures d'urgence",
  PD: "Départ normalisé aux instruments (SID)",
  PE: "Départ VFR normalisé",
  PF: "Procédure de régulation des flux",
  PH: "Procédure d'attente",
  PI: "Procédure d'approche aux instruments",
  PK: "Procédure d'approche VFR",
  PL: "Traitement des plans de vol",
  PM: "Minimums opérationnels d'aérodrome",
  PN: "Restriction d'exploitation liée au bruit",
  PO: "Altitude / hauteur de franchissement d'obstacles (OCA/OCH)",
  PR: "Procédures en cas de panne radio",
  PT: "Altitude ou niveau de transition",
  PU: "Procédure d'approche interrompue",
  PX: "Altitude minimale d'attente",
  PZ: "Procédure ADIZ",
  // R — Restrictions d'espace aérien
  RA: "Réservation d'espace aérien",
  RD: "Zone dangereuse (D)",
  RM: "Zone d'opérations militaires",
  RO: "Survol de…",
  RP: "Zone interdite (P)",
  RR: "Zone réglementée (R)",
  RT: "Zone réglementée temporaire (ZRT)",
  // S — Services ATS
  SA: "ATIS",
  SB: "Bureau de piste ATS (BRIA)",
  SC: "Centre de contrôle régional (ACC)",
  SE: "Service d'information de vol (FIS)",
  SF: "Service d'information de vol d'aérodrome (AFIS)",
  SL: "Centre de régulation des flux",
  SO: "Centre de contrôle océanique",
  SP: "Contrôle d'approche (APP)",
  SS: "Station de service de vol",
  ST: "Tour de contrôle (TWR)",
  SU: "Centre de contrôle supérieur",
  SV: "Diffusion VOLMET",
  SY: "Service consultatif supérieur",
  // W — Avertissements à la navigation
  WA: "Meeting / démonstration aérienne",
  WB: "Voltige",
  WC: "Ballon captif ou cerf-volant",
  WD: "Destruction d'explosifs",
  WE: "Exercices (militaires)",
  WF: "Ravitaillement en vol",
  WG: "Vol à voile",
  WH: "Tirs de mine (explosions)",
  WJ: "Remorquage de banderole / cible",
  WL: "Lâcher de ballon libre",
  WM: "Tirs de missiles, canons ou roquettes",
  WP: "Parachutage / parapente / deltaplane",
  WR: "Matières radioactives ou produits chimiques toxiques",
  WS: "Combustion ou échappement de gaz",
  WT: "Mouvement massif d'aéronefs",
  WU: "Drones (aéronefs sans équipage)",
  WV: "Vol en formation",
  WW: "Activité volcanique importante",
  WY: "Levé aérien (photo, relevé)",
  WZ: "Aéromodélisme",
  // Spéciaux
  XX: "Sujet non codé (voir le texte en clair)"
};

const ETATS = {
  // A — Disponibilité
  AC: "Retiré pour maintenance",
  AD: "Disponible de jour",
  AF: "Contrôlé en vol et jugé fiable",
  AG: "En service, vérifié au sol seulement (contrôle en vol attendu)",
  AH: "Horaires de service modifiés",
  AK: "Reprise du fonctionnement normal",
  AL: "En service sous réserve des limitations publiées",
  AM: "Opérations militaires uniquement",
  AN: "Disponible de nuit",
  AO: "Opérationnel",
  AP: "Disponible sur autorisation préalable (PPR)",
  AR: "Disponible sur demande",
  AS: "Hors service",
  AU: "Non disponible",
  AW: "Retiré définitivement",
  AX: "Arrêt annoncé annulé",
  // C — Changements
  CA: "Activé",
  CC: "Terminé",
  CD: "Désactivé",
  CE: "Érigé (nouvel obstacle)",
  CF: "Fréquence modifiée",
  CG: "Déclassé",
  CH: "Modifié",
  CI: "Indicatif ou identification modifié",
  CL: "Réaligné",
  CM: "Déplacé",
  CN: "Annulé",
  CO: "En fonctionnement",
  CP: "Fonctionne à puissance réduite",
  CR: "Remplacé temporairement",
  CS: "Installé",
  CT: "En essai, ne pas utiliser",
  // H — Dangers
  HA: "Efficacité de freinage",
  HB: "Coefficient de frottement",
  HC: "Couvert de neige compactée",
  HD: "Couvert de neige sèche",
  HE: "Couvert d'eau",
  HF: "Totalement dégagé de neige et de glace",
  HG: "Tonte de l'herbe en cours",
  HH: "Danger dû à…",
  HI: "Couvert de glace",
  HJ: "Lancement prévu",
  HK: "Migration d'oiseaux en cours",
  HL: "Déneigement terminé",
  HM: "Balisé par…",
  HN: "Couvert de neige mouillée ou de neige fondante",
  HO: "Masqué par la neige",
  HP: "Déneigement en cours",
  HQ: "Opération annulée",
  HR: "Eau stagnante",
  HS: "Sablage en cours",
  HT: "Approche selon l'aire à signaux uniquement",
  HU: "Lancement en cours",
  HV: "Travaux terminés",
  HW: "Travaux en cours",
  HX: "Concentration d'oiseaux",
  HY: "Présence de congères",
  HZ: "Couvert d'ornières gelées",
  // L — Limitations
  LA: "Fonctionne sur alimentation de secours",
  LB: "Réservé aux aéronefs basés",
  LC: "Fermé",
  LD: "Dangereux",
  LE: "Fonctionne sans alimentation de secours",
  LF: "Brouillage par…",
  LG: "Fonctionne sans identification",
  LH: "Inutilisable pour les aéronefs plus lourds que…",
  LI: "Fermé aux vols IFR",
  LK: "Fonctionne en feu fixe",
  LL: "Utilisable sur une longueur et une largeur de…",
  LN: "Fermé à toute exploitation de nuit",
  LP: "Interdit à…",
  LR: "Aéronefs limités aux pistes et voies de circulation",
  LS: "Sujet à interruption",
  LT: "Limité à…",
  LV: "Fermé aux vols VFR",
  LW: "Aura lieu (activité prévue)",
  LX: "En service, prudence recommandée en raison de…",
  // Spéciaux
  TT: "Trigger : renvoi vers un SUP AIP / AIRAC",
  XX: "Voir le texte en clair (champ E)"
};

const TRAFIC = { I: "IFR", V: "VFR", K: "Liste récapitulative (checklist)" };
const OBJET = {
  N: "À porter immédiatement à l'attention des pilotes",
  B: "Inclus dans le bulletin d'information prévol (PIB)",
  O: "Important pour les opérations aériennes",
  M: "Divers (pas de briefing systématique)",
  K: "Liste récapitulative (checklist)"
};
const PORTEE = {
  A: "Aérodrome",
  E: "En route",
  W: "Avertissement à la navigation",
  K: "Liste récapitulative (checklist)"
};

/* Conseils pratiques pour un pilote VFR, selon le code complet ou l'état. */
function conseil(sujet, etat) {
  const f = sujet[0];
  if (etat === "TT") return "Ce NOTAM signale seulement l'existence d'un SUP AIP. Il ne veut PAS dire que la zone est active : cherchez un NOTAM d'activation (état CA) pour la même zone.";
  if (f === "R" && etat === "CA") return "Zone ACTIVE : vérifiez les créneaux en champ D) ou E) (heures UTC) et les limites F) et G).";
  if (f === "R" && etat === "CD") return "Zone désactivée sur la période indiquée.";
  if (f === "R" && (etat === "CH" || etat === "XX")) return "Modification de la zone (gestionnaire, limites, conditions…). Ce n'est pas forcément une activation : lisez le champ E).";
  if (f === "A" && etat === "AH") return "Horaires d'activation modifiés : en dehors des créneaux, consultez la carte VAC ou l'AIP pour le statut de l'espace.";
  if (f === "A" && etat === "CH") return "Classe ou limites d'espace modifiées : le NOTAM prime sur la carte imprimée.";
  if (f === "W" && etat === "LW") return "Activité prévue : vérifiez les horaires (champ D ou E, en UTC) et les limites verticales.";
  if (sujet === "OL" && etat === "AS") return "L'obstacle est toujours là, seul son balisage lumineux est éteint. Important surtout de nuit ou par visibilité réduite.";
  if (sujet === "OB" && etat === "CE") return "Nouvel obstacle : notez sa position et son altitude au sommet.";
  if (etat === "LC") return "Fermé sur la période indiquée.";
  if (etat === "AS" || etat === "AU") return "Indisponible : prévoyez une alternative.";
  if (etat === "CF") return "Nouvelle fréquence : mettez à jour votre log de nav.";
  if (etat === "HW") return "Travaux : vérifiez la zone concernée et les éventuelles restrictions.";
  return "";
}

/* Convertit un niveau de vol à 3 chiffres en texte lisible. */
function niveau(n) {
  const v = parseInt(n, 10);
  if (isNaN(v)) return n;
  if (v === 0) return "SFC";
  if (v === 999) return "illimité";
  return "FL" + String(v).padStart(3, "0") + " (≈ " + (v * 100).toLocaleString("fr-FR") + " ft)";
}

/* Décode une saisie : "QRRCA", "RRCA", "rrca" ou une ligne Q) complète. */
function decoder(saisie) {
  const brut = (saisie || "").toUpperCase().trim();
  if (!brut) return null;

  const res = { ligne: null };

  // Ligne Q) complète : FIR / QXXXX / trafic / objet / portée / bas/haut / coord+rayon
  const parts = brut.replace(/^Q\)\s*/, "").split("/").map(s => s.trim());
  let code = null;
  if (parts.length >= 2) {
    const q = parts.find(p => /^Q[A-Z]{4}$/.test(p));
    if (q) {
      code = q.slice(1);
      const i = parts.indexOf(q);
      const fir = parts[i - 1] || "";
      const trafic = parts[i + 1] || "";
      const objet = parts[i + 2] || "";
      const portee = parts[i + 3] || "";
      const bas = parts[i + 4] || "";
      const haut = parts[i + 5] || "";
      const pos = parts[i + 6] || "";
      const m = pos.match(/^(\d{2})(\d{2})([NS])(\d{3})(\d{2})([EW])(\d{3})?$/);
      res.ligne = {
        fir: fir,
        trafic: trafic.split("").map(c => TRAFIC[c] || c).join(" + "),
        objet: objet.split("").map(c => OBJET[c] || c),
        portee: portee.split("").map(c => PORTEE[c] || c).join(" + "),
        bas: bas ? niveau(bas) : "",
        haut: haut ? niveau(haut) : "",
        position: m ? `${m[1]}°${m[2]}' ${m[3]} – ${m[4]}°${m[5]}' ${m[6]}` : pos,
        rayon: m && m[7] ? parseInt(m[7], 10) + " NM" : ""
      };
    }
  }

  if (!code) {
    const m = brut.match(/^Q?([A-Z]{2,4})$/);
    if (!m) return null;
    code = m[1];
  }

  const sujet = code.slice(0, 2);
  const etat = code.slice(2, 4);

  // Refuse ce qui n'est pas un vrai code Q (ex. « LFEE », indicateur OACI)
  if (!SUJETS[sujet] || (etat.length === 2 && !ETATS[etat])) {
    const sansQ = brut.replace(/^Q(?=[A-Z]{4}$)/, "");
    return {
      erreur: /^[A-Z]{4}$/.test(sansQ) && /^(LF|EB|ED|EG|EL|LS|LE|LI|EH)/.test(sansQ)
        ? `« ${sansQ} » n'est pas un code Q : c'est un indicateur OACI (aérodrome ou FIR).`
        : `« ${brut} » n'est pas un code Q connu.` +
          (!SUJETS[sujet] ? ` Sujet « ${sujet} » inconnu.` : ` État « ${etat} » inconnu.`)
    };
  }
  res.code = "Q" + code;
  res.famille = FAMILLES[sujet[0]] || "";
  res.sujet = sujet;
  res.sujetTxt = SUJETS[sujet] || (sujet.length === 2 ? "Sujet inconnu" : "");
  res.etat = etat;
  res.etatTxt = etat.length === 2 ? (ETATS[etat] || "État inconnu") : "";
  res.conseil = etat.length === 2 ? conseil(sujet, etat) : "";
  return res;
}

/* Recherche inverse : mot-clé → codes. */
function sansAccent(s) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function rechercher(mot) {
  const m = sansAccent(mot.trim());
  if (m.length < 3) return { sujets: [], etats: [] };
  const f = (obj) => Object.entries(obj).filter(([k, v]) => sansAccent(v).includes(m));
  return { sujets: f(SUJETS), etats: f(ETATS) };
}


/* =====================================================================
   LEXIQUE — abréviations courantes des NOTAM (OACI Doc 8400 + usages FR)
   ===================================================================== */
const LEXIQUE = {
  "A/A": "Fréquence d'auto-information (aérodrome sans contrôle)",
  ABV: "Au-dessus de",
  ACC: "Centre de contrôle régional",
  ACFT: "Aéronef",
  ACT: "Actif, activé, activité",
  AD: "Aérodrome",
  AFIS: "Service d'information de vol d'aérodrome",
  AGL: "Au-dessus du sol (hauteur)",
  AIC: "Circulaire d'information aéronautique",
  AIP: "Publication d'information aéronautique",
  AIRAC: "Cycle réglementé de mise à jour de l'information aéronautique (28 jours)",
  ALT: "Altitude",
  ALTN: "Dégagement (aérodrome de dégagement)",
  AMSL: "Au-dessus du niveau moyen de la mer (altitude)",
  APCH: "Approche",
  APN: "Aire de trafic (parking)",
  APP: "Contrôle d'approche / approche",
  APRX: "Approximativement",
  ARP: "Point de référence de l'aérodrome",
  ARR: "Arrivée",
  ASFC: "Au-dessus de la surface (sol ou mer)",
  ATC: "Contrôle de la circulation aérienne",
  ATIS: "Service automatique d'information de région terminale",
  ATS: "Services de la circulation aérienne",
  ATZ: "Zone de circulation d'aérodrome",
  AUTH: "Autorisé, autorisation",
  AVBL: "Disponible",
  AWY: "Voie aérienne",
  AZBA: "Activité du réseau très basse altitude (zones RTBA actives)",
  BCST: "Diffusion",
  BLW: "Au-dessous de",
  BTN: "Entre",
  BVLOS: "Vol hors vue du télépilote (drone)",
  CAT: "Catégorie",
  CDC: "Centre de détection et de contrôle (défense aérienne)",
  CIV: "Civil",
  CLSD: "Fermé",
  COM: "Communications",
  COORD: "Coordonnées, coordination",
  CTA: "Région de contrôle",
  CTN: "Prudence (caution)",
  CTR: "Zone de contrôle",
  DEP: "Départ",
  DIST: "Distance",
  DLY: "Tous les jours",
  DME: "Dispositif de mesure de distance",
  DTHR: "Seuil décalé",
  ELEV: "Altitude topographique (de l'aérodrome ou du terrain)",
  ENR: "En route",
  EST: "Estimé (une date de fin « EST » peut être prolongée)",
  EXC: "Sauf",
  FIR: "Région d'information de vol",
  FIS: "Service d'information de vol",
  FL: "Niveau de vol (altimètre calé à 1013 hPa)",
  FM: "À partir de",
  FREQ: "Fréquence",
  FT: "Pieds",
  GND: "Sol",
  GNSS: "Système mondial de navigation par satellite",
  GP: "Alignement de descente (glide path)",
  GPS: "Système de positionnement par satellite",
  H24: "24 heures sur 24",
  HEL: "Hélicoptère",
  HGT: "Hauteur",
  HJ: "Du lever au coucher du soleil",
  HN: "Du coucher au lever du soleil",
  HO: "Selon les besoins opérationnels",
  HR: "Heures",
  HX: "Pas d'horaires précis",
  IFR: "Règles de vol aux instruments",
  ILS: "Système d'atterrissage aux instruments",
  INFO: "Information",
  INOP: "Hors service",
  KHZ: "Kilohertz",
  KM: "Kilomètres",
  LDG: "Atterrissage",
  LGT: "Feu, balisage lumineux",
  LGTD: "Balisé (éclairé)",
  LOC: "Radiophare d'alignement (localizer) / local",
  MAINT: "Maintenance",
  MAX: "Maximum",
  MHZ: "Mégahertz",
  MIL: "Militaire",
  MIN: "Minimum / minutes",
  MNM: "Minimum",
  NAV: "Navigation",
  NDB: "Radiobalise non directionnelle",
  NIL: "Néant",
  NM: "Milles nautiques",
  NML: "Normal",
  NOTAM: "Avis aux navigants",
  NR: "Numéro",
  "O/R": "Sur demande",
  OBST: "Obstacle",
  OPN: "Ouvert",
  OPR: "Exploitant",
  OPS: "Opérations",
  PAPI: "Indicateur de trajectoire d'approche de précision",
  PERM: "Permanent",
  PJE: "Exercice de parachutage",
  PPR: "Autorisation préalable obligatoire",
  PSN: "Position",
  RDL: "Radial (d'un VOR)",
  REF: "Référence",
  REQ: "Demande, demander",
  RMK: "Remarque",
  RMZ: "Zone où la radio est obligatoire",
  RNAV: "Navigation de surface",
  RTBA: "Réseau très basse altitude (défense)",
  RWY: "Piste",
  SFC: "Surface (sol ou mer)",
  SIA: "Service de l'information aéronautique",
  SIV: "Secteur d'information de vol",
  SR: "Lever du soleil",
  SS: "Coucher du soleil",
  SUP: "Supplément (SUP AIP)",
  SVC: "Service",
  TDZ: "Zone de toucher des roues",
  TEL: "Téléphone",
  TEMPO: "Temporaire",
  TFC: "Trafic",
  THR: "Seuil de piste",
  TIL: "Jusqu'à",
  TKOF: "Décollage",
  TLJ: "Tous les jours",
  TMA: "Région de contrôle terminale",
  TMZ: "Zone où le transpondeur est obligatoire",
  TWR: "Tour de contrôle",
  TWY: "Voie de circulation (taxiway)",
  "U/S": "Hors service",
  UAS: "Aéronef sans équipage (drone)",
  UIR: "Région supérieure d'information de vol",
  ULM: "Ultraléger motorisé",
  UNL: "Illimité",
  UTC: "Temps universel coordonné (Paris = UTC+2 en été, UTC+1 en hiver)",
  VAC: "Carte d'approche et d'atterrissage à vue",
  VFR: "Règles de vol à vue",
  VIS: "Visibilité",
  VOLMET: "Diffusion météo pour les aéronefs en vol",
  VOR: "Radiophare omnidirectionnel VHF",
  WEF: "À compter du",
  WI: "À l'intérieur de",
  WIP: "Travaux en cours",
  ZDT: "Zone dangereuse temporaire",
  ZIT: "Zone interdite temporaire",
  ZRT: "Zone réglementée temporaire",
  // Jours
  MON: "Lundi", TUE: "Mardi", WED: "Mercredi", THU: "Jeudi", FRI: "Vendredi", SAT: "Samedi", SUN: "Dimanche",
  LUN: "Lundi", MER: "Mercredi", JEU: "Jeudi", VEN: "Vendredi", SAM: "Samedi", DIM: "Dimanche",
  MAR: "Mardi (en français) ou mars (en anglais)",
  DAILY: "Tous les jours",
  // Mois (anglais)
  JAN: "Janvier", FEB: "Février", APR: "Avril", MAY: "Mai", JUN: "Juin",
  JUL: "Juillet", AUG: "Août", SEP: "Septembre", OCT: "Octobre", NOV: "Novembre", DEC: "Décembre"
};
/* Mots qu'on ne surligne pas dans le texte E (trop ambigus en français). */
const LEX_SANS_SURLIGNAGE = new Set(["EST", "MAR", "MIN", "MAY", "SUN", "CAT", "COM", "DEC"]);

function chercherLexique(mot) {
  const m = sansAccent((mot || "").trim());
  const tout = Object.entries(LEXIQUE).sort((a, b) => a[0].localeCompare(b[0]));
  if (!m) return tout;
  const up = m.toUpperCase();
  const exacts = tout.filter(([k]) => k === up);
  const debut = tout.filter(([k]) => k !== up && k.startsWith(up));
  const debutMot = new RegExp("(^|[^a-z])" + m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const sens = m.length >= 3 ? tout.filter(([k, v]) => !k.startsWith(up) && debutMot.test(sansAccent(v))) : [];
  return [...exacts, ...debut, ...sens];
}

/* =====================================================================
   NOTAM COMPLET — lecture des champs, horaires, statut « en vigueur »
   ===================================================================== */
const JOURS = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6,
                DIM: 0, LUN: 1, MAR: 2, MER: 3, JEU: 4, VEN: 5, SAM: 6 };
const MOIS = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };

function estNotamComplet(t) {
  const T = (t || "").toUpperCase();
  return /(^|\s)[BCDEFG]\)\s/.test(T) || /\bDU\s*:\s*\d/.test(T);
}

function dateUTC(y, mo, d, h, mi) { return Date.UTC(y, mo - 1, d, h, mi); }

function lireChamps(texte) {
  const T = texte.toUpperCase().replace(/\r/g, "");
  const champs = {};
  const re = /(^|\s)([A-GQ])\)\s*/g;
  const marques = [];
  let m;
  while ((m = re.exec(T))) marques.push({ l: m[2], debut: m.index + m[1].length, fin: re.lastIndex });
  marques.forEach((mk, i) => {
    const suite = i + 1 < marques.length ? marques[i + 1].debut : T.length;
    if (!(mk.l in champs)) champs[mk.l] = T.slice(mk.fin, suite).trim();
  });
  const entete = marques.length ? T.slice(0, marques[0].debut) : T;
  // Limites F/G : on ne garde que la valeur (un titre SOFIA peut suivre, ex. « FL145 OBSTACLES »)
  for (const l of ["F", "G"]) {
    if (!champs[l]) continue;
    const v = champs[l].match(/^(SFC|GND|UNL\w*|FL\s*\d{2,3}|\d+\s*(?:FT|M)(?:\s*(?:AGL|AMSL|ASFC|MSL|SFC))?)/);
    champs[l] = v ? v[1] : champs[l].split("\n")[0].trim();
  }

  const n = { champs };
  const id = T.match(/\b(?:([A-Z]{4})-)?([A-Z]\d{4}\/\d{2})\b/);
  if (id) n.id = (id[1] ? id[1] + "-" : "") + id[2];

  // Validité : format brut OACI (B/C) ou format SOFIA (DU : … AU : …)
  const brut = (s) => { const x = (s || "").match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/); return x ? dateUTC(2000 + +x[1], +x[2], +x[3], +x[4], +x[5]) : null; };
  n.debut = brut(champs.B);
  n.fin = brut(champs.C);
  n.perm = /PERM/.test(champs.C || "");
  n.estime = /EST/.test(champs.C || "");
  const du = entete.match(/DU\s*:\s*(\d{2})\s+(\d{2})\s+(\d{4})\s+(\d{2}):(\d{2})/) || T.match(/DU\s*:\s*(\d{2})\s+(\d{2})\s+(\d{4})\s+(\d{2}):(\d{2})/);
  const au = entete.match(/AU\s*:\s*(PERM|(\d{2})\s+(\d{2})\s+(\d{4})\s+(\d{2}):(\d{2}))(\s*EST)?/) || T.match(/AU\s*:\s*(PERM|(\d{2})\s+(\d{2})\s+(\d{4})\s+(\d{2}):(\d{2}))(\s*EST)?/);
  if (n.debut == null && du) n.debut = dateUTC(+du[3], +du[2], +du[1], +du[4], +du[5]);
  if (n.fin == null && au) {
    if (au[1] === "PERM") n.perm = true;
    else n.fin = dateUTC(+au[4], +au[3], +au[2], +au[5], +au[6]);
    if (au[7]) n.estime = true;
  }

  // Ligne Q et position
  if (champs.Q) {
    n.q = decoder("Q) " + champs.Q);
    const p = champs.Q.match(/(\d{2})(\d{2})([NS])(\d{3})(\d{2})([EW])/);
    if (p) {
      n.lat = (+p[1] + p[2] / 60) * (p[3] === "S" ? -1 : 1);
      n.lon = (+p[4] + p[5] / 60) * (p[6] === "W" ? -1 : 1);
    }
  }

  // Horaires : champ D en priorité, sinon horaires repérés dans le texte E
  n.horaires = null;
  if (champs.D) {
    n.horaires = lireHoraires(champs.D, false);
    n.sourceHoraires = "D";
  } else if (champs.E) {
    const h = horairesDansTexte(champs.E);
    if (h) { n.horaires = h; n.sourceHoraires = "E"; }
  }
  return n;
}

/* ---------- Lever / coucher du soleil (algorithme de l'Almanach nautique) ---------- */
function soleil(jourUTC, lat, lon, lever) {
  const rad = Math.PI / 180;
  const d = new Date(jourUTC);
  const N = Math.floor((jourUTC - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000);
  const lngH = lon / 15;
  const t = N + ((lever ? 6 : 18) - lngH) / 24;
  const M = 0.9856 * t - 3.289;
  let L = M + 1.916 * Math.sin(M * rad) + 0.020 * Math.sin(2 * M * rad) + 282.634;
  L = ((L % 360) + 360) % 360;
  let RA = Math.atan(0.91764 * Math.tan(L * rad)) / rad;
  RA = ((RA % 360) + 360) % 360;
  RA = (RA + Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90) / 15;
  const sinDec = 0.39782 * Math.sin(L * rad);
  const cosDec = Math.cos(Math.asin(sinDec));
  const cosH = (Math.cos(90.833 * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad));
  if (cosH > 1 || cosH < -1) return lever ? 360 : 1080;
  const H = (lever ? 360 - Math.acos(cosH) / rad : Math.acos(cosH) / rad) / 15;
  const T = H + RA - 0.06571 * t - 6.622;
  const UT = (((T - lngH) % 24) + 24) % 24;
  return Math.round(UT * 60); // minutes UTC
}

/* ---------- Lecture d'un horaire (champ D ou extrait du texte E) ---------- */
function lirePlage(tok) {
  if (tok === "H24") return [{ a: 0, b: 1440 }];
  if (tok === "HJ") return [{ a: "SR", b: "SS" }];
  if (tok === "HN") return [{ a: "SS", b: "SR" }];
  const m = tok.match(/^(\d{4}|SR|SS)-(\d{4}|SR|SS)$/);
  if (!m) return null;
  const v = (x) => {
    if (x === "SR" || x === "SS") return x;
    const h = +x.slice(0, 2), mi = +x.slice(2);
    return h <= 24 && mi < 60 ? h * 60 + mi : NaN;
  };
  const a = v(m[1]), b = v(m[2]);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return [{ a, b }];
}

function lireJour(tok, mois, francais) {
  if (tok === "DAILY" || tok === "TLJ" || tok === "DLY") return { pred: () => true };
  if (!francais && MOIS[tok] !== undefined) return { mois: MOIS[tok] };
  const r = tok.match(/^([A-Z]{3})-([A-Z]{3})$/);
  if (r && JOURS[r[1]] !== undefined && JOURS[r[2]] !== undefined) {
    const a = JOURS[r[1]], b = JOURS[r[2]];
    const set = new Set(); for (let i = a; ; i = (i + 1) % 7) { set.add(i); if (i === b) break; }
    return { pred: (d) => set.has(d.getUTCDay()) };
  }
  if (JOURS[tok] !== undefined) { const j = JOURS[tok]; return { pred: (d) => d.getUTCDay() === j }; }
  const n = tok.match(/^(\d{2})(?:-(\d{2}))?$/);
  if (n) {
    const a = +n[1], b = n[2] ? +n[2] : a, mo = mois;
    if (a < 1 || a > 31 || b < 1 || b > 31) return null;
    return { pred: (d) => (mo == null || d.getUTCMonth() === mo) && d.getUTCDate() >= a && d.getUTCDate() <= b };
  }
  return null;
}

function normaliserHoraire(txt) {
  return txt.toUpperCase()
    .replace(/[,;]/g, " ")
    .replace(/(\d{4}|SR|SS)\s*-\s*(\d{4}|SR|SS)/g, "$1-$2")
    .replace(/\b([A-Z]{3})\s*(?:-|\bA\b|\bÀ\b|\bAU\b)\s*([A-Z]{3})\b/g, (t, a, b) => (JOURS[a] !== undefined && JOURS[b] !== undefined ? a + "-" + b : t))
    .replace(/\b(\d{2})\s*-\s*(\d{2})\b/g, "$1-$2");
}

function lireHoraires(txt, francais) {
  const tokens = normaliserHoraire(txt).split(/\s+/).filter(Boolean);
  const regles = [];
  let regle = null, excl = false, mois = null, partiel = false;
  const nouvelle = () => { regle = { incl: [], excl: [], plages: [] }; regles.push(regle); excl = false; };
  for (const tok of tokens) {
    const p = lirePlage(tok);
    if (p) { if (!regle) nouvelle(); regle.plages.push(...p); continue; }
    if (tok === "EXC" || tok === "SAUF") { if (!regle) nouvelle(); excl = true; continue; }
    if (tok === "ET" || tok === "AND" || tok === "-" || tok === ":") continue;
    const j = lireJour(tok, mois, francais);
    if (j) {
      if (j.mois !== undefined && !j.pred) { mois = j.mois; if (!regle || regle.plages.length) nouvelle(); continue; }
      if (!regle || (regle.plages.length && !excl)) nouvelle();
      (excl ? regle.excl : regle.incl).push(j.pred);
      continue;
    }
    partiel = true;
  }
  if (!regles.some((r) => r.plages.length)) return null;
  return { regles, partiel };
}

/* Repère dans le texte E des lignes du type « LUN-VEN : 0800-1000 1200-1500 ». */
function horairesDansTexte(E) {
  const T = normaliserHoraire(E);
  const D = "(?:LUN|MAR|MER|JEU|VEN|SAM|DIM|MON|TUE|WED|THU|FRI|SAT|SUN|TLJ|DAILY)";
  const re = new RegExp(`(^|[^A-Z])(${D}(?:(?:-|\\s+ET\\s+|\\s+)${D})*)\\s*:`, "g");
  const morceaux = [];
  let m;
  while ((m = re.exec(T))) morceaux.push({ jours: m[2], fin: re.lastIndex, debut: m.index + m[1].length });
  if (!morceaux.length) return null;
  const regles = [];
  morceaux.forEach((mk, i) => {
    const suite = T.slice(mk.fin, i + 1 < morceaux.length ? morceaux[i + 1].debut : T.length);
    const plages = [];
    for (const tok of suite.split(/\s+/).filter(Boolean)) {
      const p = lirePlage(tok);
      if (p) plages.push(tok);
      else if (tok === "-" || tok === "ET") continue;
      else break;
    }
    const h = lireHoraires(mk.jours + " " + (plages.join(" ") || ""), true);
    if (h) regles.push(...h.regles);
    else { // jour sans plage horaire (ex. « SAM : ATS NON ASSURES ») → rien ce jour-là
      const v = lireHoraires(mk.jours + " 0000-0000", true);
      if (v) v.regles.forEach((r) => { r.plages = []; regles.push(r); });
    }
  });
  if (!regles.some((r) => r.plages.length)) return null;
  return { regles, partiel: false };
}

/* ---------- Plages effectives et statut ---------- */
function plagesDuJour(jour, horaires, lat, lon) {
  const d = new Date(jour);
  const res = [];
  // Une règle ne s'applique que si aucune règle plus précise ne vise ce jour :
  // on applique toutes les règles qui correspondent (cas usuel des NOTAM).
  for (const r of horaires.regles) {
    const ok = (r.incl.length === 0 || r.incl.some((p) => p(d))) && !r.excl.some((p) => p(d));
    if (!ok) continue;
    for (const pl of r.plages) {
      const val = (x) => (x === "SR" ? soleil(jour, lat, lon, true) : x === "SS" ? soleil(jour, lat, lon, false) : x);
      let a = val(pl.a), b = val(pl.b);
      if (b <= a) b += 1440;
      res.push([jour + a * 60000, jour + b * 60000]);
    }
  }
  return res;
}

function fusionner(pl) {
  pl.sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const p of pl) {
    const der = out[out.length - 1];
    if (der && p[0] <= der[1]) der[1] = Math.max(der[1], p[1]);
    else out.push([p[0], p[1]]);
  }
  return out;
}

function evaluerNotam(n, maintenant) {
  const now = maintenant || Date.now();
  const debut = n.debut, fin = n.perm || n.fin == null ? Infinity : n.fin;
  const lat = n.lat != null ? n.lat : 46.6, lon = n.lon != null ? n.lon : 2.4;
  const st = { now, debut, fin };
  if (debut == null) { st.etat = "inconnu"; return st; }
  if (now >= fin) { st.etat = "expire"; return st; }

  let plages;
  if (n.horaires) {
    const jour0 = Math.floor(Math.max(debut, now - 86400000) / 86400000) * 86400000;
    const limite = Math.min(fin, Math.max(now, debut) + 30 * 86400000);
    plages = [];
    for (let j = jour0; j <= limite; j += 86400000) plages.push(...plagesDuJour(j, n.horaires, lat, lon));
    plages = fusionner(plages.map(([a, b]) => [Math.max(a, debut), Math.min(b, fin)]).filter(([a, b]) => b > a));
  } else {
    plages = [[debut, fin]];
  }
  const courante = plages.find(([a, b]) => now >= a && now < b);
  st.etat = courante ? "actif" : now < debut ? "futur" : "inactif";
  st.courante = courante || null;
  st.prochaines = plages.filter(([a]) => a > now).slice(0, 6);
  st.soleilApprox = n.horaires && n.lat == null;
  return st;
}

/* ---------- Limites F) / G) ---------- */
function lireLimite(s) {
  if (!s) return "";
  const t = s.trim().toUpperCase();
  if (/^(SFC|GND)$/.test(t)) return "Sol (" + t + ")";
  if (/^UNL/.test(t)) return "Illimité";
  let m = t.match(/^FL\s*(\d{2,3})/);
  if (m) return `FL${m[1]} — niveau de vol, altimètre calé à 1013 hPa (≈ ${(+m[1] * 100).toLocaleString("fr-FR")} ft)`;
  m = t.match(/^(\d+)\s*FT\s*(AGL|AMSL|ASFC|MSL)?/);
  if (m) {
    const v = (+m[1]).toLocaleString("fr-FR") + " ft";
    const ref = m[2] || "";
    const sens = ref === "AGL" ? "hauteur au-dessus du sol" : ref === "ASFC" ? "hauteur au-dessus de la surface" : ref ? "altitude (calage QNH)" : "";
    return `${v} ${ref}${sens ? " — " + sens : ""}`;
  }
  m = t.match(/^(\d+)\s*M\s*(AGL|AMSL)?/);
  if (m) return `${(+m[1]).toLocaleString("fr-FR")} m ${m[2] || ""} (≈ ${Math.round(m[1] * 3.281).toLocaleString("fr-FR")} ft)`;
  return t;
}


/* =====================================================================
   TRI D'UN BRIEFING COMPLET
   ===================================================================== */

/* Plages pendant lesquelles le NOTAM s'applique entre t1 et t2 (ms UTC).
   null si les dates sont introuvables. */
function plagesEntre(n, t1, t2) {
  const debut = n.debut, fin = n.perm || n.fin == null ? Infinity : n.fin;
  if (debut == null) return null;
  const a = Math.max(t1, debut), b = Math.min(t2, fin);
  if (b <= a) return [];
  if (!n.horaires) return [[a, b]];
  const lat = n.lat != null ? n.lat : 46.6, lon = n.lon != null ? n.lon : 2.4;
  const res = [];
  for (let j = Math.floor((a - 86400000) / 86400000) * 86400000; j <= b; j += 86400000) {
    res.push(...plagesDuJour(j, n.horaires, lat, lon));
  }
  return fusionner(res.map(([x, y]) => [Math.max(x, a), Math.min(y, b)]).filter(([x, y]) => y > x));
}

const TITRE_SOFIA = /^(?:(?:OBSTACLES|EN-ROUTE|NIL|AUTRES INFORMATIONS|RESTRICTIONS DE L.ESPACE AERIEN|ORGANISATION DE L.ESPACE AERIEN ET PROCEDURES|SERVICES DE LA CIRCULATION AERIENNE ET VOLMET|INSTALLATIONS DE COMMUNICATION ET DE SURVEILLANCE|GNSS - INSTALLATIONS DE RADIONAVIGATION|AVERTISSEMENTS A LA NAVIGATION|INSTALLATIONS ET SERVICES|AIRE DE MANOEUVRE|AIRE DE TRAFIC|BALISAGE|AIDES A L.ATTERRISSAGE.*|AERODROME (?:DE DEPART|D.ARRIVEE|DE DEGAGEMENT)|SELECTIONNER TOUS LES NOTAM.*|FAQ.*|.*©.*|.*MENTIONS LEGALES.*|SIA \| DGAC.*|VERSION \d.*)\s*:?|(?:LF|LS|ED|EB|EL)[A-Z]{2}(?: [A-Z]{4})* [A-Z' \-]+)$/;

/* Majuscules sans accents (les NOTAM sont en majuscules, les titres SOFIA non). */
function majSansAccent(t) {
  return (t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/Œ/g, "OE");
}

/* Titres de rubriques SOFIA à retirer du texte des NOTAM (copie sur une seule ligne). */
const RUBRIQUES_SOFIA = [
  "ORGANISATION DE L'ESPACE AERIEN ET PROCEDURES", "SERVICES DE LA CIRCULATION AERIENNE ET VOLMET",
  "INSTALLATIONS DE COMMUNICATION ET DE SURVEILLANCE", "GNSS - INSTALLATIONS DE RADIONAVIGATION",
  "INSTALLATIONS DE RADIONAVIGATION", "RESTRICTIONS DE L'ESPACE AERIEN", "AVERTISSEMENTS A LA NAVIGATION",
  "AERODROME DE DEPART :", "AERODROME DE DEPART", "AERODROME D'ARRIVEE :", "AERODROME D'ARRIVEE",
  "AERODROME DE DEGAGEMENT :", "AERODROME DE DEGAGEMENT", "INSTALLATIONS ET SERVICES", "AIRE DE MANOEUVRE",
  "AIRE DE TRAFIC", "AIDES A L'ATTERRISSAGE, INSTALLATIONS RADIONAVIGATION ET GNSS",
  "AUTRES INFORMATIONS", "EN-ROUTE", "BALISAGE"
];

const OACI_TITRE = "(?:LF|LS|ED|EB|EL)[A-Z]{2}";
const RE_TITRE_FIN = new RegExp("\\s+" + OACI_TITRE + "(?:\\s+[A-Z][A-Z'\\-]*)*(?:\\s+-\\s+" + OACI_TITRE + "(?:\\s+[A-Z][A-Z'\\-]*)*)*\\s*:?\\s*$");

function nettoyerBloc(b) {
  let t = b
    .replace(/\b\d+\s*\/\s*\d+\s+SIA FRANCE\s*-\s*SOFIA-BRIEFING\b/g, " ")   // pieds de page PDF
    .replace(/\bSELECTIONNER TOUS LES NOTAM\s*\(\d+\)/g, " ")
    .trim();
  // On retire, en fin de bloc seulement, les titres SOFIA collés (rubriques, aérodromes, FIR)
  const fins = [...RUBRIQUES_SOFIA, "NIL", "OBSTACLES"];
  let avant;
  do {
    avant = t;
    t = t.replace(RE_TITRE_FIN, "").trim();
    for (const r of fins) if (t.endsWith(" " + r) || t.endsWith("\n" + r)) t = t.slice(0, -r.length).trim();
  } while (t !== avant);
  return t.replace(/[ \t]{2,}/g, " ");
}

/* Découpe un briefing collé en NOTAM individuels. */
function decouperBriefing(texte) {
  const T = majSansAccent(texte).replace(/\r/g, "");
  const re = /(?:^|\n)[ \t]*((?:[A-Z]{4}-)?[A-Z]\d{4}\/\d{2})(?=\s)|\s([A-Z]{4}-[A-Z]\d{4}\/\d{2})(?=\s)|\s([A-Z]\d{4}\/\d{2})(?=\s+Q\)\s)/g;
  const debuts = [];
  let m;
  while ((m = re.exec(T))) {
    const id = m[1] || m[2] || m[3];
    debuts.push(m.index + m[0].indexOf(id));
  }
  return debuts.map((d, i) => {
    const bloc = T.slice(d, i + 1 < debuts.length ? debuts[i + 1] : T.length);
    const lignes = bloc.split("\n");
    while (lignes.length > 1) {
      const l = lignes[lignes.length - 1].trim();
      if (l === "" || TITRE_SOFIA.test(l)) lignes.pop(); else break;
    }
    return nettoyerBloc(lignes.join("\n").trim());
  });
}

/* Lit l'en-tête d'un PIB SOFIA : départ (UTC), durée, plafond, plancher. */
function lireEntetePIB(texte) {
  const T = majSansAccent(texte);
  const res = {};
  // L'en-tête SOFIA est sur deux colonnes : selon la copie, on obtient « libellé valeur libellé valeur »
  // ou « libellé libellé valeur valeur ». Dans les deux cas, les valeurs viennent dans l'ordre des libellés.
  // On ne cherche que dans l'en-tête du PIB (avant la liste des NOTAM), pour ne jamais prendre un nombre d'un NOTAM.
  const iDeb = T.search(/DATE ET HEURE DE PRODUCTION/);
  const iFin = T.search(/SELECTIONNER TOUS LES NOTAM|AERODROMES SELECTIONNES|AERODROME DE DEPART\s*:/);
  const H = T.slice(iDeb >= 0 ? iDeb : 0, iFin > iDeb ? iFin : undefined);
  function paire(reA, reB, reVal, fenetre) {
    const a = reA.exec(H), b = reB.exec(H);
    if (!a && !b) return [null, null];
    const g = (s) => { const r = new RegExp(reVal.source, "g"); const o = []; let m; while ((m = r.exec(s)) && o.length < 2) o.push(m); return o; };
    if (a && b) {
      const [p, q] = a.index < b.index ? [a, b] : [b, a];
      const entre = g(H.slice(p.index + p[0].length, q.index));
      const apres = g(H.slice(q.index + q[0].length, q.index + q[0].length + (fenetre || 160)));
      // « libellé valeur libellé valeur » : une valeur entre les deux libellés ; sinon « libellé libellé valeur valeur »
      const [vp, vq] = entre.length ? [entre[0], apres[0] || null] : [apres[0] || null, apres[1] || null];
      return a.index < b.index ? [vp, vq] : [vq, vp];
    }
    const x = a || b, v = g(H.slice(x.index + x[0].length, x.index + x[0].length + (fenetre || 160)))[0] || null;
    return a ? [v, null] : [null, v];
  }
  const DATE = /(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2})/;
  const enUTC = (m) => (m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]) : null);
  const [prod, dep] = paire(/DATE ET HEURE DE PRODUCTION\s*\(UTC\)/, /DATE ET HEURE DE DEPART\s*\(UTC\)/, DATE, 320);
  if (dep) res.depart = enUTC(dep);
  if (prod) res.production = enUTC(prod);
  const [dur] = paire(/\bDUREE\b/, /REGLE DE VOL/, /\b(\d{1,2}):?(\d{2})\b/);
  if (dur) res.dureeMin = +dur[1] * 60 + +dur[2];
  const [, plaf] = paire(/PLANCHER\s*\(EN FL\)/, /PLAFOND\s*\(EN FL\)/, /\b(\d{1,3})\b/);
  if (plaf && +plaf[1] > 0) res.plafondFt = +plaf[1] * 100;
  const OACI = /\b((?:LF|LS|ED|EB|EL|EG|LE|LI)[A-Z]{2})\b/;
  const [dpt, dst] = paire(/\bDEPART\b(?!\s*[(:])/, /\bDESTINATION\b(?!\s*:)/, OACI);
  if (dpt) res.de = dpt[1];
  if (dst) res.vers = dst[1];
  const [ray, demi] = paire(/RAYON\s*\(EN NM\)/, /DEMI-?\s?COULOIR\s*\(EN NM\)/, /\b(\d{1,3}(?:[.,]\d)?)\b/);
  if (demi) { res.couloirNm = parseFloat(demi[1].replace(",", ".")); res.couloirCote = true; }   // SOFIA donne le demi-couloir
  if (ray) res.rayonNm = parseFloat(ray[1].replace(",", "."));
  return res.depart ? res : null;
}

const IFR_SEUL_SUJETS = new Set(["PA", "PD", "PI", "PU", "PH", "PO", "PX", "PM", "IC", "ID", "IG", "II", "IL", "IM", "IN", "IO", "IS", "IT", "IU", "IW", "IX", "IY"]);
// Ordre d'affichage des « À lire » : ce qui touche directement la sécurité du vol d'abord
// R restrictions · W avertissements · G GNSS · O obstacles · A espaces aériens · M/F aérodrome · puis le reste
const ORDRE_FAMILLE = "RWGOAMFLNCSPIX";

/* Limite d'un NOTAM ou d'une zone → { v: pieds, sol: hauteur au-dessus du sol, fl: niveau de vol }, ou null si illisible */
function limitePied(t) {
  const s = String(t || "").toUpperCase().replace(/\s+/g, " ").trim();
  if (!s) return null;
  if (/^(SFC|GND|SOL)\b/.test(s)) return { v: 0, sol: true };
  if (/UNL/.test(s)) return { v: 99999 };
  let m = s.match(/FL\s*(\d{2,3})/); if (m) return { v: +m[1] * 100, fl: true };
  m = s.match(/^(\d{2,5})\s*M\b\s*(ASFC|AGL|SOL)?/); if (m) return { v: Math.round(+m[1] * 3.2808), sol: !!m[2] };
  m = s.match(/(\d{3,5})\s*(?:FT|')?\s*(ASFC|AGL|SOL)?/); if (m) return { v: +m[1], sol: !!m[2] };
  return null;
}

/* 4.9.74 — niveau de vol → altitude (ft) au QNH donné. 28 ft par hPa : valeur prudente en basse couche. */
const altitudeDuFL = (pieds, qnh) => pieds - (1013.25 - qnh) * 28;

/* Réponse d'Open-Meteo (un ou plusieurs points, heure par heure) → QNH le plus bas entre a et b (ms), ou null.
   Le plus bas = le plus prudent : c'est là que les FL descendent le plus. Une valeur manquante ou absurde annule tout. */
function lirePressions(json, a, b) {
  let min = Infinity;
  for (const p of Array.isArray(json) ? json : [json]) {
    const h = p && p.hourly; if (!h || !Array.isArray(h.time) || !Array.isArray(h.pressure_msl)) return null;
    let nb = 0;
    for (let i = 0; i < h.time.length; i++) {
      const t = h.time[i] * 1000; if (t < a - 3600000 || t > b + 3600000) continue;
      const v = h.pressure_msl[i];
      if (typeof v !== "number" || !(v > 930 && v < 1060)) return null;
      nb++; min = Math.min(min, v);
    }
    if (nb < Math.floor((b - a) / 3600000) + 1) return null;      // le vol n'est pas couvert en entier
  }
  return isFinite(min) ? min : null;
}
/* Marge (hPa) selon l'échéance de la prévision ; null au-delà de 4 jours (trop incertain) */
function margePression(depart, maintenant) {
  const h = (depart - maintenant) / 3600000;
  return h <= 24 ? 2 : h <= 48 ? 4 : h <= 96 ? 6 : null;
}

/* Classe chaque NOTAM : à lire, ou écarté avec une raison. qnh = { hpa, marge } ou null si inconnu. */
function trierBriefing(texte, depart, dureeMin, altMax, qnh) {
  const t1 = depart, t2 = depart + dureeMin * 60000;
  const blocs = decouperBriefing(texte);
  const res = { total: blocs.length, garder: [], ecarter: { tt: [], creneau: [], altitude: [], ifr: [], admin: [], checklist: [] } };
  for (const bloc of blocs) {
    let n;
    try { n = lireChamps(bloc); }
    catch (e) { res.garder.push({ texte: bloc, champs: { E: bloc }, id: (bloc.match(/\S+/) || [""])[0], pendantVol: null, illisible: true }); continue; }
    n.texte = bloc;
    const q = n.q && !n.q.erreur ? n.q : null;
    const E = n.champs.E || "";
    const traficBrut = ((n.champs.Q || "").split("/")[2] || "").trim();

    if ((q && q.sujet === "KK") || traficBrut === "K" || /^QKKKK\b/.test(((n.champs.Q || "").split("/")[1] || "").trim())) { res.ecarter.checklist.push(n); continue; }
    if (q && q.etat === "TT") {
      // Déclencheur de SUP AIP. Si le texte dit que la zone ne s'active QUE par NOTAM, il ne change rien
      // tant qu'aucun NOTAM d'activation n'existe → écarté. Sinon (ex. « activation possible tous les jours
      // SR-SS », activité donnée à la radio), la zone peut être active sans autre NOTAM → à lire.
      const Es = majSansAccent(E);
      // 4.9.36 : « DESACTIVATION par NOTAM » ou « par NOTAM OU radio » ne suffisent pas à écarter
      const act = Es.match(/(?:^|[^A-Z])(ACTIV[A-Z]*\b[^.]{0,100}?PAR\s+NOTAM|ACTIVAT[A-Z]*\b[^.]{0,100}?BY\s+NOTAM)(?!\s+(?:OU|OR)\b)/);
      if (act && !/\b(?:OU|OR)\b|RADIO|FREQ|SR-SS|H24|PERMANENT/.test(act[1]) && !/DESACTIV|DEACTIV/.test(Es.slice(Math.max(0, act.index - 3), act.index + 12))) { res.ecarter.tt.push(n); continue; }
      n.alerteSup = "⚠ Déclencheur de SUP AIP sans activation par NOTAM : la zone peut être active selon les horaires du SUP AIP lui-même (activité souvent donnée à la radio). Lisez le SUP AIP.";
    }
    if (q && (traficBrut === "I" || IFR_SEUL_SUJETS.has(q.sujet))) { res.ecarter.ifr.push(n); continue; }

    const bas = parseInt(((n.champs.Q || "").split("/")[5] || "").trim(), 10);
    if (!isNaN(bas) && bas * 100 > altMax) {
      // 4.9.73 — un niveau de vol n'est pas une altitude : par basse pression, FL070 peut être sous 6 500 ft.
      // On écarte si le plancher réel F) est au-dessus du plafond (avec 1 000 ft de marge s'il est en FL ou absent).
      const F = limitePied(n.champs.F), plancher = F ? F.v : bas * 100, enFL = !F || F.fl;
      const nomFL = "FL" + String(Math.round(plancher / 100)).padStart(3, "0");
      if (enFL && plancher > altMax && plancher <= altMax + 2000) res.besoinQNH = (res.besoinQNH || 0) + 1;
      // 4.9.74 — QNH connu : altitude calculée ; sinon marge fixe de 1 000 ft
      const reel = enFL && qnh ? altitudeDuFL(plancher, qnh.hpa) : null, vers = reel == null ? 0 : Math.round(reel / 100) * 100;
      const dessus = reel != null ? altitudeDuFL(plancher, qnh.hpa - qnh.marge) > altMax : plancher > altMax + (enFL ? 1000 : 0);
      if (dessus && plancher > altMax) { n.basFt = reel != null ? vers : plancher; if (reel != null) n.basFL = nomFL; res.ecarter.altitude.push(n); continue; }
      n.avisAlt = enFL && plancher > altMax ? (reel != null
        ? `⚠ ${nomFL} = environ ${vers.toLocaleString("fr-FR")} ft au QNH ${Math.round(qnh.hpa)} : ${reel <= altMax ? "sous votre plafond" : "juste au-dessus de votre plafond"}`
        : `⚠ Commence au ${nomFL} : par basse pression, il peut être sous votre plafond`)
        : "⚠ Plancher différent entre la ligne Q et la ligne F : à vérifier";
    }

    // 4.9.36 : « TEL » en mot entier seulement (pas TELEPILOTE, HOTEL, MONTELIMAR) ; PPR / préavis jamais écartés
    if (/\bTEL\b|\bTELEPHONE\b/.test(E) && !/ACTIV|FERM|CLSD|INTERDIT|HORAIRE|ACTIVE|U\/S|HORS SERVICE|\bPPR\b|\bPN\b|PREAVIS|PRIOR PERMISSION|AVBL|RESTRI|OBST|GRUE|DRONE|UAS|PJE|PARACHUT|ZONE/.test(E)) { res.ecarter.admin.push(n); continue; }

    // 4.9.36 : marge (30 min avant le départ, 1 h après l'arrivée) ; on n'écarte jamais sur une fin estimée (EST),
    // ni sur un horaire lu dans le texte E ou compris à moitié : ces NOTAM restent à lire avec un avertissement.
    const m1 = t1 - 30 * 60000, m2 = t2 + 60 * 60000;
    const sur = Object.assign({}, n, { horaires: null, fin: n.estime ? null : n.fin });
    const hDouteux = n.horaires && (n.sourceHoraires === "E" || n.horaires.partiel);
    let pl = plagesEntre(hDouteux || (n.estime && n.fin != null && n.fin < m2) ? sur : n, m1, m2);
    if (pl && pl.length === 0) { res.ecarter.creneau.push(n); continue; }
    if (n.estime && n.fin != null && n.fin < m2) n.avis = "⚠ Fin estimée (EST) avant ou pendant le vol : le NOTAM reste en vigueur tant qu'il n'est pas annulé ou remplacé.";
    else if (hDouteux) {
      const pH = plagesEntre(n, m1, m2);
      if (pH && pH.length === 0) n.avis = "⚠ Horaires à vérifier dans le texte : l'appli n'est pas sûre qu'ils concernent ce NOTAM.";
      else pl = pH;
    }
    n.pendantVol = pl; // null = dates inconnues → gardé par prudence
    res.garder.push(n);
  }
  const rang = (n) => {
    const f = n.q && !n.q.erreur ? ORDRE_FAMILLE.indexOf(n.q.sujet[0]) : 99;
    return f < 0 ? 50 : f;
  };
  res.garder.sort((a, b) => rang(a) - rang(b) || (a.champs.A || "").localeCompare(b.champs.A || ""));
  return res;
}


/* RTBA : NOTAM « ZONES AIRFORCE RTBA ACT » → créneaux par branche (UTC)
   ZONE R45A BOURGOGNE / 0800-1000:ACTIVE / 1733-2259:ACTIVE … */
function lireRTBA(n) {
  const E = ((n && n.champs && n.champs.E) || "").toUpperCase();
  if (!/RTBA/.test(E) || n.debut == null) return [];
  const j0 = new Date(n.debut), jours = [];
  const fin = n.fin && isFinite(n.fin) ? n.fin : n.debut;
  for (let d = Date.UTC(j0.getUTCFullYear(), j0.getUTCMonth(), j0.getUTCDate()); d <= fin && jours.length < 4; d += 86400000) jours.push(d);
  const res = [];
  let zone = null;
  for (const ligne of E.split(/\n|(?=ZONE\s+R)/)) {
    const z = ligne.match(/ZONE\s+(R\s?\d+[A-Z0-9.]*)/);
    if (z) zone = z[1].replace(/\s/g, "");
    if (!zone) continue;
    const re = /(\d{2})(\d{2})\s*-\s*(\d{2})(\d{2})\s*:?\s*ACTIV/g;
    let m;
    while ((m = re.exec(ligne))) {
      for (const d of jours) {
        let a = d + (+m[1] * 60 + +m[2]) * 60000, b = d + (+m[3] * 60 + +m[4]) * 60000;
        if (m[3] + m[4] === "2359") b += 60000;
        if (b <= a) b += 86400000;
        if (b > n.debut && a < fin + 60000) res.push({ zone, a, b });
      }
    }
  }
  return res;
}

/* Texte collé séparément pour l'AZBA (requête SOFIA large, FIR, ou NOTAM RTBA seul) :
   on n'en garde que les créneaux RTBA qui recouvrent [t1, t2], tout le reste est ignoré,
   pour ne pas surcharger la liste des NOTAM du briefing de route (couloir étroit). */
function lireRTBATexte(texte, t1, t2) {
  const z = {};
  const ajouter = (c) => { if (c.b > t1 && c.a < t2) (z[c.zone] = z[c.zone] || []).push([c.a, c.b]); };
  const blocs = decouperBriefing(texte || "");
  let vus = 0, couvert = null, sansDates = false;
  blocs.forEach((bloc) => {
    let n = null;
    try { n = lireChamps(bloc); } catch (e) {}
    if (!n || !/RTBA/i.test((n.champs && n.champs.E) || "")) return;
    vus++;
    const f = n.fin != null && isFinite(n.fin) ? n.fin : n.debut;
    if (f != null) couvert = couvert == null ? f : Math.max(couvert, f);
    lireRTBA(n).forEach(ajouter);
  });
  // 4.9.56 : seulement un vrai texte d'activation (« ZONE R45A / 0800-1000:ACTIVE »), pas n'importe quel « ZONE R… »
  if (!vus && /ZONE\s+R\s?\d+[A-Z0-9.]*\s*\/\s*\d{4}\s*-\s*\d{4}/i.test(texte || "")) {
    // Texte E) seul, sans dates : on le rattache aux jours du créneau de vol (date à vérifier par le pilote)
    lireRTBA({ debut: t1 - 86400000, fin: t2 + 86400000, champs: { E: "RTBA " + texte } }).forEach(ajouter);
    vus = 1; sansDates = true;
  }
  Object.values(z).forEach((plages) => {
    plages.sort((a, b) => a[0] - b[0]);
    for (let i = plages.length - 1; i > 0; i--) if (plages[i][0] === plages[i - 1][0] && plages[i][1] === plages[i - 1][1]) plages.splice(i, 1);
  });
  return { zones: z, notams: vus, couvert, sansDates };
}

/* 4.9.49 — Les NOTAM RTBA sortent de la liste (cercle régional énorme) mais on garde leurs créneaux.
   separerRTBA met les NOTAM RTBA à part dans r.rtbaNotams ; rtbaDuBriefing lit les branches actives
   sur [t1, t2] dans TOUS les NOTAM, y compris ceux mis à part (bug de la 4.9.48 : ils étaient perdus). */
const estRTBA = (n) => /ZONES AIRFORCE RTBA ACT/i.test((n && n.champs && n.champs.E) || "");
function separerRTBA(r) {
  r.rtbaNotams = [...(r.rtbaNotams || []), ...r.garder, ...Object.values(r.ecarter).flat()].filter(estRTBA);
  r.garder = r.garder.filter((n) => !estRTBA(n));
  for (const cle of Object.keys(r.ecarter)) r.ecarter[cle] = r.ecarter[cle].filter((n) => !estRTBA(n));
  return r;
}
function rtbaDuBriefing(r, t1, t2) {
  const tous = [...r.garder, ...Object.values(r.ecarter).flat(), ...(r.rtbaNotams || [])];
  const z = {};
  tous.forEach((n) => lireRTBA(n).forEach((c) => { if (c.b > t1 && c.a < t2) { const l = (z[c.zone] = z[c.zone] || []); if (!l.some((q) => q[0] === c.a && q[1] === c.b)) l.push([c.a, c.b]); } }));
  return z;
}

/* 4.9.69 — les activations du RTBA paraissent la veille à partir de 17 h (heure de Paris).
   Un briefing produit avant ne peut rien dire du RTBA du jour du vol. production, depart : horodatages ms. */
function rtbaPublie(production, depart) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
  const paris = (t) => { const p = {}; f.formatToParts(new Date(t)).forEach((x) => { p[x.type] = x.value; }); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour); };
  const d = new Date(paris(depart));
  return paris(production) >= Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - 1, 17);
}

/* 4.9.60 — Couloir NOTAM (testé par banc-notam.js).
   route = { pts: [{lat, lon}…], inconnus: [], local, rayonLocal } ou null si le trajet n'est pas connu.
   Règle : au moindre doute sur la route, RIEN n'est écarté et r.couloirMotif dit pourquoi. */
function distancePointRoute(lat, lon, pts) {
  const k = Math.cos((lat * Math.PI) / 180), P = (q) => [(q.lon - lon) * k * 60, (q.lat - lat) * 60];   // NM, plan local
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = P(pts[i]), [bx, by] = P(pts[i + 1]), dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}
function appliquerCouloir(r, cNm, route) {
  r.ecarter.couloir = [];
  r.couloirMotif = "";
  if (!(cNm > 0)) return r;
  if (!route) { r.couloirMotif = "trajet"; return r; }
  if (route.inconnus && route.inconnus.length) { r.couloirMotif = "inconnu"; return r; }
  if (!route.pts || route.pts.length < 2) { r.couloirMotif = "trajet"; return r; }
  r.garder = r.garder.filter((n) => {
    if (n.lat == null || n.lon == null) return true;
    const m = ((n.champs && n.champs.Q) || "").match(/\d{4}[NS]\d{5}[EW]\s*(\d{3})(?!\d)/);
    if (!m || +m[1] > 50) return true;                 // rayon absent ou régional : à lire
    let d = distancePointRoute(n.lat, n.lon, route.pts);
    // vol local ou circuit : toute la zone de vol local compte, pas seulement le tracé
    if (route.local) d = Math.min(d, Math.max(0, distancePointRoute(n.lat, n.lon, [route.pts[0], route.pts[0]]) - (route.rayonLocal || 0)));
    const bord = d - +m[1];
    if (!(bord > cNm + 0.7)) return true;              // la ligne Q est arrondie à la minute (jusqu'à 0,6 NM d'écart)
    n.horsCouloir = bord;
    r.ecarter.couloir.push(n);
    return false;
  });
  return r;
}

/* 4.9.61 — Sauvegarde de Mes zones : lecture d'un fichier (qui peut venir de quelqu'un d'autre).
   Chaque champ est contrôlé avant d'entrer dans l'appli ; formeOk(texte) dit si les limites sont lisibles.
   Renvoie { zones, refusees } ou { erreur }. */
function lireSauvegardeZones(texte, formeOk) {
  let d;
  try { d = JSON.parse(String(texte).replace(/^\uFEFF/, "")); } catch (e) { return { erreur: "Ce fichier n'est pas une sauvegarde de Mes zones." }; }
  if (!d || d.type !== "qcode-mes-zones" || !Array.isArray(d.zones)) return { erreur: "Ce fichier n'est pas une sauvegarde de Mes zones." };
  if (d.format !== 1) return { erreur: "Sauvegarde faite avec une version plus récente : mettez l'appli à jour." };
  if (d.zones.length > 500) return { erreur: "Trop de zones dans ce fichier (500 au maximum)." };
  const txt = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
  const jour = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(new Date(v + "T00:00:00Z").getTime()) ? v : "");
  const zones = []; let refusees = 0;
  d.zones.forEach((z) => {
    // limites illisibles, ou date présente mais fausse (la zone s'afficherait à tort) : zone refusée
    if (!z || typeof z !== "object" || typeof z.texte !== "string" || z.texte.length > 50000 || !formeOk(z.texte)
      || (z.debut && !jour(z.debut)) || (z.fin && !jour(z.fin))) { refusees++; return; }
    zones.push({
      id: typeof z.id === "string" && /^z\d{1,20}$/.test(z.id) ? z.id : "",
      visible: z.visible !== false,
      nom: txt(z.nom, 200), bas: txt(z.bas, 100), haut: txt(z.haut, 100), note: txt(z.note, 5000), ref: txt(z.ref, 200),
      debut: jour(z.debut), fin: jour(z.fin), texte: z.texte,
      couleur: typeof z.couleur === "string" && /^#[0-9a-f]{6}$/i.test(z.couleur) ? z.couleur : "#8e24aa",
    });
  });
  return { zones, refusees };
}
/* Répartit les zones lues : nouvelles, déjà présentes à l'identique, ou présentes mais différentes */
function comparerZones(actuelles, lues) {
  const CH = ["nom", "bas", "haut", "note", "ref", "debut", "fin", "texte", "couleur"];
  const pareil = (a, b) => CH.every((c) => (a[c] || "") === (b[c] || ""));
  const res = { nouvelles: [], identiques: 0, differentes: [] };
  lues.forEach((z) => {
    if (actuelles.some((a) => pareil(a, z)) || res.nouvelles.some((a) => pareil(a, z))) res.identiques++;
    else if (z.id && actuelles.some((a) => a.id === z.id)) res.differentes.push(z);
    else res.nouvelles.push(z);
  });
  return res;
}

/* 4.9.64 — « Vérifier les SUP » : lecture de la page « Liste des SUP AIP METROPOLE » du SIA, collée en texte.
   Règle : au moindre doute sur la liste, on ne conclut jamais qu'un SUP est absent. */
const SUP_MINI = 100;                      // collage sans liste précédente pour comparer : en dessous, copie partielle ou filtrée (4.9.67)
const normSup = (t) => String(t || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const cleSup = (num, an) => an * 1000 + num;
const nomSup = (s) => String(s.num).padStart(3, "0") + "/" + s.an;
const frSup = (iso) => (iso ? iso.split("-").reverse().join("/") : "non renseigné");
function jourSup(a, m, j) {                 // date ISO, ou "" si elle n'existe pas au calendrier
  const d = new Date(Date.UTC(+a, +m - 1, +j));
  return d.getUTCFullYear() === +a && d.getUTCMonth() === +m - 1 && d.getUTCDate() === +j ? d.toISOString().slice(0, 10) : "";
}
/* ref = dernière liste complète vérifiée ({ maj, nb, sups }) ou null ; aujourdhui = "AAAA-MM-JJ".
   auto = page lue en entier par api/supaip (ni sélection ni filtre possibles) : contrôles de quantité plus souples. */
function lireListeSUP(texte, ref, aujourdhui, auto) {
  const T = String(texte || "").slice(0, 2000000).normalize("NFC").replace(/[\u00a0\u202f\u2009]/g, " ").replace(/<\/?p>/gi, " ").replace(/\\'/g, "'");
  const titre = T.match(/liste des sup aip\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\-]*)/i);
  if (titre && normSup(titre[1]) !== "METROPOLE") return { erreur: `Ce n'est pas la liste Métropole, mais « ${titre[1]} ».` };
  // 4.9.70 — sur la vraie page, le tiret après le numéro est décoratif et ne se copie pas : il est facultatif.
  // Un numéro cité dans un titre (« renouvellement du SUP AIP 187/2025 ») n'ouvre pas une nouvelle ligne.
  const tetes = [], re = /(^|[^\d\/])(?:(\d{1,3})\s*\/\s*(20\d{2})\s*[-–—]\s|(\d{3})\/(20\d{2})(?=\s))/g;
  let m;
  while ((m = re.exec(T))) {
    const a = m.index + m[1].length;
    if (/\b(?:SUP|AIP|AIRAC AMDT|n°)\s*$/i.test(T.slice(Math.max(0, a - 14), a)) && !/SUP AIP METROPOLE\s*$/i.test(T.slice(Math.max(0, a - 20), a))) continue;
    tetes.push({ a, b: re.lastIndex, num: +(m[2] || m[4]), an: +(m[3] || m[5]) });
  }
  const par = new Map(), illisibles = new Set();
  let finLignes = 0;
  tetes.forEach((t, i) => {
    const bloc = T.slice(t.b, i + 1 < tetes.length ? tetes[i + 1].a : T.length), k = cleSup(t.num, t.an);
    const v = bloc.match(/Valide\s+du\s+(\d{4})-(\d{2})-(\d{2})\s+au\s+(\d{4})-(\d{2})-(\d{2})/i);
    const debut = v && jourSup(v[1], v[2], v[3]), fin = v && jourSup(v[4], v[5], v[6]);
    if (!debut || !fin || debut > fin) { illisibles.add(k); return; }
    finLignes = t.b + v.index + v[0].length;
    const s = { num: t.num, an: t.an, titre: bloc.slice(0, v.index).replace(/[\ue000-\uf8ff]/g, " ").replace(/\s+/g, " ").trim().slice(0, 400), debut, fin };
    const deja = par.get(k);
    if (deja && (deja.debut !== debut || deja.fin !== fin)) illisibles.add(k);   // deux lignes contradictoires
    else if (!deja) par.set(k, s);
  });
  illisibles.forEach((k) => par.delete(k));
  const sups = [...par.values()];
  if (!sups.length) return { erreur: "Aucun SUP AIP reconnu. Copiez toute la page « Liste des SUP AIP METROPOLE » du SIA." };
  const d = T.match(/mise\s+[àa]\s+jour\s+de\s+la\s+liste\s*:?\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  const maj = d ? jourSup(d[3], d[2], d[1]) : "", motifs = [];
  if (!maj) motifs.push("date de mise à jour introuvable");
  else if (aujourdhui && maj > aujourdhui) motifs.push(`date de mise à jour dans le futur (${frSup(maj)})`);
  const recente = ref && ref.maj && !(aujourdhui && new Date(aujourdhui) - new Date(ref.maj) > 60 * 86400000);
  const compare = recente && Array.isArray(ref.sups) && ref.sups.length;
  const mini = auto ? 40 : compare ? 60 : SUP_MINI;
  if (sups.length < mini) motifs.push(`seulement ${sups.length} SUP lu${sups.length > 1 ? "s" : ""}`);
  if (ref && ref.maj) {
    if (maj && maj < ref.maj) motifs.push(`plus ancienne que la dernière vérifiée (${frSup(ref.maj)})`);
    // 4.9.68 — on ne compare pas les totaux (beaucoup de SUP finissent au 31 décembre) : on cherche les SUP
    // encore valables de la liste précédente. S'il en manque beaucoup, la copie est filtrée ou coupée.
    if (compare && maj && sups.length >= mini) {
      const attendus = ref.sups.filter((s) => s.fin >= maj), manque = attendus.filter((s) => !par.has(cleSup(s.num, s.an)) && !illisibles.has(cleSup(s.num, s.an))).length;
      if (manque > Math.max(5, attendus.length * (auto ? 0.3 : 0.1))) motifs.push(`${manque} SUP encore valables de la liste précédente manquent`);
    }
  }
  // bas de page du SIA présent après la dernière ligne : la copie va jusqu'au bout de la liste
  const finVue = /Plan du site|Informations l[ée]gales|Conditions g[ée]n[ée]rales de vente/i.test(T.slice(finLignes));
  if (auto && !finVue) motifs.push("page du SIA reçue en partie");
  return { sups, illisibles: [...illisibles], maj, motifs, complet: !motifs.length, finVue, nb: sups.length };
}
/* Numéro de SUP écrit dans la référence d'une zone : « SUP AIP 251/26 », « 251/2026 »… (pas une date) */
function numeroSup(txt) {
  const t = String(txt || "");
  // d'abord le numéro qui suit « SUP » : une date écrite avant ne doit pas être prise pour le SUP (4.9.67)
  const m = t.match(/SUP\s*(?:AIP\s*)?(?:AIRAC\s*)?(\d{1,3})\s*\/\s*(20\d{2}|\d{2})(?![\d\/])/i)
         || t.match(/(?:^|[^\d\/])(\d{1,3})\s*\/\s*(20\d{2}|\d{2})(?![\d\/])/);
  return m && +m[1] ? { num: +m[1], an: m[2].length === 2 ? 2000 + +m[2] : +m[2] } : null;
}
/* 4.9.67 — alerte de panne à montrer dans Briefing, ou "" si tout va bien.
   auto = { essai, ok, erreur } (horodatages ms) ; liste = dernière liste complète ou null ; aujourdhui = "AAAA-MM-JJ" */
function alerteSupAuto(auto, liste, aujourdhui) {
  const a = auto || {};
  // 4.9.68 — un raté isolé ne suffit pas (3 de suite, ou fonction absente) ; silence si la liste a été collée à la main récemment
  const collee = liste && liste.verifie && Date.now() - liste.verifie < 30 * 86400000;
  if (!a.ok && !collee && a.erreur && a.erreur !== "pas de réseau" && (/absente/.test(a.erreur) || (a.echecs || 0) >= 3))
    return `Lecture automatique des SUP jamais réussie (${a.erreur}). Vérifiez que le dossier api est publié avec le site, ou collez la liste à la main dans Mes zones.`;
  if (a.ok && Date.now() - a.ok > 8 * 86400000)
    return `Liste des SUP non relue depuis le ${new Date(a.ok).toLocaleDateString("fr-FR")}.`;
  if (liste && liste.maj && aujourdhui) {
    const age = Math.round((new Date(aujourdhui) - new Date(liste.maj)) / 86400000);
    if (age > 14) return `Liste du SIA du ${frSup(liste.maj)} (${age} jours) : pas de mise à jour récente, ou lecture bloquée.`;
  }
  return "";
}
function typesSup(titre) {
  const t = normSup(titre), r = [];
  if (/\bZRT\b|\bZONES? (?:\w+ )?REGLEMENTEES? (?:\w+ )?TEMPORAIRES?\b/.test(t)) r.push("ZRT");
  if (/\bZDT\b|\bZONES? (?:\w+ )?DANGEREUSES? (?:\w+ )?TEMPORAIRES?\b/.test(t)) r.push("ZDT");
  if (/\bTRA(?:\d\w*)?\b|\bZONES? RESERVEES? TEMPORAIRES?\b/.test(t)) r.push("TRA");
  if (/\bRMZ\b|\bRADIO MANDATORY ZONE\b/.test(t)) r.push("RMZ");
  return r.length ? r : ["Autres"];
}
const lireLieux = (t) => [...new Set(String(t || "").split(/[,;\n]+/).map((x) => x.replace(/\s+/g, " ").trim().slice(0, 60)).filter((x) => normSup(x)))].slice(0, 60);
const lieuxCites = (titre, lieux) => { const t = ` ${normSup(titre)} `; return lieux.filter((l) => t.includes(` ${normSup(l)} `)); };
/* Situation d'une zone face à la liste : ok | ecart | absent | inconnu (pas de conclusion) | sansref */
function etatSupZone(z, liste) {
  const n = numeroSup(z.ref);
  if (!n) {
    const VIDES = /^(ZONES?|TEMPORAIRES?|REGLEMENTEES?|ALPHA|BRAVO|CHARLIE|DELTA|ECHO|NORD|SUD|OUEST|EXERCICE|MILITAIRE|DRONES?|SAINTE?|\d+)$/;
    const mots = normSup(z.nom).split(" ").filter((x) => x.length > 3 && !VIDES.test(x));
    return { cle: "sansref", candidats: liste.sups.filter((s) => typesSup(s.titre)[0] !== "Autres" && lieuxCites(s.titre, mots).length).slice(0, 3) };
  }
  const k = cleSup(n.num, n.an), sup = liste.sups.find((s) => cleSup(s.num, s.an) === k);
  if (sup) {
    const ecarts = [["debut", "Début"], ["fin", "Fin"]].filter(([c]) => (z[c] || "") !== sup[c]).map(([c, nom]) => ({ champ: c, nom, avant: z[c] || "", apres: sup[c] }));
    return { cle: ecarts.length ? "ecart" : "ok", n, sup, ecarts };
  }
  const cles = liste.sups.map((s) => cleSup(s.num, s.an));
  let motif = "";
  if (liste.illisibles.includes(k)) motif = "ligne présente dans la liste, mais dates illisibles";
  else if (!liste.complet) motif = "non trouvé, mais la liste collée est incomplète";
  else if (k > Math.max(...cles)) motif = "numéro plus récent que tous ceux de la liste : référence à vérifier, ou liste à recopier";
  else if (!liste.finVue && k < Math.min(...cles)) motif = "non trouvé, mais la copie s'arrête peut-être avant la fin de la page";
  return motif ? { cle: "inconnu", n, motif } : { cle: "absent", n };
}
/* SUP de la liste qui ne sont pas dans Mes zones ; connus = numéros déjà vus lors des vérifications précédentes */
function supHorsZones(liste, zones, connus, types, lieux, aujourdhui) {
  const miens = new Set(zones.map((z) => numeroSup(z.ref)).filter(Boolean).map((n) => cleSup(n.num, n.an))), vus = new Set(connus || []);
  const res = { proches: [], autres: [] };
  liste.sups.forEach((s) => {
    const k = cleSup(s.num, s.an), ty = typesSup(s.titre);
    if (miens.has(k) || s.fin < aujourdhui || !ty.some((t) => types.includes(t))) return;
    const cites = lieuxCites(s.titre, lieux);
    (cites.length ? res.proches : res.autres).push(Object.assign({ types: ty, lieux: cites, nouveau: !!connus && !vus.has(k) }, s));
  });
  const tri = (a, b) => b.nouveau - a.nouveau || cleSup(b.num, b.an) - cleSup(a.num, a.an);
  res.proches.sort(tri); res.autres.sort(tri);
  return res;
}

/* 4.9.65 — ce qui mérite d'être signalé sans que l'utilisateur ait à chercher. vus = clés déjà marquées « vu ». */
function nouveautesSup(liste, zones, types, lieux, vus, aujourdhui) {
  const r = [], vu = new Set(vus || []), jours = (iso) => Math.round((new Date(iso) - new Date(aujourdhui)) / 86400000);
  zones.forEach((z) => {
    const nom = z.nom || "Zone", fini = z.fin && z.fin < aujourdhui;
    if (z.fin && jours(z.fin) <= 7 && jours(z.fin) >= -30) r.push({ cle: `fin:${z.id}:${z.fin}`, genre: "fin", txt: fini ? `${nom} : SUP terminé le ${frSup(z.fin)}` : `${nom} : SUP valable jusqu'au ${frSup(z.fin)}` });
    if (!liste) return;
    const e = etatSupZone(z, liste);
    if (e.cle === "absent" && !fini) r.push({ cle: `absent:${z.id}:${cleSup(e.n.num, e.n.an)}`, genre: "absent", txt: `${nom} : SUP ${nomSup(e.n)} absent de la liste du SIA. Zone laissée sur la carte.` });
    if (e.cle === "ecart") r.push({ cle: `dates:${z.id}:${e.sup.debut}:${e.sup.fin}`, genre: "dates", txt: `${nom} : ${e.ecarts.map((x) => `${x.nom.toLowerCase()} ${frSup(x.apres)} selon le SIA (${x.avant ? "vous avez " + frSup(x.avant) : "non renseigné chez vous"})`).join(", ")}` });
  });
  if (liste) supHorsZones(liste, zones, null, types, lieux, aujourdhui).proches.forEach((s) => r.push({ cle: `sup:${cleSup(s.num, s.an)}`, genre: "sup", sup: s, txt: `${s.lieux.join(", ")} : SUP ${nomSup(s)} (${s.types.join(" + ")}), du ${frSup(s.debut)} au ${frSup(s.fin)}` }));
  return r.filter((x) => !vu.has(x.cle));
}

if (typeof module !== "undefined") module.exports = { altitudeDuFL, lirePressions, margePression, limitePied, rtbaPublie, alerteSupAuto, nouveautesSup, lireListeSUP, numeroSup, typesSup, lieuxCites, lireLieux, etatSupZone, supHorsZones, cleSup, lireSauvegardeZones, comparerZones, appliquerCouloir, distancePointRoute, lireRTBA, lireRTBATexte, separerRTBA, rtbaDuBriefing, estRTBA, decoder, rechercher, chercherLexique, estNotamComplet, lireChamps, evaluerNotam, lireLimite, soleil, trierBriefing, decouperBriefing, plagesEntre, lireEntetePIB, SUJETS, ETATS, FAMILLES, LEXIQUE };
