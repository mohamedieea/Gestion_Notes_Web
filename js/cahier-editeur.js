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

  function dessiner() {
    const modules = [...new Set(brouillon.map((s) => s.module))];
    if (!modules.includes(actif)) actif = modules[0] || "";
    onglets.replaceChildren(...modules.map((m) => bouton(m, () => { actif = m; dessiner(); }, m === actif ? "#1d4ed8" : "#64748b")));
    const seances = brouillon.filter((s) => s.module === actif);
    liste.replaceChildren(...seances.map((s, i) => {
      const titre = el("input", { value: s.titre || "", oninput: () => { s.titre = titre.value; marquer(); } });
      const contenu = el("textarea", { value: s.contenu || "", rows: 3, oninput: () => { s.contenu = contenu.value; marquer(); } });
      titre.style.cssText = contenu.style.cssText = "width:100%;box-sizing:border-box;padding:8px;margin:4px 0;font:inherit";
      const deplacer = (pas) => {
        const autre = seances[i + pas];
        if (!autre) return;
        const a = brouillon.indexOf(s), b = brouillon.indexOf(autre);
        [brouillon[a], brouillon[b]] = [autre, s]; marquer(); dessiner();
      };
      let sur = false;
      const suppr = bouton("Supprimer", () => {
        if (!sur) { sur = true; suppr.textContent = "Confirmer ?"; return; }
        brouillon.splice(brouillon.indexOf(s), 1); marquer(); dessiner();
      }, "#b91c1c");
      const carte = el("div", {}, el("b", { textContent: `Séance ${i + 1}` }), titre, contenu, bouton("▲", () => deplacer(-1)), bouton("▼", () => deplacer(1)), suppr);
      carte.style.cssText = "border:1px solid #cbd5e1;border-radius:10px;padding:10px;margin:10px 0";
      return carte;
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
    const barre = el("div", {}, bouton("➕ Ajouter une séance", () => {
      if (!actif) return;
      brouillon.push({ id: `S-${Date.now()}`, module: actif, titre: "Nouvelle séance", contenu: "" });
      marquer(); dessiner(); liste.lastChild.scrollIntoView();
    }), bouton("💾 Enregistrer", enregistrer, "#047857"), fermer, etat);
    barre.style.cssText = "position:sticky;top:0;background:#fff;padding:8px 0";
    const boite = el("div", {}, barre, el("h3", { textContent: "Contenu du cahier de textes" }), onglets, liste);
    boite.style.cssText = "background:#fff;color:#0f172a;max-width:760px;margin:auto;padding:0 14px 30px;min-height:100%";
    fond = el("div", {}, boite);
    fond.style.cssText = "position:fixed;inset:0;z-index:9999;background:#0008;overflow:auto";
    document.body.append(fond);
    dessiner();
  }

  const repere = document.getElementById("btn-abs-modifier-seance");
  if (repere) repere.after(bouton("✏️ Modifier les 4 modules", ouvrir, "#1d4ed8"));
})();
