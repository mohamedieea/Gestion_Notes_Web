/* Points des quiz : une partie sur l'Activité, une partie sur le Bonus */
(function () {
  const BASE = 12, MAX_ACT = 4, MAX_BONUS = 8, ESSAIS = 2;
  // [score minimum sur 20, points Activité, points Bonus]
  const PALIERS = [[18, 0.5, 1], [14, 0.25, 0.5], [10, 0.25, 0]];
  const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const num = (v) => (isNaN(parseFloat(v)) ? null : parseFloat(v));

  function meilleurs(s) {
    return Object.entries(s.quiz_essais_by_quiz || {}).map(([cle, essais]) => {
      const notes = (Array.isArray(essais) ? essais : []).slice(0, ESSAIS).map(num).filter((v) => v !== null);
      return [cle, notes.length ? Math.max(...notes) : 0];
    });
  }
  const cumul = (s, sem, champ) => Object.values(s.quiz_valides || {}).filter((v) => v.sem === sem).reduce((t, v) => t + v[champ], 0);

  // ajoute seulement ce qui n'a pas encore été compté
  function valider(s, sem) {
    let act = 0, bonus = 0;
    const valides = (s.quiz_valides = s.quiz_valides || {});
    meilleurs(s).forEach(([cle, score]) => {
      const p = PALIERS.find((x) => score >= x[0]), deja = valides[cle] || { sem, act: 0, bonus: 0 };
      if (!p || deja.sem !== sem) return;
      const n = (s.notes = s.notes || {})[sem] = s.notes[sem] || {};
      const actuel = num(n.activite) ?? BASE, ancienBonus = num(n.cahier) || 0;
      const a = Math.max(0, Math.min(p[1] - deja.act, MAX_ACT - cumul(s, sem, "act"), 20 - actuel));
      const b = Math.max(0, Math.min(p[2] - deja.bonus, MAX_BONUS - cumul(s, sem, "bonus"), 20 - ancienBonus));
      if (!a && !b) return;
      n.activite = String(actuel + a); n.cahier = String(ancienBonus + b);
      valides[cle] = { sem, act: deja.act + a, bonus: deja.bonus + b };
      act += a; bonus += b;
    });
    return { act, bonus };
  }

  function professeur() {
    const app = window.app;
    if (!app) return;
    const sem = el("select", { style: "padding:9px;border-radius:8px" });
    ["S1", "S2"].forEach((x) => sem.append(el("option", { value: x, textContent: x })));
    const bouton = el("button", { type: "button", textContent: "🎯 Valider les points des quiz", style: "background:#6d28d9;color:#fff;border:0;border-radius:24px;padding:12px 18px;cursor:pointer" });
    bouton.onclick = async () => {
      if (window.prompt("Mot de passe TP :") !== String(app.store.state.config?.password_tp || "2412")) return app.showToast("❌ Mot de passe TP incorrect.");
      bouton.disabled = true;
      try {
        if (!(await app.store.syncFromCloud())) throw new Error("base en ligne inaccessible");
        const eleves = Object.values(app.store.state.students || {}).flat();
        // aperçu sur une copie avant de modifier les notes
        const apercu = eleves.map((s) => valider(JSON.parse(JSON.stringify(s)), sem.value)).filter((r) => r.act || r.bonus);
        if (!apercu.length) return app.showToast("Aucun nouveau point à valider.");
        const total = (k) => apercu.reduce((t, r) => t + r[k], 0);
        if (!window.confirm(`${sem.value} : ${apercu.length} élève(s), +${total("act")} en Activité et +${total("bonus")} en Bonus. Valider ?`)) return;
        eleves.forEach((s) => valider(s, sem.value));
        await app.store.saveAndSync();
        app.refreshAllViews();
        app.showToast("Points des quiz enregistrés.");
      } catch (e) { window.alert("Non enregistré : " + e.message); }
      finally { bouton.disabled = false; }
    };
    const zone = el("div", { style: "position:fixed;right:14px;bottom:70px;z-index:998;display:flex;gap:6px" });
    zone.append(sem, bouton); document.body.append(zone);
  }

  function eleve(barre) {
    const zone = el("p", { style: "margin:10px 0;font-weight:600" });
    barre.after(zone);
    new MutationObserver(() => {
      if (typeof currentStudent === "undefined" || !currentStudent) return (zone.textContent = "");
      const n = meilleurs(currentStudent).filter((x) => x[1] >= 10).length;
      const badge = n >= 15 ? "🥇" : n >= 10 ? "🥈" : n >= 5 ? "🥉" : "";
      const suivant = [5, 10, 15].find((x) => x > n);
      zone.textContent = `${badge} ${n} quiz réussi(s)` + (suivant ? ` — encore ${suivant - n} pour le prochain badge.` : " — bravo !");
    }).observe(barre, { childList: true });
  }

  const demarrer = () => {
    const barre = document.getElementById("st-notes-bar");
    if (barre) eleve(barre); else professeur();
  };
  if (document.getElementById("st-notes-bar") || document.readyState === "complete") demarrer();
  else window.addEventListener("load", demarrer);
})();
