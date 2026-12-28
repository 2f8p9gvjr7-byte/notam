// Q-code : lit la liste publique des SUP AIP Métropole du SIA
const SOURCE = "https://www.sia.aviation-civile.gouv.fr/documents/supaip/aip/id/6";
const NOMS = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", laquo: "«", raquo: "»", ndash: "–", mdash: "—", deg: "°" };
const ACCENTS = { acute: 0x301, grave: 0x300, circ: 0x302, uml: 0x308, cedil: 0x327 };

function entites(t) {
  return t.replace(/&(?:#(\d{1,6})|([a-z]+));/gi, (tout, code, nom) => {
    if (code) return String.fromCodePoint(+code);
    if (NOMS[nom]) return NOMS[nom];
    const a = nom.match(/^([a-z])(acute|grave|circ|uml|cedil)$/i);
    return a ? (a[1] + String.fromCodePoint(ACCENTS[a[2]])).normalize("NFC") : tout;
  });
}

function lirePage(html) {
  const h = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, " ");
  const texte = (x) => entites(x.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
  const pdf = {};
  const lien = /<a\b[^>]*\/documents\/download\/f\/d\/(\d{1,12})[^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of h.matchAll(lien)) {
    const n = texte(m[2]).match(/(\d{1,3})\s*\/\s*(20\d{2})/);
    if (n) pdf[+n[2] * 1000 + +n[1]] = m[1];
  }
  return { texte: texte(h), pdf };
}

module.exports = async (req, res) => {
  const envoyer = (code, corps, cache) => {
    res.statusCode = code;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", cache);
    res.end(JSON.stringify(corps));
  };
  try {
    const r = await fetch(SOURCE, { headers: { "User-Agent": "Q-code/4.9 (liste des SUP AIP)", Accept: "text/html" }, signal: AbortSignal.timeout(25000) });
    if (!r.ok) return envoyer(502, { erreur: "le site du SIA a répondu " + r.status }, "no-store");
    const p = lirePage(await r.text());
    if (!/SUP AIP METROPOLE/i.test(p.texte) || !/Valide du/i.test(p.texte)) return envoyer(502, { erreur: "liste introuvable dans la page du SIA" }, "no-store");
    envoyer(200, { type: "qcode-supaip", source: SOURCE, lu: new Date().toISOString(), texte: p.texte, pdf: p.pdf }, "public, max-age=0, s-maxage=10800");
  } catch (e) {
    envoyer(502, { erreur: "site du SIA injoignable" }, "no-store");
  }
};
module.exports.lirePage = lirePage;
