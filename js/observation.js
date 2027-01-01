/* Colonne « Observation » : feedback selon la moyenne */
(function () {
  const NIVEAUX = [
    [18, "Excellent travail, félicitations !", "#15803d"],
    [16, "Très bien, continuez ainsi.", "#16a34a"],
    [14, "Bon travail, visez encore plus haut.", "#0f766e"],
    [12, "Assez bien, des progrès sont possibles.", "#0369a1"],
    [10, "Passable, fournissez plus d’efforts.", "#b45309"],
    [8, "Insuffisant, révisez les leçons et refaites les TP.", "#c2410c"],
    [0, "Des difficultés : demandez de l’aide à votre professeur.", "#b91c1c"]
  ];
  const lire = (t) => { const v = parseFloat(String(t).replace(",", ".")); return isNaN(v) ? null : v; };
  const niveau = (m) => (m === null ? [0, "-", "inherit"] : NIVEAUX.find((n) => m >= n[0]));

  function ecrire(el, m) {
    const [, texte, couleur] = niveau(m);
    if (el.textContent !== texte) { el.textContent = texte; el.style.color = couleur; }
  }

  // Tableaux enseignant
  function tableau(id) {
    const tbody = document.getElementById(id);
    if (!tbody) return;
    const ligne = tbody.closest("table").querySelector("thead tr");
    const col = [...ligne.cells].findIndex((c) => c.textContent.trim() === "Moyenne");
    if (col < 0) return;
    ligne.insertAdjacentHTML("beforeend", "<th>Observation</th>");
    const maj = () => [...tbody.rows].forEach((tr) => {
      if (tr.cells.length <= col || tr.cells[0].colSpan > 1) return;
      let td = tr.querySelector("td.obs");
      if (!td) { td = tr.insertCell(); td.className = "obs"; }
      const c = tr.cells[col], champ = c.querySelector("input");
      ecrire(td, lire(champ ? champ.value : c.textContent));
    });
    new MutationObserver(maj).observe(tbody, { childList: true, subtree: true, characterData: true });
    tbody.addEventListener("input", () => setTimeout(maj));
    maj();
  }

  // Espace élève : même calcul que l'application (Activité 0,25, sans Bonus)
  function eleve() {
    const barre = document.getElementById("st-notes-bar");
    if (!barre) return;
    const zone = document.createElement("p");
    zone.style.cssText = "font-weight:600;margin:10px 0";
    barre.after(zone);
    new MutationObserver(() => {
      const n = {};
      barre.querySelectorAll(".note-pill").forEach((p) => {
        n[p.querySelector("small").textContent] = lire(p.querySelector("strong").textContent);
      });
      const act = n["Activité"] ?? null;
      const autres = [n["Contrôle 1"], n["Contrôle 2"], n["Contrôle 3"], n["Contrôle 4"]].filter((v) => v != null);
      const moy = autres.length ? autres.reduce((a, b) => a + b, 0) / autres.length : null;
      const m = moy === null ? act : act === null ? moy : moy * 0.75 + act * 0.25;
      const [, texte, couleur] = niveau(m === null ? null : +m.toFixed(2));
      zone.textContent = m === null ? "" : `Moyenne : ${m.toFixed(2)}/20. Observation : ${texte}`;
      zone.style.color = couleur;
    }).observe(barre, { childList: true });
  }

  tableau("dash-notes-tbody");
  tableau("saisie-notes-tbody");
  eleve();
})();
