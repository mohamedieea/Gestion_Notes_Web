/* 1) Moyenne sur 5 notes (sans Cahier)  2) Élèves sans note dans Gestion des Classes */
(function () {
  const num = (v) => (v === "" || v == null || isNaN(parseFloat(v)) ? null : parseFloat(v));
  const tp = (n) => n.cc3;
  const moyenneDe = (l) => l.reduce((a, b) => a + b, 0) / l.length;

  DataStore.computeMoyenne = function (n, bonus = 0) {
    if (!n) return null;
    const act = num(n.activite);
    const autres = [n.cc1, n.cc2, tp(n), n.cc4].map(num).filter((v) => v !== null);
    if (act === null && !autres.length) return null;
    const base = !autres.length ? act : act === null ? moyenneDe(autres) : moyenneDe(autres) * 0.75 + act * 0.25;
    return +Math.max(0, Math.min(20, base + (parseFloat(bonus) || 0))).toFixed(2);
  };

  const COLS = [["Contrôle 1", (n) => n.cc1], ["Contrôle 2", (n) => n.cc2], ["Activité", (n) => n.activite], ["Contrôle 3", tp], ["Contrôle 4", (n) => n.cc4]];

  window.addEventListener("load", () => {
    const tbody = document.getElementById("classes-tbody"), wrap = tbody?.closest(".table-wrapper");
    if (!wrap || !window.app) return;
    wrap.insertAdjacentHTML("beforebegin", `<div style="background:#fff4d1;border:1px solid #e0a100;border-radius:8px;padding:10px;margin-bottom:10px">
      <label>Notes manquantes : <select id="sn-sem"><option value="S1">Semestre 1</option><option value="S2">Semestre 2</option></select></label>
      <label style="margin-left:12px"><input type="checkbox" id="sn-filtre"> Afficher seulement ces élèves</label>
      <div id="sn-texte" style="max-height:130px;overflow:auto;white-space:pre-line;margin-top:6px"></div></div>`);
    const sem = document.getElementById("sn-sem"), filtre = document.getElementById("sn-filtre");

    function marquer() {
      const eleves = window.app.store.getClassStudents(document.getElementById("classes-target-select").value);
      // une colonne compte seulement si au moins un élève de la classe y a une note
      const actives = COLS.filter(([, f]) => eleves.some((s) => num(f(s.notes[sem.value])) !== null));
      const manques = new Map();
      eleves.forEach((s) => {
        const m = actives.filter(([, f]) => num(f(s.notes[sem.value])) === null).map(([l]) => l);
        if (m.length) manques.set(s.matricule, m);
      });
      Array.from(tbody.rows).forEach((tr) => {
        const m = manques.get(tr.cells[2]?.textContent.trim());
        tr.style.background = m ? "#ffe3e0" : "";
        tr.title = m ? "Sans note : " + m.join(", ") : "";
        tr.style.display = filtre.checked && !m && tr.cells.length > 1 ? "none" : "";
      });
      document.getElementById("sn-texte").textContent = !actives.length
        ? "Aucune note saisie pour ce semestre."
        : !manques.size ? "✅ Aucun élève n’a de note manquante."
        : `${manques.size} élève(s) sur ${eleves.length} :\n` + eleves.map((s, i) => manques.has(s.matricule) ? `N°${i + 1} ${s.nom} — ${manques.get(s.matricule).join(", ")}` : null).filter(Boolean).join("\n");
    }
    sem.onchange = filtre.onchange = marquer;
    new MutationObserver(marquer).observe(tbody, { childList: true });
    document.querySelector('[data-tab="classes"]').addEventListener("click", marquer);
    marquer();
  });
})();
