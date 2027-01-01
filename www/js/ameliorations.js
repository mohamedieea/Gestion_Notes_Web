/* Rappel de sauvegarde hebdomadaire et remplacement du mot de passe par défaut */
window.addEventListener("load", () => setTimeout(() => {
  const app = window.app, CLE = "gn_derniere_sauvegarde";
  const btn = document.getElementById("btn-export-json");
  btn?.addEventListener("click", () => localStorage.setItem(CLE, String(Date.now())));
  if (!app || !Object.values(app.store.state.students || {}).some((l) => l.length)) return;
  const config = app.store.state.config;
  if ((config.password_tp || "2412") === "2412") {
    const neuf = (window.prompt("Le mot de passe TP est encore celui par défaut. Choisissez-en un nouveau (4 caractères minimum) :") || "").trim();
    if (neuf.length >= 4 && neuf !== "2412") {
      config.password_tp = neuf;
      const champ = document.getElementById("param-password");
      if (champ) champ.value = neuf;
      app.store.save();
      app.showToast("Nouveau mot de passe TP enregistré.");
    }
  }
  if (btn && Date.now() - Number(localStorage.getItem(CLE) || 0) > 7 * 864e5
    && window.confirm("Aucune sauvegarde depuis 7 jours. Sauvegarder les notes maintenant ?")) btn.click();
}, 1500));
