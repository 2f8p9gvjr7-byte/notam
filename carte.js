/* Onglet Carte : les NOTAM cochés du tri, posés sur une capture d'écran de carte
   (CartaBossy ou autre carte « nord en haut » de type Google / Web Mercator).
   Calage : l'utilisateur touche deux croisements du quadrillage (en diagonale)
   et indique leurs coordonnées. Tout reste sur le téléphone (hors connexion). */
(function () {
  const $ = (s) => document.querySelector(s);
  const NS = "http://www.w3.org/2000/svg";
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let image = null;            // élément <img> chargé
  let nat = { w: 0, h: 0 };    // taille réelle de la capture
  let cal = null;              // { pts: [p1, p2], ax, bx, ay, by }
  let etape = 0;               // 0 = calée ou rien, 1 / 2 = point de calage en cours
  let tmp = null;              // point touché en attente de validation {x, y}
  let ptsCal = [];             // points validés pendant le calage
  let items = [];              // NOTAM affichés (avec formes calculées)

  /* Deux captures possibles : carte AZBA (par défaut) et « Autre carte » (VAC, Bossy, autre région…) ;
     la clé interne « bossy » est gardée pour ne pas perdre les captures déjà calées */
  let slot = "azba";
  try { slot = localStorage.getItem("cSlot") === "bossy" ? "bossy" : "azba"; } catch (e) {}
  const cleImage = () => (slot === "azba" ? "image_azba" : "image");
  const cleCal = () => (slot === "azba" ? "cCal_azba" : "cCal");

  /* Lieux connus pour caler une carte sans quadrillage (centre-ville, ±1 km) */
  const LIEUX = {
    "Nancy": [48.6921, 6.1844], "Metz": [49.1193, 6.1757], "Strasbourg": [48.5734, 7.7521], "Épinal": [48.1724, 6.4496],
    "Colmar": [48.0794, 7.3585], "Mulhouse": [47.7508, 7.3359], "Belfort": [47.6380, 6.8628], "Besançon": [47.2378, 6.0241],
    "Dijon": [47.3220, 5.0415], "Saint-Dié-des-Vosges": [48.2844, 6.9492], "Lunéville": [48.5894, 6.4964], "Toul": [48.6750, 5.8917],
    "Vesoul": [47.6197, 6.1544], "Troyes": [48.2973, 4.0744], "Reims": [49.2583, 4.0317], "Chaumont": [48.1113, 5.1392],
    "Neufchâteau": [48.3558, 5.6964], "Mirecourt": [48.2989, 6.1336], "Sarrebourg": [48.7356, 7.0539], "Saverne": [48.7414, 7.3625],
    "Verdun": [49.1598, 5.3844], "Bar-le-Duc": [48.7727, 5.1600], "Gérardmer": [48.0731, 6.8778], "Remiremont": [48.0167, 6.5917],
    "Sarrebruck": [49.2402, 6.9969], "Luxembourg": [49.6116, 6.1319], "Genève": [46.2044, 6.1432], "Lausanne": [46.5197, 6.6323],
    "Bâle": [47.5596, 7.5886], "Fribourg-en-Brisgau": [47.9990, 7.8421], "Montbéliard": [47.5100, 6.7983], "Pontarlier": [46.9036, 6.3550],
    "Lons-le-Saunier": [46.6744, 5.5547], "Chalon-sur-Saône": [46.7806, 4.8539], "Mâcon": [46.3069, 4.8287], "Langres": [47.8625, 5.3331],
    "Châlons-en-Champagne": [48.9566, 4.3631], "Sedan": [49.7019, 4.9403], "Thionville": [49.3579, 6.1683], "Sarreguemines": [49.1100, 7.0683],
    "Haguenau": [48.8156, 7.7906], "Pont-à-Mousson": [48.9053, 6.0547], "Commercy": [48.7631, 5.5917], "Lure": [47.6833, 6.4967],
    "Thann": [47.8078, 7.1033], "Munster": [48.0408, 7.1347], "La Bresse": [48.0050, 6.8750], "Neuchâtel": [46.9900, 6.9293],
    "Annecy": [45.8992, 6.1294], "Bourg-en-Bresse": [46.2052, 5.2255], "Beaune": [47.0260, 4.8400], "Dole": [47.0920, 5.4900],
    "Vitry-le-François": [48.7248, 4.5847], "Saint-Avold": [49.1044, 6.7069], "Forbach": [49.1883, 6.8956], "Sélestat": [48.2594, 7.4542],
    "Molsheim": [48.5422, 7.4922], "Obernai": [48.4622, 7.4819], "Rambervillers": [48.3450, 6.6347], "Baccarat": [48.4500, 6.7400],
    "Vittel": [48.2017, 5.9461], "Contrexéville": [48.1833, 5.8961], "Raon-l'Étape": [48.4058, 6.8400], "Saint-Nicolas-de-Port": [48.6347, 6.3008]
  };
  const sansAccent = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  function trouverLieu(txt) {
    const t = (txt || "").trim();
    if (!t) return null;
    const oaci = t.toUpperCase();
    if (typeof AERODROMES !== "undefined" && AERODROMES[oaci]) return { lat: AERODROMES[oaci][0], lon: AERODROMES[oaci][1], nom: oaci };
    const k = sansAccent(t);
    for (const n in LIEUX) if (sansAccent(n) === k) return { lat: LIEUX[n][0], lon: LIEUX[n][1], nom: n };
    for (const n in LIEUX) if (sansAccent(n).startsWith(k) && k.length >= 3) return { lat: LIEUX[n][0], lon: LIEUX[n][1], nom: n };
    return null;
  }

  /* ---------- Stockage de la capture (IndexedDB) ---------- */
  function ouvrirBase() {
    return new Promise((ok, ko) => {
      const r = indexedDB.open("qcode-carte", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("f");
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
  }
  async function sauverImage(blob) {
    try { const db = await ouvrirBase(); db.transaction("f", "readwrite").objectStore("f").put(blob, cleImage()); } catch (e) {}
  }
  async function lireImage() {
    try {
      const db = await ouvrirBase();
      return await new Promise((ok) => {
        const q = db.transaction("f").objectStore("f").get(cleImage());
        q.onsuccess = () => ok(q.result || null);
        q.onerror = () => ok(null);
      });
    } catch (e) { return null; }
  }
  let rayonLocal = 20;
  try { rayonLocal = +localStorage.getItem("cRayonLocal") || 20; } catch (e) {}
  function sauverCal() { try { localStorage.setItem(cleCal(), JSON.stringify(cal)); } catch (e) {} }
  function lireCal() { try { return JSON.parse(localStorage.getItem(cleCal()) || "null"); } catch (e) { return null; } }

  /* ---------- Projection (Web Mercator, nord en haut) ---------- */
  const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  function calculerCal(p1, p2) {
    if (p1.lat === p2.lat || p1.lon === p2.lon) return { erreur: "Les deux croisements doivent être en diagonale (latitude ET longitude différentes)." };
    const ax = (p2.x - p1.x) / (p2.lon - p1.lon);
    const ay = (p2.y - p1.y) / (merc(p2.lat) - merc(p1.lat));
    if (ax <= 0 || ay >= 0) return { erreur: "Les valeurs ne collent pas avec les points touchés (inversion nord/sud ou est/ouest ?). Recommencez le calage." };
    return { pts: [p1, p2], ax, bx: p1.x - ax * p1.lon, ay, by: p1.y - ay * merc(p1.lat) };
  }
  const proj = (lat, lon) => ({ x: cal.ax * lon + cal.bx, y: cal.ay * merc(lat) + cal.by });
  const pxParNM = (lat) => (Math.abs(cal.ay) * (Math.PI / 180 / 60)) / Math.cos((lat * Math.PI) / 180);

  /* ---------- Positions des NOTAM ---------- */
  function coordsTexte(E) {
    const re = /(\d{2})(\d{2})(\d{2}(?:[.,]\d+)?)\s*([NS])\s*[-/,]?\s*(\d{3})(\d{2})(\d{2}(?:[.,]\d+)?)\s*([EW])/g;
    const res = [];
    let m;
    while ((m = re.exec(E || ""))) {
      const lat = (+m[1] + +m[2] / 60 + parseFloat(m[3].replace(",", ".")) / 3600) * (m[4] === "S" ? -1 : 1);
      const lon = (+m[5] + +m[6] / 60 + parseFloat(m[7].replace(",", ".")) / 3600) * (m[8] === "W" ? -1 : 1);
      res.push({ lat, lon });
    }
    return res;
  }
  function rayonQ(n) {
    const m = ((n.champs && n.champs.Q) || "").match(/\d{4}[NS]\d{5}[EW](\d{3})/);
    return m ? +m[1] : null;
  }
  function couleur(n) {
    const q = n.q && !n.q.erreur ? n.q : null;
    const f = q ? q.sujet[0] : "";
    if (q && (q.sujet === "OB" || q.sujet === "OL")) return "#c2185b";
    return { R: "#e53935", W: "#f57c00", A: "#1e63c8", M: "#2e7d32", F: "#2e7d32", L: "#2e7d32", C: "#00838f", N: "#00838f", S: "#00838f" }[f] || "#546e7a";
  }

  window.couleurNotam = couleur;
  function construire() {
    items = [];
    const liste = typeof listeTriee !== "undefined" ? listeTriee : [];
    const retenus = typeof estCoche === "function" ? liste.filter(estCoche) : [];
    retenus.forEach((n, i) => {
      const it = { n, num: i + 1, couleur: couleur(n), forme: null, statut: "" };
      const pts = coordsTexte(n.champs && n.champs.E);
      const q = n.q && !n.q.erreur ? n.q : null;
      const obstacle = q && (q.sujet === "OB" || q.sujet === "OL");
      if (pts.length >= 3) it.forme = { type: "poly", geo: pts };
      else if (pts.length >= 1) it.forme = { type: obstacle ? "croix" : "point", geo: pts };
      else if (n.lat != null) {
        const r = rayonQ(n);
        if (r != null && r <= 30) it.forme = { type: obstacle ? "croix" : "cercle", geo: [{ lat: n.lat, lon: n.lon }], r: Math.max(r, 1) };
        else it.statut = r != null ? `zone étendue (rayon ${r} NM) : pas de repère` : "pas de position";
      } else it.statut = "pas de position";
      items.push(it);
    });
  }

  /* Formes en pixels de la capture ; marque celles qui sortent de l'image */
  function enPixels(it) {
    const f = it.forme;
    if (!f || !cal) return null;
    const p = f.geo.map((g) => proj(g.lat, g.lon));
    const out = { type: f.type, p };
    if (f.type === "cercle") out.r = f.r * pxParNM(f.geo[0].lat);
    const marge = 0.02 * Math.max(nat.w, nat.h);
    const dedans = p.some((q) => q.x > -marge - (out.r || 0) && q.x < nat.w + marge + (out.r || 0) && q.y > -marge - (out.r || 0) && q.y < nat.h + marge + (out.r || 0));
    out.dedans = dedans;
    // ancre de l'étiquette
    const cx = p.reduce((s, q) => s + q.x, 0) / p.length, cy = p.reduce((s, q) => s + q.y, 0) / p.length;
    out.ancre = { x: cx, y: cy };
    return out;
  }

  /* ---------- Étiquettes ----------
     Les NOTAM au même endroit (à l'échelle de la capture) sont regroupés : leurs numéros
     sont posés en couronne serrée autour du point, sans traits de rappel. Les NOTAM isolés
     gardent une étiquette juste à côté, écartée des autres si besoin. */
  function placerEtiquettes() {
    const T = tailles();
    const visibles = items.filter((it) => it.px && it.px.dedans);
    // 1. regroupement par proximité des ancres
    const groupes = [];
    const seuil = T.etiq * 2.2;
    visibles.forEach((it) => {
      const a = it.px.ancre;
      const g = groupes.find((g) => Math.hypot(g.x - a.x, g.y - a.y) < seuil);
      if (g) { g.membres.push(it); g.x = g.membres.reduce((s, m) => s + m.px.ancre.x, 0) / g.membres.length; g.y = g.membres.reduce((s, m) => s + m.px.ancre.y, 0) / g.membres.length; }
      else groupes.push({ x: a.x, y: a.y, membres: [it] });
    });
    const pris = [];
    // 2. groupes : couronne serrée (les bulles se touchent presque)
    groupes.filter((g) => g.membres.length > 1).forEach((g) => {
      const n = g.membres.length;
      const R = Math.max(T.etiq * 1.9, (T.etiq * 1.08) / Math.sin(Math.PI / n));
      g.membres.forEach((it, k) => {
        const ang = Math.PI / 2 - (k * 2 * Math.PI) / n;
        it.etiq = { x: g.x + R * Math.cos(ang), y: g.y - R * Math.sin(ang), trait: false, groupe: g };
        pris.push(it.etiq);
      });
    });
    // 3. NOTAM isolés : étiquette en haut à droite, ou à la première place libre autour
    const libre = (x, y) => pris.every((q) => Math.hypot(q.x - x, q.y - y) >= T.etiq * 2.1) &&
      x > T.etiq && x < nat.w - T.etiq && y > T.etiq && y < nat.h - T.etiq;
    groupes.filter((g) => g.membres.length === 1).forEach((g) => {
      const it = g.membres[0], a = it.px.ancre;
      const d0 = T.etiq * 1.6;
      let choix = null;
      for (let anneau = 1; anneau <= 4 && !choix; anneau++) {
        for (let k = 0; k < 8 && !choix; k++) {
          const ang = Math.PI / 4 + (k * Math.PI) / 4;
          const x = a.x + d0 * anneau * Math.cos(ang), y = a.y - d0 * anneau * Math.sin(ang);
          if (libre(x, y)) choix = { x, y };
        }
      }
      if (!choix) choix = { x: a.x + d0 * 0.7, y: a.y - d0 * 0.7 };
      choix.trait = Math.hypot(choix.x - a.x, choix.y - a.y) > d0 * 1.3;
      it.etiq = choix;
      pris.push(choix);
    });
  }

  /* ---------- Route tapée dans l'onglet Carte, reportée sur la capture ---------- */
  function routeCapture() {
    if (!cal) return null;
    const { pts } = routePoints();
    if (!pts.length) return null;
    const surPlace = pts.every((p) => distCap(pts[0], p).nm < 0.5);
    const boucle = surPlace || (pts.length > 2 && distCap(pts[0], pts[pts.length - 1]).nm < 0.5);
    const px = (surPlace ? [pts[0]] : pts).map((p) => Object.assign(proj(p.lat, p.lon), { nom: p.nom }));
    const cercle = boucle ? { x: px[0].x, y: px[0].y, r: rayonLocal * pxParNM(pts[0].lat) } : null;
    let txt = "";
    if (surPlace) txt = `Vol local ${pts[0].nom} — rayon ${rayonLocal} NM`;
    else {
      const br = [];
      let tot = 0;
      for (let i = 1; i < pts.length; i++) { const d = distCap(pts[i - 1], pts[i]); tot += d.nm; br.push(`${pts[i - 1].nom}→${pts[i].nom} ${String(Math.round(d.cap)).padStart(3, "0")}° ${Math.round(d.nm)} NM`); }
      txt = "Route : " + br.join(" · ") + (br.length > 1 ? ` · total ${Math.round(tot)} NM` : "") + (boucle ? ` — rayon local ${rayonLocal} NM` : "");
    }
    return { px, cercle, txt };
  }
  const ROSE = "#111"; // tracé de route sur les captures : noir bordé de blanc, distinct des zones et NOTAM rouges
  function routeSVG(svg, T) {
    const r = routeCapture();
    if (!r) return;
    const g = el("g", { "pointer-events": "none" }, svg);
    if (r.cercle) {
      el("circle", { cx: r.cercle.x, cy: r.cercle.y, r: r.cercle.r, fill: "none", stroke: "#fff", "stroke-width": T.trait * 2.2 }, g);
      el("circle", { cx: r.cercle.x, cy: r.cercle.y, r: r.cercle.r, fill: "none", stroke: ROSE, "stroke-width": T.trait, "stroke-dasharray": `${T.trait * 4} ${T.trait * 3}` }, g);
    }
    if (r.px.length > 1) {
      const pts = r.px.map((q) => `${q.x},${q.y}`).join(" ");
      el("polyline", { points: pts, fill: "none", stroke: "#fff", "stroke-width": T.trait * 3, "stroke-linejoin": "round", "stroke-linecap": "round" }, g);
      el("polyline", { points: pts, fill: "none", stroke: ROSE, "stroke-width": T.trait * 1.4, "stroke-linejoin": "round", "stroke-linecap": "round" }, g);
    }
    r.px.forEach((q) => {
      el("circle", { cx: q.x, cy: q.y, r: T.croix * 0.55, fill: ROSE, stroke: "#fff", "stroke-width": T.trait * 0.6 }, g);
      const t = el("text", { x: q.x + T.croix * 0.9, y: q.y - T.croix * 0.6, "font-size": T.police * 0.9, "font-weight": "700", "font-family": "Helvetica, Arial, sans-serif", fill: ROSE, stroke: "#fff", "stroke-width": T.trait * 0.8, "paint-order": "stroke" }, g);
      t.textContent = q.nom;
    });
  }
  function routeCanvas(ctx, T) {
    const r = routeCapture();
    if (!r) return null;
    ctx.save();
    ctx.strokeStyle = ROSE; ctx.fillStyle = ROSE;
    if (r.cercle) {
      ctx.beginPath(); ctx.arc(r.cercle.x, r.cercle.y, r.cercle.r, 0, 2 * Math.PI);
      ctx.strokeStyle = "#fff"; ctx.lineWidth = T.trait * 2.2; ctx.stroke();
      ctx.strokeStyle = ROSE; ctx.lineWidth = T.trait; ctx.setLineDash([T.trait * 4, T.trait * 3]); ctx.stroke(); ctx.setLineDash([]);
    }
    if (r.px.length > 1) {
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.beginPath(); r.px.forEach((q, k) => (k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.strokeStyle = "#fff"; ctx.lineWidth = T.trait * 3; ctx.stroke();
      ctx.strokeStyle = ROSE; ctx.lineWidth = T.trait * 1.4; ctx.stroke();
    }
    ctx.font = `bold ${T.police * 0.9}px Helvetica, Arial, sans-serif`; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    r.px.forEach((q) => {
      ctx.beginPath(); ctx.arc(q.x, q.y, T.croix * 0.55, 0, 2 * Math.PI); ctx.fillStyle = ROSE; ctx.fill(); ctx.lineWidth = T.trait * 0.6; ctx.strokeStyle = "#fff"; ctx.stroke();
      ctx.lineWidth = T.trait * 0.8; ctx.strokeText(q.nom, q.x + T.croix * 0.9, q.y - T.croix * 0.6); ctx.fillStyle = ROSE; ctx.fillText(q.nom, q.x + T.croix * 0.9, q.y - T.croix * 0.6);
    });
    ctx.restore();
    return r.txt;
  }

  /* ---------- Mes zones : zones dessinées par l'utilisateur (ex. ZRT d'un SUP AIP) ----------
     Stockées sur le téléphone, modifiables et supprimables. Les limites latérales se collent
     telles quelles depuis le SUP AIP (coordonnées, arcs, cercles) ou se dessinent sur la carte. */
  let zones = [];
  try { zones = JSON.parse(localStorage.getItem("cZones") || "[]"); } catch (e) { zones = []; }
  const sauverZones = () => { try { localStorage.setItem("cZones", JSON.stringify(zones)); } catch (e) {} };
  let dessinZone = false;          // toucher la carte ajoute un point à la zone en cours d'édition
  let zoneEditee = null;           // id de la zone ouverte dans le formulaire (ou "nouvelle")
  const COULEURS_ZONE = ["#8e24aa", "#e65100", "#c62828", "#1565c0", "#2e7d32", "#5d4037"];
  /* Période de validité (dates du SUP AIP) comparée au jour du vol réglé dans Briefing, sinon à aujourd'hui */
  const jourZ = (iso) => { const [a, m, j] = iso.split("-"); return `${j}/${m}/${a}`; };
  function refVol() { const d = typeof dernierTri !== "undefined" && dernierTri ? dernierTri : null; return d && d.t1 ? d.t1 : Date.now(); }
  function etatPeriode(z) {
    const t = refVol(), quand = t > Date.now() + 3600000 ? "le jour du vol" : "";
    if (z.fin) {
      const f = new Date(z.fin + "T23:59:59").getTime();
      if (f < t) return { cle: "expiree", txt: `⚠ SUP terminé le ${jourZ(z.fin)} : zone non affichée${quand ? " " + quand : ""}` };
      const j0 = new Date(t); j0.setHours(0, 0, 0, 0);
      const j = Math.round((new Date(z.fin + "T00:00:00") - j0) / 86400000);
      if (j <= 7) return { cle: "bientot", txt: `⏳ fin le ${jourZ(z.fin)} (${j === 0 ? "dernier jour" : j === 1 ? "demain" : "dans " + j + " j"})` };
    }
    if (z.debut && new Date(z.debut + "T00:00:00").getTime() > t) return { cle: "future", txt: `🕐 à partir du ${jourZ(z.debut)} : zone non affichée${quand ? " " + quand : ""}` };
    return { cle: "ok", txt: z.fin ? `jusqu'au ${jourZ(z.fin)}` : z.debut ? `depuis le ${jourZ(z.debut)}` : "" };
  }
  const horsPeriode = (z) => { const c = etatPeriode(z).cle; return c === "expiree" || c === "future"; };
  let masquerZones = false, masquerNotam = false, masquerAzba = false, azbaRouteSeule = true, azbaReseau = false;
  try { masquerZones = localStorage.getItem("cSansZones") === "1"; masquerNotam = localStorage.getItem("cSansNotam") === "1"; masquerAzba = localStorage.getItem("cSansAzba") === "1"; azbaRouteSeule = localStorage.getItem("cAzbaRoute") !== "0"; azbaReseau = localStorage.getItem("cAzbaReseau") === "1"; } catch (e) {}
  const zoneAffichee = (z) => !masquerZones && z.visible !== false && !horsPeriode(z);
  const ICO = (i, c) => `<svg class="ico${c ? " " + c : ""}"><use href="#i-${i}"/></svg>`;

  const sansAcc = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
  const RE_DMS = /(\d{1,2})\s*°\s*(\d{1,2})\s*['’′]\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:"|''|”|″|’’)?\s*([NS])\s*[,;/\-]?\s*(\d{1,3})\s*°\s*(\d{1,2})\s*['’′]\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:"|''|”|″|’’)?\s*([EW])/g;
  const RE_COMPACT = /(\d{2})(\d{2})(\d{2}(?:[.,]\d+)?)\s*([NS])\s*[,;/\-]?\s*(\d{3})(\d{2})(\d{2}(?:[.,]\d+)?)\s*([EW])/g;
  const RE_DM = /(\d{2})(\d{2}(?:[.,]\d+)?)\s*([NS])\s*[,;/\-]?\s*(\d{3})(\d{2}(?:[.,]\d+)?)\s*([EW])/g;
  function coordsZone(T) {
    const res = [];
    const pris = [];
    const ajouter = (m, lat, lon) => {
      const a = m.index, b = m.index + m[0].length;
      if (pris.some(([x, y]) => a < y && b > x)) return;
      pris.push([a, b]); res.push({ a, b, lat, lon });
    };
    const num = (v) => parseFloat(String(v || 0).replace(",", "."));
    let m;
    RE_DMS.lastIndex = 0;
    while ((m = RE_DMS.exec(T))) ajouter(m, (+m[1] + +m[2] / 60 + num(m[3]) / 3600) * (m[4] === "S" ? -1 : 1), (+m[5] + +m[6] / 60 + num(m[7]) / 3600) * (m[8] === "W" ? -1 : 1));
    RE_COMPACT.lastIndex = 0;
    while ((m = RE_COMPACT.exec(T))) ajouter(m, (+m[1] + +m[2] / 60 + num(m[3]) / 3600) * (m[4] === "S" ? -1 : 1), (+m[5] + +m[6] / 60 + num(m[7]) / 3600) * (m[8] === "W" ? -1 : 1));
    RE_DM.lastIndex = 0;
    while ((m = RE_DM.exec(T))) ajouter(m, (+m[1] + num(m[2]) / 60) * (m[3] === "S" ? -1 : 1), (+m[4] + num(m[5]) / 60) * (m[6] === "W" ? -1 : 1));
    return res.sort((x, y) => x.a - y.a);
  }
  /* Texte des limites latérales → liste de points (arcs et cercles convertis en segments) */
  function geometrieZone(texte) {
    const T = sansAcc(texte || "");
    const cs = coordsZone(T);
    if (!cs.length) return { pts: [], erreur: "Aucune coordonnée reconnue." };
    const elts = [];
    cs.forEach((c, i) => {
      const avant = T.slice(i ? cs[i - 1].b : 0, c.a);
      const apres = T.slice(c.b, i + 1 < cs.length ? cs[i + 1].a : T.length);
      if (/CENT(R|ER)/.test(avant)) {
        const rm = (avant.match(/(\d+(?:[.,]\d+)?)\s*(?:NM|MN)/) || apres.match(/(\d+(?:[.,]\d+)?)\s*(?:NM|MN)/) || [])[1];
        const sens = avant + " " + apres.split(/\d{2}\s*°|\d{6}/)[0];
        const ccw = /ANTI|COUNTER|INVERSE/.test(sens);
        const cercle = /CERCLE|CIRCLE/.test(avant) && !/ARC/.test(avant);
        elts.push({ type: cercle ? "cercle" : "arc", lat: c.lat, lon: c.lon, r: rm ? parseFloat(rm.replace(",", ".")) : null, cw: !ccw });
      } else elts.push({ type: "pt", lat: c.lat, lon: c.lon });
    });
    const cercle = elts.find((e) => e.type === "cercle");
    if (cercle && elts.filter((e) => e.type === "pt").length === 0) {
      if (!cercle.r) return { pts: [], erreur: "Rayon du cercle non trouvé." };
      const pts = [];
      for (let k = 0; k < 72; k++) pts.push(pointA(cercle, cercle.r, k * 5));
      return { pts };
    }
    const pts = [];
    elts.forEach((e, i) => {
      if (e.type === "pt") { pts.push({ lat: e.lat, lon: e.lon }); return; }
      const P = pts[pts.length - 1];
      let Q = null;
      for (let j = i + 1; j < elts.length; j++) if (elts[j].type === "pt") { Q = elts[j]; break; }
      if (!Q) Q = elts.find((x) => x.type === "pt");
      if (!P || !Q) return;
      const d1 = distCap(e, P), d2 = distCap(e, Q);
      let b1 = d1.cap, b2 = d2.cap;
      if (e.cw) { if (b2 <= b1) b2 += 360; } else { if (b2 >= b1) b2 -= 360; }
      const n = Math.max(2, Math.ceil(Math.abs(b2 - b1) / 4));
      for (let k = 1; k < n; k++) {
        const t = k / n;
        pts.push(pointA(e, d1.nm + (d2.nm - d1.nm) * t, b1 + (b2 - b1) * t));
      }
    });
    if (pts.length < 3) return { pts, erreur: "Il faut au moins 3 points pour une zone." };
    return { pts };
  }
  function pointA(c, nm, capDeg) {
    const R = Math.PI / 180, d = (nm * 1.852) / 6371, b = capDeg * R, f1 = c.lat * R, l1 = c.lon * R;
    const f2 = Math.asin(Math.sin(f1) * Math.cos(d) + Math.cos(f1) * Math.sin(d) * Math.cos(b));
    const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(f1), Math.cos(d) - Math.sin(f1) * Math.sin(f2));
    return { lat: f2 / R, lon: l2 / R };
  }
  const geoCache = {};
  function geoZone(z) {
    const k = z.texte;
    if (!geoCache[k]) geoCache[k] = geometrieZone(z.texte);
    return geoCache[k];
  }
  function popupZone(z) {
    return `<div class="ofm-pop"><b>${esc(z.nom || "Zone")}</b>${z.bas || z.haut ? `<br><small>${esc(z.bas || "?")} → ${esc(z.haut || "?")}</small>` : ""}${z.note ? `<div class="ofm-e">${esc(z.note)}</div>` : ""}${z.ref || z.fin ? `<small>${esc(z.ref || "")}${z.ref && z.fin ? " · " : ""}${z.fin ? "jusqu'au " + jourZ(z.fin) : ""}</small><br>` : ""}${supAlerte(z) ? `<small><b>⚠ ${supAlerte(z)}</b> : à vérifier.</small><br>` : ""}<small class="ofm-approx">Zone ajoutée par vous (Mes zones).</small></div>`;
  }
  /* Dessin sur la carte OFM */
  function zonesOFM() {
    const liste = zones.filter(zoneAffichee);
    const enCours = zoneEditee ? lireFormZone() : null;
    liste.forEach((z) => {
      if (enCours && z.id === zoneEditee) return;
      const g = geoZone(z);
      if (g.pts.length < 3) return;
      const pol = L.polygon(g.pts.map((p) => [p.lat, p.lon]), { color: z.couleur, weight: 2.5, dashArray: "8 5", fillColor: z.couleur, fillOpacity: 0.12, interactive: !editionRoute && !dessinZone });
      pol.bindPopup(popupZone(z), { maxWidth: 260 }).addTo(ofmCouche);
      if (z.nom) L.marker(pol.getBounds().getCenter(), { icon: L.divIcon({ className: "", html: `<span class="zone-nom" style="color:${z.couleur}">${esc(nomCarte(z))}</span>`, iconSize: null, iconAnchor: [0, 0] }), interactive: false }).addTo(ofmCouche);
    });
    if (enCours) {
      const g = geometrieZone(enCours.texte);
      if (g.pts.length >= 2) L.polygon(g.pts.map((p) => [p.lat, p.lon]), { color: enCours.couleur, weight: 3, fillColor: enCours.couleur, fillOpacity: 0.18, interactive: false }).addTo(ofmCouche);
      coordsZone(sansAcc(enCours.texte)).forEach((c) => L.circleMarker([c.lat, c.lon], { radius: 4, color: "#fff", weight: 2, fillColor: enCours.couleur, fillOpacity: 1, interactive: false }).addTo(ofmCouche));
    }
  }
  /* Dessin sur les captures calées (SVG à l'écran et image partagée) */
  function zonesPx() {
    if (!cal) return [];
    return zones.filter(zoneAffichee).map((z) => {
      const g = geoZone(z);
      return g.pts.length >= 3 ? { z, p: g.pts.map((q) => proj(q.lat, q.lon)) } : null;
    }).filter(Boolean);
  }
  function zonesSVG(svg, T) {
    zonesPx().forEach(({ z, p }) => {
      el("polygon", { points: p.map((q) => `${q.x},${q.y}`).join(" "), fill: z.couleur, "fill-opacity": 0.12, stroke: z.couleur, "stroke-width": T.trait * 1.1, "stroke-dasharray": `${T.trait * 4} ${T.trait * 2.5}`, "pointer-events": "none" }, svg);
      if (z.nom) {
        const cx = p.reduce((s, q) => s + q.x, 0) / p.length, cy = p.reduce((s, q) => s + q.y, 0) / p.length;
        const t = el("text", { x: cx, y: cy, "text-anchor": "middle", "font-size": T.police * 0.85, "font-weight": "700", "font-family": "Helvetica, Arial, sans-serif", fill: z.couleur, stroke: "#fff", "stroke-width": T.trait * 0.8, "paint-order": "stroke", "pointer-events": "none" }, svg);
        t.textContent = nomCarte(z);
      }
    });
  }
  function zonesCanvas(ctx, T) {
    zonesPx().forEach(({ z, p }) => {
      ctx.save();
      ctx.beginPath(); p.forEach((q, k) => (k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
      ctx.globalAlpha = 0.12; ctx.fillStyle = z.couleur; ctx.fill(); ctx.globalAlpha = 1;
      ctx.setLineDash([T.trait * 4, T.trait * 2.5]); ctx.lineWidth = T.trait * 1.1; ctx.strokeStyle = z.couleur; ctx.stroke(); ctx.setLineDash([]);
      if (z.nom) {
        const cx = p.reduce((s, q) => s + q.x, 0) / p.length, cy = p.reduce((s, q) => s + q.y, 0) / p.length;
        ctx.font = `bold ${T.police * 0.85}px Helvetica, Arial, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.lineWidth = T.trait * 0.8; ctx.strokeStyle = "#fff"; ctx.strokeText(nomCarte(z), cx, cy); ctx.fillStyle = z.couleur; ctx.fillText(nomCarte(z), cx, cy);
      }
      ctx.restore();
    });
  }

  /* ---------- 4.9.64 — Vérifier les SUP ----------
     La liste du SIA est collée par l'utilisateur ; rien ne part de l'appareil. L'appli signale, l'utilisateur décide :
     aucune zone n'est masquée, supprimée, créée ni modifiée sans son accord. */
  const URL_SUP = "https://www.sia.aviation-civile.gouv.fr/documents/supaip/aip/id/6";
  const TYPES_SUP = ["ZRT", "ZDT", "TRA", "RMZ", "Autres"], LIEUX_SUP = "Chaumont, Nancy, Ochey, Belfort, Colmar, Metz, Saint-Dizier, Chenevières";
  let supRef = null;               // dernière liste COMPLÈTE vérifiée (mémorisée) : sert aux alertes de la carte
  let supVue = null;               // liste incomplète qui vient d'être collée (affichée, jamais mémorisée)
  let supOuvert = false, supTypes = ["ZRT", "ZDT", "TRA", "RMZ"], supLieux = LIEUX_SUP;
  try {
    const s = JSON.parse(localStorage.getItem("cSup") || "null");
    if (s && Array.isArray(s.sups) && s.sups.length && s.maj) supRef = Object.assign({ illisibles: [], motifs: [], complet: true }, s);
    const t = JSON.parse(localStorage.getItem("cSupTypes") || "null"); if (Array.isArray(t)) supTypes = t.filter((x) => TYPES_SUP.includes(x));
    const l = localStorage.getItem("cSupLieux"); if (l !== null) supLieux = l;
  } catch (e) {}
  const auj = () => { const d = new Date(), p = (v) => String(v).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const supAlerte = (z) => (supRef && etatSupZone(z, supRef).cle === "absent" ? `SUP ${nomSup(numeroSup(z.ref))} absent de la liste SIA du ${frSup(supRef.maj)}` : "");
  const nomCarte = (z) => (z.nom ? (supAlerte(z) ? "⚠ " : "") + z.nom : "");
  const pdfSup = (s) => (/^\d{1,12}$/.test(s.pdf || "") ? `https://www.sia.aviation-civile.gouv.fr/documents/download/f/d/${s.pdf}/` : "");
  /* --- lecture automatique (4.9.65) : /api/supaip, fonction du même site --- */
  let supAuto = { essai: 0, ok: 0, erreur: "" }, supVus = [], supEnCours = false;
  try { supAuto = Object.assign(supAuto, JSON.parse(localStorage.getItem("cSupAuto") || "{}")); const v = JSON.parse(localStorage.getItem("cSupVus") || "[]"); if (Array.isArray(v)) supVus = v; } catch (e) {}
  if (supAuto.v !== APP_VERSION) supAuto = Object.assign(supAuto, { v: APP_VERSION, essai: 0, erreur: "", echecs: 0 });   // 4.9.70 : nouvel essai dès la mise à jour
  async function lireSupAuto(force) {
    if (supEnCours || (!force && (!navigator.onLine || Date.now() - supAuto.ok < 6 * 3600000 || Date.now() - supAuto.essai < 30 * 60000))) return;
    supEnCours = true; supAuto.essai = Date.now(); supAuto.erreur = "";
    const stop = new AbortController(), min = setTimeout(() => stop.abort(), 40000);
    try {
      const r = await fetch("api/supaip", { cache: "no-store", credentials: "omit", signal: stop.signal });
      const d = /json/.test(r.headers.get("content-type") || "") ? await r.json() : null;
      if (!r.ok || !d || d.type !== "qcode-supaip") throw new Error(r.status === 404 ? "fonction api/supaip.js absente du site" : d && d.erreur ? d.erreur : "réponse inattendue du site, code " + r.status);
      const lu = lireListeSUP(d.texte, supRef, auj(), true);
      if (lu.erreur) throw new Error(lu.erreur);
      if (!lu.complet) throw new Error("liste incomplète : " + lu.motifs.join(" ; "));
      lu.sups.forEach((s) => { const p = d.pdf && d.pdf[cleSup(s.num, s.an)]; if (/^\d{1,12}$/.test(p || "")) s.pdf = String(p); });
      lu.verifie = Date.parse(d.lu) || Date.now();
      memoriserSup(lu); supAuto.ok = Date.now(); supAuto.echecs = 0;
      if (force) toast(`Liste SIA du ${frSup(lu.maj)} : ${lu.nb} SUP lus`, 3500);
    } catch (e) {
      supAuto.erreur = e.name === "AbortError" ? "pas de réponse" : e instanceof TypeError ? "pas de réseau" : String(e.message || e).slice(0, 200);
      if (supAuto.erreur !== "pas de réseau") supAuto.echecs = (supAuto.echecs || 0) + 1;
      if (force) toast("Lecture impossible : " + supAuto.erreur, 5000);
    }
    clearTimeout(min); supEnCours = false;
    try { localStorage.setItem("cSupAuto", JSON.stringify(supAuto)); } catch (e) {}
    afficherNotifSup();
    // ne pas effacer une saisie en cours (formulaire de zone, lieux, collage)
    const f = document.activeElement, saisie = zoneEditee || (f && /^(TEXTAREA|INPUT)$/.test(f.tagName) && f.closest("#zonesPanneau"));
    if (!saisie) { afficherZones(); if (!editionRoute && document.getElementById("tab-carte").classList.contains("actif")) rafraichir(); }
  }
  /* Une ligne dans Briefing, seulement s'il y a quelque chose à savoir */
  function afficherNotifSup() {
    const b = document.getElementById("supNotif"); if (!b) return;
    const n = nouveautesSup(supRef, zones, supTypes, lireLieux(supLieux), supVus, auj()), ouvert = !!b.querySelector("details[open]");
    const alerte = alerteSupAuto(supAuto, supRef, auj());
    const panne = alerte ? `<p class="sup-panne">⚠ ${esc(alerte)}</p>` : "";
    b.innerHTML = !n.length ? panne : `${panne}<details class="sup-notif"${ouvert ? " open" : ""}><summary>SUP AIP : ${n.length} information${n.length > 1 ? "s" : ""} à voir</summary>
      ${n.map((x) => `<div class="sup-n">${x.sup && pdfSup(x.sup) ? `<a href="${pdfSup(x.sup)}" target="_blank" rel="noopener">${esc(x.txt)}</a>` : esc(x.txt)}</div>`).join("")}
      <p class="note">${supRef ? `Source : SIA, liste mise à jour le ${frSup(supRef.maj)}. ` : ""}En vigueur ne veut pas dire active : le briefing SOFIA fait foi.</p>
      <div class="zone-actions"><button id="supVu" class="principal">C'est vu</button><button id="supVoir">Mes zones</button></div></details>`;
    if (!n.length) return;
    $("#supVu").addEventListener("click", () => { supVus = supVus.concat(n.map((x) => x.cle)).slice(-1000); try { localStorage.setItem("cSupVus", JSON.stringify(supVus)); } catch (e) {} afficherNotifSup(); });
    $("#supVoir").addEventListener("click", () => { supOuvert = true; if (typeof ouvrirOnglet === "function") ouvrirOnglet("carte"); if (!zoneEditee) afficherZones(); const z = document.getElementById("zonesBloc"); z.open = true; z.scrollIntoView({ block: "start" }); });
  }
  function memoriserSup(lu) {
    // « nouveau » = jamais vu dans une liste précédente ; relire la même liste garde les mêmes repères
    if (supRef && supRef.maj === lu.maj) lu.connus = supRef.connus || null;
    else lu.connus = supRef ? [...new Set((supRef.connus || []).concat(supRef.sups.map((s) => cleSup(s.num, s.an))))].sort((a, b) => b - a).slice(0, 1500) : null;
    if (supRef) lu.sups.forEach((s) => { const a = supRef.sups.find((x) => x.num === s.num && x.an === s.an); if (!s.pdf && a && a.pdf) s.pdf = a.pdf; });
    supRef = lu; supVue = null;
    try { localStorage.setItem("cSup", JSON.stringify(lu)); return true; } catch (e) { return false; }
  }
  function analyserSup(texte) {
    const lu = lireListeSUP(texte, supRef, auj());
    if (lu.erreur) { toast(lu.erreur, 6000); return; }
    lu.verifie = Date.now();
    if (lu.complet) {
      if (!memoriserSup(lu)) toast("Liste vérifiée, mais non mémorisée : mémoire pleine.", 5000);
    } else supVue = lu;
    afficherZones(); rafraichir();
    toast(lu.complet ? `Liste SIA du ${frSup(lu.maj)} : ${lu.nb} SUP lus` : "Liste incomplète : aucun SUP ne sera déclaré absent", 4500);
    const r = document.getElementById("supResultat"); if (r) r.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  function appliquerSup(z, sup, avecRef) {
    const lig = [["Début", z.debut, sup.debut], ["Fin", z.fin, sup.fin]].filter(([, a, b]) => (a || "") !== b).map(([n, a, b]) => `${n} : ${frSup(a)} → ${frSup(b)}`);
    const ref = `SUP AIP ${String(sup.num).padStart(3, "0")}/${String(sup.an).slice(2)}`;
    if (avecRef) lig.unshift(`Référence : ${z.ref || "non renseignée"} → ${ref}`);
    const essai = Object.assign({}, z, { debut: sup.debut, fin: sup.fin });
    const cache = horsPeriode(essai) && !horsPeriode(z) ? "\n\nAttention : avec ces dates, la zone ne sera pas affichée pour le vol réglé dans Briefing." : "";
    if (!confirm(`${z.nom || "Zone"}\n${avecRef ? "SUP " + nomSup(sup) + " : " + sup.titre + "\n" : ""}\n${lig.join("\n")}${cache}\n\nAppliquer ?`)) return;
    const avant = zones, copie = Object.assign(essai, avecRef ? { ref } : {});
    zones = zones.map((x) => (x.id === z.id ? copie : x));
    try { localStorage.setItem("cZones", JSON.stringify(zones)); } catch (e) { zones = avant; toast("Non appliqué : mémoire de l'appareil pleine.", 5000); return; }
    afficherZones(); rafraichir(); toast(`${z.nom || "Zone"} : modification appliquée ✓`, 2500);
  }
  function htmlSupZone(z, L) {
    const e = etatSupZone(z, L), nom = `<b>${esc(z.nom || "Zone")}</b>`, num = e.n ? `SUP ${nomSup(e.n)}` : "";
    const fini = z.fin && z.fin < auj();
    if (e.cle === "ok") return `<div class="sup-l ok">✓ ${nom} · ${num} : dates conformes, jusqu'au ${frSup(e.sup.fin)}</div>`;
    if (e.cle === "ecart") return `<div class="sup-l ecart">≠ ${nom} · ${num} : dates différentes${e.ecarts.map((x) => `<br>${x.nom} : ${frSup(x.avant)} (votre zone) → <b>${frSup(x.apres)}</b> (SIA)`).join("")}<br><button data-sup="dates" data-id="${esc(z.id)}">Appliquer les dates du SIA…</button></div>`;
    if (e.cle === "absent") return `<div class="sup-l absent">⚠ ${nom} · ${num} <b>absent de la liste</b> : ${fini ? `cohérent avec votre date de fin (${frSup(z.fin)}).` : "terminé, annulé ou remplacé ? La zone n'est pas masquée pour autant : vérifiez, puis décidez."}</div>`;
    if (e.cle === "inconnu") return `<div class="sup-l doute">? ${nom} · ${num} : ${esc(e.motif)}. Aucune conclusion.</div>`;
    return `<div class="sup-l doute">? ${nom} : pas de n° de SUP dans la référence, vérification impossible.${e.candidats.map((s, i) => `<br>Peut-être ${nomSup(s)} : ${esc(s.titre)}<br><button data-sup="ref" data-id="${esc(z.id)}" data-i="${i}">C'est ce SUP…</button>`).join("") || "<br>Ajoutez-le avec le crayon."}</div>`;
  }
  function htmlSupNouveaux(L) {
    const r = supHorsZones(L, zones, L.complet ? L.connus : supRef ? supRef.sups.map((s) => cleSup(s.num, s.an)) : null, supTypes, lireLieux(supLieux), auj());
    const ligne = (s) => `<div class="sup-n">${s.nouveau ? `<span class="sup-neuf">nouveau</span> ` : ""}<b>${pdfSup(s) ? `<a href="${pdfSup(s)}" target="_blank" rel="noopener">${nomSup(s)}</a>` : nomSup(s)}</b> · ${s.types.join(" + ")} · du ${frSup(s.debut)} au ${frSup(s.fin)}<br>${esc(s.titre)}</div>`;
    return `<p class="sup-t">${r.proches.length} SUP cite${r.proches.length > 1 ? "nt" : ""} vos lieux et ne ${r.proches.length > 1 ? "sont" : "figure"} pas dans Mes zones</p>${r.proches.map(ligne).join("")}
      ${r.autres.length ? `<details class="sup-autres"><summary>${r.autres.length} autre${r.autres.length > 1 ? "s" : ""} de ces types, sans vos lieux dans le titre${r.autres.some((s) => s.nouveau) ? ` (${r.autres.filter((s) => s.nouveau).length} nouveau${r.autres.filter((s) => s.nouveau).length > 1 ? "x" : ""})` : ""}</summary>${r.autres.map(ligne).join("")}</details>` : ""}
      <p class="note">Le tri se fait sur le titre : une zone peut toucher votre route sans que son titre cite un de vos lieux. En vigueur ne veut pas dire active : lisez le SUP et les NOTAM. Aucune zone n'est créée. PDF à ouvrir depuis la <a href="${URL_SUP}" target="_blank" rel="noopener">liste du SIA</a>.</p>`;
  }
  function htmlSup() {
    const L = supVue || supRef, age = L && L.maj ? Math.round((new Date(auj()) - new Date(L.maj)) / 86400000) : 0;
    return `<div class="sup-bloc">
      <p class="sup-t">Vérifier les SUP</p>
      <p class="note">${supAuto.ok ? `Lecture automatique : réussie le ${new Date(supAuto.ok).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}.` : "Lecture automatique : pas encore réussie."}${supAuto.erreur ? ` Dernier essai : ${esc(supAuto.erreur)}.` : ""}</p>
      <div class="zone-actions"><button id="supMaintenant" class="principal">Vérifier maintenant</button><button id="supFermer">Fermer</button></div>
      <details class="sup-autres"${supVue ? " open" : ""}><summary>Secours : coller la liste à la main</summary>
      <ol class="sup-etapes"><li><a href="${URL_SUP}" target="_blank" rel="noopener">Ouvrez la liste du SIA</a>, sans utiliser ses filtres.</li><li>Sélectionnez <b>toute la page</b> et copiez (PC : Ctrl+A puis Ctrl+C ; téléphone : appui long sur un texte → Tout sélectionner → Copier).</li><li>Revenez ici et collez.</li></ol>
      <div class="zone-actions"><button id="supColler">Coller la liste</button></div>
      <textarea id="supTexte" rows="2" spellcheck="false" placeholder="ou collez ici"></textarea></details>
      <div id="supResultat">${!L ? "" : `
        <p class="sup-source">Source : <a href="${URL_SUP}" target="_blank" rel="noopener">SIA, liste des SUP AIP Métropole</a>, mise à jour le <b>${L.maj ? frSup(L.maj) : "date inconnue"}</b> · ${L.nb} SUP lus · vérifiée ici le ${new Date(L.verifie).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</p>
        ${L.complet ? "" : `<div class="sup-l absent">⚠ <b>Liste incomplète</b> : ${esc(L.motifs.join(" ; "))}. Aucun SUP n'est déclaré absent ; seul ce qui a été trouvé est signalé.${supRef ? ` La vérification complète du ${frSup(supRef.maj)} reste en mémoire.` : ""}</div>`}
        ${L.illisibles.length ? `<div class="sup-l doute">? ${L.illisibles.length} ligne${L.illisibles.length > 1 ? "s" : ""} aux dates illisibles : ${L.illisibles.slice(0, 8).map((k) => nomSup({ num: k % 1000, an: Math.floor(k / 1000) })).join(", ")}${L.illisibles.length > 8 ? "…" : ""}</div>` : ""}
        ${age > 8 ? `<div class="sup-l ecart">Cette liste a ${age} jours : le SIA la met à jour chaque semaine, recopiez-la avant le vol.</div>` : ""}
        <p class="sup-t">Mes zones</p>${zones.length ? zones.map((z) => htmlSupZone(z, L)).join("") : `<p class="note">Aucune zone enregistrée.</p>`}
        <p class="sup-t">Autres SUP</p>
        <div class="sup-types">${TYPES_SUP.map((t) => `<button data-type="${t}" aria-pressed="${supTypes.includes(t)}" class="${supTypes.includes(t) ? "on" : ""}">${t}</button>`).join("")}</div>
        <label class="sup-lieux">Lieux, séparés par des virgules<textarea id="supLieux" rows="3" spellcheck="false">${esc(supLieux)}</textarea></label>
        <div id="supNouveaux">${htmlSupNouveaux(L)}</div>`}</div>
    </div>`;
  }
  function brancherSup(p) {
    const L = supVue || supRef;
    $("#supFermer").addEventListener("click", () => { supOuvert = false; supVue = null; afficherZones(); });
    $("#supMaintenant").addEventListener("click", (e) => { e.target.disabled = true; e.target.textContent = "Lecture…"; lireSupAuto(true).then(() => { if (e.target.isConnected) { e.target.disabled = false; e.target.textContent = "Vérifier maintenant"; } }); });
    $("#supColler").addEventListener("click", async () => {
      let t = "";
      try { t = await navigator.clipboard.readText(); } catch (e) { toast("Collez dans la case juste en dessous (appui long → Coller)", 4500); $("#supTexte").focus(); return; }
      if (t.trim()) analyserSup(t); else toast("Rien à coller : copiez d'abord la liste du SIA", 4000);
    });
    $("#supTexte").addEventListener("input", (e) => { if (e.target.value.trim().length > 40) analyserSup(e.target.value); });
    if (!L) return;
    p.querySelectorAll("[data-sup]").forEach((b) => b.addEventListener("click", () => {
      const z = zones.find((x) => x.id === b.dataset.id); if (!z) return;
      const e = etatSupZone(z, L);
      if (b.dataset.sup === "dates" && e.sup) appliquerSup(z, e.sup, false);
      if (b.dataset.sup === "ref" && e.candidats && e.candidats[+b.dataset.i]) appliquerSup(z, e.candidats[+b.dataset.i], true);
    }));
    const refaire = () => { $("#supNouveaux").innerHTML = htmlSupNouveaux(L); afficherNotifSup(); };
    p.querySelectorAll("[data-type]").forEach((b) => b.addEventListener("click", () => {
      const t = b.dataset.type; supTypes = supTypes.includes(t) ? supTypes.filter((x) => x !== t) : supTypes.concat(t);
      b.classList.toggle("on", supTypes.includes(t)); b.setAttribute("aria-pressed", supTypes.includes(t));
      try { localStorage.setItem("cSupTypes", JSON.stringify(supTypes)); } catch (e) {}
      refaire();
    }));
    $("#supLieux").addEventListener("input", (e) => { supLieux = e.target.value; try { localStorage.setItem("cSupLieux", supLieux); } catch (x) {} refaire(); });
  }

  /* Panneau « Mes zones » */
  function lireFormZone() {
    const f = (id) => { const e = document.getElementById(id); return e ? e.value : ""; };
    return { nom: f("zNom").trim(), bas: f("zBas").trim(), haut: f("zHaut").trim(), note: f("zNote").trim(), ref: f("zRef").trim(), debut: f("zDebut"), fin: f("zFin"), texte: f("zTexte"), couleur: f("zCouleur") || COULEURS_ZONE[0] };
  }
  function afficherZones() {
    const p = document.getElementById("zonesPanneau");
    if (!p) return;
    afficherNotifSup();
    const nbExp = zones.filter((z) => etatPeriode(z).cle === "expiree").length;
    document.getElementById("zonesNb").innerHTML = nbExp ? `<span class="pastille-nb alerte">⚠ ${nbExp} SUP terminé${nbExp > 1 ? "s" : ""}</span>` : zones.length ? `<span class="pastille-nb">${zones.filter((z) => z.visible !== false && !horsPeriode(z)).length}/${zones.length}</span>` : "";
    const zn = document.getElementById("zonesNoms");
    if (zn) zn.textContent = masquerZones ? "masquées sur la carte" : zones.length ? zones.map((z) => z.nom || "Zone").join(", ") : "ZRT saisies depuis les SUP AIP";
    if (zoneEditee) {
      const z = zoneEditee === "nouvelle" ? { nom: "", bas: "", haut: "", note: "", ref: "", debut: "", fin: "", texte: "", couleur: COULEURS_ZONE[zones.length % COULEURS_ZONE.length] } : zones.find((x) => x.id === zoneEditee);
      const g = geometrieZone(z.texte);
      p.innerHTML = `<div class="zone-form">
        <label>Nom <input id="zNom" value="${esc(z.nom)}" placeholder="ex. : ZRT NOM"></label>
        <div class="zone-lim"><label>Plancher <input id="zBas" value="${esc(z.bas)}" placeholder="ex. : SFC"></label><label>Plafond <input id="zHaut" value="${esc(z.haut)}" placeholder="ex. : 3500 ft AMSL"></label></div>
        <label>Remarque <input id="zNote" value="${esc(z.note)}" placeholder="ex. : horaires, fréquence…"></label>
        <label>Référence <input id="zRef" value="${esc(z.ref || "")}" placeholder="ex. : SUP AIP 123/26"></label>
        <div class="zone-lim"><label>Début du SUP <input id="zDebut" type="date" value="${esc(z.debut || "")}"></label><label>Fin du SUP <input id="zFin" type="date" value="${esc(z.fin || "")}"></label></div>
        <label>Limites latérales <small>(collez le texte du SUP AIP : coordonnées, arcs, cercles — ou touchez « ✏️ Dessiner »)</small>
          <textarea id="zTexte" rows="6" spellcheck="false" placeholder="48°39'44&quot;N, 005°54'58&quot;E&#10;48°45'00&quot;N, 005°57'32&quot;E&#10;Clockwise arc of 10 NM radius centered on 48°34'59&quot;N, 005°57'16&quot;E&#10;48°43'07&quot;N, 006°06'07&quot;E …">${esc(z.texte)}</textarea></label>
        <div class="zone-etat ${g.erreur ? "warn" : ""}">${g.erreur ? "⚠ " + esc(g.erreur) : `✓ ${coordsZone(sansAcc(z.texte)).length} coordonnées lues · forme de ${g.pts.length} points`}</div>
        <div class="zone-couleurs">${COULEURS_ZONE.map((c) => `<button class="pastille${c === z.couleur ? " on" : ""}" data-couleur="${c}" style="background:${c}" aria-label="Couleur"></button>`).join("")}<input id="zCouleur" type="hidden" value="${z.couleur}"></div>
        <div class="zone-actions">
          <button id="zDessiner" class="${dessinZone ? "on" : ""}">✏️ ${dessinZone ? "Fin du dessin" : "Dessiner"}</button>
          <button id="zApercu">👁 Aperçu</button>
          <button id="zOk" class="principal">✓ Enregistrer</button>
          <button id="zAnnuler">Annuler</button>
        </div>
        <p class="note">Vérifiez la forme sur la carte avec le SUP AIP : c'est une aide visuelle, pas une donnée officielle.</p>
      </div>`;
      $("#zTexte").addEventListener("input", () => { const g2 = geometrieZone($("#zTexte").value); const e = $(".zone-etat"); e.className = "zone-etat" + (g2.erreur ? " warn" : ""); e.textContent = g2.erreur ? "⚠ " + g2.erreur : `✓ ${coordsZone(sansAcc($("#zTexte").value)).length} coordonnées lues · forme de ${g2.pts.length} points`; });
      p.querySelectorAll(".pastille").forEach((b) => b.addEventListener("click", () => { $("#zCouleur").value = b.dataset.couleur; p.querySelectorAll(".pastille").forEach((x) => x.classList.toggle("on", x === b)); }));
      $("#zApercu").addEventListener("click", () => { voirZone(lireFormZone()); });
      $("#zDessiner").addEventListener("click", () => {
        dessinZone = !dessinZone;
        if (dessinZone && editionRoute) basculerEdition();
        if (dessinZone) { if (mode !== "ofm") choisirMode("ofm"); toast("Touchez la carte pour poser les points de la zone, dans l'ordre", 4000); }
        const v = lireFormZone(); afficherZones(); remplirForm(v); rafraichir();
      });
      $("#zOk").addEventListener("click", () => {
        const v = lireFormZone();
        const g2 = geometrieZone(v.texte);
        if (g2.erreur) { toast("Zone non enregistrée : " + g2.erreur, 4000); return; }
        if (zoneEditee === "nouvelle") zones.push(Object.assign({ id: "z" + Date.now(), visible: true }, v));
        else Object.assign(zones.find((x) => x.id === zoneEditee), v);
        sauverZones(); zoneEditee = null; dessinZone = false; afficherZones(); rafraichir();
        toast("Zone enregistrée ✓", 2000);
      });
      $("#zAnnuler").addEventListener("click", () => { zoneEditee = null; dessinZone = false; afficherZones(); rafraichir(); });
      return;
    }
    p.innerHTML = (zones.length ? zones.map((z) => `<div class="zone-ligne${z.visible === false || horsPeriode(z) ? " cachee" : ""}" data-id="${z.id}">
        <span class="pastille" style="background:${z.couleur}"></span>
        <div class="zone-txt"><b>${esc(z.nom || "Zone")}</b>${z.bas || z.haut ? ` <small>${esc(z.bas || "?")} → ${esc(z.haut || "?")}</small>` : ""}${z.note ? `<br><small>${esc(z.note)}</small>` : ""}${(() => { const e = etatPeriode(z); return e.txt || z.ref ? `<br><small class="zone-periode ${e.cle}">${z.ref ? esc(z.ref) + (e.txt ? " · " : "") : ""}${esc(e.txt)}</small>` : ""; })()}${supAlerte(z) ? `<br><small class="zone-alerte">⚠ ${supAlerte(z)}</small>` : ""}</div>
        <button data-act="voir" title="Centrer">${ICO("cible")}</button>
        <button data-act="masquer" title="Afficher / masquer">${ICO(z.visible === false ? "oeil-non" : "oeil")}</button>
        <button data-act="modifier" title="Modifier">${ICO("crayon")}</button>
        <button data-act="suppr" title="Supprimer">${ICO("poubelle")}</button>
      </div>`).join("") : `<p class="note">Aucune zone. Ajoutez par exemple une ZRT d'un SUP AIP : elle s'affichera sur la carte OFM et sur vos captures calées.</p>`)
      + `<button id="zAjouter" class="zone-ajouter">＋ Ajouter une zone</button>
        <div class="zone-actions zone-sauv">${zones.length ? `<button id="zSauver">Sauvegarder</button>` : ""}<button id="zRestaurer">Restaurer</button></div>
        ${supOuvert ? htmlSup() : `<button id="zSup" class="zone-sup">Vérifier les SUP${supRef ? ` <small>liste SIA du ${frSup(supRef.maj)}</small>` : ""}</button>`}`;
    if (supOuvert) brancherSup(p); else $("#zSup").addEventListener("click", () => { supOuvert = true; afficherZones(); });
    if ($("#zSauver")) $("#zSauver").addEventListener("click", sauvegarderZones);
    $("#zRestaurer").addEventListener("click", () => $("#zonesFichier").click());
    $("#zAjouter").addEventListener("click", () => { zoneEditee = "nouvelle"; afficherZones(); });
    p.querySelectorAll(".zone-ligne button").forEach((b) => b.addEventListener("click", () => {
      const id = b.closest(".zone-ligne").dataset.id, z = zones.find((x) => x.id === id);
      const act = b.dataset.act;
      if (act === "voir") { if (horsPeriode(z)) toast("Zone hors de sa période (SUP AIP) : elle n'est pas dessinée. Modifiez ses dates si besoin.", 4500); if (z.visible === false) { z.visible = true; sauverZones(); } afficherZones(); voirZone(z); const m = document.getElementById(mode === "ofm" ? "ofmMap" : "cZone"); if (m) m.scrollIntoView({ behavior: "smooth", block: "center" }); }
      if (act === "masquer") { z.visible = z.visible === false; sauverZones(); afficherZones(); rafraichir(); }
      if (act === "modifier") { zoneEditee = id; afficherZones(); rafraichir(); }
      if (act === "suppr" && confirm(`Supprimer la zone « ${z.nom || "Zone"} » ?`)) { zones = zones.filter((x) => x.id !== id); sauverZones(); afficherZones(); rafraichir(); }
    }));
  }
  /* 4.9.61 — sauvegarde de Mes zones dans un fichier, et restauration (rien n'est supprimé) */
  async function sauvegarderZones() {
    const d = new Date(), p2 = (v) => String(v).padStart(2, "0");
    const nom = `mes-zones-qcode-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.json`;
    const fichier = new File([JSON.stringify({ type: "qcode-mes-zones", format: 1, date: d.toISOString(), zones }, null, 2)], nom, { type: "application/json" });
    try {
      if (navigator.canShare && navigator.canShare({ files: [fichier] })) { await navigator.share({ files: [fichier] });   // 4.9.66 : sans titre, que l'iPhone peut envoyer à la place du fichier
        return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    const url = URL.createObjectURL(fichier), a = document.createElement("a");
    a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast(`Sauvegarde téléchargée : ${nom}`, 4500);
  }
  function restaurerZones(texte) {
    const lu = lireSauvegardeZones(texte, (t) => !geometrieZone(t).erreur);
    if (lu.erreur) { toast(lu.erreur, 5000); return; }
    const c = comparerZones(zones, lu.zones), nb = c.differentes.length, s = (n) => (n > 1 ? "s" : "");
    const remplacer = nb > 0 && confirm(`${nb} zone${s(nb)} de ce fichier existe${nb > 1 ? "nt" : ""} déjà ici avec un contenu différent (${c.differentes.slice(0, 4).map((z) => z.nom || "Zone").join(", ")}${nb > 4 ? "…" : ""}).\n\nOK : prendre la version du fichier.\nAnnuler : garder la vôtre.`);
    const avant = zones;
    const neuves = c.nouvelles.map((z, i) => Object.assign({}, z, { id: z.id && c.nouvelles.findIndex((x) => x.id === z.id) === i ? z.id : "z" + (Date.now() * 1000 + i) }));
    zones = zones.map((z) => (remplacer && c.differentes.find((x) => x.id === z.id)) || z).concat(neuves);
    try { localStorage.setItem("cZones", JSON.stringify(zones)); }
    catch (e) { zones = avant; toast("Restauration annulée : mémoire du téléphone pleine.", 5000); return; }
    afficherZones(); rafraichir();
    const m = [];
    if (neuves.length) m.push(`${neuves.length} ajoutée${s(neuves.length)}`);
    if (nb) m.push(remplacer ? `${nb} remplacée${s(nb)}` : `${nb} gardée${s(nb)} telle${s(nb)} quelle${s(nb)}`);
    if (c.identiques) m.push(`${c.identiques} déjà présente${s(c.identiques)}`);
    if (lu.refusees) m.push(`⚠ ${lu.refusees} illisible${s(lu.refusees)}, non reprise${s(lu.refusees)}`);
    toast("Mes zones : " + (m.join(" · ") || "aucune zone dans ce fichier"), 6000);
  }
  $("#zonesFichier").addEventListener("change", async () => {
    const inp = $("#zonesFichier"), f = inp.files && inp.files[0];
    if (!f) return;
    try {
      if (f.size > 5000000) toast("Fichier trop gros pour une sauvegarde de Mes zones.", 4500);
      else restaurerZones(await f.text());
    } catch (e) { toast("Fichier illisible : " + ((e && e.message) || e), 4500); }
    inp.value = "";
  });
  function remplirForm(v) {
    ["zNom", "zBas", "zHaut", "zNote", "zRef", "zDebut", "zFin", "zTexte", "zCouleur"].forEach((id) => { const e = document.getElementById(id); if (e) e.value = v[{ zNom: "nom", zBas: "bas", zHaut: "haut", zNote: "note", zRef: "ref", zDebut: "debut", zFin: "fin", zTexte: "texte", zCouleur: "couleur" }[id]] || ""; });
    const t = document.getElementById("zTexte"); if (t) t.dispatchEvent(new Event("input"));
    document.querySelectorAll("#zonesPanneau .pastille").forEach((x) => x.classList.toggle("on", x.dataset.couleur === v.couleur));
  }
  function voirZone(z) {
    const g = geometrieZone(z.texte);
    if (mode !== "ofm") { rafraichir(); return; }
    rafraichir();
    if (ofm && g.pts.length >= 2) ofm.fitBounds(g.pts.map((p) => [p.lat, p.lon]), { padding: [30, 30], maxZoom: 11 });
  }
  function ajouterPointZone(latlng) {
    const t = $("#zTexte");
    if (!t) return;
    t.value = (t.value.trim() ? t.value.trim() + "\n" : "") + fmtCoord(latlng.lat, latlng.lng);
    t.dispatchEvent(new Event("input"));
    rafraichir();
  }

  /* Créneau du vol affiché en haut des cartes (touchez-le pour le modifier dans Trier) */
  function texteCreneau() {
    const d = typeof dernierTri !== "undefined" && dernierTri ? dernierTri : null;
    if (!d || !d.t1) return { html: "🕐 Aucun vol réglé · <b>Briefing</b>", passe: false };
    const passe = d.t2 < Date.now();
    const alt = d.alt ? ` · ≤ ${Number(d.alt).toLocaleString("fr-FR")} ft` : "";
    const prod = d.entete && d.entete.production;
    const vieux = prod && Date.now() - prod > 12 * 3600000;
    const ligne2 = vieux ? `<br><small>⚠ Briefing SOFIA du ${fDate(prod)} : à refaire</small>` : "";
    return { html: `${passe ? "⚠ Créneau passé · " : "🕐 "}${fPlage(d.t1, d.t2)}${alt}${ligne2}`, passe: passe || vieux };
  }
  function majRTBA() {
    const el = document.getElementById("rtbaCarte");
    if (!el) return;
    const d = typeof dernierTri !== "undefined" && dernierTri ? dernierTri : null;
    let h = d && typeof htmlRTBA === "function" ? htmlRTBA(d.rtba) : "";
    if (!h && d && d.r && typeof htmlRTBAvide === "function") h = htmlRTBAvide(d.r, d.t1, d.t2, d.entete);
    if (!h) h = `<div class="rtba-ligne rtba-attente">🗺 <b>AZBA / RTBA</b> : collez votre briefing SOFIA dans <b>Briefing</b>, ou le NOTAM RTBA séparément (Couches), pour dessiner ici les branches actives pendant votre vol, sans capture d'écran.<div class="rtba-actions"><a href="https://www.sia.aviation-civile.gouv.fr/schedules" target="_blank" rel="noopener" class="rtba-btn">Ouvrir la carte AZBA officielle</a></div></div>`;
    el.innerHTML = h; el.hidden = !h;
    const sep = window.azbaSepare && window.azbaSepare.info();
    if (sep) el.insertAdjacentHTML("beforeend", `<div class="rtba-source">NOTAM RTBA collé séparément le ${fDate(sep.quand)} · <a href="#" id="azbaSepareEffacer">effacer</a></div>`);
    const bloc = document.querySelector("#tResultat .rtba-bloc");   // même verdict dans Briefing
    if (bloc && h) bloc.innerHTML = h;   // 4.9.44 : ne pas effacer la ligne « RTBA : aucune… / pas encore publiées »
  }
  function bandeauCreneau(parent) {
    majRTBA();
    if (!parent) return;
    let b = parent.querySelector(":scope > .carte-creneau");
    if (!b) {
      b = document.createElement("button");
      b.className = "carte-creneau";
      b.title = "Modifier le créneau dans Briefing";
      b.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); if (typeof ouvrirOnglet === "function") ouvrirOnglet("trier"); });
      ["mousedown", "touchstart", "dblclick", "pointerdown"].forEach((ev) => b.addEventListener(ev, (e) => e.stopPropagation()));
      parent.appendChild(b);
    }
    const t = texteCreneau();
    b.innerHTML = t.html;
    b.classList.toggle("passe", t.passe);
  }
  /* ---------- Dessin à l'écran (SVG) ---------- */
  function tailles() {
    const base = Math.max(nat.w, nat.h) / 100;
    return { trait: base * 0.3, etiq: base * 1.3, police: base * 1.5, croix: base * 1.1 };
  }
  function el(nom, attrs, parent) {
    const e = document.createElementNS(NS, nom);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function dessinerSVG() {
    const svg = $("#cSvg");
    svg.innerHTML = "";
    svg.setAttribute("viewBox", `0 0 ${nat.w} ${nat.h}`);
    const T = tailles();
    // Points de calage
    const croixCal = (x, y, coul) => {
      el("line", { x1: x - T.croix * 1.5, y1: y, x2: x + T.croix * 1.5, y2: y, stroke: coul, "stroke-width": T.trait }, svg);
      el("line", { x1: x, y1: y - T.croix * 1.5, x2: x, y2: y + T.croix * 1.5, stroke: coul, "stroke-width": T.trait }, svg);
      el("circle", { cx: x, cy: y, r: T.croix, fill: "none", stroke: coul, "stroke-width": T.trait }, svg);
    };
    (cal ? cal.pts : ptsCal).forEach((p) => croixCal(p.x, p.y, "#111"));
    if (tmp) croixCal(tmp.x, tmp.y, "#e53935");
    if (!cal) return;
    rtbaSVG(svg, T);
    zonesSVG(svg, T);
    routeSVG(svg, T);
    // NOTAM
    items.forEach((it) => { it.px = enPixels(it); });
    placerEtiquettes();
    (masquerNotam ? [] : items).forEach((it) => {
      const px = it.px;
      if (!px || !px.dedans) return;
      const g = el("g", { "data-num": it.num, style: "cursor:pointer" }, svg);
      const c = it.couleur;
      if (px.type === "cercle") {
        if (!masquerCercles) el("circle", { cx: px.p[0].x, cy: px.p[0].y, r: px.r, fill: "none", stroke: c, "stroke-width": T.trait * 0.7, "stroke-dasharray": `${T.trait * 3} ${T.trait * 2.5}`, opacity: 0.85 }, g);
        el("circle", { cx: px.p[0].x, cy: px.p[0].y, r: T.trait * 1.3, fill: c }, g);
      }
      if (px.type === "poly") el("polygon", { points: px.p.map((q) => `${q.x},${q.y}`).join(" "), fill: c, "fill-opacity": 0.15, stroke: c, "stroke-width": T.trait }, g);
      if (px.type === "point") px.p.forEach((q) => el("circle", { cx: q.x, cy: q.y, r: T.croix * 0.6, fill: c, stroke: "#fff", "stroke-width": T.trait * 0.6 }, g));
      if (px.type === "croix") px.p.forEach((q) => {
        // symbole d'obstacle des cartes aéro : petit « Λ » avec un point à la base (= position exacte)
        const k = T.croix * 0.75, d = `M ${q.x - k * 0.6} ${q.y} L ${q.x} ${q.y - k * 1.7} L ${q.x + k * 0.6} ${q.y}`;
        el("path", { d, fill: "none", stroke: "#fff", "stroke-width": T.trait * 2.2, "stroke-linejoin": "round", "stroke-linecap": "round" }, g);
        el("path", { d, fill: "none", stroke: c, "stroke-width": T.trait * 1.1, "stroke-linejoin": "round", "stroke-linecap": "round" }, g);
        el("circle", { cx: q.x, cy: q.y, r: T.trait * 1.2, fill: c, stroke: "#fff", "stroke-width": T.trait * 0.5 }, g);
      });
      // étiquette numérotée (position écartée des autres), avec trait de rappel si éloignée
      const ex = it.etiq.x, ey = it.etiq.y;
      if (it.etiq.trait) el("line", { x1: px.ancre.x, y1: px.ancre.y, x2: ex, y2: ey, stroke: c, "stroke-width": T.trait * 0.6 }, g);
      el("circle", { cx: ex, cy: ey, r: T.etiq, fill: c, stroke: "#fff", "stroke-width": T.trait * 0.7 }, g);
      const t = el("text", { x: ex, y: ey + T.police * 0.35, "text-anchor": "middle", "font-size": T.police, "font-weight": "700", "font-family": "Helvetica, Arial, sans-serif", fill: "#fff" }, g);
      t.textContent = it.num;
    });
  }

  /* ---------- Liste sous la carte ---------- */
  function quand(n) {
    if (n.alerteSup) return "SUP AIP : horaires à lire";
    if (n.avis) return /EST/.test(n.avis) ? "fin estimée dépassée" : "horaires à vérifier";
    if (n.pendantVol === null) return "dates à vérifier";
    if (!n.pendantVol || !n.pendantVol.length) return "";
    const t1 = typeof trier !== "undefined" ? trier.t1 : 0, t2 = typeof trier !== "undefined" ? trier.t2 : 0;
    const [a, b] = [n.pendantVol[0][0], n.pendantVol[n.pendantVol.length - 1][1]];
    if (n.pendantVol.length === 1 && a <= t1 && b >= t2) return "tout le vol";
    return n.pendantVol.map(([x, y]) => `${fHeure(x)}→${fHeure(y)}`).join(", ");
  }
  function titre(n) {
    const q = n.q && !n.q.erreur ? n.q : null;
    if (!q) return "NOTAM";
    return q.sujetTxt + (q.etatTxt ? " — " + q.etatTxt.charAt(0).toLowerCase() + q.etatTxt.slice(1) : "");
  }
  function afficherListe() {
    const z = $("#cListe");
    if (!items.length) { z.innerHTML = ""; return; }
    z.innerHTML = items.map((it) => {
      const q = it.n.q && !it.n.q.erreur ? it.n.q : null;
      let st = it.statut;
      if (!st && cal && it.px && !it.px.dedans) st = "hors de la capture";
      return `<div class="c-item" data-num="${it.num}">
        <span class="c-num" style="background:${it.couleur}">${it.num}</span>
        <div><b>${esc(q ? q.code : "")}</b> ${esc(titre(it.n))}
          <small>${esc(it.n.id || "")}${quand(it.n) ? " · " + esc(quand(it.n)) : ""}${st ? " · ⚠ " + esc(st) : ""}</small></div>
      </div>`;
    }).join("");
  }

  /* ---------- Étapes de calage ---------- */
  function options(de, a, pas, choisi, fmt) {
    let h = "";
    for (let v = de; v <= a; v += pas) h += `<option value="${v}"${v === choisi ? " selected" : ""}>${fmt(v)}</option>`;
    return h;
  }
  function afficherEtape() {
    const z = $("#cEtape");
    if (!image) {
      z.innerHTML = slot === "azba"
        ? `<p class="aide">1. Sur le site <b>🗺 AZBA</b>, réglez la période (📅) sur <b>votre vol</b>, cadrez la région, et faites une <b>capture d'écran</b>.<br>2. Touchez <b>« Image »</b> et choisissez-la.<br>3. Calez-la sur <b>deux lieux connus éloignés</b> (ex. le point de Nancy puis celui de Besançon) : touchez le point de la ville, puis tapez son nom.</p>`
        : `<p class="aide">1. Dans CartaBossy, faites une <b>capture d'écran</b> de la zone du vol (nord en haut).<br>2. Touchez <b>« Image »</b> et choisissez-la.<br>3. Calez-la sur deux croisements du quadrillage (ou deux lieux connus).</p>`;
      z.innerHTML += `<p class="note">💻 Sur ordinateur : faites <b>Windows + Maj + S</b>, sélectionnez la zone de la carte, puis revenez ici et faites <b>Ctrl + V</b> — la capture se colle directement, sans passer par un dossier.</p>`;
      return;
    }
    if (!etape) {
      z.innerHTML = cal ? `<p class="note">Carte calée. Touchez un repère ou une ligne de la liste pour le détail.</p>` : "";
      return;
    }
    const def = etape === 1 ? { lat: 49, lon: 6 } : { lat: 48, lon: 7 };
    z.innerHTML = `<div class="etape">
      <div class="etape-msg"><b>Calage ${etape}/2</b> — Touchez précisément ${slot === "azba" ? "le <b>point d'une ville</b> (ou d'un terrain)" : "un <b>croisement du quadrillage</b> (ou une ville / un terrain)"}${etape === 2 ? ", <b>loin et en diagonale</b> du premier" : ""}. Zoomez avec deux doigts si besoin ; touchez à nouveau pour corriger.</div>
      <div class="etape-form"${tmp ? "" : " hidden"}>
        <label>Lieu <input id="cLieu" list="cLieux" autocomplete="off" spellcheck="false" placeholder="Nancy, Besançon, LFSN…"></label>
        <datalist id="cLieux">${Object.keys(LIEUX).sort((a, b) => a.localeCompare(b, "fr")).map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
        <div class="ou"${slot === "azba" ? " hidden" : ""}>— ou coordonnées du croisement —</div>
        <div${slot === "azba" ? " hidden" : ""}>
        <label>Latitude <select id="cLatD">${options(41, 52, 1, def.lat, (v) => v + "°")}</select>
          <select id="cLatM">${options(0, 50, 10, 0, (v) => String(v).padStart(2, "0") + "'")}</select> N</label>
        <label>Longitude <select id="cLonD">${options(0, 10, 1, def.lon, (v) => v + "°")}</select>
          <select id="cLonM">${options(0, 50, 10, 0, (v) => String(v).padStart(2, "0") + "'")}</select>
          <select id="cLonS"><option value="1">E</option><option value="-1">W</option></select></label>
        </div>
        <button id="cValider">Valider ce point</button>
      </div>
    </div>`;
    const v = $("#cValider");
    if (v) v.addEventListener("click", validerPoint);
  }
  function validerPoint() {
    if (!tmp) return;
    let lat, lon;
    const saisie = $("#cLieu") ? $("#cLieu").value : "";
    if (saisie.trim()) {
      const l = trouverLieu(saisie);
      if (!l) { toast(`Lieu « ${saisie} » inconnu : choisissez une ville de la liste ou un code OACI.`, 4000); return; }
      lat = l.lat; lon = l.lon;
    } else if (slot === "azba") { toast("Tapez le nom de la ville touchée (ou un code OACI).", 3000); return; }
    else {
      lat = +$("#cLatD").value + +$("#cLatM").value / 60;
      lon = (+$("#cLonD").value + +$("#cLonM").value / 60) * +$("#cLonS").value;
    }
    ptsCal.push({ x: tmp.x, y: tmp.y, lat, lon });
    tmp = null;
    if (etape === 1) { etape = 2; }
    else {
      const c = calculerCal(ptsCal[0], ptsCal[1]);
      if (c.erreur) { toast(c.erreur, 5000); ptsCal = [ptsCal[0]]; etape = 2; }
      else { cal = c; etape = 0; ptsCal = []; sauverCal(); toast("Carte calée ✓", 2500); }
    }
    rafraichir();
  }
  function demarrerCalage() { cal = null; etape = 1; ptsCal = []; tmp = null; try { localStorage.removeItem(cleCal()); } catch (e) {} rafraichir(); }

  /* ---------- Rafraîchissement général ---------- */
  function rafraichir() {
    construire();
    if (!zoneEditee) afficherZones();
    if (mode === "ofm") {
      if (!document.getElementById("tab-carte").classList.contains("actif")) return; // carte dessinée à l'ouverture de l'onglet
      dessinerOFM(); afficherListe(); infoOFM(); if (ofm) bandeauCreneau(ofm.getContainer()); return;
    }
    const zone = $("#cZone");
    zone.hidden = !image;
    if (image) dessinerSVG();
    if (image && cal) bandeauCreneau(zone); else { const b0 = zone.querySelector(".carte-creneau"); if (b0) b0.remove(); }
    afficherEtape();
    afficherListe();
    const info = $("#cInfo");
    if (!items.length) info.innerHTML = `<p class="note">Aucun NOTAM coché pour l'instant : collez d'abord votre briefing dans l'onglet <b>Briefing</b>.</p>`;
    else { const n = cal ? items.filter((i) => i.px && i.px.dedans).length : 0; info.innerHTML = ligneNotam(`${items.length} cochés${cal ? " · " + n + " sur cette capture" : ""}${cal && routeCapture() ? " · route en noir" : ""}`, cal ? `${n}/${items.length}` : `${items.length}`, false); }
    $("#cRecaler").hidden = !image;
    $("#cPartager").hidden = !(image && cal);
    $("#cCercles").hidden = !(image && cal);
    $("#cCercles").classList.toggle("off", masquerCercles);
  }
  window.majCarte = rafraichir;

  /* ---------- RTBA : la route coupe-t-elle une branche active ? (tracés FFVP, la carte AZBA fait foi) ---------- */
  function polysZone(nom) { return typeof ZONES_R !== "undefined" && ZONES_R[nom] ? ZONES_R[nom].p : null; }
  function segInter(a, b, c, d) {
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  }
  function dansPoly(q, R) {
    let in_ = false;
    for (let i = 0, j = R.length - 1; i < R.length; j = i++) {
      if ((R[i][1] > q[1]) !== (R[j][1] > q[1]) && q[0] < ((R[j][0] - R[i][0]) * (q[1] - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]) in_ = !in_;
    }
    return in_;
  }
  window.rtbaVerdict = function (noms) {
    let rp;
    try { rp = routePoints(); } catch (e) { return null; }
    const pts = rp && rp.pts;
    if (!pts || !pts.length) return null;
    const P = projNm(pts[0].lat);
    const Q = pts.map((p) => P.xy(p.lat, p.lon));
    const surPlace = pts.every((p) => distCap(pts[0], p).nm < 0.5);
    const circuit = !surPlace && pts.length > 2 && distCap(pts[0], pts[pts.length - 1]).nm < 0.5;
    const local = surPlace || circuit;
    const res = {};
    noms.forEach((nom) => {
      const polys = polysZone(nom);
      if (!polys) { res[nom] = { connu: false }; return; }
      let coupe = false, dist = Infinity;
      polys.forEach((poly) => {
        const R = poly.map(([la, lo]) => P.xy(la, lo));
        if (local) {
          const c = Q[0];
          if (dansPoly(c, R)) { coupe = true; dist = 0; }
          for (let i = 0; i < R.length - 1; i++) dist = Math.min(dist, Math.max(0, distSeg(c, R[i], R[i + 1]) - rayonLocal));
          if (dist === 0) coupe = true;
          return;
        }
        if (Q.some((q) => dansPoly(q, R))) { coupe = true; dist = 0; }
        for (let i = 0; i < Q.length - 1; i++) for (let j = 0; j < R.length - 1; j++) {
          if (segInter(Q[i], Q[i + 1], R[j], R[j + 1])) { coupe = true; dist = 0; }
          dist = Math.min(dist, distSeg(R[j], Q[i], Q[i + 1]), distSeg(Q[i], R[j], R[j + 1]), distSeg(Q[i + 1], R[j], R[j + 1]));
        }
        if (Q.length === 1) for (let j = 0; j < R.length - 1; j++) dist = Math.min(dist, distSeg(Q[0], R[j], R[j + 1]));
      });
      res[nom] = { connu: true, coupe, dist, local };
    });
    return res;
  };
  /* Couche AZBA/RTBA (4.9.46) : branches actives pendant le vol, d'après le NOTAM SOFIA collé.
     Rouge foncé = plancher au sol (SFC), rose = plancher au-dessus du sol, comme la légende du SIA.
     Tracés FFVP simplifiés : la carte AZBA officielle fait foi. */
  /* Les 65 branches du réseau RTBA (tableau SIA du 20/04/2023). Tracés FFVP embarqués
     pour 63 d'entre elles ; R145B et R191B n'ont pas de tracé dans zonesr.js. */
  const RESEAU_RTBA = "R45A R45B R45C R45N2 R45N3 R45N4 R45N5.1 R45N5.2 R45NS R45S1 R45S2 R45S3 R45S4 R45S5 R45S6.1 R45S6.2 R45S7 R46A R46B R46C R46D R46E1 R46E2 R46F1 R46F2 R46F3 R46G R46N1 R46N2 R56 R57 R69 R139A R139B R142A R142B R143 R144A R144B R145A R145B R147 R149A R149B R149D R149E R152 R165A R165B R166A1 R166A2 R166B R166C R191A R191B R191C R193A R193B R589A R589B R590A R590B R591 R592 R593".split(" ");
  const rtbaActives = () => {
    const d = typeof dernierTri !== "undefined" && dernierTri ? dernierTri : null;
    if (d && d.rtba) return Object.entries(d.rtba);
    if (window.azbaSepare) return Object.entries(window.azbaSepare.creneaux(Date.now(), Date.now() + 24 * 3600000).zones);
    return [];
  };
  /* Branches actives qui comptent pour ce vol : celles qui coupent la route ou passent
     à moins de 3 NM. Les autres restent en pâle orangé, pour ne pas surcharger la carte. */
  const rtbaConcerneRoute = (actives) => {
    if (!azbaRouteSeule || !actives.length) return null;
    const v = typeof window.rtbaVerdict === "function" ? window.rtbaVerdict(actives.map(([n]) => n)) : null;
    if (!v) return null;
    return new Set(actives.map(([n]) => n).filter((n) => !v[n].connu || v[n].coupe || v[n].dist < 3));
  };
  const nbAzba = () => rtbaActives().length;
  // 4.9.51 — mêmes couleurs que la carte AZBA du SIA : plancher au sol = rouge foncé, plancher > 0 = rose
  const auSol = (z) => /^(SFC|0\b)/i.test((z && z.bas) || "");
  const couleurRTBA = (z) => (auSol(z) ? "#b3261e" : "#e57373");
  const horairesRTBA = (plages) => plages.map(([a, b]) => `${fHeure(a)}→${fHeure(b)} Paris (${fUTC(a)}→${fUTC(b)} UTC)`).join(", ");
  function dessinerRTBA() {
    if (masquerAzba || !ofmCouche) return;
    const actives = rtbaActives(), parNom = new Map(actives), concerne = rtbaConcerneRoute(actives);
    const etiquettes = [];   // 4.9.52 : noms regroupés quand des branches se superposent (« R45NS · R45S1 »)
    RESEAU_RTBA.forEach((nom) => {
      const polys = polysZone(nom); if (!polys) return;
      const z = ZONES_R[nom], plages = parNom.get(nom);
      if (!plages && !azbaReseau) return;                       // réseau inactif : seulement si demandé (Couches)
      const pres = plages && (!concerne || concerne.has(nom));  // coupe la route ou à moins de 3 NM
      polys.forEach((poly) => {
        if (!plages) {
          L.polygon(poly, { color: "#90a4ae", weight: 1, fillColor: "#90a4ae", fillOpacity: 0.05, dashArray: "3 5", interactive: !editionRoute && !dessinZone })
            .bindPopup(`<b>RTBA ${esc(nom)}</b><br>Pas d'activation pendant votre vol.<br>${esc(z.bas)} → ${esc(z.haut)}`, { maxWidth: 260 })
            .addTo(ofmCouche);
          return;
        }
        const c = couleurRTBA(z);
        const pol = L.polygon(poly, { color: c, weight: pres ? 2.5 : 1.2, fillColor: c, fillOpacity: pres ? (auSol(z) ? 0.45 : 0.35) : 0.18, interactive: !editionRoute && !dessinZone })
          .bindPopup(`<b>RTBA ${esc(nom)}</b> active<br>${horairesRTBA(plages)}<br>${esc(z.bas)} → ${esc(z.haut)}${pres ? "" : "<br>Ne coupe pas votre route."}<br><small class="ofm-approx">Tracé simplifié : la carte AZBA du SIA fait foi.</small>`, { maxWidth: 280 })
          .addTo(ofmCouche);
        if (pres) {
          const ll = pol.getBounds().getCenter();
          const g = etiquettes.find((e) => e.ll.distanceTo(ll) < 15000);
          if (g) { if (!g.noms.includes(nom)) g.noms.push(nom); if (auSol(z)) g.c = c; }
          else etiquettes.push({ ll, noms: [nom], c });
        }
      });
    });
    etiquettes.forEach((e) => L.marker(e.ll, { icon: L.divIcon({ className: "", html: `<span class="zone-nom" style="color:${e.c}">${e.noms.map(esc).join(" · ")}</span>`, iconSize: null, iconAnchor: [0, 0] }), interactive: false }).addTo(ofmCouche));
  }
  function rtbaPx() {
    if (!cal || masquerAzba) return [];
    const res = [], actives = rtbaActives(), parNom = new Map(actives), concerne = rtbaConcerneRoute(actives);
    RESEAU_RTBA.forEach((nom) => {
      const polys = polysZone(nom); if (!polys) return;
      const plages = parNom.get(nom), loin = plages && concerne && !concerne.has(nom);
      if (!plages && !azbaReseau) return;
      const etat = !plages ? "pale" : loin ? "loin" : "active";
      const c = etat === "pale" ? "#90a4ae" : couleurRTBA(ZONES_R[nom]);
      polys.forEach((poly) => res.push({ nom, pale: etat !== "active", c, p: poly.map(([la, lo]) => proj(la, lo)) }));
    });
    return res;
  }
  function rtbaSVG(svg, T) {
    rtbaPx().forEach(({ nom, pale, c, p }) => {
      el("polygon", { points: p.map((q) => `${q.x},${q.y}`).join(" "), fill: c, "fill-opacity": pale ? 0.06 : 0.18, stroke: c, "stroke-width": T.trait * (pale ? 0.7 : 1.1), "stroke-dasharray": `${T.trait * 2} ${T.trait * 1.6}`, "pointer-events": "none" }, svg);
      if (pale) return;
      const cx = p.reduce((s, q) => s + q.x, 0) / p.length, cy = p.reduce((s, q) => s + q.y, 0) / p.length;
      const t = el("text", { x: cx, y: cy, "text-anchor": "middle", "font-size": T.police * 0.85, "font-weight": "700", "font-family": "Helvetica, Arial, sans-serif", fill: c, stroke: "#fff", "stroke-width": T.trait * 0.8, "paint-order": "stroke", "pointer-events": "none" }, svg);
      t.textContent = nom;
    });
  }
  function rtbaCanvas(ctx, T) {
    rtbaPx().forEach(({ nom, pale, c, p }) => {
      ctx.save();
      ctx.beginPath(); p.forEach((q, k) => (k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
      ctx.globalAlpha = pale ? 0.06 : 0.18; ctx.fillStyle = c; ctx.fill(); ctx.globalAlpha = 1;
      ctx.setLineDash([T.trait * 2, T.trait * 1.6]); ctx.lineWidth = T.trait * (pale ? 0.7 : 1.1); ctx.strokeStyle = c; ctx.stroke(); ctx.setLineDash([]);
      if (pale) { ctx.restore(); return; }
      const cx = p.reduce((s, q) => s + q.x, 0) / p.length, cy = p.reduce((s, q) => s + q.y, 0) / p.length;
      ctx.font = `bold ${T.police * 0.85}px Helvetica, Arial, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = T.trait * 0.8; ctx.strokeStyle = "#fff"; ctx.strokeText(nom, cx, cy); ctx.fillStyle = c; ctx.fillText(nom, cx, cy);
      ctx.restore();
    });
  }

  function chargerBlob(blob, nouveau) {
    const url = URL.createObjectURL(blob);
    const im = new Image();
    im.onload = () => {
      image = im;
      nat = { w: im.naturalWidth, h: im.naturalHeight };
      const zImg = $("#cImg");
      zImg.src = url;
      if (nouveau) { demarrerCalage(); }
      else {
        const c = lireCal();
        if (c && c.pts && c.pts.length === 2) { cal = c; etape = 0; } else { etape = 1; }
        rafraichir();
      }
    };
    im.src = url;
  }

  /* ---------- Événements ---------- */
  $("#cImage").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    sauverImage(f);
    chargerBlob(f, true);
    e.target.value = "";
  });
  $("#cRecaler").addEventListener("click", demarrerCalage);
  /* Sur ordinateur : coller directement une capture (Win+Maj+S puis Ctrl+V) */
  document.addEventListener("paste", (e) => {
    if (!document.getElementById("tab-carte").classList.contains("actif") || mode !== "capture") return;
    const items = (e.clipboardData && e.clipboardData.items) || [];
    for (const it of items) {
      if (it.type && it.type.startsWith("image/")) {
        const f = it.getAsFile();
        if (!f) continue;
        e.preventDefault();
        sauverImage(f); chargerBlob(f, true);
        toast("Capture collée ✓ — calez-la maintenant", 2500);
        return;
      }
    }
  });
  $("#cCercles").addEventListener("click", () => {
    masquerCercles = !masquerCercles;
    try { localStorage.setItem("cSansCercles", masquerCercles ? "1" : "0"); } catch (e) {}
    if (typeof majBoutons === "function") majBoutons();
    rafraichir();
    toast(masquerCercles ? "Cercles indicatifs masqués" : "Cercles indicatifs affichés", 2000);
  });
  function choisirSlot(sl) {
    slot = sl;
    try { localStorage.setItem("cSlot", sl); } catch (e) {}
    $("#slotBossy").classList.toggle("actif", sl === "bossy");
    $("#slotAzba").classList.toggle("actif", sl === "azba");
    image = null; cal = null; etape = 0; tmp = null; ptsCal = []; nat = { w: 0, h: 0 };
    $("#cImg").removeAttribute("src"); $("#cSvg").innerHTML = "";
    lireImage().then((b) => { if (b) chargerBlob(b, false); else rafraichir(); });
  }
  $("#slotBossy").addEventListener("click", () => choisirSlot("bossy"));
  $("#slotAzba").addEventListener("click", () => choisirSlot("azba"));
  $("#slotBossy").classList.toggle("actif", slot === "bossy");
  $("#slotAzba").classList.toggle("actif", slot === "azba");

  $("#cSvg").addEventListener("click", (e) => {
    const svg = $("#cSvg");
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) * nat.w) / r.width;
    const y = ((e.clientY - r.top) * nat.h) / r.height;
    if (etape) { tmp = { x, y }; dessinerSVG(); afficherEtape(); return; }
    const g = e.target.closest && e.target.closest("[data-num]");
    if (g) montrer(+g.getAttribute("data-num"));
  });
  $("#cListe").addEventListener("click", (e) => {
    const l = e.target.closest(".c-item");
    if (l) montrer(+l.dataset.num);
  });
  function montrer(num) {
    const it = items.find((i) => i.num === num);
    if (!it) return;
    if (mode === "ofm") {
      const m = marqueursOFM[num];
      if (m && ofm) { ofm.setView(m.getLatLng(), Math.max(ofm.getZoom(), 9)); m.openPopup(); window.scrollTo(0, $("#ofmMap").getBoundingClientRect().top + window.scrollY - 70); }
      else toast("Ce NOTAM n'a pas de position utilisable", 3000);
      document.querySelectorAll(".c-item").forEach((x) => x.classList.toggle("actif", +x.dataset.num === num));
      return;
    }
    const q = it.n.q && !it.n.q.erreur ? it.n.q : null;
    toast(`${num}. ${q ? q.code + " " : ""}${titre(it.n)}${quand(it.n) ? " · " + quand(it.n) : ""}`, 4000);
    document.querySelectorAll(".c-item").forEach((x) => x.classList.toggle("actif", +x.dataset.num === num));
  }

  /* ---------- Export image (capture + repères + légende) ---------- */
  $("#cPartager").addEventListener("click", async () => {
    if (!image || !cal) return;
    const T = tailles();
    const police = Math.max(16, Math.round(nat.w / 38));
    const ligneH = police * 1.45;
    const lignes = items.map((it) => {
      const q = it.n.q && !it.n.q.erreur ? it.n.q : null;
      let st = it.statut || (it.px && !it.px.dedans ? "hors capture" : "");
      return { it, txt: `${it.num}. ${q ? q.code + " " : ""}${titre(it.n)}${quand(it.n) ? " — " + quand(it.n) : ""}${st ? " (" + st + ")" : ""}  ${it.n.id || ""}` };
    });
    const cv = document.createElement("canvas");
    const ctx = cv.getContext("2d");
    ctx.font = `${police}px Helvetica, Arial, sans-serif`;
    // découpe des lignes trop longues
    const largeurTexte = nat.w - police * 3;
    const blocs = [];
    lignes.forEach((l) => {
      const mots = l.txt.split(" ");
      let cur = "";
      const sous = [];
      mots.forEach((m) => { const essai = cur ? cur + " " + m : m; if (ctx.measureText(essai).width > largeurTexte && cur) { sous.push(cur); cur = m; } else cur = essai; });
      if (cur) sous.push(cur);
      blocs.push({ it: l.it, sous });
    });
    const nbLignes = blocs.reduce((s, b) => s + b.sous.length, 0);
    const entete = typeof dernierTri !== "undefined" && dernierTri ? `NOTAM retenus — vol du ${fJour(dernierTri.t1)} ${fHeure(dernierTri.t1)}→${fHeure(dernierTri.t2)} (heure de Paris)` : "NOTAM retenus";
    const hLeg = Math.round(police * 1.2 + ligneH * (nbLignes + 3.2));
    cv.width = nat.w; cv.height = nat.h + hLeg;
    ctx.drawImage(image, 0, 0);
    rtbaCanvas(ctx, T);
    zonesCanvas(ctx, T);
    const txtRoute = routeCanvas(ctx, T);
    // repères
    (masquerNotam ? [] : items).forEach((it) => {
      const px = it.px;
      if (!px || !px.dedans) return;
      ctx.strokeStyle = it.couleur; ctx.fillStyle = it.couleur; ctx.lineWidth = T.trait;
      if (px.type === "cercle") {
        if (!masquerCercles) {
          ctx.save(); ctx.lineWidth = T.trait * 0.7; ctx.setLineDash([T.trait * 3, T.trait * 2.5]); ctx.globalAlpha = 0.85;
          ctx.beginPath(); ctx.arc(px.p[0].x, px.p[0].y, px.r, 0, 2 * Math.PI); ctx.stroke(); ctx.restore();
        }
        ctx.beginPath(); ctx.arc(px.p[0].x, px.p[0].y, T.trait * 1.3, 0, 2 * Math.PI); ctx.fill();
      }
      if (px.type === "poly") { ctx.beginPath(); px.p.forEach((q, k) => (k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); ctx.globalAlpha = 0.15; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke(); }
      if (px.type === "point") px.p.forEach((q) => { ctx.beginPath(); ctx.arc(q.x, q.y, T.croix * 0.6, 0, 2 * Math.PI); ctx.fill(); });
      if (px.type === "croix") px.p.forEach((q) => {
        const k = T.croix * 0.75;
        ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(q.x - k * 0.6, q.y); ctx.lineTo(q.x, q.y - k * 1.7); ctx.lineTo(q.x + k * 0.6, q.y);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = T.trait * 2.2; ctx.stroke();
        ctx.strokeStyle = it.couleur; ctx.lineWidth = T.trait * 1.1; ctx.stroke();
        ctx.beginPath(); ctx.arc(q.x, q.y, T.trait * 1.2, 0, 2 * Math.PI); ctx.fillStyle = it.couleur; ctx.fill();
        ctx.restore();
      });
      const ex = it.etiq.x, ey = it.etiq.y;
      if (it.etiq.trait) { ctx.lineWidth = T.trait * 0.6; ctx.beginPath(); ctx.moveTo(px.ancre.x, px.ancre.y); ctx.lineTo(ex, ey); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(ex, ey, T.etiq, 0, 2 * Math.PI); ctx.fillStyle = it.couleur; ctx.fill();
      ctx.lineWidth = T.trait * 0.7; ctx.strokeStyle = "#fff"; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = `bold ${T.police}px Helvetica, Arial, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(it.num), ex, ey + 1);
    });
    // légende
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fff"; ctx.fillRect(0, nat.h, nat.w, hLeg);
    let y = nat.h + police * 1.6;
    ctx.fillStyle = "#111"; ctx.font = `bold ${police}px Helvetica, Arial, sans-serif`; ctx.fillText(entete, police, y); y += ligneH * 1.2;
    if (txtRoute) { ctx.fillStyle = ROSE; ctx.fillText(txtRoute, police, y); y += ligneH * 1.2; ctx.fillStyle = "#111"; }
    ctx.font = `${police}px Helvetica, Arial, sans-serif`;
    blocs.forEach((b) => {
      ctx.fillStyle = b.it.couleur; ctx.beginPath(); ctx.arc(police * 1.0, y - police * 0.35, police * 0.4, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = "#111";
      b.sous.forEach((s) => { ctx.fillText(s, police * 2, y); y += ligneH; });
    });
    ctx.fillStyle = "#777"; ctx.font = `${Math.round(police * 0.75)}px Helvetica, Arial, sans-serif`;
    ctx.fillText("Positions indicatives (±1-2 NM) — aide au briefing, ne remplace pas la carte et le briefing officiels", police, nat.h + hLeg - police * 0.5);

    const blob = await new Promise((ok) => cv.toBlob(ok, "image/jpeg", 0.9));
    const nom = `Carte_NOTAM_${new Date().toISOString().slice(0, 10)}.jpg`;
    const fichier = new File([blob], nom, { type: "image/jpeg" });
    try {
      if (navigator.canShare && navigator.canShare({ files: [fichier] })) await navigator.share({ files: [fichier] });
      else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      }
    } catch (err) { if (err && err.name !== "AbortError") toast("Partage impossible", 3000); }
  });

  /* ---------- Carte en ligne open flightmaps (Leaflet) ---------- */
  let mode = "ofm";
  try { mode = localStorage.getItem("cMode") || "ofm"; } catch (e) {}
  let ofm = null, ofmCouche = null, dejaCadre = false;
  let masquerCercles = false;
  try { masquerCercles = localStorage.getItem("cSansCercles") === "1"; } catch (e) {}
  const marqueursOFM = {};

  function initOFM() {
    if (ofm || typeof L === "undefined") return;
    ofm = L.map("ofmMap", { zoomControl: true, attributionControl: true, minZoom: 5, maxZoom: 14 });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 14, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(ofm);
    const coucheOFM = L.tileLayer("https://nwy-tiles-api.prod.newaydata.com/tiles/{z}/{x}/{y}.png?path=latest/aero/latest", {
      minZoom: 6, maxZoom: 14, minNativeZoom: 7, maxNativeZoom: 12,
      attribution: '© <a href="https://www.openflightmaps.org" target="_blank" rel="noopener">open flightmaps</a> (OFMA General Users\' License)'
    }).addTo(ofm);
    // 4.9.71 — crédits des cartes sortis de l'image, tout en bas (ils restent obligatoires)
    ofm.attributionControl.setPrefix(false);
    document.getElementById("ofmCredits").appendChild(ofm.attributionControl.getContainer());
    FondBossy.brancher(ofm);
    Fond250.brancher(ofm);
    let fond = "ofm";
    try { const f0 = localStorage.getItem("cFond"); if (f0 === "bossy" || f0 === "c250") fond = f0; } catch (e) {}
    async function appliquerFond() {
      if (fond === "bossy" && !(await FondBossy.present())) fond = "ofm";
      if (fond === "c250" && !(await Fond250.present())) fond = "ofm";
      FondBossy.activer(fond === "bossy");
      Fond250.activer(fond === "c250");
      // 250k : OFM reste dessous, visible hors de la feuille
      if (fond === "bossy") ofm.removeLayer(coucheOFM); else if (!ofm.hasLayer(coucheOFM)) coucheOFM.addTo(ofm);
      try { localStorage.setItem("cFond", fond); } catch (e) {}
      $("#fondOfm").classList.toggle("actif", fond === "ofm");
      $("#fondBossy").classList.toggle("actif", fond === "bossy");
      $("#fond250").classList.toggle("actif", fond === "c250");
      if (typeof majNiveaux === "function") majNiveaux();
    }
    importer250 = async (f) => {
      if (!f) return;
      const pdf = /\.pdf$/i.test(f.name) || f.type === "application/pdf";
      if (!pdf && !/\.kmz$/i.test(f.name)) { toast("Choisissez le PDF du SIA « Carte Strasbourg Alsace Lorraine » (ou un fichier .kmz de la carte 250k)", 5000); return; }
      try {
        const progres = (p, t) => toast(`Carte 250k : ${t || "enregistrement"}${p != null ? " " + Math.round(p * 100) + " %" : "…"}`, 600000);
        let idx;
        if (pdf) {
          progres(null, "préparation (1 à 3 min, gardez l'appli ouverte)");
          const tuiles = await Conv250.convertir(f, progres);
          idx = await Fond250.enregistrer(tuiles, f.name, progres);
        } else idx = await Fond250.importer(f, progres, null);
        if (!idx.px || idx.px !== 512) { await Fond250.supprimer(); throw new Error("ce n'est pas le fichier de la carte 250k préparé pour l'appli"); }
        toast(`Carte 250k enregistrée sur cet appareil. Le fichier ${pdf ? "PDF" : ".kmz"} n’est plus nécessaire ici.`, 6000);
        dispo250 = true; fond = "c250"; appliquerFond();
        if (ofm.getZoom() < 8) ofm.setView([48.4, 7.0], 9);
      } catch (e) { toast("Carte 250k non chargée : " + (e && e.message || e), 6000); }
      majBouton250();
    };
    let dispo250 = false;
    Fond250.present().then((ok) => { dispo250 = ok; majBouton250(); });
    $("#fond250").addEventListener("click", () => {
      if (!dispo250) { $("#c250Fichier").click(); toast("Choisissez le PDF du SIA « Carte Strasbourg Alsace Lorraine » (une seule fois)", 4000); return; }
      fond = "c250"; appliquerFond();
    });
    importerKmz = async (f) => {
      if (!f) return;
      if (!/\.kmz$/i.test(f.name)) { toast("Choisissez le fichier .kmz de la CartaBossy", 4000); return; }
      try {
        const nordEst = confirm("Pour gagner de la place, garder le détail seulement pour le Nord-Est (Reims – Dijon – Besançon – Strasbourg – Luxembourg), environ 45 Mo ?\n\nOK = Nord-Est seulement\nAnnuler = France entière (environ 160 Mo)");
        const zone = nordEst ? { n: 50.2, s: 46.3, e: 8.6, w: 3.8 } : null;
        let derniere = "début", vu = Date.now();
        const garde = setInterval(() => { if (Date.now() - vu > 25000) toast(`Lecture bloquée à l'étape « ${derniere} ». Fermez l'appli, rouvrez-la et réessayez ; si ça recommence, faites-moi une capture.`, 60000); }, 5000);
        const progres = (p, t) => { vu = Date.now(); if (t) derniere = t; toast(`Carte Bossy : ${derniere}${p != null ? " " + Math.round(p * 100) + " %" : "…"}`, 60000); };
        progres(null, "ouverture du fichier");
        let idx;
        try { idx = await FondBossy.importer(f, progres, zone); } finally { clearInterval(garde); }
        toast(`Carte Bossy enregistrée sur cet appareil${zone ? " (détail Nord-Est)" : ""}. Le fichier .kmz n’est plus nécessaire ici.`, 6000);
        bossyDispo = true; fond = "bossy"; appliquerFond();
      } catch (e) { toast("Carte Bossy non chargée : " + (e && e.message || e), 6000); }
      majBoutonKmz();
    };
    let bossyDispo = false;
    FondBossy.present().then((ok) => { bossyDispo = ok; majBoutonKmz(); });
    $("#fondOfm").addEventListener("click", () => { fond = "ofm"; appliquerFond(); });
    $("#fondBossy").addEventListener("click", () => {
      if (!bossyDispo) { $("#bossyFichier").click(); toast("Choisissez le fichier CartaBossy .kmz (une seule fois)", 3500); return; }
      fond = "bossy"; appliquerFond();
    });
    let vue = null;
    try { vue = JSON.parse(localStorage.getItem("cVue") || "null"); } catch (e) {}
    if (vue) { ofm.setView([vue.lat, vue.lon], vue.z); dejaCadre = true; }
    else ofm.setView([48.5, 6.3], 8);
    ofm.on("moveend", () => {
      const c = ofm.getCenter();
      try { localStorage.setItem("cVue", JSON.stringify({ lat: c.lat, lon: c.lng, z: ofm.getZoom() })); } catch (e) {}
    });
    ofmCouche = L.layerGroup().addTo(ofm);

    const Boutons = L.Control.extend({
      options: { position: "topright" },
      onAdd() {
        const div = L.DomUtil.create("div", "leaflet-bar ofm-boutons");
        div.innerHTML = `<a href="#" id="ofmCouches" class="ofm-couches" title="Couches">${ICO("couches")}<span class="bdg-couches" hidden></span></a><a href="#" id="ofmPlein" title="Plein écran">${ICO("plein")}</a><a href="#" id="ofmGPS" class="ofm-gps" title="Ma position (GPS)">${ICO("avion")}</a><a href="#" id="ofmCercles" title="Cercles indicatifs" hidden>◯</a><a href="#" id="ofmEditer" title="Dessiner la route sur la carte">${ICO("crayon")}</a><a href="#" id="ofmRegle" title="Mesurer une distance">${ICO("regle")}</a>`;
        L.DomEvent.disableClickPropagation(div);
        return div;
      }
    });
    ofm.addControl(new Boutons());
    appliquerFond();
    $("#ofmPlein").addEventListener("click", (e) => { e.preventDefault(); basculerPlein(); });
    $("#ofmCouches").addEventListener("click", (e) => { e.preventDefault(); ouvrirCouches(); });
    majBadgeCouches();
    $("#ofmEditer").addEventListener("click", (e) => { e.preventDefault(); basculerEdition(); });
    ofm.on("click", (e) => { if (regleOn) clicRegle(e.latlng); else if (dessinZone) ajouterPointZone(e.latlng); else if (editionRoute) ajouterPointCarte(e.latlng); });
    mesureCouche = L.layerGroup().addTo(ofm);
    $("#ofmRegle").addEventListener("click", (e) => { e.preventDefault(); basculerRegle(); });
    brancherDeuxDoigts();
    brancherGPS();
    $("#ofmCercles").addEventListener("click", (e) => {
      e.preventDefault();
      masquerCercles = !masquerCercles;
      try { localStorage.setItem("cSansCercles", masquerCercles ? "1" : "0"); } catch (err) {}
      majBoutons(); dessinerOFM();
      toast(masquerCercles ? "Cercles indicatifs masqués" : "Cercles indicatifs affichés", 2000);
    });
    majBoutons();
  }

  /* ---------- 4.9.37 — Position GPS (moving map de secours) ----------
     Bouton avion : 1re touche = GPS + suivi ; si on déplace la carte, le suivi s'arrête et
     une touche recentre ; le ✕ du bandeau coupe le GPS. L'écran reste allumé tant que le GPS est actif. */
  const gps = { id: null, marque: null, precision: null, suivi: false, dernier: null, cap: null, veille: null };
  function brancherGPS() {
    const b = $("#ofmGPS");
    if (!b) return;
    const band = L.DomUtil.create("div", "gps-bandeau", ofm.getContainer());
    band.id = "gpsBandeau"; band.hidden = true;
    L.DomEvent.disableClickPropagation(band);
    band.addEventListener("click", (e) => { if (e.target.closest(".gps-stop")) { e.preventDefault(); arreterGPS(); } });
    b.addEventListener("click", (e) => {
      e.preventDefault();
      if (gps.id == null) demarrerGPS();
      else if (gps.suivi) arreterGPS();          // 2e touche : on coupe le GPS
      else { gps.suivi = true; if (gps.dernier) ofm.setView(gps.dernier, Math.max(ofm.getZoom(), 10)); majBoutonGPS(); }
    });
    ofm.on("dragstart", () => { if (gps.suivi) { gps.suivi = false; majBoutonGPS(); } });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && gps.id != null) garderEcran(); });
  }
  function majBoutonGPS() {
    const b = $("#ofmGPS");
    if (!b) return;
    b.classList.toggle("actif", gps.id != null && gps.suivi);
    b.classList.toggle("libre", gps.id != null && !gps.suivi);
    b.title = gps.id == null ? "Ma position (GPS)" : gps.suivi ? "Arrêter le GPS" : "Recentrer sur ma position";
    $("#ofmBloc").classList.toggle("gps-on", gps.id != null);
  }
  async function garderEcran() {
    try { if ("wakeLock" in navigator && !gps.veille) { gps.veille = await navigator.wakeLock.request("screen"); gps.veille.addEventListener("release", () => { gps.veille = null; }); } } catch (e) {}
  }
  function demarrerGPS() {
    if (!("geolocation" in navigator)) { toast("GPS non disponible sur cet appareil", 3000); return; }
    gps.suivi = true; gps.dernier = null; gps.cap = null; gps.fixPrec = null; gps.vitesse = null;
    const band = $("#gpsBandeau"); band.hidden = false;
    band.innerHTML = `<span class="gps-attente">Recherche du signal GPS…</span><a href="#" class="gps-stop" title="Arrêter le GPS">✕</a>`;
    gps.id = navigator.geolocation.watchPosition(recevoirGPS, erreurGPS, { enableHighAccuracy: true, maximumAge: 1000, timeout: 30000 });
    garderEcran();
    majBoutonGPS();
  }
  function arreterGPS() {
    if (gps.id != null) navigator.geolocation.clearWatch(gps.id);
    gps.id = null; gps.suivi = false;
    if (gps.marque) { ofm.removeLayer(gps.marque); gps.marque = null; }
    if (gps.precision) { ofm.removeLayer(gps.precision); gps.precision = null; }
    try { if (gps.veille) gps.veille.release(); } catch (e) {}
    gps.veille = null;
    const band = $("#gpsBandeau"); if (band) band.hidden = true;
    majBoutonGPS();
  }
  function erreurGPS(err) {
    if (err && err.code === 1) {
      arreterGPS();
      toast("Position refusée : autorisez-la dans Réglages › Confidentialité › Service de localisation › Safari", 6000);
    } else {
      const a = document.querySelector("#gpsBandeau .gps-attente, #gpsBandeau .gps-val");
      if (a) a.innerHTML = "⚠ Signal GPS perdu, nouvelle tentative…";
    }
  }
  function recevoirGPS(p) {
    const c = p.coords, pos = L.latLng(c.latitude, c.longitude);
    // Vitesse : celle du GPS, sinon calculée entre deux positions (au moins 3 s d'écart)
    let ms = c.speed != null && !isNaN(c.speed) ? c.speed : null;
    if (ms == null && gps.fixPrec && p.timestamp - gps.fixPrec.t >= 3000) ms = gps.fixPrec.pos.distanceTo(pos) / ((p.timestamp - gps.fixPrec.t) / 1000);
    if (!gps.fixPrec || p.timestamp - gps.fixPrec.t >= 3000) gps.fixPrec = { pos, t: p.timestamp };
    if (ms != null) gps.vitesse = ms;
    // Route : celle du GPS si fournie, sinon calculée entre deux positions espacées d'au moins 30 m
    // À l'arrêt (< 2 m/s ≈ 4 kt), on fige l'avion : l'orientation viendrait des petites erreurs de position
    const bouge = gps.vitesse == null || gps.vitesse >= 2;
    if (c.heading != null && !isNaN(c.heading) && (c.speed || 0) > 2) gps.cap = c.heading;
    else if (bouge && gps.dernier && gps.dernier.distanceTo(pos) > 30) gps.cap = distCap({ lat: gps.dernier.lat, lon: gps.dernier.lng }, { lat: pos.lat, lon: pos.lng }).cap;
    if (!gps.dernier || gps.dernier.distanceTo(pos) > 30 || c.heading != null) gps.dernier = pos;
    const enMvt = gps.vitesse != null ? gps.vitesse >= 2 : c.speed != null && c.speed >= 2;
    const rot = gps.cap == null ? 0 : gps.cap;
    const html = `<svg viewBox="0 0 24 24" style="transform:rotate(${rot}deg)"><path d="M12 2.5c.9 0 1.4 1 1.4 2.4V9l7.6 4.4v2l-7.6-2.2v4.6l2.4 1.8v1.6L12 20.3l-3.8.9v-1.6l2.4-1.8v-4.6L3 15.4v-2L10.6 9V4.9c0-1.4.5-2.4 1.4-2.4Z"/></svg>`;
    const icone = L.divIcon({ className: "gps-avion" + (gps.cap == null ? " sans-cap" : ""), html, iconSize: [46, 46], iconAnchor: [23, 23] });
    if (!gps.marque) gps.marque = L.marker(pos, { icon: icone, interactive: false, zIndexOffset: 2000, pane: "markerPane" }).addTo(ofm);
    else { gps.marque.setLatLng(pos); gps.marque.setIcon(icone); }
    if (c.accuracy > 50) {
      if (!gps.precision) gps.precision = L.circle(pos, { radius: c.accuracy, color: "#1e88e5", weight: 1, fillOpacity: 0.08, interactive: false }).addTo(ofm);
      else gps.precision.setLatLng(pos).setRadius(c.accuracy);
    } else if (gps.precision) { ofm.removeLayer(gps.precision); gps.precision = null; }
    if (gps.suivi) ofm.setView(pos, ofm.getZoom() < 9 ? 10 : ofm.getZoom(), { animate: false });
    const kt = gps.vitesse != null ? Math.round(gps.vitesse * 1.94384) : null;
    const ft = c.altitude != null && !isNaN(c.altitude) ? Math.round(c.altitude * 3.28084 / 10) * 10 : null;
    const fmt = (v) => v.toLocaleString("fr-FR");
    const band = $("#gpsBandeau");
    band.innerHTML = `<span class="gps-val"><b>${kt != null ? kt : "—"}</b> kt</span>`
      + `<span class="gps-val"><b>${gps.cap != null && enMvt ? String(Math.round(gps.cap) % 360).padStart(3, "0") + "°" : "—"}</b> Rv</span>`
      + `<span class="gps-val"><b>${ft != null ? fmt(ft) : "—"}</b> ft</span>`
      + (c.accuracy > 50 ? `<span class="gps-val faible">±${Math.round(c.accuracy)} m</span>` : "")
      + `<a href="#" class="gps-stop" title="Arrêter le GPS">✕</a>`;
  }

  function majBoutons() {
    const c = $("#ofmCercles");
    if (c) c.classList.toggle("off", masquerCercles);
    const p = $("#ofmPlein");
    if (p) p.innerHTML = ICO($("#ofmBloc").classList.contains("plein") ? "fermer" : "plein");
  }
  let scrollAvantPlein = 0;
  function basculerPlein() {
    const b = $("#ofmBloc");
    const entre = !b.classList.contains("plein");
    if (entre) scrollAvantPlein = window.scrollY || 0;
    b.classList.toggle("plein", entre);
    document.documentElement.classList.toggle("plein-actif", entre);
    document.body.style.overflow = "";
    if (!entre) {
      if (editionRoute) basculerEdition();       // on sort aussi du mode « tracer la route »
      // retour exactement où l'on était, en-tête et menus visibles
      setTimeout(() => { window.scrollTo(0, scrollAvantPlein); if (window.scrollY < 0) window.scrollTo(0, 0); }, 30);
    }
    majBoutons();
    dessinerProfil(); ajusterCarte();
    setTimeout(() => { dessinerProfil(); ajusterCarte(); }, 60);
  }

  /* ---------- Route ---------- */
  function lirePoint(tok) {
    if (typeof AERODROMES !== "undefined" && AERODROMES[tok]) { const a = AERODROMES[tok]; return { lat: a[0], lon: a[1], nom: tok, info: a[2] }; }
    let m = tok.match(/^(\d{2})(\d{2})(\d{2})?([NS])(\d{3})(\d{2})(\d{2})?([EW])$/);
    if (m) {
      const lat = (+m[1] + +m[2] / 60 + (+m[3] || 0) / 3600) * (m[4] === "S" ? -1 : 1);
      const lon = (+m[5] + +m[6] / 60 + (+m[7] || 0) / 3600) * (m[8] === "W" ? -1 : 1);
      return { lat, lon, nom: tok };
    }
    return null;
  }
  function distCap(a, b) {
    const R = Math.PI / 180, f1 = a.lat * R, f2 = b.lat * R, dl = (b.lon - a.lon) * R;
    const d = 2 * Math.asin(Math.sqrt(Math.sin((f2 - f1) / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) ** 2));
    const y = Math.sin(dl) * Math.cos(f2), x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
    return { nm: (d * 6371) / 1.852, cap: (Math.atan2(y, x) / R + 360) % 360 };
  }
  function routeTexte() {
    const champ = $("#ofmRoute");
    // 4.9.60 : en-tête du briefing qui vient d'être collé (dernierTri est encore celui d'avant pendant le tri)
    const en = typeof entete !== "undefined" ? entete : null;
    const sig = en && (en.de || en.vers) ? (en.de || "") + "-" + (en.vers || "") : "";
    let dernierSig = "";
    try { dernierSig = localStorage.getItem("cRouteSig") || ""; } catch (e) {}
    if (sig && sig !== dernierSig) {          // nouveau briefing SOFIA : route reprise de l'en-tête
      const actuel = (champ.value || (localStorage.getItem("cRoute") || "")).toUpperCase().split(/[\s,;>\-–→]+/).filter(Boolean);
      const memeTrajet = actuel.length >= 2 && (!en.de || actuel[0] === en.de) && (!en.vers || actuel[actuel.length - 1] === en.vers);
      if (!memeTrajet) {
        const avant = actuel.join(" ");
        champ.value = [en.de, en.vers].filter(Boolean).join(" ");
        if (avant && avant !== champ.value) setTimeout(() => toast(`Route remplacée par celle du briefing SOFIA : ${en.de || "?"} → ${en.vers || "?"}`, 5000), 300);
      }
      try { localStorage.setItem("cRouteSig", sig); localStorage.setItem("cRoute", champ.value); } catch (e) {}
    } else if (!champ.value) {
      try { champ.value = localStorage.getItem("cRoute") || ""; } catch (e) {}
    }
    return champ.value;
  }
  /* Jetons de la route (le champ texte est la référence) */
  function routeJetons() { return routeTexte().toUpperCase().split(/[\s,;>\-–→]+/).filter(Boolean); }
  function ecrireJetons(j) {
    const v = j.join(" ");
    $("#ofmRoute").value = v;
    try { localStorage.setItem("cRoute", v); } catch (e) {}
  }
  function routePoints() {
    const toks = routeJetons();
    const pts = [], inconnus = [];
    let n = 0;
    toks.forEach((t, k) => {
      const p = lirePoint(t);
      if (!p) { inconnus.push(t); return; }
      p.jeton = k;
      p.coord = !(typeof AERODROMES !== "undefined" && AERODROMES[t]);
      if (p.coord) p.nom = "P" + (++n);
      pts.push(p);
    });
    return { pts, inconnus };
  }
  const deg2 = (v, w) => { const a = Math.abs(v); const d = Math.floor(a); const mf = (a - d) * 60; let m = Math.floor(mf); let sec = Math.round((mf - m) * 60); if (sec === 60) { sec = 0; m++; } return String(d).padStart(w, "0") + String(m).padStart(2, "0") + String(sec).padStart(2, "0"); };
  const fmtCoord = (lat, lon) => deg2(lat, 2) + (lat >= 0 ? "N" : "S") + deg2(lon, 3) + (lon >= 0 ? "E" : "W");

  /* ---------- Mesure de distance : deux doigts posés sur la carte, ou la règle (deux touches) ---------- */
  let mesureCouche = null, regleOn = false, regleA = null, mesureMinuteur = null, mes = null;
  const poignee = () => L.divIcon({ className: "mesure-poignee", iconSize: [26, 26], iconAnchor: [13, 13], html: "<span></span>" });
  function etiquetteMesure(a, b) {
    const dc = distCap({ lat: a.lat, lon: a.lng }, { lat: b.lat, lon: b.lng });
    const nm = dc.nm < 10 ? dc.nm.toFixed(1).replace(".", ",") : String(Math.round(dc.nm));
    return L.divIcon({ className: "", iconSize: null, iconAnchor: [0, 0], html: `<span class="mesure-etiq">${nm} NM · ${String(Math.round(dc.cap)).padStart(3, "0")}°</span>` });
  }
  // Trait de mesure : les deux bouts sont des poignées que l'on peut faire glisser pour ajuster
  function tracerMesure(a, b) {
    if (!mesureCouche) return;
    const mil = L.latLng((a.lat + b.lat) / 2, (a.lng + b.lng) / 2);
    if (mes) {
      mes.l1.setLatLngs([a, b]); mes.l2.setLatLngs([a, b]);
      if (!mes.mA.dragging || !mes.mA._glisse) mes.mA.setLatLng(a);
      if (!mes.mB.dragging || !mes.mB._glisse) mes.mB.setLatLng(b);
      mes.etiq.setLatLng(mil).setIcon(etiquetteMesure(a, b));
      return;
    }
    mesureCouche.clearLayers();
    const l1 = L.polyline([a, b], { color: "#000", weight: 6, opacity: 0.45, interactive: false }).addTo(mesureCouche);
    const l2 = L.polyline([a, b], { color: "#fff", weight: 3, dashArray: "8 6", interactive: false }).addTo(mesureCouche);
    const mA = L.marker(a, { draggable: true, icon: poignee(), zIndexOffset: 2000, bubblingMouseEvents: false }).addTo(mesureCouche);
    const mB = L.marker(b, { draggable: true, icon: poignee(), zIndexOffset: 2000, bubblingMouseEvents: false }).addTo(mesureCouche);
    const etiq = L.marker(mil, { interactive: false, icon: etiquetteMesure(a, b), zIndexOffset: 2100 }).addTo(mesureCouche);
    mes = { l1, l2, mA, mB, etiq };
    [mA, mB].forEach((m) => {
      m.on("dragstart", () => { m._glisse = true; clearTimeout(mesureMinuteur); });
      m.on("drag", () => tracerMesure(mA.getLatLng(), mB.getLatLng()));
      m.on("dragend", () => { m._glisse = false; if (!regleOn) effacerMesure(6000); });
    });
  }
  function viderMesure() { if (mesureCouche) mesureCouche.clearLayers(); mes = null; }
  function effacerMesure(apres) {
    clearTimeout(mesureMinuteur);
    mesureMinuteur = setTimeout(() => { if (!regleOn) viderMesure(); }, apres || 0);
  }
  function basculerRegle() {
    regleOn = !regleOn; regleA = null;
    if (regleOn && editionRoute) basculerEdition();
    const b = $("#ofmRegle"); if (b) b.classList.toggle("on", regleOn);
    $("#ofmMap").classList.toggle("regle", regleOn);
    if (regleOn) { ofm.closePopup(); toast("Règle : touchez deux points (même dans une zone). Faites glisser un bout pour ajuster ; touchez ailleurs pour recommencer.", 5000); }
    else effacerMesure(0);
  }
  function clicRegle(ll) {
    if (!regleA) { regleA = ll; viderMesure(); L.circleMarker(ll, { radius: 7, color: "#fff", weight: 2, fillColor: "#111", fillOpacity: 1, interactive: false }).addTo(mesureCouche); return; }
    viderMesure(); tracerMesure(regleA, ll); regleA = null;
  }
  function brancherDeuxDoigts() {
    const c = ofm.getContainer();
    const pt = (t) => { const r = c.getBoundingClientRect(); return ofm.containerPointToLatLng(L.point(t.clientX - r.left, t.clientY - r.top)); };
    // Un zoom à deux doigts ne mesure rien : la mesure n'apparaît que si les deux doigts restent posés, immobiles, une demi-seconde.
    let actif = false, attente = null, depart = null, derniers = null;
    const ecart = (t) => Math.hypot(t[0].clientX - depart[0].x, t[0].clientY - depart[0].y) + Math.hypot(t[1].clientX - depart[1].x, t[1].clientY - depart[1].y);
    const annuler = () => { clearTimeout(attente); attente = null; };
    c.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 2) { annuler(); return; }
      depart = [0, 1].map((i) => ({ x: e.touches[i].clientX, y: e.touches[i].clientY }));
      derniers = [e.touches[0], e.touches[1]];
      annuler();
      attente = setTimeout(() => { attente = null; actif = true; clearTimeout(mesureMinuteur); tracerMesure(pt(derniers[0]), pt(derniers[1])); }, 500);
    }, { passive: true });
    c.addEventListener("touchmove", (e) => {
      if (e.touches.length !== 2) return;
      derniers = [e.touches[0], e.touches[1]];
      if (attente && ecart(e.touches) > 18) annuler();          // les doigts bougent : c'est un zoom
      if (actif) tracerMesure(pt(e.touches[0]), pt(e.touches[1]));
    }, { passive: true });
    c.addEventListener("touchend", (e) => {
      if (e.touches.length < 2) { annuler(); if (actif) { actif = false; effacerMesure(4000); } }
    }, { passive: true });
  }

  /* Mode « modifier la route » : toucher la carte ajoute un point, glisser déplace, toucher un point le supprime */
  let editionRoute = false;
  function basculerEdition() {
    editionRoute = !editionRoute;
    if (editionRoute && regleOn) basculerRegle();
    if (editionRoute && dessinZone) { dessinZone = false; const v = lireFormZone(); afficherZones(); remplirForm(v); }
    const b = $("#ofmEditer");
    if (b) b.classList.toggle("on", editionRoute);
    $("#ofmMap").classList.toggle("edition", editionRoute);
    if (editionRoute) toast("Touchez la carte pour ajouter un point · glissez un point pour le déplacer · touchez-le pour le supprimer", 5000);
    dessinerOFM();
  }
  function ajouterPointCarte(latlng) {
    const { pts } = routePoints();
    const toks = routeJetons();
    const tok = fmtCoord(latlng.lat, latlng.lng);
    if (pts.length === 1) { toks.push(tok, toks[pts[0].jeton]); ecrireJetons(toks); dessinerOFM(); return; } // vol local : circuit qui revient au terrain
    if (pts.length < 2) { toks.push(tok); ecrireJetons(toks); dessinerOFM(); return; }
    // insertion dans la branche la plus proche du point touché
    const P = ofm.latLngToLayerPoint(latlng);
    let best = 0, dmin = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = ofm.latLngToLayerPoint([pts[i].lat, pts[i].lon]), b = ofm.latLngToLayerPoint([pts[i + 1].lat, pts[i + 1].lon]);
      const d = L.LineUtil.pointToSegmentDistance(P, a, b);
      if (d < dmin) { dmin = d; best = i; }
    }
    toks.splice(pts[best + 1].jeton, 0, tok);
    ecrireJetons(toks);
    dessinerOFM();
  }

  /* ---------- Couloir SOFIA : largeur demandée dans SOFIA autour de la route briefée ---------- */
  let couloirNm = 10, couloirCote = false, couloirOn = true;
  try {
    couloirNm = +(localStorage.getItem("cCouloirNm") || 10);
    couloirCote = localStorage.getItem("cCouloirCote") !== "0";   // SOFIA demande un demi-couloir : de chaque côté par défaut
    couloirOn = localStorage.getItem("cCouloirOff") !== "1";
  } catch (e) {}
  const demiCouloir = () => (couloirCote ? couloirNm : couloirNm / 2);
  let rayonAd = 0;
  try { rayonAd = +(localStorage.getItem("cRayonAd") || 0); } catch (e) {}
  const couloirNotam = () => +((document.getElementById("tCouloir") || {}).value || 0);
  function sigBriefing() {
    const en = typeof dernierTri !== "undefined" && dernierTri ? dernierTri.entete : null;
    return en && (en.de || en.vers) ? [en.de, en.vers, en.production || en.depart].join("|") : "";
  }
  function refCouloir(pts) {
    const sig = sigBriefing();
    if (!sig) return null;
    let ref = null;
    try { ref = JSON.parse(localStorage.getItem("cCouloirRef") || "null"); } catch (e) {}
    let dejaRegle = "";
    try { dejaRegle = localStorage.getItem("cReglagesSofia2") || ""; } catch (e) {}
    if (dejaRegle !== sig) {                             // demi-couloir et rayon de ce briefing, une fois
      const en = dernierTri.entete;
      if (en && en.couloirNm > 0) { couloirNm = en.couloirNm; couloirCote = !!en.couloirCote; }
      if (en) rayonAd = en.rayonNm > 0 && en.rayonNm <= 100 ? en.rayonNm : 0;
      try {
        localStorage.setItem("cRayonAd", String(rayonAd));
        localStorage.setItem("cCouloirNm", String(couloirNm)); localStorage.setItem("cCouloirCote", couloirCote ? "1" : "0");
        localStorage.setItem("cReglagesSofia2", sig);
      } catch (e) {}
    }
    if ((!ref || ref.sig !== sig) && pts.length > 1) {   // nouveau briefing : le couloir suit la route du moment
      ref = { sig, pts: pts.map((p) => [p.lat, p.lon]) };
      try { localStorage.setItem("cCouloirRef", JSON.stringify(ref)); } catch (e) {}
    }
    return ref && ref.sig === sig ? ref : null;
  }
  function recalerCouloir() {
    const { pts } = routePoints();
    const sig = sigBriefing();
    if (!sig || pts.length < 2) { toast("Il faut un briefing SOFIA collé et une route d'au moins deux points."); return; }
    try { localStorage.setItem("cCouloirRef", JSON.stringify({ sig, pts: pts.map((p) => [p.lat, p.lon]) })); } catch (e) {}
    toast("Couloir recalé sur votre route actuelle : faites-le seulement si votre briefing SOFIA a été fait avec ces points.", 5500);
    dessinerOFM();
  }
  // Projection locale en NM (assez juste à l'échelle d'une navigation)
  function projNm(lat0) {
    const k = Math.cos((lat0 * Math.PI) / 180);
    return { xy: (lat, lon) => [lon * 60 * k, lat * 60], ll: (x, y) => [y / 60, x / (60 * k)] };
  }
  function distSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    let t = L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  // Contour du couloir : demi-largeur r de part et d'autre, bouts et virages arrondis
  function contourCouloir(ref, r) {
    const P = projNm(ref[0][0]);
    const xy = ref.map(([la, lo]) => P.xy(la, lo));
    const cote = (sens) => {
      const out = [];
      for (let i = 0; i < xy.length - 1; i++) {
        const [ax, ay] = xy[i], [bx, by] = xy[i + 1];
        const L = Math.hypot(bx - ax, by - ay) || 1;
        const nx = (-(by - ay) / L) * sens, ny = ((bx - ax) / L) * sens;
        if (i > 0) {     // virage : petit arc autour du point tournant
          const prev = out[out.length - 1];
          const a0 = Math.atan2(prev[1] - ay, prev[0] - ax), a1 = Math.atan2(ny, nx);
          let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
          for (let k = 1; k < 48; k++) out.push([ax + r * Math.cos(a0 + (d * k) / 48), ay + r * Math.sin(a0 + (d * k) / 48)]);
        }
        out.push([ax + nx * r, ay + ny * r], [bx + nx * r, by + ny * r]);
      }
      return out;
    };
    // demi-cercle de a0 à a0 - π (sens horaire), qui passe par l'avant du segment
    const bout = (c, a0) => { const o = []; for (let k = 1; k < 72; k++) { const a = a0 - (Math.PI * k) / 72; o.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } return o; };
    const g = cote(1), d = cote(-1).reverse();
    const [ex, ey] = xy[xy.length - 1], [px, py] = xy[xy.length - 2];
    const [sx, sy] = xy[0], [qx, qy] = xy[1];
    const dirFin = Math.atan2(ey - py, ex - px), dirDeb = Math.atan2(qy - sy, qx - sx);
    const angFin = dirFin + Math.PI / 2;          // côté gauche → avant → côté droit
    const angDeb = dirDeb - Math.PI / 2;          // côté droit → arrière → côté gauche
    const poly = [...g, ...bout([ex, ey], angFin), ...d, ...bout([sx, sy], angDeb)];
    return poly.map(([x, y]) => P.ll(x, y));
  }
  /* Zone couverte par le briefing = couloir ∪ cercles autour des terrains.
     On ne trace que son contour extérieur : une seule ligne, sans les traits intérieurs qui se croisent. */
  function zoneBriefee(ref, r, rAd) {
    const P = projNm(ref[0][0]);
    const R = ref.map(([la, lo]) => P.xy(la, lo));
    const ads = rAd > r ? [R[0], R[R.length - 1]] : [];
    const f = (q) => {
      let m = Infinity;
      for (let i = 0; i < R.length - 1; i++) m = Math.min(m, distSeg(q, R[i], R[i + 1]) - r);
      ads.forEach((c) => { m = Math.min(m, Math.hypot(q[0] - c[0], q[1] - c[1]) - rAd); });
      return m;
    };
    const densifier = (xy) => {
      const o = [];
      for (let i = 0; i < xy.length; i++) {
        const a = xy[i], b = xy[(i + 1) % xy.length];
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3));
        for (let k = 0; k < n; k++) o.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
      }
      return o;
    };
    const contours = [densifier(contourCouloir(ref, r).map(([la, lo]) => P.xy(la, lo)))];
    ads.forEach((c) => { const o = []; for (let k = 0; k < 360; k++) { const t = (2 * Math.PI * k) / 360; o.push([c[0] + rAd * Math.cos(t), c[1] + rAd * Math.sin(t)]); } contours.push(o); });
    const runs = [];
    contours.forEach((pts) => {
      const ext = pts.map((q) => f(q) > -0.03);
      const debut = ext.indexOf(false);           // démarrer sur un point intérieur pour ne pas couper un tronçon en deux
      const n = pts.length, ordre = debut < 0 ? [...Array(n).keys(), 0] : Array.from({ length: n + 1 }, (_, k) => (debut + k) % n);
      let cur = null;
      ordre.forEach((i) => {
        if (ext[i]) { if (!cur) { cur = []; runs.push(cur); } cur.push(P.ll(pts[i][0], pts[i][1])); }
        else cur = null;
      });
    });
    return runs.filter((x) => x.length > 1);
  }

  // Parties de la route actuelle hors du couloir
  function horsCouloir(pts, ref, r, rAd) {
    const P = projNm(ref[0][0]);
    const R = ref.map(([la, lo]) => P.xy(la, lo));
    const ads = rAd > r ? [R[0], R[R.length - 1]] : [];
    const dmin = (q) => {
      let m = Infinity;
      for (let i = 0; i < R.length - 1; i++) m = Math.min(m, distSeg(q, R[i], R[i + 1]));
      // autour des terrains, la zone briefée va jusqu'au rayon SOFIA : on ramène l'écart à l'échelle du couloir
      ads.forEach((c) => { m = Math.min(m, Math.hypot(q[0] - c[0], q[1] - c[1]) - (rAd - r)); });
      return m;
    };
    const morceaux = []; let cur = null, horsNm = 0, maxEcart = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = P.xy(pts[i].lat, pts[i].lon), b = P.xy(pts[i + 1].lat, pts[i + 1].lon);
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.25));
      for (let k = 0; k <= n; k++) {
        const q = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        const e = dmin(q) - r;
        if (e > 0.05) {
          maxEcart = Math.max(maxEcart, e);
          if (!cur) { cur = []; morceaux.push(cur); }
          if (cur.length) horsNm += Math.hypot(q[0] - cur[cur.length - 1][0], q[1] - cur[cur.length - 1][1]);
          cur.push(q);
        } else cur = null;
      }
      cur = null;
    }
    return { morceaux: morceaux.filter((m) => m.length > 1).map((m) => m.map(([x, y]) => P.ll(x, y))), horsNm, maxEcart };
  }

  function dessinerRoute(bornes) {
    const { pts, inconnus } = routePoints();
    const info = $("#ofmRouteInfo");
    if (!pts.length) { info.innerHTML = inconnus.length ? `⚠ Inconnu : ${esc(inconnus.join(", "))}` : (editionRoute ? "Touchez la carte pour poser le premier point." : ""); return; }
    if (pts.length > 1) {
      L.polyline(pts.map((p) => [p.lat, p.lon]), { color: "#d81b60", weight: 4, opacity: 0.9, interactive: false, dashArray: editionRoute ? "10 6" : null }).addTo(ofmCouche);
    }
    pts.forEach((p, i) => {
      L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "", html: `<span class="ofm-wpt">${esc(p.nom)}</span>`, iconSize: null, iconAnchor: [-8, 10] }), interactive: false }).addTo(ofmCouche);
      const extremite = i === 0 || i === pts.length - 1;
      if (editionRoute) {
        const m = L.marker([p.lat, p.lon], {
          draggable: true, zIndexOffset: 2000,
          icon: L.divIcon({ className: "", html: `<span class="ofm-poignee${extremite ? " ext" : ""}"></span>`, iconSize: [26, 26], iconAnchor: [13, 13] })
        }).addTo(ofmCouche);
        m.on("dragend", () => {
          const ll = m.getLatLng();
          const toks = routeJetons();
          toks[p.jeton] = fmtCoord(ll.lat, ll.lng);
          ecrireJetons(toks); dessinerOFM();
        });
        m.on("click", () => {
          if (!confirm(`Supprimer le point ${p.nom} de la route ?`)) return;
          const toks = routeJetons();
          toks.splice(p.jeton, 1);
          ecrireJetons(toks); dessinerOFM();
        });
      } else {
        L.circleMarker([p.lat, p.lon], { radius: 5, color: "#fff", weight: 2, fillColor: "#d81b60", fillOpacity: 1, interactive: false }).addTo(ofmCouche);
      }
      bornes.push([p.lat, p.lon]);
    });
    // Vol local : un seul terrain (« LFGY », « LFGY LFGY ») ou circuit qui revient au terrain de départ
    const surPlace = pts.every((p) => distCap(pts[0], p).nm < 0.5);
    const circuit = !surPlace && pts.length > 2 && distCap(pts[0], pts[pts.length - 1]).nm < 0.5;
    let ligneLocal = "";
    if (surPlace || circuit) {
      const c0 = pts[0], rm = rayonLocal * 1852;
      const cercle = L.circle([c0.lat, c0.lon], { radius: rm, color: "#d81b60", weight: 3, dashArray: "10 8", fill: true, fillOpacity: 0.04, interactive: false }).addTo(ofmCouche);
      const b = cercle.getBounds();
      bornes.push([b.getSouth(), b.getWest()], [b.getNorth(), b.getEast()]);
      const dedans = items.filter((it) => it.forme && it.forme.geo && it.forme.geo.some((g) => distCap(c0, g).nm <= rayonLocal + (it.forme.type === "cercle" ? it.forme.r : 0)));
      const opts = [5, 10, 15, 20, 25, 30, 40, 50].map((v) => `<option value="${v}"${v === rayonLocal ? " selected" : ""}>${v} NM</option>`).join("");
      ligneLocal = `<b>Vol local ${esc(c0.nom)}</b> · rayon <select id="ofmRayon" class="ofm-rayon">${opts}</select> · `
        + (dedans.length ? `<b>${dedans.length}</b> NOTAM dans la zone : n° ${dedans.map((i) => i.num).join(", ")}` : "aucun NOTAM coché dans la zone");
    }
    const brancherRayon = () => {
      const sel = $("#ofmRayon");
      if (sel) sel.addEventListener("change", (e) => {
        rayonLocal = +e.target.value;
        try { localStorage.setItem("cRayonLocal", String(rayonLocal)); } catch (err) {}
        dejaCadre = false; dessinerOFM();
      });
    };
    if (surPlace) {
      info.innerHTML = ligneLocal + ` <small>· pour un circuit, ✎ puis touchez la carte</small>`
        + (inconnus.length ? ` <span class="warn">⚠ Inconnu : ${esc(inconnus.join(", "))}</span>` : "");
      brancherRayon();
      majRouteUI();
      return;
    }
    let ligneCouloir = "";
    const ref = !circuit && couloirOn && pts.length > 1 ? refCouloir(pts) : null;
    if (ref && ref.pts.length > 1) {
      const r = demiCouloir(), rAd = rayonAd;
      // 4.9.60 — on dessine le couloir NOTAM autour de la route actuelle (celle du tri) ;
      // l'alerte « route hors du couloir » se juge toujours sur ce qui a été demandé à SOFIA
      const cn = inconnus.length ? 0 : couloirNotam();
      (cn > 0 ? zoneBriefee(pts.map((p) => [p.lat, p.lon]), cn, 0) : zoneBriefee(ref.pts, r, rAd)).forEach((run) => {
        L.polyline(run, { color: "#ffffff", weight: 6, opacity: 0.7, smoothFactor: 0.3, interactive: false }).addTo(ofmCouche);
        L.polyline(run, { color: "#00838f", weight: 3, opacity: 0.95, smoothFactor: 0.3, interactive: false }).addTo(ofmCouche);
      });
      const h = horsCouloir(pts, ref.pts, r, rAd);
      h.morceaux.forEach((m) => L.polyline(m, { color: "#ff6d00", weight: 7, opacity: 0.95, interactive: false }).addTo(ofmCouche));
      const lib = `${cn > 0 ? `Couloir NOTAM ${cn} NM de chaque côté · briefing SOFIA` : "Couloir SOFIA"} ${couloirNm} NM ${couloirCote ? "de chaque côté" : "au total"}${rAd > r ? ` + ${rAd} NM autour des terrains` : ""}`;
      ligneCouloir = h.morceaux.length
        ? `<div class="couloir-alerte">⚠ <b>Route hors du couloir</b> sur ${Math.max(1, Math.round(h.horsNm))} NM (jusqu'à ${h.maxEcart.toFixed(1).replace(".", ",")} NM au-delà, en orange). Les NOTAM de ce secteur ne sont peut-être pas dans votre briefing : refaites-le dans SOFIA avec ces points, puis <a href="#" id="couloirRecaler">recalez le couloir</a>.</div>`
        : `<div class="couloir-ok">${lib} : route entièrement dedans ✓</div>`;
    }
    let total = 0;
    const branches = [];
    for (let i = 1; i < pts.length; i++) {
      const dc = distCap(pts[i - 1], pts[i]);
      total += dc.nm;
      branches.push(`${esc(pts[i - 1].nom)}→${esc(pts[i].nom)} ${String(Math.round(dc.cap)).padStart(3, "0")}° ${Math.round(dc.nm)} NM`);
    }
    info.innerHTML = (branches.length ? branches.join(" · ") + (branches.length > 1 ? ` · total ${Math.round(total)} NM` : "") + " <small>(routes vraies, sans déclinaison)</small>" : "")
      + (inconnus.length ? ` <span class="warn">⚠ Inconnu : ${esc(inconnus.join(", "))}</span>` : "")
      + (ligneLocal ? `<div class="ligne-local">${ligneLocal}</div>` : "")
      + ligneCouloir;
    majRTBA();
    const rc = $("#couloirRecaler");
    if (rc) rc.addEventListener("click", (e) => { e.preventDefault(); recalerCouloir(); });
    brancherRayon();
    majRouteUI();
  }

  function popupHTML(it) {
    const n = it.n, q = n.q && !n.q.erreur ? n.q : null;
    const E = ((n.champs && n.champs.E) || "").replace(/\s+/g, " ");
    const lim = n.champs && (n.champs.F || n.champs.G) ? `${esc(n.champs.F || "?")} → ${esc(n.champs.G || "?")}` : "";
    return `<div class="ofm-pop"><b>${it.num}. ${esc(q ? q.code : "")}</b> ${esc(titre(n))}<br>
      <small>${esc(n.id || "")}${quand(n) ? " · " + esc(quand(n)) : ""}${lim ? " · " + lim : ""}</small>
      <div class="ofm-e">${esc(E.slice(0, 280))}${E.length > 280 ? "…" : ""}</div>
      ${it.forme && it.forme.type === "cercle" ? '<small class="ofm-approx">Cercle indicatif (centre et rayon de la ligne Q), pas la forme réelle de la zone.</small>' : ""}</div>`;
  }


  /* ---------- 4.9.53 — Coupe verticale de la route ----------
     Sous la carte : la route vue de côté (distance en NM, altitude en ft), avec les NOTAM cochés,
     Mes zones et les branches RTBA actives traversés, leur plancher et leur plafond, et le plafond
     du vol. Les hauteurs « sol » (ASFC/AGL) sont tracées au-dessus d'un sol à 0 ft : relief non représenté. */
  const altPied = (t) => limitePied(t);   // codes.js : pieds, mètres, FL
  function limitesNotam(n) {
    const c = n.champs || {};
    let b = altPied(c.F), h = altPied(c.G);
    const q = (c.Q || "").split("/");
    if (!b && q[5] && /^\d{3}$/.test(q[5].trim())) b = { v: +q[5] * 100 };
    if (!h && q[6] && /^\d{3}$/.test(q[6].trim())) h = { v: +q[6] * 100 };
    return { b: b || { v: 0, sol: true }, h: h || { v: 99999 } };
  }
  function dansPoly(p, poly) {
    let dedans = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      const ay = a.lat != null ? a.lat : a[0], ax = a.lon != null ? a.lon : a[1], by = b.lat != null ? b.lat : b[0], bx = b.lon != null ? b.lon : b[1];
      if ((ay > p.lat) !== (by > p.lat) && p.lon < ((bx - ax) * (p.lat - ay)) / (by - ay) + ax) dedans = !dedans;
    }
    return dedans;
  }
  function echantillonsRoute(pts, pas) {
    const res = []; let d0 = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1], L0 = distCap(a, b).nm, n = Math.max(1, Math.ceil(L0 / pas));
      for (let i = 0; i < n; i++) { const t = i / n; res.push({ lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t, d: d0 + L0 * t }); }
      d0 += L0;
    }
    const z = pts[pts.length - 1]; res.push({ lat: z.lat, lon: z.lon, d: d0 });
    return { ech: res, total: d0 };
  }
  function intervalles(ech, dedans) {
    const res = []; let deb = null;
    ech.forEach((p, i) => { const x = dedans(p); if (x && deb == null) deb = p.d; if ((!x || i === ech.length - 1) && deb != null) { res.push([deb, x ? p.d : ech[i - 1].d]); deb = null; } });
    return res.filter((r) => r[1] - r[0] >= 0 || r[0] === r[1]);
  }
  /* « 25, 26, 27, 28 » → « 25–28 » (à partir de trois numéros qui se suivent) ; les noms de zones restent tels quels */
  function abregerNumeros(noms) {
    const nums = noms.filter((n) => /^\d+$/.test(n)).map(Number).sort((a, b) => a - b), res = [];
    for (let i = 0; i < nums.length;) {
      let j = i; while (nums[j + 1] === nums[j] + 1) j++;
      if (j - i >= 2) res.push(nums[i] + "–" + nums[j]); else for (let k = i; k <= j; k++) res.push(String(nums[k]));
      i = j + 1;
    }
    return res.concat(noms.filter((n) => !/^\d+$/.test(n)));
  }
  function dessinerProfil() {
    const boite = document.getElementById("profilVol");
    if (!boite) return;
    let pts = [];
    try { pts = routePoints().pts; } catch (e) {}
    if (pts.length < 2) { boite.hidden = true; return; }
    const { ech, total } = echantillonsRoute(pts, Math.max(0.25, total0(pts) / 300));
    const blocs = [];
    // NOTAM cochés (cercles et polygones)
    if (!masquerNotam) items.forEach((it) => {
      const f = it.forme; if (!f) return;
      let test = null;
      if (f.type === "cercle") test = (p) => distCap(p, f.geo[0]).nm <= f.r;
      else if (f.type === "poly") test = (p) => dansPoly(p, f.geo);
      else return;
      const lim = limitesNotam(it.n);
      intervalles(ech, test).forEach((iv) => blocs.push({ iv, lim, c: it.couleur, nom: String(it.num), type: "notam" }));
    });
    // Mes zones
    zones.filter(zoneAffichee).forEach((z, k) => {
      const g = geoZone(z); if (!g.pts || g.pts.length < 3) return;
      const lim = { b: altPied(z.bas) || { v: 0, sol: true }, h: altPied(z.haut) || { v: 99999 } };
      const c = z.couleur || COULEURS_ZONE[k % COULEURS_ZONE.length];
      intervalles(ech, (p) => dansPoly(p, g.pts)).forEach((iv) => blocs.push({ iv, lim, c, nom: z.nom || "Zone", type: "zone" }));
    });
    // RTBA actifs
    if (!masquerAzba) rtbaActives().forEach(([nom]) => {
      const polys = polysZone(nom); if (!polys) return;
      const z = ZONES_R[nom], lim = { b: altPied(z.bas) || { v: 0, sol: true }, h: altPied(z.haut) || { v: 99999 } };
      polys.forEach((poly) => intervalles(ech, (p) => dansPoly(p, poly)).forEach((iv) => blocs.push({ iv, lim, c: couleurRTBA(z), nom, type: "rtba" })));
    });
    const altVol = typeof dernierTri !== "undefined" && dernierTri && dernierTri.alt ? dernierTri.alt : (+(document.getElementById("tAlt") || {}).value || 4500);
    const yMax = Math.max(4000, Math.ceil((altVol * 1.45) / 1000) * 1000);
    // 4.9.71 — dessinée à la taille réelle de l'écran, assez basse pour rester visible sous la carte
    boite.hidden = false;
    const W = Math.max(280, (boite.clientWidth || 380) - 20), H = window.innerHeight < 500 ? 100 : window.innerHeight < 700 ? 124 : 146, g = 30, d = 6, hh = 14, bas = 18;
    const X = (nm) => g + ((W - g - d) * nm) / Math.max(total, 0.1);
    const Y = (ft) => hh + (H - hh - bas) * (1 - Math.min(ft, yMax) / yMax);
    let svg = `<svg viewBox="0 0 ${W} ${H}" class="profil-svg" role="img" aria-label="Coupe verticale de la route">`;
    for (let f = 0; f <= yMax; f += yMax > 8000 ? 2000 : 1000) svg += `<line x1="${g}" x2="${W - d}" y1="${Y(f)}" y2="${Y(f)}" class="pf-grille"/><text x="${g - 3}" y="${Y(f) + 3}" class="pf-ax" text-anchor="end">${f ? f / 1000 + "k" : "0"}</text>`;
    // 4.9.74 — limites en FL ramenées en altitude au QNH prévu ; demandé seulement si un plancher en FL est proche du plafond
    const qnh = window.qnhVol ? window.qnhVol() : null;
    if (window.demanderQNH && blocs.some((bl) => bl.lim.b.fl && bl.lim.b.v > altVol && bl.lim.b.v <= altVol + 2000)) window.demanderQNH();
    const auQNH = (l) => (l.fl && qnh ? { v: Math.max(0, Math.round(altitudeDuFL(l.v, qnh.hpa) / 100) * 100), fl: true, nom: "FL" + String(l.v / 100).padStart(3, "0") } : l);
    let flConverti = false;
    blocs.forEach((bl) => { bl.lim = { b: auQNH(bl.lim.b), h: auQNH(bl.lim.h) }; if (bl.lim.b.nom || bl.lim.h.nom) flConverti = true; });
    blocs.sort((a, b) => (b.lim.h.v - b.lim.b.v) - (a.lim.h.v - a.lim.b.v));
    blocs.forEach((bl, k) => {
      const x1 = X(bl.iv[0]), x2 = Math.max(X(bl.iv[1]), x1 + 3), y1 = Y(bl.lim.h.v), y2 = Y(bl.lim.b.v);
      bl.x1 = x1; bl.x2 = x2; bl.y1 = y1; bl.y2 = y2;
      svg += `<rect data-pf="${k}" x="${x1}" y="${y1}" width="${x2 - x1}" height="${Math.max(y2 - y1, 2)}" fill="${bl.c}" fill-opacity="${bl.type === "rtba" ? 0.4 : 0.22}" stroke="${bl.c}" stroke-width="1.2"${bl.lim.b.sol && bl.lim.b.v > 0 ? ' stroke-dasharray="4 2"' : ""}/>`;
      if (bl.lim.h.v >= 99999) svg += `<text x="${(x1 + x2) / 2}" y="${y1 + 9}" class="pf-ax" text-anchor="middle">▲</text>`;
    });
    // 4.9.54 — étiquettes regroupées quand les blocs se superposent (« 6·11·13 »)
    const groupes = [];
    [...blocs].sort((a, b) => a.x1 - b.x1).forEach((bl) => {
      const g0 = groupes.find((gr) => bl.x1 < gr.x2 - 2 && bl.x2 > gr.x1 + 2);
      if (g0) { if (!g0.noms.includes(bl.nom)) g0.noms.push(bl.nom); g0.x1 = Math.min(g0.x1, bl.x1); g0.x2 = Math.max(g0.x2, bl.x2); g0.y1 = Math.min(g0.y1, bl.y1); g0.y2 = Math.max(g0.y2, bl.y2); }
      else groupes.push({ noms: [bl.nom], c: bl.c, x1: bl.x1, x2: bl.x2, y1: bl.y1, y2: bl.y2 });
    });
    const yVol = Y(altVol), poses = [];
    groupes.forEach((gr) => {
      const noms = abregerNumeros(gr.noms);                  // 4.9.72 — « 25–30 » au lieu de « 25·26·27·28·29·30 »
      let txt = noms.join("·"); if (txt.length > 18) txt = noms.slice(0, 4).join("·") + (noms.length > 4 ? "…" : "");
      // près du bord droit : texte aligné à droite pour ne pas être coupé
      const cx = (gr.x1 + gr.x2) / 2, lt = txt.length * 5.6, adroite = cx + lt / 2 > W - d - 2, agauche = cx - lt / 2 < g + 2;
      const lx = adroite ? W - d - 2 : agauche ? g + 3 : cx, ancre = adroite ? "end" : agauche ? "start" : "middle";
      let ly = gr.y1 + 12;                                   // en haut du groupe…
      if (Math.abs(ly - yVol) < 10) ly = yVol + 13;          // …sans écrire sur la ligne du plafond
      ly = Math.min(ly, gr.y2 - 3);
      // 4.9.72 — jamais deux étiquettes l'une sur l'autre : la suivante descend d'une ligne
      const gx = ancre === "end" ? lx - lt : ancre === "start" ? lx : lx - lt / 2;
      const gene = (y) => poses.some((q) => gx < q.x2 + 3 && gx + lt > q.x1 - 3 && Math.abs(y - q.y) < 11);
      for (let y = ly; y <= Y(0) - 3; y += 11) if (!gene(y) && Math.abs(y - 4 - yVol) >= 6) { ly = y; break; }
      poses.push({ x1: gx, x2: gx + lt, y: ly });
      svg += `<text x="${lx}" y="${ly}" class="pf-nom" fill="${gr.c}" text-anchor="${ancre}">${esc(txt)}</text>`;
    });
    // plafond du vol : étiquette à gauche, au départ (zone dégagée)
    svg += `<line x1="${g}" x2="${W - d}" y1="${yVol}" y2="${yVol}" class="pf-vol"/><text x="${g + 3}" y="${yVol - 3}" class="pf-vol-t" text-anchor="start">plafond ${altVol.toLocaleString("fr-FR")} ft</text>`;
    // sol et points de la route
    svg += `<line x1="${g}" x2="${W - d}" y1="${Y(0)}" y2="${Y(0)}" class="pf-sol"/>`;
    let cum = 0;
    pts.forEach((p, k) => {
      if (k) cum += distCap(pts[k - 1], p).nm;
      const x = X(cum);
      svg += `<line x1="${x}" x2="${x}" y1="${hh}" y2="${Y(0)}" class="pf-pt"/><text x="${Math.min(Math.max(x, g + 12), W - d - 12)}" y="${H - 4}" class="pf-ptn" text-anchor="middle">${esc(p.nom || routeJetons()[p.jeton] || "")}</text>`;
    });
    svg += `<text x="${W - d}" y="${hh - 4}" class="pf-ax" text-anchor="end">${Math.round(total)} NM</text></svg>`;
    const traverse = new Set(blocs.filter((bl) => bl.lim.b.v <= altVol && !(bl.lim.b.sol && bl.lim.b.v > 0 && bl.lim.b.v > altVol)).map((bl) => bl.type + bl.nom));   // un NOTAM traversé deux fois compte une fois
    boite.hidden = false;
    // 4.9.55 — toucher : tous les blocs sous le doigt ; s'il y en a plusieurs, on propose le choix
    const lim = (x) => (x.v >= 99999 ? "illimité" : x.v === 0 && x.sol ? "sol" : (x.nom ? x.nom + " (≈ " : "") + x.v.toLocaleString("fr-FR") + " ft" + (x.nom ? ")" : "") + (x.sol ? " sol" : ""));
    const ouvrirBloc = (bl) => {
      if (bl.type === "notam") montrer(+bl.nom);
      else toast(`${bl.type === "rtba" ? "RTBA " : ""}${bl.nom} : ${lim(bl.lim.b)} → ${lim(bl.lim.h)}`, 4000);
    };
    boite.onclick = (e) => {
      const choix = e.target.closest("[data-choix]");
      if (choix) { const bl = blocs[+choix.dataset.choix]; if (bl) ouvrirBloc(bl); return; }
      const sv = boite.querySelector("svg"); if (!sv || !sv.contains(e.target)) return;
      const r = sv.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W;
      const ici = blocs.map((bl, k) => ({ bl, k })).filter(({ bl }) => x >= bl.x1 - 4 && x <= bl.x2 + 4);
      const barre = boite.querySelector(".profil-choix");
      if (!ici.length) { if (barre) barre.hidden = true; return; }
      if (ici.length === 1) { if (barre) barre.hidden = true; ouvrirBloc(ici[0].bl); return; }
      ici.sort((a, b) => (+a.bl.nom || 999) - (+b.bl.nom || 999));
      barre.hidden = false;
      barre.innerHTML = `<span>Plusieurs ici :</span>` + ici.map(({ bl, k }) => `<button data-choix="${k}" style="border-color:${bl.c};color:${bl.c}">${esc(bl.nom)}</button>`).join("");
    };
    boite.classList.toggle("replie", coupeRepliee);
    boite.innerHTML = `<button class="profil-titre" aria-expanded="${!coupeRepliee}"><span>${blocs.length ? `Coupe · <b>${traverse.size}</b> à votre altitude ou dessous` : "Coupe verticale · rien sur la route"}</span><small>${flConverti ? "QNH " + Math.round(qnh.hpa) : "sans relief"}</small><i>${coupeRepliee ? "▴" : "▾"}</i></button><div class="profil-choix" hidden></div>${svg}`;
    boite.querySelector(".profil-titre").addEventListener("click", (e) => {
      e.stopPropagation();
      coupeRepliee = !coupeRepliee;
      try { localStorage.setItem("cCoupeRepliee", coupeRepliee ? "1" : "0"); } catch (x) {}
      dessinerProfil(); ajusterCarte();
    });
  }
  let coupeRepliee = false;
  try { coupeRepliee = localStorage.getItem("cCoupeRepliee") === "1"; } catch (e) {}
  /* 4.9.71 — la carte prend la place laissée libre par la coupe et les crédits : tout tient sans faire défiler.
     En plein écran, c'est la mise en page (styles.css) qui s'en charge. */
  function ajusterCarte() {
    const c = document.getElementById("ofmMap"), b = document.getElementById("profilVol"), k = document.getElementById("ofmCredits");
    if (!c || !c.offsetParent && !$("#ofmBloc").classList.contains("plein")) return;
    if ($("#ofmBloc").classList.contains("plein")) c.style.height = "";
    else {
      const haut = c.getBoundingClientRect().top + window.scrollY;
      const h = window.innerHeight - haut - (b && !b.hidden ? b.offsetHeight + 8 : 0) - (k ? k.offsetHeight : 0) - 4;
      c.style.height = Math.max(240, Math.round(h)) + "px";
    }
    c.classList.toggle("basse", c.clientHeight < 280);   // carte basse : boutons sur deux colonnes
    if (ofm) ofm.invalidateSize({ animate: false });
  }
  const total0 = (pts) => pts.slice(1).reduce((s0, p, k) => s0 + distCap(pts[k], p).nm, 0);
  function dessinerOFM() {
    initOFM();
    if (!ofm) return;
    // 4.9.60 — route ou rayon local modifiés depuis le dernier tri : on refait le tri (qui redessine la carte)
    if (typeof dernierTri !== "undefined" && dernierTri && tTexte.value.trim() && trier.routeSig !== window.sigRoute()) {
      trier();
      if (trier.routeSig === window.sigRoute() && document.getElementById("tab-carte").classList.contains("actif")) return;
    }
    ofmCouche.clearLayers();
    for (const k in marqueursOFM) delete marqueursOFM[k];
    dessinerRTBA();
    const bornes = [];
    zonesOFM();
    dessinerRoute(bornes);
    const groupes = {};
    (masquerNotam ? [] : items).forEach((it) => {
      const f = it.forme;
      if (!f) return;
      const c = it.couleur;
      let ancre;
      if (f.type === "cercle") {
        const g = f.geo[0];
        if (!masquerCercles) L.circle([g.lat, g.lon], { radius: f.r * 1852, color: c, weight: 2, dashArray: "6 6", fill: false, interactive: false }).addTo(ofmCouche);
        L.circleMarker([g.lat, g.lon], { radius: 3, color: c, fillColor: c, fillOpacity: 1, weight: 1, interactive: false }).addTo(ofmCouche);
        ancre = g;
      } else if (f.type === "poly") {
        L.polygon(f.geo.map((g) => [g.lat, g.lon]), { color: c, weight: 2, fillOpacity: 0.15, interactive: false }).addTo(ofmCouche);
        ancre = { lat: f.geo.reduce((a, g) => a + g.lat, 0) / f.geo.length, lon: f.geo.reduce((a, g) => a + g.lon, 0) / f.geo.length };
      } else {
        f.geo.forEach((g) => {
          const html = f.type === "croix" ? `<svg class="ofm-obst" width="18" height="18" viewBox="0 0 18 18"><path d="M5 15 L9 3 L13 15" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><path d="M5 15 L9 3 L13 15" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="9" cy="15" r="2.2" fill="${c}" stroke="#fff" stroke-width="1"/></svg>` : `<span class="ofm-point" style="background:${c}"></span>`;
          L.marker([g.lat, g.lon], { icon: L.divIcon({ className: "", html, iconSize: [18, 18], iconAnchor: f.type === "croix" ? [9, 15] : [9, 9] }), interactive: false }).addTo(ofmCouche);
        });
        ancre = f.geo[0];
      }
      bornes.push([ancre.lat, ancre.lon]);
      const cle = ancre.lat.toFixed(3) + "," + ancre.lon.toFixed(3);
      (groupes[cle] = groupes[cle] || []).push({ it, ancre });
    });
    // numéros : écartés en couronne quand plusieurs NOTAM partagent le même point
    Object.values(groupes).forEach((g) => {
      g.forEach(({ it, ancre }, k) => {
        let dx = 14, dy = -14;
        if (g.length > 1) { const a = -Math.PI / 4 + (k * 2 * Math.PI) / g.length; dx = Math.round(26 * Math.cos(a)); dy = Math.round(-26 * Math.sin(a)); }
        const html = `<span class="ofm-num" style="background:${it.couleur}">${it.num}</span>`;
        const m = L.marker([ancre.lat, ancre.lon], {
          icon: L.divIcon({ className: "", html, iconSize: [26, 26], iconAnchor: [13 - dx, 13 - dy], popupAnchor: [dx, dy - 12] }),
          zIndexOffset: 1000
        }).bindPopup(popupHTML(it), { maxWidth: 280 }).addTo(ofmCouche);
        marqueursOFM[it.num] = m;
      });
    });
    dessinerProfil(); ajusterCarte();
    if (!dejaCadre && bornes.length && !editionRoute) { ofm.fitBounds(bornes, { padding: [30, 30], maxZoom: 10 }); dejaCadre = true; }
    setTimeout(() => ofm.invalidateSize(), 50);
  }

  function infoOFM() {
    const info = $("#cInfo");
    if (!items.length) { info.innerHTML = `<p class="note">Aucun NOTAM coché pour l'instant : collez d'abord votre briefing dans l'onglet <b>Briefing</b>.</p>`; return; }
    const places = items.filter((i) => i.forme).length;
    info.innerHTML = ligneNotam(`${items.length} cochés · ${places} placés sur la carte`, `${places}/${items.length}`, true);
    const a = $("#ofmCadrer");
    if (a) a.addEventListener("click", (e) => { e.preventDefault(); dejaCadre = false; dessinerOFM(); });
  }

  /* ---------- Import d'une route GPX / KML (SkyDemon, Air Mate…) ---------- */
  function lireRouteFichier(txt) {
    const doc = new DOMParser().parseFromString(txt, "application/xml");
    if (doc.querySelector("parsererror")) return null;
    const tous = (n) => [...doc.getElementsByTagNameNS("*", n)];
    const nom = (el) => { const x = [...el.children].find((c) => c.localName === "name"); return x ? x.textContent.trim() : ""; };
    let pts = [];
    // SkyDemon (.flightplan) : <PrimaryRoute Start="N481559.00 E0070027.00"> puis des éléments To="…"
    const sd = tous("PrimaryRoute")[0];
    if (sd) {
      const conv = (s) => {
        const m = (s || "").match(/([NS])(\d{2})(\d{2})(\d{2}(?:\.\d+)?)\s+([EW])(\d{3})(\d{2})(\d{2}(?:\.\d+)?)/);
        if (!m) return null;
        return { lat: (+m[2] + m[3] / 60 + m[4] / 3600) * (m[1] === "S" ? -1 : 1), lon: (+m[6] + m[7] / 60 + m[8] / 3600) * (m[5] === "W" ? -1 : 1), nom: "" };
      };
      const a = conv(sd.getAttribute("Start"));
      if (a) pts.push(a);
      [...sd.getElementsByTagName("*")].forEach((e) => { const p = e.getAttribute("To") && conv(e.getAttribute("To")); if (p) { p.nom = e.getAttribute("Name") || e.getAttribute("ToName") || ""; pts.push(p); } });
    }
    if (pts.length < 2) pts = [];
    // Garmin .fpl : <route-point><waypoint-identifier> → <waypoint> lat/lon
    if (pts.length < 2 && tous("route-point").length >= 2) {
      const wp = {};
      tous("waypoint").forEach((w) => { const g = (n) => { const x = w.getElementsByTagNameNS("*", n)[0]; return x ? x.textContent.trim() : ""; }; wp[g("identifier")] = { lat: +g("lat"), lon: +g("lon"), nom: g("identifier") }; });
      pts = tous("route-point").map((r) => { const x = r.getElementsByTagNameNS("*", "waypoint-identifier")[0]; return x && wp[x.textContent.trim()]; }).filter(Boolean);
    }
    for (const tag of ["rtept", "wpt", "trkpt"]) {
      if (pts.length >= 2) break;
      pts = tous(tag).map((e) => ({ lat: +e.getAttribute("lat"), lon: +e.getAttribute("lon"), nom: nom(e) }));
    }
    if (pts.length < 2) {
      // KML : LineString (ou suite de Placemark/Point)
      const ls = tous("LineString").map((l) => [...l.children].find((c) => c.localName === "coordinates")).filter(Boolean);
      if (ls.length) pts = ls[0].textContent.trim().split(/\s+/).map((t) => { const [lon, lat] = t.split(",").map(Number); return { lat, lon, nom: "" }; });
      else pts = tous("Placemark").map((p) => { const c = p.getElementsByTagNameNS("*", "coordinates")[0]; if (!c) return null; const [lon, lat] = c.textContent.trim().split(",").map(Number); return { lat, lon, nom: nom(p) }; }).filter(Boolean);
    }
    pts = pts.filter((p) => isFinite(p.lat) && isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180);
    // points alignés (profil de montée, trace) : on ne garde que les changements de cap
    if (pts.length > 2) {
      const cap = (a, b) => Math.atan2((b.lon - a.lon) * Math.cos(a.lat * Math.PI / 180), b.lat - a.lat) * 180 / Math.PI;
      const garde = [pts[0]];
      for (let i = 1; i < pts.length - 1; i++) {
        const d = Math.abs(((cap(garde[garde.length - 1], pts[i]) - cap(pts[i], pts[i + 1])) + 540) % 360 - 180);
        if (d > 4 || pts[i].nom) garde.push(pts[i]);
      }
      garde.push(pts[pts.length - 1]);
      pts = garde;
    }
    // une trace GPS peut avoir des milliers de points : on n'en garde qu'une partie
    if (pts.length > 60) { const pas = Math.ceil(pts.length / 60); pts = pts.filter((p, i) => i % pas === 0 || i === pts.length - 1); }
    const dms = (v, d, pos, neg) => { const a = Math.abs(v), g = Math.floor(a), m = Math.floor((a - g) * 60), s = Math.round(((a - g) * 60 - m) * 60); let G = g, M = m, S = s; if (S === 60) { S = 0; M++; } if (M === 60) { M = 0; G++; } return String(G).padStart(d, "0") + String(M).padStart(2, "0") + String(S).padStart(2, "0") + (v < 0 ? neg : pos); };
    return pts.map((p) => {
      const code = (p.nom || "").toUpperCase().match(/\b(LF[A-Z]{2}|E[BDHL][A-Z]{2}|LS[A-Z]{2})\b/);
      if (code && typeof AERODROMES !== "undefined" && AERODROMES[code[1]]) {
        const a = AERODROMES[code[1]];
        if (Math.abs(a[0] - p.lat) < 0.05 && Math.abs(a[1] - p.lon) < 0.07) return code[1];
      }
      if (typeof AERODROMES !== "undefined") {
        for (const k in AERODROMES) { const a = AERODROMES[k]; if (Math.abs(a[0] - p.lat) < 0.015 && Math.abs(a[1] - p.lon) < 0.022) return k; }
      }
      return dms(p.lat, 2, "N", "S") + dms(p.lon, 3, "E", "W");
    });
  }
  $("#routeFichier").addEventListener("change", async () => {
    const inp = $("#routeFichier"), f = inp.files && inp.files[0];
    inp.value = "";
    if (!f) return;
    try {
      let txt;
      if (/\.kmz$/i.test(f.name)) { toast("Exportez la route en .gpx ou .kml (pas .kmz)", 4000); return; }
      txt = await f.text();
      const r = lireRouteFichier(txt);
      if (!r || r.length < 2) { toast("Aucune route trouvée dans ce fichier (SkyDemon .flightplan, GPX ou KML attendu)", 4500); return; }
      $("#ofmRoute").value = r.join(" ");
      try { localStorage.setItem("cRoute", r.join(" ")); } catch (e) {}
      $("#ofmRouteOk").click();
      toast(`Route importée : ${r.length} points`, 3000);
    } catch (e) { toast("Fichier illisible : " + (e && e.message || e), 4500); }
  });

  let importerKmz = null, importer250 = null;
  function majBouton250() {
    Fond250.present().then((ok) => { $("#fond250").textContent = ok ? "250k" : "250k (charger…)"; if (typeof majNiveaux === "function") majNiveaux(); });
  }
  $("#c250Fichier").addEventListener("change", () => {
    const inp = $("#c250Fichier"), f = inp.files && inp.files[0];
    inp.value = "";
    if (!f) return;
    if (mode !== "ofm") choisirMode("ofm");
    const go = () => (importer250 ? importer250(f) : setTimeout(go, 200));
    go();
  });
  function majBoutonKmz() {
    FondBossy.present().then((ok) => { document.querySelectorAll(".bossy-charger").forEach((e) => { e.hidden = ok; }); $("#fondEdition").hidden = !ok; $("#fondBossy").textContent = ok ? "🗺 Bossy" : "🗺 Bossy (charger…)"; });
  }
  $("#bossyFichier").addEventListener("change", () => {
    const inp = $("#bossyFichier"), f = inp.files && inp.files[0];
    inp.value = "";
    if (!f) return;
    if (mode !== "ofm") choisirMode("ofm");
    const go = () => (importerKmz ? importerKmz(f) : setTimeout(go, 200));
    go();
  });
  majBoutonKmz();
  function ligneNotam(sousTitre, nb, cadrer) {
    return `<div class="ligne-resume">${ICO("notam", "i-notam")}<span class="zs-t">NOTAM<small>${masquerNotam ? "masqués sur la carte" : esc(sousTitre)}</small></span>`
      + `${cadrer ? `<a href="#" id="ofmCadrer" class="lien-petit">Recadrer</a>` : ""}<span class="pastille-nb">${nb}</span></div>`;
  }

  /* ---------- Panneau « Couches » (fond, couches affichées, outils) ---------- */
  function majCouches() {
    const c = document.getElementById("couchesContenu");
    if (!c) return;
    const bossyOn = mode === "ofm" && $("#fondBossy").classList.contains("actif");
    const on250 = mode === "ofm" && $("#fond250").classList.contains("actif");
    const bossyLib = /charger/.test($("#fondBossy").textContent) ? "Bossy…" : "Bossy";
    const lib250 = /charger/.test($("#fond250").textContent) ? "250k…" : "250k";
    const places = items.filter((i) => i.forme).length;
    const zVis = zones.filter((z) => z.visible !== false && !horsPeriode(z)).length;
    const sw = (id, on) => `<button class="inter${on ? " on" : ""}" data-couche="${id}" role="switch" aria-checked="${on}"></button>`;
    c.innerHTML = `
      <div class="feuille-titre">Carte affichée<button id="couchesFermer" aria-label="Fermer">${ICO("fermer")}</button></div>
      <div class="seg">
        <button data-fond="ofm" class="${mode === "ofm" && !bossyOn && !on250 ? "on" : ""}">${ICO("globe")}OFM</button>
        <button data-fond="bossy" class="${bossyOn ? "on" : ""}">${ICO("carte")}${bossyLib}</button>
        <button data-fond="c250" class="${on250 ? "on" : ""}">${ICO("carte")}${lib250}</button>
        <button data-fond="capture" class="${mode === "capture" ? "on" : ""}">${ICO("image")}Image</button>
      </div>
      <div class="feuille-titre">Couches</div>
      <div class="ligne-resume">${ICO("notam", "i-notam")}<span class="zs-t">NOTAM<small>du briefing SOFIA</small></span><span class="pastille-nb">${places}/${items.length}</span>${sw("notam", !masquerNotam)}</div>
      <div class="ligne-resume">${ICO("zone", "i-zone")}<span class="zs-t">Mes zones<small>ZRT saisies depuis les SUP AIP</small></span><span class="pastille-nb">${zVis}/${zones.length}</span>${sw("zones", !masquerZones)}</div>
      <div class="ligne-resume">${ICO("carte", "i-zone")}<span class="zs-t">AZBA / RTBA<small>branches actives pendant votre vol, couleurs du SIA</small></span><span class="pastille-nb">${nbAzba()}</span>${sw("azba", !masquerAzba)}</div>
      <div class="ligne-resume"><span class="zs-t" style="padding-left:34px">Réseau RTBA inactif<small>en gris pâle${typeof ZONES_R_EDITION !== "undefined" ? " · tracés du " + ZONES_R_EDITION : ""}</small></span>${sw("azbaReseau", azbaReseau)}</div>
      <div class="ligne-resume">${ICO("cercle", "i-cercle")}<span class="zs-t">Cercles indicatifs<small>centre et rayon de la ligne Q</small></span>${sw("cercles", !masquerCercles)}</div>
      <div class="ligne-resume couloir-ligne">${ICO("route", "i-route")}<span class="zs-t">Couloir SOFIA<small>demi-couloir demandé dans SOFIA</small></span>${sw("couloir", couloirOn)}</div>
      <div class="couloir-reglage"${couloirOn ? "" : " hidden"}>
        <select id="couloirNm">${[2, 4, 5, 6, 8, 10, 15, 20, 25, 30, 40, 50].map((v) => `<option value="${v}"${v === couloirNm ? " selected" : ""}>${v} NM</option>`).join("")}</select>
        <div class="seg seg-mini"><button data-cote="0" class="${couloirCote ? "" : "on"}">au total</button><button data-cote="1" class="${couloirCote ? "on" : ""}">de chaque côté</button></div>
      </div>
      <div class="couloir-reglage"${couloirOn ? "" : " hidden"}><span class="couloir-lib">Rayon autour des terrains</span>
        <select id="rayonAd">${[0, 5, 10, 15, 20, 25, 30].concat(rayonAd && ![0, 5, 10, 15, 20, 25, 30].includes(rayonAd) ? [rayonAd] : []).map((v) => `<option value="${v}"${v === rayonAd ? " selected" : ""}>${v ? v + " NM" : "aucun"}</option>`).join("")}</select>
      </div>
      <div class="feuille-titre">Outils</div>
      <button class="ligne-resume" data-outil="skydemon">${ICO("route", "i-route")}<span class="zs-t">Importer une route SkyDemon</span>${ICO("chev", "chev")}</button>
      <button class="ligne-resume" data-outil="zones">${ICO("crayon", "i-zone")}<span class="zs-t">Gérer Mes zones<small>ajouter, dates de SUP, couleurs</small></span>${ICO("chev", "chev")}</button>
      <button class="ligne-resume" data-outil="azba">${ICO("carte", "i-zone")}<span class="zs-t">Coller le NOTAM RTBA séparé<small>requête SOFIA large, sans toucher à votre couloir de NOTAM</small></span>${ICO("chev", "chev")}</button>
      <button class="ligne-resume" data-outil="kmz">${ICO("dossier", "i-route")}<span class="zs-t">${bossyLib === "Bossy" ? "Charger une autre édition Bossy" : "Charger ma CartaBossy (.kmz)"}</span>${ICO("chev", "chev")}</button>
      <button class="ligne-resume" data-outil="kmz250">${ICO("dossier", "i-route")}<span class="zs-t">${lib250 === "250k" ? "Charger une autre édition 250k" : "Charger la carte 250k (PDF du SIA)"}<small>PDF gratuit du SIA « Strasbourg Alsace Lorraine »</small></span>${ICO("chev", "chev")}</button>`;
  }
  document.addEventListener("change", (e) => {
    if (e.target && e.target.id === "rayonAd") {
      rayonAd = +e.target.value;
      try { localStorage.setItem("cRayonAd", String(rayonAd)); } catch (err) {}
      rafraichir();
    }
    if (e.target && e.target.id === "couloirNm") {
      couloirNm = +e.target.value;
      try { localStorage.setItem("cCouloirNm", String(couloirNm)); } catch (err) {}
      rafraichir();
    }
  });
  function ouvrirCouches() { majCouches(); $("#couches").hidden = false; document.body.classList.add("feuille-ouverte"); }
  function fermerCouches() { $("#couches").hidden = true; document.body.classList.remove("feuille-ouverte"); }
  $("#couches").addEventListener("click", (e) => {
    const t = e.target.closest("button, .feuille-voile");
    if (!t) return;
    if (t.classList.contains("feuille-voile") || t.id === "couchesFermer") { fermerCouches(); return; }
    if (t.dataset.fond) {
      const f = t.dataset.fond;
      if (f === "capture") { if (mode !== "capture") choisirMode("capture"); }
      else {
        if (mode !== "ofm") choisirMode("ofm");
        const b = $({ bossy: "#fondBossy", c250: "#fond250" }[f] || "#fondOfm");
        if (b) b.click();
      }
      setTimeout(majCouches, 80);
      return;
    }
    if (t.dataset.couche) {
      const k = t.dataset.couche;
      if (k === "notam") { masquerNotam = !masquerNotam; try { localStorage.setItem("cSansNotam", masquerNotam ? "1" : "0"); } catch (err) {} }
      if (k === "zones") { masquerZones = !masquerZones; try { localStorage.setItem("cSansZones", masquerZones ? "1" : "0"); } catch (err) {} }
      if (k === "azba") { masquerAzba = !masquerAzba; try { localStorage.setItem("cSansAzba", masquerAzba ? "1" : "0"); } catch (err) {} }
      if (k === "azbaReseau") { azbaReseau = !azbaReseau; try { localStorage.setItem("cAzbaReseau", azbaReseau ? "1" : "0"); } catch (err) {} }
      if (k === "couloir") { couloirOn = !couloirOn; try { localStorage.setItem("cCouloirOff", couloirOn ? "0" : "1"); } catch (err) {} }
      if (k === "cercles") { masquerCercles = !masquerCercles; try { localStorage.setItem("cSansCercles", masquerCercles ? "1" : "0"); } catch (err) {} if (typeof majBoutons === "function") majBoutons(); }
      afficherZones(); rafraichir(); majCouches(); majBadgeCouches();
      return;
    }
    if (t.dataset.cote) {
      couloirCote = t.dataset.cote === "1";
      try { localStorage.setItem("cCouloirCote", couloirCote ? "1" : "0"); } catch (err) {}
      rafraichir(); majCouches(); return;
    }
    if (t.dataset.outil) {
      const o = t.dataset.outil;
      fermerCouches();
      if (o === "skydemon") $("#routeFichier").click();
      if (o === "kmz") $("#bossyFichier").click();
      if (o === "kmz250") $("#c250Fichier").click();
      if (o === "zones") { const z = $("#zonesBloc"); z.open = true; setTimeout(() => z.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }
      if (o === "azba") { const p = $("#azbaImport"); p.hidden = false; setTimeout(() => { p.scrollIntoView({ behavior: "smooth", block: "start" }); $("#azbaTexte").focus(); }, 50); }
    }
  });
  function majBadgeCouches() {
    const n = (masquerNotam ? 1 : 0) + (masquerZones ? 1 : 0) + (masquerAzba ? 1 : 0);
    document.querySelectorAll(".bdg-couches").forEach((b) => { b.textContent = n ? "−" + n : ""; b.hidden = !n; });
  }
  $("#cCouches").addEventListener("click", ouvrirCouches);
  /* Collage séparé du NOTAM RTBA : on ne garde que les créneaux, aucun NOTAM ajouté à la liste */
  $("#azbaColler").addEventListener("click", async () => {
    try { const t = await navigator.clipboard.readText(); if (t) $("#azbaTexte").value = t; }
    catch (e) { toast("Appui long dans le cadre → Coller", 4000); $("#azbaTexte").focus(); }
  });
  $("#azbaValider").addEventListener("click", () => {
    const texte = $("#azbaTexte").value.trim();
    if (!texte) { toast("Collez d'abord le texte SOFIA ou le NOTAM RTBA", 4000); return; }
    const res = window.azbaSepare && window.azbaSepare.ajouter(texte);
    if (!res) { toast("Aucun NOTAM RTBA reconnu dans ce texte : vérifiez la copie SOFIA", 5000); return; }
    const nb = Object.keys(res.zones).length;
    $("#azbaImport").hidden = true; $("#azbaTexte").value = "";
    toast(`AZBA récupérée : ${nb} branche${nb > 1 ? "s" : ""} active${nb > 1 ? "s" : ""} pendant votre créneau, aucun NOTAM ajouté à la liste`, 5500);
    rafraichir();
  });
  $("#azbaAnnuler").addEventListener("click", () => { $("#azbaImport").hidden = true; });
  window.rafraichirCarte = () => rafraichir();
  // 4.9.60 — route utilisée par le Couloir NOTAM (tri dans codes.js). null = trajet du briefing inconnu :
  // on ne filtre pas, plutôt que de filtrer sur la route d'un vol précédent.
  window.routeCouloir = () => {
    const en = typeof entete !== "undefined" ? entete : null;
    if (!en || !(en.de || en.vers)) return null;
    const { pts, inconnus } = routePoints();
    const local = pts.length > 1 && distCap(pts[0], pts[pts.length - 1]).nm < 0.5;
    return { pts, inconnus, local, rayonLocal };
  };
  window.sigRoute = () => routeJetons().join(" ") + "|" + rayonLocal;
  document.addEventListener("click", (e) => {
    if (e.target && e.target.id === "azbaSepareEffacer") {
      e.preventDefault();
      if (window.azbaSepare) window.azbaSepare.effacer();
      toast("NOTAM RTBA séparé effacé", 3000);
      rafraichir();
    }
  });
  $("#routeCrayon").addEventListener("click", () => { routeEdition = !routeEdition; majRouteUI(); if (routeEdition) { const r = $("#ofmRoute"); r.focus(); r.select(); } });

  /* Menu à deux niveaux : Cartes numériques (OFM / Bossy) · Cartes image (captures Bossy / AZBA) */
  function majNiveaux() {
    document.querySelectorAll("#niveau1 button").forEach((b) => b.classList.toggle("on", b.dataset.niveau === mode));
    const bossyOn = $("#fondBossy").classList.contains("actif"), on250 = $("#fond250").classList.contains("actif");
    const actuel = on250 ? "c250" : bossyOn ? "bossy" : "ofm";
    document.querySelectorAll("[data-fondnum]").forEach((b) => b.classList.toggle("on", b.dataset.fondnum === actuel));
    const l2 = document.querySelector('[data-fondnum="c250"]');
    if (l2) l2.textContent = /charger/.test($("#fond250").textContent) ? "250k…" : "250k";
    const lb = document.querySelector('[data-fondnum="bossy"]');
    if (lb) lb.textContent = /charger/.test($("#fondBossy").textContent) ? "Bossy (charger…)" : "Bossy";
  }
  document.querySelectorAll("#niveau1 button").forEach((b) => b.addEventListener("click", () => { if (mode !== b.dataset.niveau) choisirMode(b.dataset.niveau); majNiveaux(); }));
  document.querySelectorAll("[data-fondnum]").forEach((b) => b.addEventListener("click", () => { const x = $({ bossy: "#fondBossy", c250: "#fond250" }[b.dataset.fondnum] || "#fondOfm"); if (x) x.click(); setTimeout(majNiveaux, 100); }));
  $("#nCouches").addEventListener("click", ouvrirCouches);
  new MutationObserver(majNiveaux).observe($("#fondBossy"), { attributes: true, childList: true, characterData: true, subtree: true });

  function choisirMode(m) {
    mode = m;
    try { localStorage.setItem("cMode", m); } catch (e) {}
    $("#modeOfm").classList.toggle("actif", m === "ofm");
    $("#modeCapture").classList.toggle("actif", m === "capture");
    $("#ofmBloc").hidden = m !== "ofm";
    $("#captureBloc").hidden = m !== "capture";
    $("#fondBascule").hidden = m !== "ofm";
    majNiveaux();
    rafraichir();
  }
  var routeEdition = false;
  function majRouteUI() {
    // la route vient de SOFIA ou de SkyDemon : la saisie manuelle reste cachée
    $(".route-ligne").hidden = !routeEdition;
    $("#routeModifier").hidden = true;
  }
  $("#routeModifier").addEventListener("click", () => { routeEdition = true; majRouteUI(); const r = $("#ofmRoute"); r.focus(); r.select(); });
  $("#ofmRouteOk").addEventListener("click", () => {
    try { localStorage.setItem("cRoute", $("#ofmRoute").value); } catch (e) {}
    routeEdition = false;
    dejaCadre = false; dessinerOFM(); $("#ofmRoute").blur(); majRouteUI();
  });
  $("#ofmRoute").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#ofmRouteOk").click(); });
  $("#ofmQuitter").addEventListener("click", () => { if ($("#ofmBloc").classList.contains("plein")) basculerPlein(); });
  $("#modeOfm").addEventListener("click", () => choisirMode("ofm"));
  $("#modeCapture").addEventListener("click", () => choisirMode("capture"));
  // ligne de saisie de la route affichée ou cachée : la carte se réajuste
  const ligneRoute = document.querySelector("#ofmBloc .route-ligne");
  if (ligneRoute && window.MutationObserver) new MutationObserver(() => ajusterCarte()).observe(ligneRoute, { attributes: true, attributeFilter: ["hidden", "style", "class"] });
  window.addEventListener("resize", () => { if (ofm && document.getElementById("tab-carte").classList.contains("actif")) { dessinerProfil(); ajusterCarte(); } });

  majRouteUI();
  /* ---------- Au démarrage : capture mémorisée ---------- */
  $("#ofmBloc").hidden = mode !== "ofm";
  $("#captureBloc").hidden = mode !== "capture";
  $("#fondBascule").hidden = mode !== "ofm";
  $("#modeOfm").classList.toggle("actif", mode === "ofm");
  $("#modeCapture").classList.toggle("actif", mode === "capture");
  afficherZones();
  majNiveaux();
  // 4.9.65 — liste des SUP : au démarrage, au retour dans l'appli et au retour du réseau
  setTimeout(() => lireSupAuto(false), 1500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) lireSupAuto(false); });
  window.addEventListener("online", () => lireSupAuto(false));
  // 4.9.60 — le premier tri (app.js) se fait avant que la carte soit chargée : on le refait avec la route
  if (tTexte.value.trim()) trier();
  lireImage().then((b) => { if (b) chargerBlob(b, false); else rafraichir(); });
})();
