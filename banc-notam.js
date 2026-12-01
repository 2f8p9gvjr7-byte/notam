// Banc de tests du tri des NOTAM (codes.js). Usage : node banc.js [chemin/codes.js]
// Lancer avec : node banc-notam.js  (doit afficher « 47/47 cas corrects » avant chaque nouvelle version)
const C = require(process.argv[2] || require("path").join(__dirname, "codes.js"));
const U = (s) => { const [d, h] = s.split(" "); const [y, mo, j] = d.split("-").map(Number); const [hh, mm] = h.split(":").map(Number); return Date.UTC(y, mo - 1, j, hh, mm); };
// Vol de référence : lun. 30/11/2026, départ 09:00 UTC, 2 h, plafond 6500 ft
const DEP = U("2026-11-30 09:00"), DUR = 120, ALT = 6500;
let num = 1000;
function N({ q = "LFEE/QRTCA/IV/BO/W/000/065/4830N00630E005", b = "2611290000", c = "2612012359", d = null, e = "TEST", f = "SFC", g = "FL065", brut = null }) {
  if (brut) return brut;
  const id = `LFFA-W${num++}/26`;
  return `${id}\nQ) ${q}\nA) LFEE B) ${b} C) ${c}\n${d ? "D) " + d + "\n" : ""}E) ${e}\nF) ${f} G) ${g}\n`;
}
const CAS = [
  // [nom, notam, attendu ("lire" | "ecarte"), dep?, dur?, alt?]
  ["Zone active pendant tout le vol", N({}), "lire"],
  ["NOTAM fini la veille", N({ b: "2611280800", c: "2611291600" }), "ecarte"],
  ["NOTAM qui commence après l'atterrissage (14:00)", N({ b: "2611301400", c: "2611301800" }), "ecarte"],
  ["NOTAM qui commence 5 min après l'atterrissage prévu", N({ b: "2611301105", c: "2611301800" }), "lire"],
  ["NOTAM qui finit 10 min avant le départ", N({ b: "2611300600", c: "2611300850" }), "lire"],
  ["Fin estimée (EST) la veille au soir", N({ b: "2611280800", c: "2611292000EST" }), "lire"],
  ["NOTAM fini 45 min avant le départ", N({ b: "2611300600", c: "2611300815" }), "ecarte"],
  ["NOTAM qui commence 1 h 30 après l'atterrissage", N({ b: "2611301230", c: "2611301800" }), "ecarte"],
  ["Fin estimée (EST) la semaine dernière, avertissement affiché", N({ b: "2611200800", c: "2611222000EST" }), "lire"],
  ["PERM", N({ b: "2611010000", c: "PERM" }), "lire"],
  ["Horaire D) 0800-1000 (chevauche le vol)", N({ d: "0800-1000" }), "lire"],
  ["Horaire D) 1300-1500 (hors vol)", N({ d: "1300-1500" }), "ecarte"],
  ["Horaire traversant minuit 2200-0200, vol de nuit 23:00", N({ d: "2200-0200" }), "lire", U("2026-11-30 23:00"), 60],
  ["Horaire traversant minuit 2200-0200, vol à 01:00", N({ d: "2200-0200" }), "lire", U("2026-12-01 01:00"), 60],
  ["Horaire traversant minuit 2200-0200, vol à 09:00", N({ d: "2200-0200" }), "ecarte"],
  ["Jours MON-FRI 0800-1600, lundi", N({ d: "MON-FRI 0800-1600" }), "lire"],
  ["Jours SAT SUN 0800-1600, lundi", N({ d: "SAT SUN 0800-1600" }), "ecarte"],
  ["Horaire SR-SS en journée", N({ d: "SR-SS" }), "lire"],
  ["Horaire HN (nuit), vol à 09:00", N({ d: "HN" }), "ecarte"],
  ["Horaire mal lisible « 0800-0900 AND 1000 TO 1100 »", N({ d: "0800-0830 AND 1000 TO 1100" }), "lire"],
  ["Horaire « SR MINUS30-SS PLUS30 »", N({ d: "SR MINUS30-SS PLUS30" }), "lire"],
  ["Dates « DEC 01 0800-1200 » (pas aujourd'hui)", N({ d: "DEC 01 0800-1200" }), "ecarte"],
  ["Dates « NOV 30 0800-1200 » (aujourd'hui)", N({ d: "NOV 30 0800-1200" }), "lire"],
  ["Plancher FL070, plafond vol 6500 ft", N({ q: "LFEE/QRTCA/IV/BO/W/070/115/4830N00630E005", f: "FL070", g: "FL115" }), "ecarte"],
  ["Plancher FL065 = plafond vol", N({ q: "LFEE/QRTCA/IV/BO/W/065/115/4830N00630E005", f: "FL065", g: "FL115" }), "lire"],
  ["Plancher 3000 ft AMSL (Q=030)", N({ q: "LFEE/QRTCA/IV/BO/W/030/115/4830N00630E005", f: "3000FT AMSL", g: "FL115" }), "lire"],
  ["IFR pur (trafic I) : approche", N({ q: "LFEE/QPICH/I/NBO/A/000/999/4840N00613E005", e: "RNP RWY 21 PROC NOT AVBL" }), "ecarte"],
  ["IV : piste fermée", N({ q: "LFEE/QMRLC/IV/NBO/A/000/999/4840N00613E005", e: "RWY 03/21 CLSD" }), "lire"],
  ["Checklist (QKKKK)", N({ q: "LFEE/QKKKK/K/K/K/000/999/4830N00630E999", e: "CHECKLIST" }), "ecarte"],
  ["Admin : numéro de téléphone seul", N({ q: "LFEE/QFAXX/IV/NBO/A/000/999/4840N00613E005", e: "NOUVEAU NUMERO DE TEL DU BUREAU DE PISTE : 0383000000" }), "ecarte"],
  ["Drone télépiloté (contient « TELE »)", N({ q: "LFEE/QWULW/IV/M/W/000/015/4842N00612E002", e: "VOL DE DRONE TELEPILOTE", g: "1500FT AMSL" }), "lire"],
  ["Zone près de MONTELIMAR (contient « TEL »)", N({ q: "LFMM/QWPLW/IV/M/W/000/065/4434N00445E005", e: "PJE AU-DESSUS DE MONTELIMAR", g: "FL065" }), "lire"],
  ["Hôtel (contient « TEL »)", N({ q: "LFEE/QOBCE/IV/M/AE/000/012/4840N00614E001", e: "GRUE CHANTIER HOTEL HAUTEUR 60M", g: "1200FT AMSL" }), "lire"],
  ["Terrain sur PPR par téléphone", N({ q: "LFEE/QFALT/IV/NBO/A/000/999/4840N00613E005", e: "AD AVBL SUR PPR TEL 0383000000" }), "lire"],
  ["Déclencheur SUP AIP, activation par NOTAM", N({ q: "LFEE/QRTTT/IV/BO/W/000/065/4830N00630E005", e: "ZRT XYZ CREEE PAR SUP AIP 123/26. ACTIVATION PAR NOTAM." }), "ecarte"],
  ["Déclencheur SUP AIP, activable SR-SS", N({ q: "LFEE/QRTTT/IV/BO/W/000/065/4830N00630E005", e: "ZRT XYZ CREEE PAR SUP AIP 123/26. ACTIVABLE TOUS LES JOURS SR-SS. INFO ACTIVITE AUPRES DE STRASBOURG INFO." }), "lire"],
  ["Déclencheur SUP AIP, « DESACTIVATION PAR NOTAM »", N({ q: "LFEE/QRTTT/IV/BO/W/000/065/4830N00630E005", e: "ZRT XYZ CREEE PAR SUP AIP 123/26. ZONE ACTIVE H24. DESACTIVATION PAR NOTAM." }), "lire"],
  ["Déclencheur SUP AIP, « PAR NOTAM OU RADIO »", N({ q: "LFEE/QRTTT/IV/BO/W/000/065/4830N00630E005", e: "ZRT XYZ CREEE PAR SUP AIP 123/26. ACTIVATION PAR NOTAM OU PAR INFORMATION RADIO." }), "lire"],
  ["Sans ligne Q", N({ brut: "LFFA-A9001/26\nA) LFSN B) 2611290000 C) 2612012359\nE) RWY CLSD\n" }), "lire"],
  ["Sans dates", N({ brut: "LFFA-A9002/26\nQ) LFEE/QMRLC/IV/NBO/A/000/999/4840N00613E005\nA) LFSN\nE) RWY CLSD\n" }), "lire"],
  ["Format SOFIA « DU : … AU : … »", N({ brut: "LFFA-A9003/26 DU : 29 11 2026 00:00 AU : 01 12 2026 23:59\nQ) LFEE/QMRLC/IV/NBO/A/000/999/4840N00613E005\nA) LFSN\nE) RWY CLSD\n" }), "lire"],
  ["Horaires dans le texte E « LUN-VEN : 0800-1000 »", N({ e: "ZONE ACTIVE LUN-VEN : 0800-1000" }), "lire"],
  ["Horaires dans le texte E hors vol (gardé avec avertissement)", N({ e: "ZONE ACTIVE SAM-DIM : 0800-1000" }), "lire"],
  ["Horaires ATS dans E, NOTAM permanent (piste fermée)", N({ q: "LFEE/QMRLC/IV/NBO/A/000/999/4840N00613E005", e: "RWY 03/21 CLSD. RAPPEL HORAIRES ATS LUN-VEN : 1300-1700" }), "lire"],
];
// Cas « collage » : deux NOTAM sur la même ligne (copie SOFIA mal découpée)
const coll = "LFFA-W8001/26 Q) LFEE/QRTCA/IV/BO/W/070/115/4830N00630E005 A) LFEE B) 2611290000 C) 2612012359 E) ZONE HAUTE F) FL070 G) FL115 W8002/26 Q) LFEE/QWPLW/IV/M/W/000/065/4830N00630E005 A) LFEE B) 2611290000 C) 2612012359 E) PJE F) SFC G) FL065";

