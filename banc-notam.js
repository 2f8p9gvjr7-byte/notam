// Banc de tests du tri des NOTAM (codes.js). Usage : node banc.js [chemin/codes.js]
// Lancer avec : node banc-notam.js  (doit afficher « 163/163 cas corrects » avant chaque nouvelle version)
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
  ["Plancher FL070, plafond vol 6500 ft (basse pression, 4.9.73)", N({ q: "LFEE/QRTCA/IV/BO/W/070/115/4830N00630E005", f: "FL070", g: "FL115" }), "lire"],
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
const coll = "LFFA-W8001/26 Q) LFEE/QRTCA/IV/BO/W/080/115/4830N00630E005 A) LFEE B) 2611290000 C) 2612012359 E) ZONE HAUTE F) FL080 G) FL115 W8002/26 Q) LFEE/QWPLW/IV/M/W/000/065/4830N00630E005 A) LFEE B) 2611290000 C) 2612012359 E) PJE F) SFC G) FL065";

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
// ---- 4.9.49 : RTBA (branches actives) — le NOTAM RTBA est retiré de la liste mais ses branches doivent rester lues ----
const RT = "LFFA-R7002/26\nQ) LFFF/QRRCA/IV/BO/W/000/065/4700N00500E200\nA) LFFF LFEE B) 2611300500 C) 2611302300\nE) ZONES AIRFORCE RTBA ACT\nZONE R45A / 0800-1000:ACTIVE\nZONE R45S1 / 1300-1500:ACTIVE\nF) SFC G) FL065\n";
const AUTRE = N({ q: "LFEE/QMRLC/IV/NBO/A/000/999/4840N00613E005", e: "RWY CLSD" });
let nbRt = 0;
const rtCas = (nom, cond) => { nbRt++; if (cond) ok++; else ko.push(nom); };
{ // briefing qui contient le NOTAM RTBA
  const r = C.trierBriefing(AUTRE + "\n" + RT, DEP, DUR, ALT); C.separerRTBA(r);
  const z = C.rtbaDuBriefing(r, DEP, DEP + DUR * 60000);
  rtCas("RTBA dans le briefing : NOTAM RTBA retiré de la liste", r.garder.every((n) => !C.estRTBA(n)) && r.rtbaNotams.length === 1);
  rtCas("RTBA dans le briefing : R45A active 09:00-11:00 retrouvée malgré le retrait (bug 4.9.48)", !!z.R45A);
  rtCas("RTBA dans le briefing : R45S1 (14:00-16:00 Paris, hors vol) non retenue", !z.R45S1);
}
{ // collage séparé : NOTAM complet, couverture connue
  const s = C.lireRTBATexte(RT, DEP, DEP + DUR * 60000);
  rtCas("Collage séparé : R45A retrouvée", !!s.zones.R45A && s.notams === 1);
  rtCas("Collage séparé : couverture = fin du NOTAM", s.couvert === U("2026-11-30 23:00") && !s.sansDates);
  const s2 = C.lireRTBATexte(RT, U("2026-12-02 09:00"), U("2026-12-02 11:00"));
  rtCas("Collage séparé ancien : rien d'actif ET couverture avant le vol (pas de fausse assurance)", !Object.keys(s2.zones).length && s2.couvert < U("2026-12-02 09:00"));
  const s3 = C.lireRTBATexte("ZONE R45A / 0800-1000:ACTIVE", DEP, DEP + DUR * 60000);
  rtCas("Collage du seul texte E : lu, mais signalé sans dates", !!s3.zones.R45A && s3.sansDates);
  const s5 = C.lireRTBATexte("LFFA-A1234/26\nE) TRAVAUX ZONE RESIDENTIELLE ZONE R45 CITEE POUR INFO\n", DEP, DEP + DUR * 60000);
  rtCas("Briefing ordinaire qui cite « ZONE R… » : pas pris pour un texte RTBA (bug 4.9.55)", s5.notams === 0);
  const s4 = C.lireRTBATexte("RWY CLSD", DEP, DEP + DUR * 60000);
  rtCas("Collage sans RTBA : refusé", s4.notams === 0);
}
// ---- 4.9.60 : Couloir NOTAM ----
const cou = (nom, qPos, route, att, cNm = 5) => {
  const r = C.trierBriefing(N({ q: "LFEE/QRTCA/IV/BO/W/000/065/" + qPos }), DEP, DUR, ALT); C.appliquerCouloir(r, cNm, route);
  rtCas("Couloir : " + nom, (r.garder.length ? "lire" : r.ecarter.couloir.length ? "ecarte" : "perdu") === att);
};
const pt = (lat, lon) => ({ lat, lon });
const DROITE = { pts: [pt(48, 6), pt(48, 8)], inconnus: [] };          // route est-ouest ; 1' de latitude = 1 NM
const LOCAL = { pts: [pt(48, 6), pt(48, 6)], inconnus: [], local: true, rayonLocal: 20 };
cou("NOTAM sur la route", "4800N00700E002", DROITE, "lire");
cou("bord du cercle à 5 NM pile", "4807N00700E002", DROITE, "lire");
cou("bord du cercle à 6 NM", "4808N00700E002", DROITE, "ecarte");
cou("même NOTAM, couloir 10 NM", "4808N00700E002", DROITE, "lire", 10);
cou("au-delà de la destination", "4800N00830E002", DROITE, "ecarte");
cou("rayon supérieur à 50 NM", "4600N00700E060", DROITE, "lire");
cou("ligne Q sans rayon", "4600N00700E", DROITE, "lire");
cou("trajet inconnu : rien n'est écarté", "4600N00700E002", null, "lire");
cou("point de route inconnu : rien n'est écarté", "4600N00700E002", { pts: DROITE.pts, inconnus: ["ZZZZ"] }, "lire");
cou("vol local 20 NM, NOTAM à 12 NM", "4812N00600E002", LOCAL, "lire");
cou("vol local 20 NM, NOTAM à 48 NM", "4848N00600E002", LOCAL, "ecarte");
cou("réglage « celui du briefing »", "4600N00700E002", DROITE, "lire", 0);
{ // versions synchronisées et caches des autres applis préservés
  const fs = require("fs"), path = require("path"), lire = (f) => fs.readFileSync(path.join(__dirname, f), "utf8");
  const sw = lire("sw.js"), v = (sw.match(/VERSION = "([^"]+)"/) || [])[1];
  rtCas("Versions identiques dans app.js et sw.js", !!v && lire("app.js").includes(`APP_VERSION = "${v}"`));
  const ec = {}, effaces = [];
  let fini;
  new Function("self", "caches", "fetch", sw)({ addEventListener: (t, f) => { ec[t] = f; }, clients: { claim() {} }, location: {} },
    { keys: () => ({ then: (f) => { f(["qcode-v4.9.1", "qcode-v" + v, "qcode-tuiles", "autre-appli-v3"]); return { then() {} }; } }), delete: (k) => effaces.push(k) });
  ec.activate({ waitUntil: (x) => { fini = x; } });
  rtCas("Service worker : n'efface que les anciennes versions de Q-code", effaces.join() === "qcode-v4.9.1");
}
// ---- 4.9.61 : sauvegarde de Mes zones ----
{
  const Z = { id: "z1", visible: false, nom: "ZRT A", bas: "SFC", haut: "FL065", note: "", ref: "SUP 1/26", debut: "2026-12-01", fin: "2026-12-31", texte: "OK", couleur: "#e65100" };
  const F = (zones, x) => JSON.stringify(Object.assign({ type: "qcode-mes-zones", format: 1, zones }, x));
  const lire = (t) => C.lireSauvegardeZones(t, (g) => g === "OK");
  rtCas("Sauvegarde : aller-retour sans perte", JSON.stringify(lire(F([Z])).zones[0]) === JSON.stringify(Object.assign({ id: "", visible: false }, Z)));
  rtCas("Sauvegarde : fichier étranger refusé", !!lire("bonjour").erreur && !!lire('{"zones":[]}').erreur && !!lire("null").erreur);
  rtCas("Sauvegarde : format plus récent refusé", !!lire(F([Z], { format: 2 })).erreur);
  const p = lire(F([Object.assign({}, Z, { id: 'z1" onclick="x', couleur: 'red"><img src=x>' })])).zones[0];
  rtCas("Sauvegarde : couleur et identifiant piégés neutralisés", p.id === "" && p.couleur === "#8e24aa");
  rtCas("Sauvegarde : limites ou dates illisibles refusées", lire(F([Object.assign({}, Z, { texte: "?" }), Object.assign({}, Z, { fin: "31/12" }), null])).refusees === 3);
  rtCas("Restauration : zone identique ignorée", C.comparerZones([Z], [Z]).identiques === 1);
  rtCas("Restauration : zone modifiée signalée", C.comparerZones([Z], [Object.assign({}, Z, { haut: "FL100" })]).differentes.length === 1);
  rtCas("Restauration : zone absente ajoutée", C.comparerZones([], [Z]).nouvelles.length === 1);
}
// ---- 4.9.64 : Vérifier les SUP ----
// Numéros et dates réels de la liste du SIA mise à jour le 24/12/2026 (117 SUP) ; titres réels pour les cas utiles.
const SUP_DATES = `274/26 270101 271231|273/26 270119 270129|272/26 270114 290110|271/26 270118 270430|270/26 270218 280316|269/26 270111 270716|268/26 270107 280105|267/26 270128 270203|266/26 270101 281231|265/26 270202 270401|264/26 270101 281231|263/26 270104 271231|262/26 270201 270611|261/26 270104 271231|260/26 270101 270101|259/26 261217 270610|258/26 270121 280316|257/26 261227 270626|256/26 270125 270219|255/26 270122 280119|254/26 270104 271231|253/26 261224 271231|252/26 270119 270120|251/26 261217 280412|250/26 261210 271209|249/26 261203 270401|248/26 261203 271119|247/26 261201 270531|246/26 261120 271231|245/26 270104 271231|244/26 261201 271130|242/26 261126 270414|241/26 261126 270414|238/26 261117 270629|230/26 261102 271030|229/26 261126 281126|227/26 261103 270223|221/26 261019 261231|218/26 261029 271029|215/26 261102 280412|212/26 261002 270831|211/26 261006 270408|210/26 261001 271231|209/26 261001 270930|204/26 260928 270328|193/26 261001 270902|191/26 260910 270601|190/26 260910 261231|187/26 261001 270318|182/26 261005 271231|180/26 261001 270414|179/26 260907 270402|177/26 260830 261226|173/26 260814 261231|172/26 260824 270331|169/26 260903 270902|166/26 260817 270414|165/26 260806 270531|164/26 260903 270901|163/26 260903 270630|162/26 260806 270512|157/26 260725 270724|154/26 260716 270714|153/26 260720 261224|151/26 260826 270517|146/26 260709 270501|143/26 261029 270707|137/26 260702 270630|129/26 260619 281231|128/26 260701 271231|120/26 260615 280412|116/26 260521 270930|115/26 260604 271231|113/26 260527 271001|112/26 260604 261231|111/26 260608 261231|109/26 260601 270531|101/26 260514 270514|090/26 260611 270902|084/26 260507 270506|077/26 260501 270430|074/26 260501 270430|069/26 260424 270425|067/26 260416 270414|062/26 260423 270325|060/26 260416 280412|055/26 260416 280412|054/26 260416 270414|053/26 260416 280412|052/26 260416 271124|050/26 260401 270331|045/26 260330 270401|043/26 260416 270317|041/26 260401 270330|037/26 260416 270414|035/26 260319 270414|023/26 260319 270317|022/26 260302 271130|018/26 260303 261231|017/26 260219 270116|013/26 260212 270414|005/26 260127 270121|214/25 260101 271231|212/25 260101 261231|210/25 260101 271231|208/25 260122 270121|207/25 260122 270121|206/25 260101 271231|191/25 251120 270228|167/25 250929 261231|159/25 250922 270414|094/25 250605 270414|088/25 250602 261230|065/25 250515 270512|237/24 250116 270415|234/24 250109 270414|233/24 250116 270113`;
const SUP_TITRES = {
  "272/26": "Création d’une zone dangereuse temporaire (ZDT) et de zones réglementées temporaires (ZRT) pour le transit d’un drone en UIR France",
  "261/26": "Création à titre expérimental de cinq Zones Réglementées Temporaires (ZRT) pour vols d’aéronefs sans équipage à bord dans la région de Chaumont (52), Mailly (10), Suippes (51) et Sissonne (02)",
  "259/26": "AD LFPO - Restriction d’utilisation de l'AD Paris-Orly cause travaux sur piste 06/24",
  "252/26": "Création de zones réglementées temporaires (ZRT) et de zones dangereuses temporaires (ZDT) pour l’exercice BELOTE 2027-01 dans les FIR et l’UIR France",
  "251/26": "Création d’une RMZ (radio mandatory zone) expérimentale sur l’aérodrome de Colmar- Houssen (LFGA)",
  "248/26": "Création d’une Zone Réglementée Temporaire (ZRT) « METZ - THIONVILLE » pour vols hors vue d’un aéronef télépiloté sans équipage à bord entre le Centre Hospitalier Universitaire de METZ et le Centre Hospitalier de THIONVILLE (57)",
  "246/26": "Création d'une Zone Règlementée Temporaire entre Blaye et Lesparre-Médoc en Gironde",
  "238/26": "Création d'une zone règlementée temporaire (ZRT) pour l’évolution d’aéronefs d’état sans équipage à bord dans le cadre de la campagne de vol CONYNE dans la région de Belfort (90) – Montbéliard (25)",
  "211/26": "Création des ZRT RAPACE ALPHA et BRAVO - Renouvellement du SUP AIP 187/25.",
  "151/26": "Travaux de réhabilitation d'une partie des taxiways A et B",
  "137/26": "Création d’une Zone Réglementée Temporaire (ZRT NANCY - PONT-A- MOUSSON) au profit de vols d'aéronefs sans équipage à bord",
  "162/26": "Création de 2 Zones Réglementées Temporaires (ZRT) dans la région de COGNAC pour l’entrainement LRE REAPER 2025-2026",
  "060/26": "Création à titre expérimental d\\'une Zone Réglementée Temporaire (ZRT) au proﬁt d\\'entraînements militaires dans la région de Chenevières.",
  "023/26": "Création de deux zones réservées temporaires (TRA), en UIR, TRA90NL et TRA90NH, et FBZ associées",
  "167/25": "Création à titre expérimental d’une Zone Réglementée Temporaire (ZRT) sur l’aérodrome de Nancy Ochey",
  "159/25": "Création à titre expérimental de trois zones réglementées temporaires (ZRT) dans la région de Saint-Dizier (52)",
  "088/25": "Création à titre expérimental de cinq Zones Réglementées Temporaires (ZRT) pour vols d’aéronefs sans équipage à bord dans la région de Chaumont (52), Mailly (10), Suippes (51) et Sissonne (02)",
  "237/24": "<p>Expérimentation : Création de deux zones réglementées temporaires dans la région de FIGARI (2A)</p>",
};
const SUP_LIGNES = SUP_DATES.split("|").map((l) => { const [n, a, b] = l.split(" "), d = (x) => `20${x.slice(0, 2)}-${x.slice(2, 4)}-${x.slice(4)}`, [num, an] = n.split("/"); return { n, txt: `\uf1c1 ${num}/20${an} - ${SUP_TITRES[n] || "Travaux sur aérodrome"} \uf08e\n\nValide du ${d(a)} au ${d(b)}\n IFR\n VFR\n AIRAC\n` }; });
const SUP_TETE = "Accueil / SUP AIP METROPOLE\nLISTE DES SUP AIP METROPOLE\nOPTIONS DE FILTRAGE\nNuméro\nLieu\nValide entre :\nChecklist_SUP_Metropole_2026-12-24.pdf\nDATE DE DERNIÈRE MISE À JOUR DE LA LISTE : 24/12/2026\n";
const SUP_PIED = "\n© - SIA\nPlan du site\nNous Connaitre\nInformations légales\nConditions générales de vente\n";
const pageSUP = (o = {}) => (o.tete === undefined ? SUP_TETE : o.tete) + SUP_LIGNES.filter(o.garder || (() => true)).map((l) => (o.ligne ? o.ligne(l) : l.txt)).join("") + (o.pied === undefined ? SUP_PIED : o.pied);
if (require.main === module) {
  const J = "2026-12-26", L = (o, ref) => C.lireListeSUP(pageSUP(o), ref || null, J), P = L();
  const z = (ref, debut = "", fin = "", nom = "ZRT X") => ({ id: "z1", nom, ref, debut, fin, texte: "", visible: true });
  const et = (zone, l = P) => C.etatSupZone(zone, l).cle;
  // règle 1 : lecture
  rtCas("SUP : 117 lignes réelles lues, liste complète", P.nb === 117 && P.complet && P.finVue && !P.illisibles.length);
  rtCas("SUP : date de mise à jour lue", P.maj === "2026-12-24");
  const s261 = P.sups.find((x) => x.num === 261);
  rtCas("SUP : numéro, titre et dates du 261/2026", s261.an === 2026 && s261.debut === "2027-01-04" && s261.fin === "2027-12-31" && /^Création à titre.*Sissonne \(02\)$/.test(s261.titre));
  rtCas("SUP : numéros cités dans un titre non pris pour des lignes", !P.sups.some((x) => x.an === 2025 && x.num === 187));
  rtCas("SUP : balises et antislash retirés des titres", !P.sups.some((x) => /<p>|\\/.test(x.titre)));
  rtCas("SUP : copie sur une seule ligne, espaces insécables", C.lireListeSUP(pageSUP().replace(/\n+/g, "\u00a0"), null, J).nb === 117);
  rtCas("SUP : texte étranger refusé", !!C.lireListeSUP("Bonjour, rien ici 24/12/2026 - 12/2026", null, J).erreur && !!C.lireListeSUP("", null, J).erreur);
  rtCas("SUP : liste d'outre-mer refusée", !!L({ tete: SUP_TETE.replace(/METROPOLE/g, "ANTILLES") }).erreur);
  // références de zones
  const nu = (t) => { const n = C.numeroSup(t); return n ? `${n.num}/${n.an}` : ""; };
  rtCas("SUP : formes de référence", nu("SUP AIP 251/26") === "251/2026" && nu("060/2026") === "60/2026" && nu("sup 60 / 26") === "60/2026");
  rtCas("SUP : une date n'est pas une référence", nu("jusqu'au 03/12/2028") === "" && nu("") === "" && nu(undefined) === "");
  // règle 2 : absent
  const zA = z("SUP AIP 226/26"), copie = JSON.stringify(zA);
  rtCas("SUP : absent signalé", et(zA) === "absent");
  rtCas("SUP : la vérification ne modifie pas la zone (reste visible)", JSON.stringify(zA) === copie && zA.visible === true);
  // règle 3 : écarts
  const e = C.etatSupZone(z("SUP AIP 251/26", "2026-12-17", "2028-12-03"), P);
  rtCas("SUP : écart de date de fin (Colmar)", e.cle === "ecart" && e.ecarts.length === 1 && e.ecarts[0].avant === "2028-12-03" && e.ecarts[0].apres === "2028-04-12");
  rtCas("SUP : dates conformes", et(z("SUP AIP 251/26", "2026-12-17", "2028-04-12")) === "ok");
  rtCas("SUP : date manquante = écart", C.etatSupZone(z("167/25"), P).ecarts.length === 2);
  // règle 4 : liste incomplète
  const court = L({ garder: (l, i) => i < 30 }), sansDate = L({ tete: "" });
  rtCas("SUP : trop peu de SUP, pas d'absent", !court.complet && et(zA, court) === "inconnu");
  rtCas("SUP : date introuvable, pas d'absent", !sansDate.complet && et(zA, sansDate) === "inconnu");
  rtCas("SUP : liste incomplète, ce qui est trouvé est signalé", et(z("251/26", "2026-12-17", "2028-12-03"), court) === "ecart");
  const coupe = L({ garder: (l, i) => i < 100, pied: "" });
  rtCas("SUP : copie coupée en bas, SUP ancien non déclaré absent", coupe.complet && et(z("167/25"), coupe) === "inconnu" && et(zA, coupe) === "absent");
  rtCas("SUP : liste filtrée (bien plus courte que la précédente)", !L({ garder: (l, i) => i < 75 }, { maj: "2026-12-17", nb: 117 }).complet);
  rtCas("SUP : liste plus ancienne que la dernière vérifiée", !L({}, { maj: "2026-12-31", nb: 117 }).complet);
  const abime = L({ ligne: (l) => (l.n === "167/25" ? l.txt.replace("2026-12-31", "2026-12-41") : l.txt) });
  rtCas("SUP : dates illisibles, pas d'absent", abime.nb === 116 && et(z("167/25"), abime) === "inconnu");
  rtCas("SUP : numéro plus récent que la liste, pas d'absent", et(z("290/26")) === "inconnu");
  // zone sans numéro
  const c = C.etatSupZone(z("", "", "", "ZRT CHENEVIERES"), P);
  rtCas("SUP : zone sans numéro, SUP proposé d'après son nom", c.cle === "sansref" && c.candidats.length === 1 && c.candidats[0].num === 60);
  // règle 5 : types, lieux, nouveaux
  const ty = (n) => C.typesSup(SUP_TITRES[n]).join();
  rtCas("SUP : types ZRT, ZDT, TRA, RMZ", ty("261/26") === "ZRT" && ty("272/26") === "ZRT,ZDT" && ty("023/26") === "TRA" && ty("251/26") === "RMZ");
  rtCas("SUP : « zone réglementée temporaire » sans sigle = ZRT", ty("246/26") === "ZRT" && ty("237/24") === "ZRT");
  rtCas("SUP : « Travaux » n'est pas une TRA", ty("151/26") === "Autres" && ty("259/26") === "Autres");
  const T4 = ["ZRT", "ZDT", "TRA", "RMZ"], LX = C.lireLieux("Chaumont, Nancy, Ochey, Belfort, Colmar, Metz, Saint-Dizier, Chenevières");
  const h = C.supHorsZones(P, [z("SUP AIP 251/26"), z("060/26")], null, T4, LX, J), nn = (x) => x.map((s) => `${s.num}/${s.an}`).join();
  rtCas("SUP : lieux cités, hors Mes zones", nn(h.proches) === "261/2026,248/2026,238/2026,137/2026,167/2025,159/2025,88/2025");
  rtCas("SUP : sans lieu cité, listé à part et non perdu", h.autres.some((s) => s.num === 252) && !h.proches.some((s) => s.num === 252));
  rtCas("SUP : lieu en mot entier, sans accent ni tiret", C.lieuxCites("région de Toulouse", ["Toul"]).length === 0 && C.lieuxCites("SAINT DIZIER", ["Saint-Dizier"]).length === 1 && C.lieuxCites("Chenevieres", ["Chenevières"]).length === 1);
  const connus = P.sups.filter((x) => x.num !== 261).map((x) => C.cleSup(x.num, x.an)), h2 = C.supHorsZones(P, [], connus, T4, LX, J);
  rtCas("SUP : « nouveau » seulement s'il n'avait jamais été vu", h2.proches.filter((s) => s.nouveau).length === 1 && h2.proches[0].num === 261 && !h.proches.some((s) => s.nouveau));
  rtCas("SUP : filtre par type", C.supHorsZones(P, [], null, ["RMZ"], LX, J).proches.length === 1);
}
if (require.main !== module) { module.exports = { pageSUP }; return; }
// ---- 4.9.65 : lecture automatique ----
{
  const { lirePage } = require("./api/supaip.js"), ech = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/'/g, "&#039;").replace(/é/g, "&eacute;");
  const html = `<html><head><title>x</title><script>var a="999/2026 - Valide du 2026-01-01 au 2026-01-02";</script></head><body><h1>Liste des <b>SUP AIP METROPOLE</b></h1><div>Date de dernière mise à jour de la liste&nbsp;: <span>24/12/2026</span></div><table>${SUP_LIGNES.map((l, i) => { const [n, an] = l.n.split("/"), d = l.txt.match(/\d{4}-\d\d-\d\d/g); return `<tr><td><a class="l" href="https://www.sia.aviation-civile.gouv.fr/documents/download/f/d/${15000000 + i}/" target="_blank"><strong>${n}/20${an} - </strong>${ech(SUP_TITRES[l.n] || "Travaux")}</a></td><td><div>Valide du <strong>${d[0]}</strong> au <strong>${d[1]}</strong></div><label>IFR</label><label>VFR</label></td></tr>`; }).join("")}</table><footer><a href="/plandesite">Plan du site</a></footer></body></html>`;
  const J = "2026-12-26", p = lirePage(html), l = C.lireListeSUP(p.texte, null, J);
  rtCas("SUP auto : page HTML lue en entier", l.nb === 117 && l.complet && l.finVue && l.maj === "2026-12-24");
  rtCas("SUP auto : code de la page ignoré", !l.sups.some((s) => s.num === 999));
  rtCas("SUP auto : accents et apostrophes rétablis", /^Création à titre expérimental d'une Zone Réglementée/.test(l.sups.find((s) => s.num === 60).titre));
  rtCas("SUP auto : numéro du PDF", Object.keys(p.pdf).length === 117 && p.pdf[2026274] === "15000000");
  const T4 = ["ZRT", "ZDT", "TRA", "RMZ"], z = (o) => Object.assign({ id: "z1", nom: "ZRT X", ref: "", debut: "", fin: "" }, o), g = (zz, vus, lx) => C.nouveautesSup(l, zz, T4, lx || [], vus || [], J);
  rtCas("SUP auto : rien à signaler = aucune ligne", g([z({ ref: "251/26", debut: "2026-12-17", fin: "2028-04-12" })]).length === 0);
  rtCas("SUP auto : fin proche, dates, absent", g([z({ ref: "167/25", debut: "2025-09-29", fin: "2026-12-31" })])[0].genre === "fin" && g([z({ ref: "251/26", debut: "2026-12-17", fin: "2028-12-03" })])[0].genre === "dates" && g([z({ ref: "226/26" })])[0].genre === "absent");
  rtCas("SUP auto : zone finie depuis longtemps, silence", g([z({ ref: "226/26", fin: "2026-11-20" })]).length === 0);
  const s = g([], [], ["Chaumont"]);
  rtCas("SUP auto : « vu » ne revient pas", s.length === 2 && g([], s.map((x) => x.cle), ["Chaumont"]).length === 0);
  rtCas("SUP auto : sans liste, pas d'absent", C.nouveautesSup(null, [z({ ref: "226/26" })], T4, ["Chaumont"], [], J).length === 0);
  // ---- 4.9.67 : corrections de la relecture ----
  const filt = C.lireListeSUP(pageSUP({ garder: (l, i) => i % 4 !== 3 }), { maj: "2026-12-17", nb: 117 }, J);
  rtCas("SUP 4.9.67 : liste filtrée (88/117) non complète", filt.nb === 88 && !filt.complet);
  rtCas("SUP 4.9.67 : 88 SUP sans liste précédente, non complète", !C.lireListeSUP(pageSUP({ garder: (l, i) => i % 4 !== 3 }), null, J).complet);
  const nu2 = (t) => { const n = C.numeroSup(t); return n ? `${n.num}/${n.an}` : ""; };
  rtCas("SUP 4.9.67 : date avant le numéro ignorée", nu2("valable 12/2026, SUP 251/26") === "251/2026" && nu2("SUP AIP 251/26 (12/2026)") === "251/2026");
  const al = C.alerteSupAuto, maintenant = Date.now();
  rtCas("SUP 4.9.67 : jamais réussie, alerte", /jamais réussie/.test(al({ essai: maintenant, ok: 0, erreur: "fonction api/supaip.js absente du site" }, null, J)));
  rtCas("SUP 4.9.67 : pas encore essayée ou hors réseau, silence", al({ essai: 0, ok: 0, erreur: "" }, null, J) === "" && al({ essai: maintenant, ok: 0, erreur: "pas de réseau" }, null, J) === "");
  rtCas("SUP 4.9.67 : relue récemment, liste fraîche, silence", al({ essai: maintenant, ok: maintenant, erreur: "" }, l, J) === "");
  rtCas("SUP 4.9.67 : non relue depuis 9 jours, alerte", /non relue/.test(al({ essai: maintenant, ok: maintenant - 9 * 86400000, erreur: "site du SIA injoignable" }, l, J)));
  rtCas("SUP 4.9.67 : liste SIA vieille de 15 jours, alerte", /15 jours/.test(al({ essai: maintenant, ok: maintenant, erreur: "" }, Object.assign({}, l, { maj: "2026-12-11" }), J)));
  rtCas("SUP 4.9.67 : liste de 14 jours, silence", al({ essai: maintenant, ok: maintenant, erreur: "" }, Object.assign({}, l, { maj: "2026-12-12" }), J) === "");
}
// ---- 4.9.68 : la liste raccourcit normalement au passage de l'année ----
{
  const J = "2026-12-26", ref = C.lireListeSUP(pageSUP(), null, J), fin = (l) => "20" + SUP_DATES.split("|").find((x) => x.startsWith(l.n + " ")).split(" ")[2].replace(/(..)(..)(..)/, "$1-$2-$3");
  const page = (maj, garder) => pageSUP({ tete: SUP_TETE.replace("24/12/2026", maj.split("-").reverse().join("/")), garder: (l, i) => fin(l) >= maj && (!garder || garder(l, i)) });
  const jan = C.lireListeSUP(page("2027-01-07"), ref, "2027-01-07", true), janC = C.lireListeSUP(page("2027-01-07"), ref, "2027-01-07");
  rtCas("SUP 4.9.68 : liste de janvier plus courte acceptée (auto et collage)", jan.nb === 105 && jan.complet && janC.complet);
  rtCas("SUP 4.9.68 : liste de février acceptée", C.lireListeSUP(page("2027-02-04"), ref, "2027-02-04", true).complet && C.lireListeSUP(page("2027-02-04"), ref, "2027-02-04").complet);
  rtCas("SUP 4.9.68 : collage filtré refusé, même en janvier", !C.lireListeSUP(page("2027-01-07", (l, i) => i % 4 !== 3), ref, "2027-01-07").complet && !C.lireListeSUP(pageSUP({ garder: (l, i) => i % 5 !== 3 }), ref, J).complet);
  rtCas("SUP 4.9.68 : page reçue en partie refusée en automatique", !C.lireListeSUP(pageSUP({ pied: "" }), null, J, true).complet && !C.lireListeSUP(pageSUP({ garder: (l, i) => i < 60 }), ref, J, true).complet);
  const a = { essai: 1, ok: 0, erreur: "site du SIA injoignable" };
  rtCas("SUP 4.9.68 : un raté isolé ne déclenche pas d'alerte, trois oui", C.alerteSupAuto(Object.assign({ echecs: 1 }, a), null, J) === "" && C.alerteSupAuto(Object.assign({ echecs: 3 }, a), null, J) !== "");
  rtCas("SUP 4.9.68 : liste collée récemment, silence", C.alerteSupAuto(Object.assign({ echecs: 9 }, a), Object.assign({}, ref, { verifie: Date.now() }), J) === "");
}
// ---- 4.9.69 : publication du RTBA la veille à 17 h (heure de Paris) ----
{
  const p = (a, b) => C.rtbaPublie(U(a), U(b));
  rtCas("RTBA publié ? briefing du matin pour le lendemain : non", !p("2026-12-28 07:50", "2026-12-29 08:00"));
  rtCas("RTBA publié ? briefing de la veille à 16 h 59 : non, à 17 h : oui", !p("2026-12-28 15:59", "2026-12-29 08:00") && p("2026-12-28 16:00", "2026-12-29 08:00"));
  rtCas("RTBA publié ? briefing du matin même : oui", p("2026-12-29 06:00", "2026-12-29 08:00"));
  rtCas("RTBA publié ? dans une semaine : non", !p("2026-12-28 18:00", "2027-01-05 08:00"));
  rtCas("RTBA publié ? heure d'été", !p("2026-07-06 14:59", "2026-07-07 08:00") && p("2026-07-06 15:00", "2026-07-07 08:00"));
  rtCas("RTBA publié ? passage de l'année", p("2026-12-31 17:00", "2027-01-01 09:00") && !p("2026-12-31 10:00", "2027-01-01 09:00"));
}
// ---- 4.9.70 : texte réel renvoyé par la page du SIA (sans tiret après le numéro, sur une seule ligne) ----
{
  const J = "2026-12-28", nu = (o) => pageSUP(Object.assign({ ligne: (l) => l.txt.replace(/(\d{3}\/20\d\d) - /, "$1 ").replace(/\uf1c1|\uf08e/g, "") }, o)).replace(/\s+/g, " ");
  const l = C.lireListeSUP("The store will not work correctly when cookies are disabled. " + nu(), null, J, true), s = (n, a) => l.sups.find((x) => x.num === n && x.an === a);
  rtCas("SUP 4.9.70 : page réelle sans tiret, 117 SUP", l.nb === 117 && l.complet && !l.illisibles.length);
  rtCas("SUP 4.9.70 : première ligne, collée à la date de la liste", s(274, 2026).debut === "2027-01-01" && l.maj === "2026-12-24");
  rtCas("SUP 4.9.70 : titre et dates du 261", /^Création à titre.*\(02\)$/.test(s(261, 2026).titre) && s(261, 2026).fin === "2027-12-31");
  const cite = C.lireListeSUP(nu().replace("SUP AIP 187/25", "SUP AIP 187/2025"), null, J, true);
  rtCas("SUP 4.9.70 : numéro cité dans un titre ignoré", cite.nb === 117 && !cite.sups.some((x) => x.num === 187 && x.an === 2025) && cite.sups.find((x) => x.num === 211).fin === "2027-04-08");
  const abime = C.lireListeSUP(nu().replace("Valide du 2025-09-29 au 2026-12-31", ""), null, J, true);
  rtCas("SUP 4.9.70 : ligne sans dates, pas de dates empruntées à la suivante", !abime.sups.some((x) => x.num === 167 && x.an === 2025) && abime.illisibles.includes(2025167));
  rtCas("SUP 4.9.70 : collage à la main, avec retours à la ligne et sans tiret", C.lireListeSUP(pageSUP({ ligne: (x) => x.txt.replace(/(\d{3}\/20\d\d) - /, "$1 ") }), null, J).complet);
}
// ---- 4.9.73 : plancher en niveau de vol, en pieds, en mètres ----
{
  const t = (qb, f) => { const r = C.trierBriefing(N({ q: `LFEE/QRTCA/IV/BO/W/${qb}/115/4830N00630E005`, f, g: "FL115" }), DEP, DUR, ALT); return r.garder.length ? "lire" + (r.garder[0].avisAlt ? "!" : "") : r.ecarter.altitude.length ? "haut" : "?"; };
  rtCas("Altitude : FL070, plafond 6500 → à lire avec avertissement", t("070", "FL070") === "lire!");
  rtCas("Altitude : FL075 → à lire, FL080 → écarté", t("075", "FL075") === "lire!" && t("080", "FL080") === "haut");
  rtCas("Altitude : 7000 ft AMSL → écarté, sans marge", t("070", "7000FT AMSL") === "haut");
  rtCas("Altitude : 7000 ft au-dessus du sol → écarté", t("070", "7000FT AGL") === "haut");
  rtCas("Altitude : ligne Q haute mais F) au sol → à lire", t("080", "SFC") === "lire!");
  rtCas("Altitude : F) absent ou illisible → marge", t("070", "VOIR TEXTE") === "lire!" && t("080", "VOIR TEXTE") === "haut");
  rtCas("Altitude : FL065 → à lire sans avertissement", t("065", "FL065") === "lire");
  const L = C.limitePied;
  rtCas("Limite en mètres", L("300M AGL").v === 984 && L("300M AGL").sol && L("150 M ASFC").v === 492);
  rtCas("Limite en pieds, FL, sol, illimité", L("3500 ft AMSL").v === 3500 && !L("3500 ft AMSL").sol && L("FL065").fl && L("800FT AGL").sol && L("SFC").v === 0 && L("UNL").v === 99999 && L("") === null);
}
// ---- 4.9.74 : QNH prévu, altitude réelle des FL ----
{
  const t = (fl, hpa, marge = 2) => { const r = C.trierBriefing(N({ q: `LFEE/QRTCA/IV/BO/W/${fl}/115/4830N00630E005`, f: "FL" + fl, g: "FL115" }), DEP, DUR, ALT, { hpa, marge }); return r.garder.length ? "lire" : r.ecarter.altitude.length ? "haut" : "?"; };
  rtCas("QNH 990 : FL070 sous 6500 ft → à lire ; FL075 → écarté", t("070", 990) === "lire" && t("075", 990) === "haut");
  rtCas("QNH 1013 et 1030 : FL070 → écarté", t("070", 1013) === "haut" && t("070", 1030) === "haut");
  rtCas("QNH 970 : FL076 → à lire (au-delà de la marge fixe)", t("076", 970) === "lire");
  rtCas("QNH 1035 : FL065 au plafond reste à lire", t("065", 1035) === "lire");
  rtCas("QNH 996 : la marge de prévision garde le NOTAM", t("070", 996, 0) === "haut" && t("070", 996, 2) === "lire");
  const T = DEP / 1000, js = (v) => ({ hourly: { time: [0, 1, 2, 3].map((i) => T + 3600 * i), pressure_msl: v } }), fin = DEP + 2 * 3600000;
  rtCas("Pressions : la plus basse de la route", C.lirePressions([js([1000, 999, 998, 997]), js([1001, 995.2, 996, 999])], DEP, fin) === 995.2);
  rtCas("Pressions : valeur manquante, absurde, vol non couvert, réponse d'erreur → rien", C.lirePressions(js([1000, null, 998, 997]), DEP, fin) === null && C.lirePressions(js([1000, 99, 998, 997]), DEP, fin) === null && C.lirePressions(js([1000, 999, 998, 997]), DEP, DEP + 9 * 3600000) === null && C.lirePressions({ error: true }, DEP, fin) === null);
  rtCas("Prévision : marge selon l'échéance, rien au-delà de 4 jours", C.margePression(DEP, DEP - 3600000) === 2 && C.margePression(DEP, DEP - 40 * 3600000) === 4 && C.margePression(DEP, DEP - 90 * 3600000) === 6 && C.margePression(DEP, DEP - 100 * 3600000) === null);
}
console.log(`${ok}/${CAS.length + 3 + nbRt} cas corrects`);
ko.forEach((k) => console.log("  ✗ " + k));
process.exit(ko.length ? 1 : 0);
