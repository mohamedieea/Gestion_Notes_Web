/* Bouton « Nouvelle année scolaire » dans Paramètres */
window.addEventListener("load", () => {
  const app = window.app, onglet = document.getElementById("tab-params");
  if (!app || !onglet) return;
  onglet.insertAdjacentHTML("beforeend", `<div class="card" style="border:2px solid #b42318;margin-top:16px">
    <h3>Fin d’année</h3><p>Vide les élèves, notes, absences, cahier de textes et alertes. Garde les classes, les séances, les paramètres et le plan de la salle.</p>
    <button type="button" id="na-btn" class="btn-danger">🔄 Nouvelle année scolaire</button></div>`);

  document.getElementById("na-btn").onclick = async (ev) => {
    const btn = ev.target, cfg = app.store.state.config;
    const pin = prompt("Mot de passe TP :");
    if (pin === null) return;
    if (pin.trim() !== String(cfg.password_tp || "2412")) return alert("Mot de passe incorrect.");
    const annee = (prompt("Nouvelle année scolaire :", String(cfg.annee_scolaire).replace(/\d{4}/g, (a) => +a + 1)) || "").trim();
    if (!annee) return;
    btn.disabled = true;
    try {
      if (!(await app.store.syncFromCloud())) throw new Error("base en ligne inaccessible");
      const etat = app.store.state;
      const alertes = {};
      Object.keys(localStorage).filter((k) => k.startsWith("gn_alertes")).forEach((k) => (alertes[k] = localStorage.getItem(k)));

      // 1) archive sur le PC
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...etat, alertes }, null, 2)], { type: "application/json" }));
      a.download = `archive_${String(etat.config.annee_scolaire).replace(/\W+/g, "-")}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);

      // 2) confirmation après vérification du fichier
      if (prompt(`Vérifiez que « ${a.download} » est bien téléchargé.\nPour tout vider, tapez RESET :`) !== "RESET") return;

      const avant = JSON.stringify(etat);
      etat.config.annee_scolaire = annee;
      etat.students = Object.fromEntries(etat.config.classes.map((c) => [c, []]));
      etat.cahier_journal = [];
      etat.massar_meta = {};
      etat.quiz_config = { ...etat.quiz_config, active: false, date_debut: "", date_fin: "" };
      try { await app.store.saveAndSync(); }
      catch (e) { app.store.state = JSON.parse(avant); throw e; }
      Object.keys(alertes).forEach((k) => localStorage.removeItem(k));
      alert("✅ Projet prêt pour " + annee + ". Désactivez vos quiz avant la rentrée.");
      location.reload();
    } catch (e) { alert("Réinitialisation annulée : " + e.message); }
    finally { btn.disabled = false; }
  };
});
