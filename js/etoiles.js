/* Étoiles (perturbations), bonus cumulés et distribution sur les contrôles */
(function () {
  const MAX = 5;
  const RETRAIT = 4; // points de bonus bloqués par étoile : modifiable
  const CTRL = { cc1: "Contrôle 1", cc2: "Contrôle 2", cc3: "Contrôle 3", cc4: "Contrôle 4" };
  window.plafondBonus = () => 20; // plafond du cumul des bonus
  const num = (v) => (v === "" || v == null || isNaN(parseFloat(v)) ? null : parseFloat(v));
  const note = (s, sem, c) => num(c === "cc3" ? (s.notes?.[sem]?.cc3 || s.notes?.[sem]?.tp) : s.notes?.[sem]?.[c]);
  const donnes = (s, sem, c) => (s.distributions || []).filter((d) => d.sem === sem && (!c || d.ctrl === c)).reduce((t, d) => t + d.pts, 0);
  // points retirés : ceux choisis à chaque étoile (4 si non précisé), par semestre
  const retires = (s, sem) => Array.from({ length: Number(s.etoiles) || 0 }, (_, i) => s.perturbations?.[i] || {})
    .filter((p) => (p.sem || "S1") === sem).reduce((t, p) => t + (p.points ?? RETRAIT), 0);
  const preleves = (s, sem) => (s.perturbations || []).filter((p) => (p.sem || "S1") === sem)
    .flatMap((p) => p.prel || []).concat((s.prelevements || []).filter((x) => x.sem === sem))
    .reduce((t, x) => t + x.pts, 0);
  const solde = (s, sem) => (num(s.notes?.[sem]?.cahier) || 0) - retires(s, sem) + preleves(s, sem) - donnes(s, sem);
  const disponible = (s, sem) => Math.max(0, solde(s, sem));
  // bonus insuffisant : on retire le manque sur Contrôle 3, Contrôle 4 ou Activité seulement
  const RETRAIT_SUR = { activite: "Activité", cc3: "Contrôle 3", cc4: "Contrôle 4" };
  function prelever(s, sem, premier, manque) {
    const prel = [];
    [premier, ...Object.keys(RETRAIT_SUR).filter((c) => c !== premier)].forEach((c) => {
      const v = note(s, sem, c), pts = v === null ? 0 : Math.min(v, manque);
      if (pts <= 0) return;
      ecrire(s, sem, c, v - pts); prel.push({ ctrl: c, pts }); manque -= pts;
    });
    return prel;
  }
  // après les bonus : retire les soldes négatifs
  function appliquerRetraits(cibles, sem, premier, lot) {
    let n = 0;
    cibles.forEach((s) => {
      if (solde(s, sem) >= 0) return;
      const pris = prelever(s, sem, premier, -solde(s, sem));
      (s.prelevements = s.prelevements || []).push(...pris.map((x) => ({ ...x, sem, lot })));
      if (pris.length) n++;
    });
    return n;
  }
  // remet sur la note un retrait enregistré (x.pts peut être rendu en partie)
  function remettre(s, x, pts) {
    const v = note(s, x.sem, x.ctrl);
    if (v !== null) ecrire(s, x.sem, x.ctrl, Math.min(20, v + pts));
    x.pts -= pts;
    if (x.pts <= 0) s.prelevements.splice(s.prelevements.indexOf(x), 1);
  }
  function annulerRetraits(cibles, sem) {
    const dernier = Math.max(0, ...cibles.flatMap((s) => (s.prelevements || []).filter((x) => x.sem === sem).map((x) => x.lot)));
    cibles.forEach((s) => (s.prelevements || []).filter((x) => x.sem === sem && x.lot === dernier).forEach((x) => remettre(s, x, x.pts)));
    return dernier > 0;
  }
  // étoile retirée : rend ce qui n'est plus dû
  function restituer(s, sem) {
    [...(s.prelevements || [])].filter((x) => x.sem === sem).reverse().forEach((x) => {
      if (solde(s, sem) > 0) remettre(s, x, Math.min(x.pts, solde(s, sem)));
    });
  }
  const rendre = (s, p) => (p?.prel || []).forEach((x) => {
    const v = note(s, p.sem, x.ctrl);
    if (v !== null) ecrire(s, p.sem, x.ctrl, Math.min(20, v + x.pts));
  });
  // 3e meilleure note de la classe, calculée sans les bonus déjà distribués
  const seuil = (classe, sem, c) => {
    const v = classe.map((s) => [note(s, sem, c), donnes(s, sem, c)]).filter((x) => x[0] !== null).map((x) => x[0] - x[1]).sort((x, y) => y - x);
    return v.length ? v[Math.min(2, v.length - 1)] : null;
  };
  const ecrire = (s, sem, c, v) => { s.notes[sem][c] = String(v); if (c === "cc3") s.notes[sem].tp = String(v); };
  function distribuer(classe, cibles, sem, c, lot) {
    const limite = seuil(classe, sem, c);
    let n = 0;
    cibles.forEach((s) => {
      const v = note(s, sem, c);
      if (v === null || limite === null) return;
      const pts = Math.floor(Math.min(disponible(s, sem), limite - v) * 4) / 4;
      if (pts <= 0) return;
      ecrire(s, sem, c, v + pts);
      (s.distributions = s.distributions || []).push({ sem, ctrl: c, pts, lot });
      n++;
    });
    return n;
  }
  const BASE = 12, HAUT = 15; // note d'Activité de départ, et seuil « bon élève »
  // si tous les contrôles saisis dépassent 15, le bonus monte l'Activité vers leur moyenne
  function equilibrer(cibles, sem, lot) {
    let n = 0;
    cibles.forEach((s) => {
      const notes = Object.keys(CTRL).map((c) => note(s, sem, c)).filter((v) => v !== null);
      const act = note(s, sem, "activite");
      if (!notes.length || act === null || !notes.every((v) => v > HAUT)) return;
      const moyenne = notes.reduce((a, b) => a + b, 0) / notes.length;
      const pts = Math.floor(Math.min(disponible(s, sem), moyenne - act) * 4) / 4;
      if (pts <= 0) return;
      ecrire(s, sem, "activite", act + pts);
      (s.distributions = s.distributions || []).push({ sem, ctrl: "activite", pts, lot });
      n++;
    });
    return n;
  }
  function annuler(cibles, sem, c) {
    const lots = cibles.flatMap((s) => (s.distributions || []).filter((d) => d.sem === sem && d.ctrl === c).map((d) => d.lot));
    const dernier = Math.max(0, ...lots);
    cibles.forEach((s) => (s.distributions || []).filter((d) => d.lot === dernier && d.sem === sem && d.ctrl === c).forEach((d) => {
      const v = note(s, sem, c);
      if (v !== null) ecrire(s, sem, c, v - d.pts);
      s.distributions.splice(s.distributions.indexOf(d), 1);
    }));
    return dernier > 0;
  }
  const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  let autorise = false, depart = null, boite = null, semestre = "S1";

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

    const listeControles = () => {
      const c = el("select");
      Object.entries(CTRL).filter(([k]) => k === "cc3" || k === "cc4").forEach(([k, v]) => c.append(el("option", { value: k, textContent: v })));
      return c;
    };

    // distribution à toute la classe
    const barre = section.querySelector(".pp-bar");
    if (barre) {
      const ctrl = listeControles(), sem = el("select");
      ["S1", "S2"].forEach((x) => sem.append(el("option", { value: x, textContent: x })));
      const lancer = (defaire) => {
        const classe = app.store.getClassStudents(document.getElementById("pp-cls").value);
        if (!autorise) autorise = window.prompt("Mot de passe TP :") === String(app.store.state.config?.password_tp || "2412");
        if (!autorise) return app.showToast("❌ Mot de passe TP incorrect.");
        if (!window.confirm(`${defaire ? "Annuler la dernière distribution" : "Distribuer les bonus"} — ${CTRL[ctrl.value]} (${sem.value}) ?`)) return;
        const r = defaire ? annuler(classe, sem.value, ctrl.value) : distribuer(classe, classe, sem.value, ctrl.value, Date.now());
        if (r) app.store.save();
        app.showToast(defaire ? (r ? "Distribution annulée." : "Rien à annuler.") : `${r} note(s) augmentée(s).`);
        fermer();
      };
      const autoriser = () => {
        if (!autorise) autorise = window.prompt("Mot de passe TP :") === String(app.store.state.config?.password_tp || "2412");
        if (!autorise) app.showToast("❌ Mot de passe TP incorrect.");
        return autorise;
      };
      const activite = (action) => {
        const classe = app.store.getClassStudents(document.getElementById("pp-cls").value), k = sem.value;
        if (!autoriser()) return;
        let r = 0;
        if (action === "base") {
          if (!window.confirm(`Mettre ${BASE} en Activité (${k}) aux élèves sans note ?`)) return;
          const zeros = window.confirm("Remplacer aussi les notes 0 ? (OK = oui, Annuler = non)");
          classe.forEach((s) => {
            const v = note(s, k, "activite");
            if (v !== null && !(zeros && v === 0)) return;
            (s.notes = s.notes || {})[k] = s.notes[k] || {};
            s.notes[k].activite = String(BASE); r++;
          });
        } else if (action === "equilibrer") {
          if (!window.confirm(`Équilibrer l’Activité (${k}) avec le bonus ?`)) return;
          r = equilibrer(classe, k, Date.now());
        } else r = annuler(classe, k, "activite") ? 1 : 0;
        if (r) app.store.save();
        app.showToast(!r ? "Aucune note à modifier." : action === "annuler" ? "Équilibrage annulé." : `${r} note(s) d’Activité modifiée(s).`);
        fermer();
      };
      [["Activité : base 12", "base"], ["⚖️ Équilibrer l’Activité", "equilibrer"], ["↩ Annuler l’équilibrage", "annuler"]]
        .forEach(([t, a]) => barre.append(el("button", { type: "button", textContent: t, onclick: () => activite(a) })));
      const premier = el("select");
      Object.entries(RETRAIT_SUR).forEach(([k, v]) => premier.append(el("option", { value: k, textContent: "Retirer d’abord sur " + v })));
      const retraits = (defaire) => {
        const classe = app.store.getClassStudents(document.getElementById("pp-cls").value), k = sem.value;
        if (!autoriser()) return;
        if (!window.confirm(`${defaire ? "Annuler les derniers retraits" : "Appliquer les retraits (les bonus sont-ils déjà distribués ?)"} — ${k}`)) return;
        const r = defaire ? annulerRetraits(classe, k) : appliquerRetraits(classe, k, premier.value, Date.now());
        if (r) app.store.save();
        app.showToast(!r ? "Aucune note à modifier." : defaire ? "Retraits annulés." : `${r} élève(s) : retrait appliqué.`);
        fermer();
      };
      barre.append(premier, el("button", { type: "button", textContent: "➖ Appliquer les retraits", onclick: () => retraits(false) }),
        el("button", { type: "button", textContent: "↩ Annuler les retraits", onclick: () => retraits(true) }));
      barre.append(sem, ctrl, el("button", { type: "button", textContent: "🎁 Distribuer les bonus", onclick: () => lancer(false) }),
        el("button", { type: "button", textContent: "↩ Annuler la distribution", onclick: () => lancer(true) }));
    }

    function ouvrir(mat) {
      fermer();
      const s = trouver(mat);
      if (!s) return;
      const sem = semestre, classe = app.store.getClassStudents(document.getElementById("pp-cls").value);
      const n = Number(s.etoiles) || 0, actuel = s.notes?.[sem]?.cahier ?? "";
      boite = el("div", { style: "position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:9999;width:min(420px,94vw);background:#fff;color:#0f172a;border:2px solid #14324a;border-radius:12px;padding:12px;box-shadow:0 8px 30px #0005;text-align:center" });
      const mdp = el("input", { type: "password", placeholder: "Mot de passe TP", hidden: autorise });
      const motif = el("select");
      ["Bavardage", "Téléphone", "Déplacement sans autorisation", "Manque de respect", "Usage interdit du poste", "Autre"].forEach((m) => motif.append(el("option", { textContent: m, value: m })));
      const historique = el("ul", { style: "text-align:left;max-height:110px;overflow:auto;margin:6px 0" });
      (s.perturbations || []).forEach((p) => historique.append(el("li", { textContent: `${p.date} : ${p.motif} (−${p.points ?? RETRAIT}${(p.prel || []).map((x) => `, ${x.pts} pris sur ${RETRAIT_SUR[x.ctrl]}`).join("")})` })));
      const points = el("input", { type: "number", min: RETRAIT, max: 20, step: 0.25, value: RETRAIT, readOnly: n === 0, style: "width:80px" });
      const changer = (pas) => {
        if (!permis(mdp)) return;
        const nouveau = Math.min(MAX, Math.max(0, n + pas));
        if (nouveau === n) return;
        const retrait = n === 0 ? RETRAIT : num(points.value);
        if (pas > 0 && (retrait === null || retrait < RETRAIT || retrait > 20)) return app.showToast(`Points à retirer : de ${RETRAIT} à 20.`);
        s.etoiles = nouveau;
        s.perturbations = s.perturbations || [];
        if (pas > 0) {
          (s.notes = s.notes || {})[sem] = s.notes[sem] || {};
          s.perturbations[n] = { date: new Date().toLocaleDateString("fr-FR"), motif: motif.value, points: retrait, sem };
        } else {
          rendre(s, s.perturbations[n - 1]); // rend les points pris sur les notes
          s.perturbations.length = n - 1;
          restituer(s, sem);
        }
        app.store.save(); ouvrir(mat); badges();
      };
      const ajout = el("input", { type: "number", min: 0, max: 20, step: 0.25, placeholder: "+ points", style: "width:90px" });
      const cumuler = () => {
        const v = num(ajout.value), total = (num(actuel) || 0) + (v || 0);
        if (v === null || v <= 0 || total > 20) return app.showToast("Le cumul des bonus doit rester entre 0 et 20.");
        if (!permis(mdp)) return;
        (s.notes[sem] = s.notes[sem] || {}).cahier = String(total);
        app.store.save(); ouvrir(mat);
      };
      const choixSem = el("select");
      ["S1", "S2"].forEach((x) => choixSem.append(el("option", { value: x, textContent: x })));
      choixSem.value = sem; choixSem.onchange = () => { semestre = choixSem.value; ouvrir(mat); };
      boite.append(
        el("b", { textContent: s.nom }),
        el("div", { textContent: "★".repeat(n) + "☆".repeat(MAX - n), style: "font-size:1.8rem;color:#d97706" }),
        el("div", { textContent: `${n} étoile(s) — retirés (${sem}) : ${retires(s, sem)} — bonus cumulé : ${num(actuel) || 0} — disponible : ${solde(s, sem)}` }),
        el("div", {}), 
        el("div", { textContent: "Motif : " }), motif, el("br"),
        el("div", { textContent: n === 0 ? "Points retirés par la 1re étoile :" : "Points retirés par cette étoile :" }), points, el("br"),
        el("div", { textContent: solde(s, sem) < 0 ? `À retirer après les bonus : ${solde(s, sem)}` : "", style: "color:#b91c1c;font-weight:700" }),
        el("button", { type: "button", textContent: "− étoile", onclick: () => changer(-1) }), " ",
        el("button", { type: "button", textContent: "+ étoile", onclick: () => changer(1) }), " ", mdp,
        historique,
        el("div", { textContent: "Semestre : " }), choixSem, " ", ajout, " ",
        el("button", { type: "button", textContent: "Cumuler le bonus", onclick: cumuler }), el("br"),
        el("button", { type: "button", textContent: "Fermer", onclick: fermer })
      );
      document.body.append(boite);
    }

    // le panneau ne doit pas rester ouvert sur une autre page
    document.addEventListener("click", (e) => { if (e.target.closest(".nav-btn")) fermer(); }, true);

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
