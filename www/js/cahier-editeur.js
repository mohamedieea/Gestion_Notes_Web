/* Éditeur simple du contenu du cahier de textes, par module */
(function () {
  const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants); return e; };
  let brouillon = [], actif = "", modifie = false, fond, onglets, liste, etat;
  const marquer = () => { modifie = true; etat.textContent = "Modifications non enregistrées"; };
  const bouton = (texte, action, couleur = "#334155") => {
    const b = el("button", { type: "button", textContent: texte, onclick: action });
    b.style.cssText = `background:${couleur};color:#fff;border:0;border-radius:8px;padding:8px 12px;margin:3px;cursor:pointer`;
    return b;
  };

  const SUFFIXE = /\s*[—–-]\s*Séance\s*\d+\s*\/\s*\d+\s*$/i;
  const base = (titre) => (titre || "").replace(SUFFIXE, "").trim();
  const duModule = () => brouillon.filter((s) => s.module === actif);
  let auto;
  // renumérote « — Séance x/y » pour les séances voisines portant le même titre
  function renumeroter() {
    if (!auto.checked) return;
    const l = duModule();
    for (let i = 0, j; i < l.length; i = j) {
      for (j = i + 1; j < l.length && SUFFIXE.test(l[i].titre) && SUFFIXE.test(l[j].titre) && base(l[j].titre) === base(l[i].titre); j++);
      if (SUFFIXE.test(l[i].titre)) l.slice(i, j).forEach((s, k) => { s.titre = `${base(s.titre)} — Séance ${k + 1}/${j - i}`; });
    }
  }
  // place la séance au rang voulu (0 = début) dans le module affiché
  function placer(s, rang) {
    const k = brouillon.indexOf(s);
    if (k >= 0) brouillon.splice(k, 1);
    const l = duModule();
    const ou = rang < l.length ? brouillon.indexOf(l[rang]) : l.length ? brouillon.indexOf(l[l.length - 1]) + 1 : brouillon.length;
    brouillon.splice(ou, 0, s);
  }
  function changer() { renumeroter(); marquer(); dessiner(); }
  function inserer(rang, copie) {
    if (!actif) return;
    const l = duModule(), voisin = l[rang - 1] || l[rang];
    const titre = copie ? copie.titre : voisin && SUFFIXE.test(voisin.titre) ? `${base(voisin.titre)} — Séance 1/1` : "Nouvelle séance";
    const s = { id: `S-${Date.now()}`, module: actif, titre, contenu: copie ? copie.contenu : "" };
    placer(s, rang); changer();
    const carte = liste.querySelector(`[data-id="${s.id}"]`);
    carte.scrollIntoView({ block: "center" }); carte.querySelector("input.titre").select();
  }

  function dessiner() {
    const modules = [...new Set(brouillon.map((s) => s.module))];
    if (!modules.includes(actif)) actif = modules[0] || "";
    onglets.replaceChildren(...modules.map((m) => bouton(m, () => { actif = m; dessiner(); }, m === actif ? "#1d4ed8" : "#64748b")));
    const seances = duModule();
    const ici = (rang) => {
      const b = bouton("➕ Insérer une séance ici", () => inserer(rang), "#0d9488");
      b.style.cssText += ";display:block;margin:4px auto;padding:3px 14px";
      return b;
    };
    liste.replaceChildren(ici(0), ...seances.flatMap((s, i) => {
      const titre = el("input", { className: "titre", value: s.titre || "",
        oninput: () => { s.titre = titre.value; marquer(); },
        onchange: () => { renumeroter(); liste.querySelectorAll("[data-id]").forEach((c, k) => { c.querySelector("input.titre").value = duModule()[k].titre; }); } });
      const contenu = el("textarea", { value: s.contenu || "", rows: 2, oninput: () => { s.contenu = contenu.value; marquer(); } });
      const rang = el("input", { type: "number", min: 1, max: seances.length, value: i + 1, title: "Changer la position",
        onchange: () => { placer(s, Math.max(0, Math.min(seances.length, Number(rang.value) || 1) - 1)); changer(); } });
      titre.style.cssText = "flex:1 1 260px;padding:8px;font:inherit;font-weight:600";
      contenu.style.cssText = "flex:2 1 340px;padding:8px;font:inherit";
      rang.style.cssText = "width:60px;padding:8px;font:inherit";
      let sur = false;
      const suppr = bouton("🗑", () => {
        if (!sur) { sur = true; suppr.textContent = "Confirmer ?"; return; }
        brouillon.splice(brouillon.indexOf(s), 1); changer();
      }, "#b91c1c");
      const carte = el("div", {}, rang, titre, contenu,
        bouton("▲", () => { if (i) { placer(s, i - 1); changer(); } }),
        bouton("▼", () => { if (i < seances.length - 1) { placer(s, i + 1); changer(); } }),
        bouton("⧉ Copier", () => inserer(i + 1, s)), suppr);
      carte.dataset.id = s.id;
      carte.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;align-items:center;border:1px solid #cbd5e1;border-radius:10px;padding:8px";
      return [carte, ici(i + 1)];
    }));
  }

  function enregistrer() {
    window.app.store.state.dictionnaire_seances = brouillon.map((s) => ({ ...s }));
    window.app.store.save();
    window.app.populateSeanceDropdowns();
    modifie = false; etat.textContent = "Enregistré ✔";
  }

  function ouvrir() {
    brouillon = window.app.store.state.dictionnaire_seances.map((s) => ({ ...s }));
    modifie = false;
    onglets = el("div"); liste = el("div"); etat = el("span");
    let quitter = false;
    const fermer = bouton("Fermer", () => {
      if (modifie && !quitter) { quitter = true; fermer.textContent = "Fermer sans enregistrer ?"; return; }
      fond.remove();
    });
    auto = el("input", { type: "checkbox", checked: true, onchange: () => { if (auto.checked) changer(); } });
    const barre = el("div", {},
      bouton("⤒ Ajouter au début", () => inserer(0)), bouton("⤓ Ajouter à la fin", () => inserer(duModule().length)),
      bouton("💾 Enregistrer", enregistrer, "#047857"), fermer,
      el("label", {}, auto, " Renuméroter « Séance x/y » "), etat);
    barre.style.cssText = "position:sticky;top:0;z-index:1;background:#fff;padding:8px 0";
    const boite = el("div", {}, barre, el("h3", { textContent: "Contenu du cahier de textes" }), onglets, liste);
    boite.style.cssText = "background:#fff;color:#0f172a;max-width:1300px;margin:auto;padding:0 14px 30px;min-height:100%";
    fond = el("div", {}, boite);
    fond.style.cssText = "position:fixed;inset:0;z-index:9999;background:#0008;overflow:auto";
    document.body.append(fond);
    dessiner();
  }

  const repere = document.getElementById("btn-abs-modifier-seance");
  if (repere) repere.after(bouton("✏️ Modifier les 4 modules", ouvrir, "#1d4ed8"));
})();
