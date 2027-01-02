/* Tableau « Élèves à suivre » */
(function () {
  const el = (tag, props = {}, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants); return e; };
  const num = (v) => (v === "" || v == null || isNaN(parseFloat(v)) ? null : parseFloat(v));
  const CHAMPS = [["Contrôle 1", (n) => n.cc1], ["Contrôle 2", (n) => n.cc2], ["Contrôle 3", (n) => (n.cc3 !== "" && n.cc3 != null ? n.cc3 : n.tp)], ["Contrôle 4", (n) => n.cc4], ["Activité", (n) => n.activite]];

  function analyser(eleves, sem) {
    const commences = CHAMPS.filter(([, f]) => eleves.some((s) => num(f(s.notes?.[sem] || {})) !== null));
    return eleves.map((s) => {
      const n = s.notes?.[sem] || {}, raisons = [];
      const moy = DataStore.computeMoyenne(n, s.bonus);
      if (num(moy) !== null && num(moy) < 10) raisons.push(`Moyenne ${num(moy).toFixed(2)}`);
      const cc = CHAMPS.slice(0, 4).map(([nom, f]) => [nom, num(f(n))]).filter((x) => x[1] !== null);
      cc.slice(1).forEach(([nom, v], i) => { if (cc[i][1] - v >= 4) raisons.push(`Baisse ${cc[i][0]} → ${nom} (${cc[i][1]} → ${v})`); });
      const abs = (s.absences || []).length;
      if (abs >= 3) raisons.push(`${abs} absences (année)`);
      const manque = commences.filter(([, f]) => num(f(n)) === null).map((x) => x[0]);
      if (manque.length) raisons.push(`À saisir : ${manque.join(", ")}`);
      return { nom: s.nom, raisons };
    }).filter((x) => x.raisons.length);
  }

  function ouvrir() {
    const sem = el("select", {}, el("option", { value: "S1", textContent: "Semestre 1" }), el("option", { value: "S2", textContent: "Semestre 2" }));
    const zone = el("div");
    const fond = el("div");
    const fermer = el("button", { type: "button", textContent: "Fermer", onclick: () => fond.remove() });
    const afficher = () => {
      const classes = Object.entries(window.app.store.state.students || {});
      zone.replaceChildren(...classes.map(([classe, eleves]) => {
        const liste = analyser(eleves, sem.value);
        const lignes = liste.map((x) => el("li", {}, el("b", { textContent: x.nom }), ` : ${x.raisons.join(" ; ")}`));
        return el("details", { open: classes.length === 1 }, el("summary", { textContent: `${classe} : ${liste.length} élève(s) à suivre` }), el("ul", {}, ...lignes));
      }));
    };
    sem.onchange = afficher;
    const boite = el("div", {}, el("h3", { textContent: "Élèves à suivre" }), sem, " ", fermer, zone);
    boite.style.cssText = "background:#fff;color:#0f172a;max-width:760px;margin:auto;padding:14px;min-height:100%;line-height:1.7";
    fond.style.cssText = "position:fixed;inset:0;z-index:9999;background:#0008;overflow:auto";
    fond.append(boite); document.body.append(fond); afficher();
  }

  const b = el("button", { type: "button", textContent: "⚠️ Élèves à suivre", onclick: ouvrir });
  b.style.cssText = "background:#b45309;color:#fff;border:0;border-radius:24px;padding:12px 18px;cursor:pointer";
  (document.getElementById("gn-actions") || (() => { const z = document.createElement("div"); z.id = "gn-actions"; z.style.cssText = "display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-bottom:10px"; (document.querySelector("main") || document.body).prepend(z); return z; })()).append(b);
})();
