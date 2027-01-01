/* Affiche à l'élève les formations de sa classe (liste dans formation/liste.js) */
(function () {
  const norme = (c) => String(c).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const meta = document.getElementById("st-meta"), zone = document.getElementById("quiz-list-zone");
  const boite = document.createElement("div");
  zone.before(boite);
  const afficher = () => {
    const classe = (meta.textContent.match(/Classe : (.*?) \|/) || [])[1];
    const liste = (window.FORMATIONS || []).filter((f) => !f.classes?.length || f.classes.some((c) => norme(c) === norme(classe)));
    boite.textContent = "";
    if (!classe || !liste.length) return;
    boite.append(Object.assign(document.createElement("h3"), { textContent: "🎓 Formations" }));
    liste.forEach((f) => {
      const a = Object.assign(document.createElement("a"), { textContent: "▶ " + f.titre, target: "_blank", rel: "noopener",
        href: "formation/" + f.chemin.split("/").map(encodeURIComponent).join("/") });
      a.style.cssText = "display:block;margin:6px 0";
      boite.append(a);
    });
  };
  new MutationObserver(afficher).observe(meta, { childList: true, characterData: true, subtree: true });
  // recharge toujours la dernière liste, sans passer par le cache du navigateur
  const script = document.createElement("script");
  script.src = "formation/liste.js?v=" + Date.now();
  script.onload = afficher;
  document.body.append(script);
})();
