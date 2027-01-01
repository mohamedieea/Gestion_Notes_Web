/* Étoiles de punition (plan des postes) : chaque étoile réduit le bonus qu’on peut attribuer */
(function () {
  const MAX = 5, RETRAIT = 4; // 1 étoile = 4 points de bonus en moins sur 20
  window.plafondBonus = (s) => Math.max(0, 20 - RETRAIT * (Number(s?.etoiles) || 0));
  const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  let autorise = false, depart = null, boite = null;

  function demarrer() {
    const app = window.app, section = document.getElementById("tab-plan");
    if (!app || !section) return;
    const trouver = (mat) => app.store.getClassStudents(document.getElementById("pp-cls").value).find((s) => s.matricule === mat);
    const fermer = () => { boite?.remove(); boite = null; };

    function badges() {
      section.querySelectorAll(".pp-el").forEach((j) => {
        const n = Number(trouver(j.dataset.mat)?.etoiles) || 0, vu = j.querySelector(".pp-etoiles");
        const texte = "★".repeat(n);
        if (vu && vu.textContent === texte) return;
        vu?.remove();
        if (n) j.append(el("span", { className: "pp-etoiles", textContent: texte, style: "display:block;color:#fde047;font-size:.7rem" }));
      });
    }

    function permis(mdp) {
      if (!autorise) autorise = mdp.value === String(app.store.state.config?.password_tp || "2412");
      if (!autorise) app.showToast("❌ Mot de passe TP incorrect.");
      return autorise;
    }

    function ouvrir(mat) {
      fermer();
      const s = trouver(mat);
      if (!s) return;
      const sem = "S" + (document.getElementById("tp-semestre")?.value || "1");
      const n = Number(s.etoiles) || 0, plafond = window.plafondBonus(s), actuel = s.notes?.[sem]?.cahier ?? "";
      boite = el("div", { style: "position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:9999;width:min(420px,94vw);background:#fff;color:#0f172a;border:2px solid #14324a;border-radius:12px;padding:12px;box-shadow:0 8px 30px #0005;text-align:center" });
      const mdp = el("input", { type: "password", placeholder: "Mot de passe TP", hidden: autorise });
      const motif = el("select");
      ["Bavardage", "Téléphone", "Déplacement sans autorisation", "Manque de respect", "Usage interdit du poste", "Autre"].forEach((m) => motif.append(el("option", { textContent: m, value: m })));
      const historique = el("ul", { style: "text-align:left;max-height:110px;overflow:auto;margin:6px 0" });
      (s.perturbations || []).forEach((p) => historique.append(el("li", { textContent: `${p.date} : ${p.motif}` })));
      const changer = (pas) => {
        if (!permis(mdp)) return;
        const nouveau = Math.min(MAX, Math.max(0, n + pas));
        if (nouveau === n) return;
        s.etoiles = nouveau;
        s.perturbations = s.perturbations || [];
        if (pas > 0) s.perturbations.push({ date: new Date().toLocaleDateString("fr-FR"), motif: motif.value });
        else s.perturbations.pop(); // retire la dernière étoile et son motif
        app.store.save(); ouvrir(mat); badges();
      };
      const note = el("input", { type: "number", min: 0, max: plafond, step: 0.25, value: actuel, style: "width:80px" });
      const donner = () => {
        const v = note.value;
        if (v === "" || Number(v) < 0 || Number(v) > plafond) return app.showToast(`Bonus possible : de 0 à ${plafond}/20.`);
        if (!permis(mdp)) return;
        (s.notes[sem] = s.notes[sem] || {}).cahier = v;
        app.store.save(); app.showToast(`Bonus ${v}/20 attribué à ${s.nom}.`); ouvrir(mat);
      };
      boite.append(
        el("b", { textContent: s.nom }),
        el("div", { textContent: "★".repeat(n) + "☆".repeat(MAX - n), style: "font-size:1.8rem;color:#d97706" }),
        el("div", { textContent: `${n} étoile(s) — bonus possible : ${plafond}/20` }),
        el("div", { textContent: Number(actuel) > plafond ? `⚠️ Bonus actuel (${actuel}) supérieur au plafond.` : "", style: "color:#b91c1c" }),
        el("div", { textContent: "Motif : " }), motif, el("br"),
        el("button", { type: "button", textContent: "− étoile", onclick: () => changer(-1) }), " ",
        el("button", { type: "button", textContent: "+ étoile", onclick: () => changer(1) }), " ", mdp,
        historique,
        el("div", { textContent: `Bonus (${sem}) : ` }), note, " ",
        el("button", { type: "button", textContent: "Attribuer", onclick: donner }), " ",
        el("button", { type: "button", textContent: "Fermer", onclick: fermer })
      );
      document.body.append(boite);
    }

    // en phase de capture : le plan redessine les jetons au relâchement
    section.addEventListener("pointerdown", (e) => {
      const j = e.target.closest(".pp-el");
      depart = j ? { mat: j.dataset.mat, x: e.clientX, y: e.clientY } : null;
    }, true);
    document.addEventListener("pointerup", (e) => {
      if (depart && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) <= 8) ouvrir(depart.mat);
      depart = null;
    }, true);
    new MutationObserver(badges).observe(section, { childList: true, subtree: true });
    badges();
  }
  // « Plan des postes » est construit au chargement complet de la page
  if (document.readyState === "complete") demarrer();
  else window.addEventListener("load", demarrer);
})();
