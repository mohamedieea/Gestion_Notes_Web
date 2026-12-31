/* Avant d'enregistrer, reprend les quiz envoyés par les élèves depuis l'ouverture de la page */
(function () {
  const db = window.SupabaseDB;
  if (!db) return;
  const ecrire = db.setParametre;
  db.setParametre = async function (key, value, description) {
    if (key !== "etat_gestion_notes") return ecrire(key, value, description);
    /* si la lecture échoue, on n'écrit pas : l'erreur est signalée par l'application */
    const params = await db.fetchParametres();
    const brut = params[key], multi = params.quiz_multi_config_v1;
    const quizConfig = (typeof multi === "string" ? JSON.parse(multi) : multi) || {};
    const cloud = !brut ? {} : typeof brut === "string" ? JSON.parse(brut) : brut;
    const envoi = { ...cloud, ...JSON.parse(value) }; // garde les clés connues seulement en ligne
    fusionner(envoi, cloud, quizConfig);
    if (window.app?.store?.state) fusionner(window.app.store.state, cloud, quizConfig);
    return ecrire(key, JSON.stringify(envoi), description);
  };
  function fusionner(local, cloud, quizConfig) {
    for (const [classe, liste] of Object.entries(local.students || {})) {
      for (const eleve of liste || []) {
        const distant = (cloud.students?.[classe] || []).find((x) => eleve.matricule && x.matricule === eleve.matricule);
        if (!distant) continue;
        for (const [quiz, essais] of Object.entries(distant.quiz_essais_by_quiz || {})) {
          if (!Array.isArray(essais) || essais.length <= (eleve.quiz_essais_by_quiz?.[quiz]?.length || 0)) continue;
          (eleve.quiz_essais_by_quiz ||= {})[quiz] = [...essais];
          if (quiz === "systeme") eleve.quiz_essais = [...essais];
          const cfg = quizConfig[quiz] || cloud.quiz_profiles?.[quiz] || cloud.quiz_catalog?.[quiz] || {};
          const sem = cfg.semestre || "S1", col = cfg.colonne || "activite";
          const note = distant.notes?.[sem]?.[col];
          if (note !== undefined) ((eleve.notes ||= {})[sem] ||= {})[col] = note;
          if (note !== undefined && col === "cc3") eleve.notes[sem].tp = note;
        }
      }
    }
  }
})();
