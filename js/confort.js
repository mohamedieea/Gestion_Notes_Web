/* Entrée = élève suivant, état d'enregistrement, couleurs, annulation, appel rapide, menu TP */
(function () {
  const CLE = "gestion_notes_ibn_alyassamine_v8";
  const etat = (txt, bg) => {
    let e = document.getElementById("cf-etat");
    if (!e) {
      document.body.insertAdjacentHTML("beforeend", '<div id="cf-etat" role="status" style="position:fixed;left:12px;bottom:12px;z-index:100002;padding:7px 12px;border-radius:8px;color:#fff;font-weight:700"></div>');
      e = document.getElementById("cf-etat");
    }
    e.textContent = txt; e.style.background = bg;
  };

  /* --- enregistrement : envois l'un après l'autre + indicateur --- */
  let file = Promise.resolve(), attente = 0, rate = false;
  DataStore.prototype._syncToCloud = function () {
    if (!window.SupabaseDB) return etat("⚠️ Enregistré sur ce PC seulement", "#b42318");
    attente++; etat("⏳ Enregistrement…", "#0b6e99");
    file = file.then(async () => {
      try {
        await window.SupabaseDB.setParametre("etat_gestion_notes", JSON.stringify(this.state), "État complet de l'application Gestion Notes");
        rate = false;
      } catch (e) { rate = true; console.warn(e); }
      if (--attente === 0) etat(rate ? "⚠️ Échec : non enregistré en ligne" : "✅ Enregistré en ligne", rate ? "#b42318" : "#1b7f5a");
    });
  };

  /* --- annulation (20 étapes, session en cours) --- */
  let histo = [], dernier = null, quand = 0;
  const save = DataStore.prototype.save, sync = DataStore.prototype.syncFromCloud;
  DataStore.prototype.save = function () {
    if (dernier && Date.now() - quand > 1500) { histo.push(dernier); histo = histo.slice(-20); }
    quand = Date.now(); dernier = JSON.stringify(this.state);
    save.call(this);
  };
  DataStore.prototype.syncFromCloud = async function () {
    const ok = await sync.call(this);
    histo = []; dernier = JSON.stringify(this.state);
    return ok;
  };

  window.addEventListener("load", () => {
    const app = window.app, $ = (id) => document.getElementById(id);
    if (!app) return;
    dernier = dernier || localStorage.getItem(CLE);
    const nav = document.querySelector(".sidebar-nav");

    nav.insertAdjacentHTML("afterbegin", '<button type="button" class="nav-btn" id="cf-undo">↩️ Annuler la dernière modification</button>');
    $("cf-undo").onclick = () => {
      if (!histo.length) return alert("Rien à annuler.");
      if (!confirm("Annuler la dernière modification ?")) return;
      app.store.state = JSON.parse(histo.pop());
      dernier = JSON.stringify(app.store.state);
      save.call(app.store); app.refreshAllViews();
    };

    /* --- saisie : Entrée et couleurs --- */
    const saisie = $("saisie-notes-tbody");
    const couleurs = () => {
      const champs = Array.from(saisie.querySelectorAll(".note-input"));
      const remplies = new Set(champs.filter((i) => i.value !== "").map((i) => i.dataset.field));
      champs.forEach((i) => {
        const note20 = /^cc/.test(i.dataset.field);
        const bg = i.value === "" ? (remplies.has(i.dataset.field) ? "#ffe2b8" : "") : note20 ? (+i.value < 10 ? "#ffe3e0" : "#dff5e8") : "";
        i.style.setProperty("background", bg || "#fff");
      });
      Array.from(saisie.rows).forEach((tr) => {
        const c = tr.cells[tr.cells.length - 1], v = parseFloat(c.textContent);
        c.style.color = isNaN(v) ? "" : v < 10 ? "#b42318" : "#1b7f5a";
      });
    };
    new MutationObserver(couleurs).observe(saisie, { childList: true });
    saisie.addEventListener("input", () => setTimeout(couleurs));
    saisie.addEventListener("keydown", (e) => {
      const i = e.target;
      if (e.key !== "Enter" || !i.matches(".note-input")) return;
      e.preventDefault();
      const tr = i.closest("tr"), suivant = e.shiftKey ? tr.previousElementSibling : tr.nextElementSibling;
      const cible = suivant?.querySelector(`[data-field="${i.dataset.field}"]`);
      if (cible) { cible.focus(); cible.select(); }
    });
    couleurs();

    /* --- appel rapide + total du mois --- */
    const grille = $("py-cahier-students-grid");
    grille.parentElement.insertAdjacentHTML("afterbegin", '<div style="padding:6px"><label style="font-weight:700"><input type="checkbox" id="cf-appel"> Appel rapide (un toucher = absent / présent)</label> <button type="button" class="btn-outline" id="cf-mois">Total du mois</button><div id="cf-total" style="white-space:pre-line;max-height:150px;overflow:auto"></div></div>');
    ["click", "dblclick"].forEach((type) => grille.addEventListener(type, (e) => {
      const barre = e.target.closest(".py-student-bar");
      if (!$("cf-appel").checked || !barre) return;
      e.stopPropagation();
      if (type === "click") app.toggleStudentAbsenceByNum(+barre.dataset.num, !barre.classList.contains("is-absent"), true);
    }, true));
    $("cf-mois").onclick = () => {
      const mois = $("py-cahier-date").value.slice(0, 7);
      const l = app.store.getClassStudents($("cahier-classe").value)
        .map((s) => [s.nom, (s.absences || []).filter((d) => d.startsWith(mois)).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
      $("cf-total").textContent = `Absences ${mois} :\n` + (l.length ? l.map((x) => `${x[0]} : ${x[1]}`).join("\n") : "aucune");
    };

    /* --- menu TP --- */
    setTimeout(() => {
      const boutons = Array.from(nav.querySelectorAll(".nav-btn")).filter((b) => ["tp", "plan", "controle-tp"].includes(b.dataset.tab) || /mise à jour postes/i.test(b.textContent));
      if (!boutons.length) return;
      const tete = document.createElement("button"), groupe = document.createElement("div");
      tete.type = "button"; tete.className = "nav-btn"; tete.textContent = "🖥️ TP ▸";
      groupe.style.cssText = "display:none;flex-direction:column;gap:4px;padding-left:14px";
      tete.onclick = () => {
        const ouvrir = groupe.style.display === "none";
        groupe.style.display = ouvrir ? "flex" : "none";
        tete.textContent = "🖥️ TP " + (ouvrir ? "▾" : "▸");
      };
      boutons[0].before(tete, groupe);
      boutons.forEach((b) => groupe.appendChild(b));
    }, 600);
  });
})();
