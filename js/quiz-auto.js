/* Lit automatiquement le score affiché par un quiz ajouté (aucune modification du quiz) */
(function () {
  const cadre = document.getElementById("quiz-frame");
  if (!cadre) return;
  // « Score : 8/10 », « Note 15,5 / 20 », « Résultat : 70 % »
  const MOTIF = /(?:score|note|r[ée]sultat)[^\d\n]{0,25}(\d+(?:[.,]\d+)?)\s*(?:\/\s*(\d+)|(%))/i;
  const lire = (doc) => {
    const m = (doc.body?.innerText ?? doc.body?.textContent ?? "").match(MOTIF);
    if (!m) return null;
    const score = parseFloat(m[1].replace(",", ".")), max = m[3] ? 100 : Number(m[2]);
    return max > 0 && score <= max ? { score, maxScore: max, texte: m[0] } : null;
  };
  let guet = null;
  cadre.addEventListener("load", () => {
    clearInterval(guet);
    const cle = typeof activeQuizKey === "string" ? activeQuizKey : "";
    if (!cle.startsWith("perso-")) return; // vos quiz actuels envoient déjà leur score
    let doc;
    try { doc = cadre.contentDocument; if (!doc?.body) return; } catch (e) { return; }
    const depart = lire(doc)?.texte; // un barème affiché dès l'ouverture n'est pas un résultat
    guet = setInterval(() => {
      if (activeQuizKey !== cle || cadre.contentDocument !== doc) return clearInterval(guet);
      const r = lire(doc);
      if (!r || r.texte === depart) return;
      clearInterval(guet);
      // laisse le temps de voir le résultat
      setTimeout(() => {
        if (activeQuizKey !== cle) return;
        enregistrerResultatQuiz({ type: "QUIZ_RESULT", quizKey: cle, score: r.score, maxScore: r.maxScore });
        alert(`Résultat enregistré : ${r.score}/${r.maxScore}`);
      }, 2500);
    }, 700);
  });
})();
