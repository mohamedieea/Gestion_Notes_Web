/* Remplit les modèles Massar sans les reconstruire */
const CLE = "gestion_notes_ibn_alyassamine_v8";
const COLS = { G: (n) => n.cc1, I: (n) => n.cc2, K: (n) => (n.cc3 !== "" && n.cc3 != null ? n.cc3 : n.tp), M: (n) => n.cc4, O: (n) => n.activite };
const SH = "xl/worksheets/sheet1.xml";
const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
const texte = (map, ref) => map.get(ref)?.textContent.trim() || "";

async function remplir(donnees, eleves) {
  const zip = await JSZip.loadAsync(donnees);
  const d = xml(await zip.file(SH).async("string"));
  const map = new Map(Array.from(d.getElementsByTagName("c"), (c) => [c.getAttribute("r"), c]));
  const classe = texte(map, "I9"), sem = texte(map, "D11").includes("الثانية") ? "S2" : "S1";
  if (!classe) throw new Error("ce fichier n’est pas un modèle Massar");
  const parCode = new Map(eleves.map((e) => [String(e.matricule).trim().toUpperCase(), e]));
  let trouves = 0, notes = 0; const absents = [];
  for (const row of Array.from(d.getElementsByTagName("row"))) {
    const r = +row.getAttribute("r");
    const code = r >= 18 ? texte(map, "C" + r).toUpperCase() : "";
    if (!code) continue;
    const e = parCode.get(code);
    if (!e) { absents.push(code); continue; }
    trouves++;
    for (const c of Array.from(row.children)) {
      const f = COLS[c.getAttribute("r").replace(/\d+/, "")];
      if (!f) continue;
      const v = parseFloat(String(f(e.notes?.[sem] || {}) ?? "").replace(",", "."));
      if (isNaN(v) || v < 0 || v > 20) continue; // sinon la valeur du modèle reste
      c.textContent = ""; c.setAttribute("t", "n");
      const el = d.createElementNS(d.documentElement.namespaceURI, "v");
      el.textContent = v; c.appendChild(el); notes++;
    }
  }
  const feuille = new XMLSerializer().serializeToString(d);
  zip.file(SH, feuille);
  return { zip, feuille, classe, sem, trouves, notes, absents };
}

async function reunir(lots) {
  const base = lots[0].zip, noms = [];
  let wb = await base.file("xl/workbook.xml").async("string");
  let rels = await base.file("xl/_rels/workbook.xml.rels").async("string");
  let types = await base.file("[Content_Types].xml").async("string");
  const nom = (l) => {
    let n = `${l.classe}_${l.sem}`.replace(/[\\\/?*\[\]:&<>"']/g, "-").slice(0, 28), i = 2, x = n;
    while (noms.includes(x)) x = `${n}_${i++}`;
    noms.push(x); return x;
  };
  wb = wb.replace(/<workbookProtection[^>]*\/>/, "").replace(/<definedNames>[\s\S]*?<\/definedNames>/, "").replace('name="NotesCC"', `name="${nom(lots[0])}"`);
  lots.slice(1).forEach((l, i) => {
    const k = i + 3;
    base.file(`xl/worksheets/sheet${k}.xml`, l.feuille.replace(/tabSelected="(1|true)"/, ""));
    wb = wb.replace("</sheets>", `<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" name="${nom(l)}" sheetId="${k}" r:id="rIdC${k}"/></sheets>`);
    rels = rels.replace("</Relationships>", `<Relationship Id="rIdC${k}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/xl/worksheets/sheet${k}.xml"/></Relationships>`);
    types = types.replace("</Types>", `<Override PartName="/xl/worksheets/sheet${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`);
  });
  base.file("xl/workbook.xml", wb); base.file("xl/_rels/workbook.xml.rels", rels); base.file("[Content_Types].xml", types);
  return base;
}

async function sauver(zip, nom) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await zip.generateAsync({ type: "blob", compression: "DEFLATE" }));
  a.download = nom; a.click();
}

async function lancer(unSeul) {
  const log = document.getElementById("log");
  try {
    const fichiers = [...document.getElementById("f").files];
    if (!fichiers.length) return (log.textContent = "Choisissez au moins un fichier.");
    const eleves = Object.values(JSON.parse(localStorage.getItem(CLE) || "{}").students || {}).flat();
    if (!eleves.length) return (log.textContent = "Aucun élève trouvé : ouvrez d’abord l’application et chargez vos classes.");
    const lots = [];
    for (const f of fichiers) lots.push({ ...(await remplir(await f.arrayBuffer(), eleves)), fichier: f.name });
    log.textContent = lots.map((l) => `${l.classe} (${l.sem}) : ${l.trouves} élèves, ${l.notes} notes` + (l.absents.length ? `. Absents de l’application : ${l.absents.join(", ")}` : "")).join("\n");
    if (unSeul) await sauver(await reunir(lots), "Massar_toutes_classes.xlsx");
    else for (const l of lots) await sauver(l.zip, l.fichier);
  } catch (e) { log.textContent = "Erreur : " + e.message; }
}
document.getElementById("sep").onclick = () => lancer(false);
document.getElementById("one").onclick = () => lancer(true);
