/* Étoiles (perturbations), bonus cumulés et distribution sur les contrôles */
(function () {
  const MAX = 5;
  const RETRAIT = 4; // points de bonus bloqués par étoile : modifiable
  const CTRL = { cc1: "Contrôle 1", cc2: "Contrôle 2", cc3: "Contrôle 3", cc4: "Contrôle 4" };
  window.plafondBonus = () => 20; // plafond du cumul des bonus
  const num = (v) => (v === "" || v == null || isNaN(parseFloat(v)) ? null : parseFloat(v));
  const note = (s, sem, c) => num(c === "cc3" ? (s.notes?.[sem]?.cc3 || s.notes?.[sem]?.tp) : s.notes?.[sem]?.[c]);
  const donnes = (s, sem, c) => (s.distributions || []).filter((d) => d.sem === sem && (!c || d.ctrl === c)).reduce((t, d) => t + d.pts, 0);
  // points retirés : ceux choisis à chaque étoile (4 si non précisé)
  const retires = (s) => Array.from({ length: Number(s.etoiles) || 0 }, (_, i) => s.perturbations?.[i]?.points ?? RETRAIT).reduce((a, b) => a + b, 0);
  const disponible = (s, sem) => Math.max(0, (num(s.notes?.[sem]?.cahier) || 0) - retires(s) - donnes(s, sem));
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
      Object.entries(CTRL).forEach(([k, v]) => c.append(el("option", { value: k, textContent: v })));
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
      (s.perturbations || []).forEach((p) => historique.append(el("li", { textContent: `${p.date} : ${p.motif} (−${p.points ?? RETRAIT})` })));
      const points = el("input", { type: "number", min: RETRAIT, max: 20, step: 0.25, value: RETRAIT, readOnly: n === 0, style: "width:80px" });
      const changer = (pas) => {
        if (!permis(mdp)) return;
        const nouveau = Math.min(MAX, Math.max(0, n + pas));
        if (nouveau === n) return;
        const retrait = n === 0 ? RETRAIT : num(points.value);
        if (pas > 0 && (retrait === null || retrait < RETRAIT || retrait > 20)) return app.showToast(`Points à retirer : de ${RETRAIT} à 20.`);
        s.etoiles = nouveau;
        s.perturbations = s.perturbations || [];
        if (pas > 0) s.perturbations.push({ date: new Date().toLocaleDateString("fr-FR"), motif: motif.value, points: retrait });
        else s.perturbations.pop(); // retire la dernière étoile et son motif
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
      const ctrl = listeControles();
      const appliquer = (defaire) => {
        if (!permis(mdp)) return;
        const ok = defaire ? annuler([s], sem, ctrl.value) : distribuer(classe, [s], sem, ctrl.value, Date.now());
        app.showToast(ok ? (defaire ? "Distribution annulée." : "Bonus distribué.") : "Rien à modifier (pas de bonus disponible, note vide ou plafond atteint).");
        if (ok) { app.store.save(); ouvrir(mat); }
      };
      boite.append(
        el("b", { textContent: s.nom }),
        el("div", { textContent: "★".repeat(n) + "☆".repeat(MAX - n), style: "font-size:1.8rem;color:#d97706" }),
        el("div", { textContent: `${n} étoile(s) — retirés : ${retires(s)} — bonus cumulé : ${num(actuel) || 0} — disponible : ${disponible(s, sem)}` }),
        el("div", {}), 
        el("div", { textContent: "Motif : " }), motif, el("br"),
        el("div", { textContent: n === 0 ? "Points retirés par la 1re étoile :" : "Points retirés par cette étoile :" }), points, el("br"),
        el("button", { type: "button", textContent: "− étoile", onclick: () => changer(-1) }), " ",
        el("button", { type: "button", textContent: "+ étoile", onclick: () => changer(1) }), " ", mdp,
        historique,
        el("div", { textContent: "Semestre : " }), choixSem, " ", ajout, " ",
        el("button", { type: "button", textContent: "Cumuler le bonus", onclick: cumuler }), el("br"), ctrl, " ",
        el("button", { type: "button", textContent: "Distribuer", onclick: () => appliquer(false) }), " ",
        el("button", { type: "button", textContent: "Annuler la distribution", onclick: () => appliquer(true) }), el("br"),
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
