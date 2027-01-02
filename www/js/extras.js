/* Recherche, tableau de bord, bulletins */
(function () {
  const $ = (id) => document.getElementById(id);
  const h = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const sem = () => $("dash-semester-select")?.value || "S1";
  const moy = (s, m = sem()) => DataStore.computeMoyenne(s.notes?.[m], s.bonus);
  const classes = () => window.app.store.state.config.classes;
  const eleves = (c) => window.app.store.getClassStudents(c);
  const tous = () => classes().flatMap((c) => eleves(c).map((s, i) => ({ s, c, n: i + 1 })));

  function bulletin({ s, c, n }) {
    const cfg = window.app.store.state.config;
    const lignes = [["cc1","Contrôle 1"],["cc2","Contrôle 2"],["activite","Activité"],["cahier","Bonus"],["cc3","Contrôle 3"],["cc4","Contrôle 4"]]
      .map(([k, l]) => `<tr><th>${l}</th><td>${h(s.notes?.S1?.[k] || "-")}</td><td>${h(s.notes?.S2?.[k] || "-")}</td></tr>`).join("");
    return `<section><h3>${h(cfg.etablissement)}</h3><p>${h(cfg.matiere)} — ${h(cfg.annee_scolaire)} — Prof : ${h(cfg.professeur)}</p>
      <h2>Fiche de notes</h2><p><b>${h(s.nom)}</b><br>Classe ${h(c)} — N° ${n} — Massar ${h(s.matricule)}</p>
      <table><tr><th></th><th>Semestre 1</th><th>Semestre 2</th></tr>${lignes}
      <tr><th>Moyenne</th><td><b>${moy(s,"S1") ?? "-"}</b></td><td><b>${moy(s,"S2") ?? "-"}</b></td></tr></table>
      <p>Absences : ${(s.absences || []).length} séance(s) — Étoiles : ${Number(s.etoiles) || 0}</p><p class="sign"><span>L’enseignant</span><span>Le parent / tuteur</span></p></section>`;
  }
  function imprimer(liste) {
    if (!liste.length) return alert("Aucun élève.");
    const w = window.open("", "_blank");
    if (!w) return alert("Autorisez les fenêtres pop-up.");
    w.document.write(`<!DOCTYPE html><meta charset="utf-8"><title>Fiches</title><style>body{font-family:Segoe UI,Arial;color:#14324a;margin:24px}
      section{break-after:page}table{width:100%;border-collapse:collapse}th,td{border:1px solid #9fb1c1;padding:8px;text-align:center}
      .sign{display:flex;justify-content:space-between;margin-top:50px}</style>${liste.map(bulletin).join("")}`);
    w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
  }

  function tableau() {
    const liste = tous();
    const barres = classes().map((c) => {
      const m = eleves(c).map((s) => moy(s)).filter((v) => v !== null);
      if (!m.length) return "";
      const a = m.reduce((x, y) => x + y, 0) / m.length;
      return `<div class="x-bar"><span>${h(c)}</span><i><b style="width:${a * 5}%;background:${a >= 10 ? "#1b7f5a" : "#b42318"}"></b></i><span>${a.toFixed(2)}</span></div>`;
    }).join("");
    const bloc = (titre, l, txt) => `<details><summary>${titre} : <b>${l.length}</b></summary><ul>${l.map((e) => `<li>${h(e.s.nom)} (${h(e.c)}) ${txt(e)}</li>`).join("")}</ul></details>`;
    $("x-dash").innerHTML = `<h3>Moyennes par classe (${sem()})</h3>${barres || "<p>Aucune note.</p>"}<h3>Alertes</h3>
      ${bloc("Moyenne inférieure à 10", liste.filter((e) => { const m = moy(e.s); return m !== null && m < 10; }), (e) => "— " + moy(e.s))}
      ${bloc("3 absences ou plus", liste.filter((e) => (e.s.absences || []).length >= 3), (e) => "— " + e.s.absences.length)}
      ${bloc("Aucune note saisie", liste.filter((e) => moy(e.s) === null), () => "")}`;
  }

  function init() {
    const main = document.querySelector(".main-content"), dash = $("tab-dashboard");
    if (!main || !dash || !window.app) return;
    document.head.insertAdjacentHTML("beforeend", `<style>#x-search{width:100%;padding:11px;border:1px solid #9fb1c1;border-radius:8px;margin-bottom:8px}
      #x-res button{display:block;width:100%;text-align:left;padding:9px;background:#fff;border:1px solid #d5dee6}
      .x-bar{display:grid;grid-template-columns:75px 1fr 45px;gap:8px;margin:6px 0;align-items:center}.x-bar i{background:#e2e8f0;border-radius:6px;overflow:hidden}
      .x-bar b{display:block;height:14px}#x-dash details{margin:8px 0}#x-dash ul{padding-left:20px;max-height:200px;overflow:auto}</style>`);
    main.insertAdjacentHTML("afterbegin", `<input id="x-search" type="search" placeholder="Rechercher un élève : nom ou Massar (Ctrl+K)"><div id="x-res"></div>`);
    dash.insertAdjacentHTML("beforeend", `<div class="card" id="x-dash"></div>
      <div class="card"><h3>Bulletins (PDF)</h3><p>Choisissez la classe dans « Consultation rapide », puis « Enregistrer au format PDF ».</p>
      <button type="button" class="btn-primary" id="x-print">Imprimer les fiches de la classe</button></div>`);
    $("x-print").onclick = () => { const c = $("dash-class-select").value; imprimer(tous().filter((e) => e.c === c)); };
    $("x-search").addEventListener("input", (ev) => {
      const q = ev.target.value.trim().toLowerCase();
      const found = q.length < 2 ? [] : tous().filter((e) => `${e.s.nom} ${e.s.matricule}`.toLowerCase().includes(q)).slice(0, 8);
      $("x-res").innerHTML = "";
      found.forEach((e) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = `${e.s.nom} — ${e.c} — N°${e.n} — moyenne ${moy(e.s) ?? "-"} — imprimer la fiche`;
        b.onclick = () => imprimer([e]);
        $("x-res").appendChild(b);
      });
    });
    document.addEventListener("keydown", (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") { ev.preventDefault(); $("x-search").focus(); }
    });
    $("dash-semester-select").addEventListener("change", tableau);
    document.querySelector('[data-tab="dashboard"]').addEventListener("click", tableau);
    tableau(); setTimeout(tableau, 2500);
  }
  window.addEventListener("load", init);
})();
