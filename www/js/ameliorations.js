/* Rappel de sauvegarde hebdomadaire */
window.addEventListener("load", () => setTimeout(() => {
  const app = window.app, CLE = "gn_derniere_sauvegarde";
  const btn = document.getElementById("btn-export-json");
  btn?.addEventListener("click", () => localStorage.setItem(CLE, String(Date.now())));
  if (!app || !Object.values(app.store.state.students || {}).some((l) => l.length)) return;
  if (btn && Date.now() - Number(localStorage.getItem(CLE) || 0) > 7 * 864e5
    && window.confirm("Aucune sauvegarde depuis 7 jours. Sauvegarder les notes maintenant ?")) btn.click();
}, 1500));
