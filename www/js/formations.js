/* Formations : titre + emplacement d'un fichier placé dans www/formation/ */
(function () {
  const base = document.currentScript.dataset.base;
  const $ = (id) => document.getElementById(id);
  const liste = () => (window.app.store.state.config.formations ||= []);
  // emplacement relatif à www/formation/ ; refuse les adresses externes et « .. »
  function nettoyer(saisie) {
    const p = saisie.trim().replace(/\\/g, "/").replace(/^.*?(www\/)?formation\//i, "").replace(/^\/+/, "");
    return !p || /^[a-z]+:/i.test(p) || p.split("/").includes("..") ? null : p;
  }
  const adresse = (p) => base + p.split("/").map(encodeURIComponent).join("/");
  const bouton = (texte, action) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = texte; b.onclick = action;
    return b;
  };
  function afficher(f) {
    $("fo-titre-vue").textContent = f.titre;
    $("fo-lien").href = adresse(f.chemin);
    $("fo-cadre").src = adresse(f.chemin);
    $("fo-vue").hidden = false;
  }
  function dessiner() {
    const ul = $("fo-liste");
    ul.textContent = "";
    liste().forEach((f, i) => {
      const li = document.createElement("li"), nom = document.createElement("span");
      li.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0";
      nom.textContent = `${f.titre} — formation/${f.chemin}`;
      nom.style.minWidth = "280px";
      li.append(nom, bouton("▶ Afficher", () => afficher(f)), bouton("🗑 Retirer", () => {
        if (!window.confirm(`Retirer « ${f.titre} » de la liste ? Le fichier reste dans le dossier.`)) return;
        liste().splice(i, 1); window.app.store.save(); $("fo-vue").hidden = true; $("fo-cadre").src = "about:blank"; dessiner();
      }));
      ul.append(li);
    });
    if (!liste().length) ul.textContent = "Aucune formation pour le moment.";
  }
  window.addEventListener("load", () => {
    $("fo-fichier").onchange = (e) => { if (e.target.files[0]) $("fo-chemin").value = e.target.files[0].name; };
    // choix du dossier : le navigateur donne alors le chemin « dossier/fichier »
    const dossier = document.createElement("input"), etiquette = document.createElement("label"), ligne = document.createElement("p");
    dossier.type = "file"; dossier.webkitdirectory = true;
    etiquette.append("ou choisir le dossier de la formation : ", dossier);
    ligne.append(etiquette);
    $("fo-fichier").closest("p").after(ligne);
    dossier.onchange = () => {
      const chemins = [...dossier.files].map((f) => f.webkitRelativePath).sort((a, b) => a.split("/").length - b.split("/").length);
      const page = chemins.find((c) => /(^|\/)index\.html?$/i.test(c)) || chemins.find((c) => /\.(html?|pdf)$/i.test(c));
      if (!page) return window.app.showToast("Aucune page HTML ou PDF dans ce dossier.");
      $("fo-chemin").value = nettoyer(page) || "";
      if (!$("fo-titre").value) $("fo-titre").value = page.split("/")[0];
    };
    $("fo-ajouter").onclick = () => {
      const titre = $("fo-titre").value.trim(), chemin = nettoyer($("fo-chemin").value);
      if (!titre || !chemin) return window.app.showToast("Saisissez un titre et un emplacement dans www/formation/.");
      const classes = $("fo-classes").value.split(",").map((c) => c.trim()).filter(Boolean);
      liste().push({ titre, chemin, classes }); window.app.store.save();
      $("fo-classes").value = $("fo-titre").value = $("fo-chemin").value = $("fo-fichier").value = dossier.value = "";
      dessiner();
    };
    $("fo-exporter").onclick = () => {
      const url = URL.createObjectURL(new Blob(["window.FORMATIONS = " + JSON.stringify(liste(), null, 2) + ";\n"], { type: "text/javascript" }));
      Object.assign(document.createElement("a"), { href: url, download: "liste.js" }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    document.querySelector('.nav-btn[data-tab="formations"]').addEventListener("click", dessiner);
    dessiner();
  });
})();