let ok = 0, ko = [];
// L'avertissement doit accompagner les NOTAM gardés par prudence
for (const [txt, mot] of [[N({ b: "2611280800", c: "2611292000EST" }), "EST"], [N({ e: "ZONE ACTIVE SAM-DIM : 0800-1000" }), "Horaires"]]) {
  const g = C.trierBriefing(txt, DEP, DUR, ALT).garder[0];
  if (g && g.avis && g.avis.includes(mot)) ok++; else ko.push("Avertissement « " + mot + " » absent");
}
for (const [nom, txt, att, dep, dur, alt] of CAS) {
  const r = C.trierBriefing(txt, dep || DEP, dur || DUR, alt || ALT);
  const obt = r.garder.length ? "lire" : "ecarte";
  const raison = Object.entries(r.ecarter).filter(([, v]) => v.length).map(([k]) => k).join(",");
  if (r.total !== 1) { ko.push(`${nom} : découpé en ${r.total} NOTAM`); continue; }
  if (obt === att) ok++; else ko.push(`${nom} : attendu ${att}, obtenu ${obt}${raison ? " (" + raison + ")" : ""}`);
}
const rc = C.trierBriefing(coll, DEP, DUR, ALT);
if (rc.total === 2 && rc.garder.length === 1) ok++; else ko.push(`Deux NOTAM collés sur une ligne : ${rc.total} trouvé(s), ${rc.garder.length} à lire (attendu 2 et 1)`);
console.log(`${ok}/${CAS.length + 1} cas corrects`.replace(String(CAS.length + 1), String(CAS.length + 3)));
ko.forEach((k) => console.log("  ✗ " + k));
process.exit(ko.length ? 1 : 0);
