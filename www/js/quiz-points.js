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
    // validation automatique à l'ouverture : seuls les points pas encore comptés sont ajoutés
    const CLE = "gn_semestre_quiz";
    sem.value = localStorage.getItem(CLE) || "S1";
    sem.onchange = () => { localStorage.setItem(CLE, sem.value); app.showToast(`Quiz : ${sem.value} à la prochaine ouverture.`); };
    const bouton = el("span", { textContent: "🎯 Quiz : validation automatique", style: "align-self:center;font-weight:600" });
    async function auto(essais) {
      const k = sem.value;
      if (window.semestreVerrouille?.(k)) return (bouton.textContent = `🔒 Quiz : ${k} verrouillé`);
      try {
        if (!(await app.store.syncFromCloud())) throw new Error("base en ligne inaccessible");
        const eleves = Object.values(app.store.state.students || {}).flat();
        const ajouts = eleves.map((s) => valider(s, k)).filter((r) => r.act || r.bonus);
        if (!ajouts.length) return;
        await app.store.saveAndSync();
        app.refreshAllViews();
        const total = (c) => ajouts.reduce((n, r) => n + r[c], 0);
        app.showToast(`Quiz (${k}) : ${ajouts.length} élève(s), +${total("act")} en Activité, +${total("bonus")} en Bonus.`);
      } catch (e) {
        // connexion pas encore prête : nouvel essai
        if (essais > 0) setTimeout(() => auto(essais - 1), 15000);
        else app.showToast("Points des quiz non enregistrés : " + e.message);
      }
    }
    setTimeout(() => auto(20), 4000);
    const zone = el("div", { style: "display:flex;gap:6px" });
    zone.append(sem, bouton); (document.getElementById("gn-actions") || (() => { const z = document.createElement("div"); z.id = "gn-actions"; z.style.cssText = "display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-bottom:10px"; (document.querySelector("main") || document.body).prepend(z); return z; })()).append(zone);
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
