/* Verrouillage d'un semestre : ses notes ne peuvent plus être modifiées */
window.addEventListener("load", () => setTimeout(() => {
  const app = window.app, barre = document.querySelector("#tab-planpostes .pp-bar") || document.querySelector(".pp-bar");
  if (!app || !barre) return;
  const cle = (s) => s.matricule || s.nom;
  const eleves = () => Object.values(app.store.state.students || {}).flat();
  const verrous = () => (app.store.state.config.verrou ||= {});
  window.semestreVerrouille = (sem) => !!verrous()[sem];
  const enregistrer = app.store.save.bind(app.store);
  app.store.save = (...args) => {
    let refus = false;
    Object.entries(verrous()).forEach(([sem, copie]) => eleves().forEach((s) => {
      const avant = copie[cle(s)];
      if (avant === undefined || JSON.stringify(s.notes?.[sem] ?? null) === avant) return;
      (s.notes ||= {})[sem] = JSON.parse(avant) || {};
      refus = true;
    }));
    const r = enregistrer(...args);
    if (refus) app.showToast("🔒 Semestre verrouillé : modification des notes annulée. Rechargez la page.");
    return r;
  };
  const sem = document.createElement("select"), btn = document.createElement("button");
  ["S1", "S2"].forEach((x) => sem.add(new Option(x, x)));
  btn.type = "button";
  const libelle = () => { btn.textContent = verrous()[sem.value] ? `🔓 Déverrouiller ${sem.value}` : `🔒 Verrouiller ${sem.value}`; };
  sem.onchange = libelle;
  btn.onclick = () => {
    const k = sem.value;
    if (window.prompt("Mot de passe TP :") !== String(app.store.state.config.password_tp || "2412")) return app.showToast("❌ Mot de passe TP incorrect.");
    if (verrous()[k]) delete verrous()[k];
    else if (window.confirm(`Verrouiller les notes de ${k} pour toutes les classes ?`))
      verrous()[k] = Object.fromEntries(eleves().map((s) => [cle(s), JSON.stringify(s.notes?.[k] ?? null)]));
    enregistrer(); libelle();
  };
  libelle();
  barre.append(sem, btn);
}, 500));
