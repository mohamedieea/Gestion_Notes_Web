/* Étoiles (perturbations), bonus cumulés et distribution sur les contrôles */
(function () {
  const MAX = 5;
  const RETRAIT = 4; // points de bonus bloqués par étoile : modifiable
  const CTRL = { cc1: "Contrôle 1", cc2: "Contrôle 2", cc3: "Contrôle 3", cc4: "Contrôle 4" };
  window.plafondBonus = () => 20; // plafond du cumul des bonus
  const num = (v) => (v === "" || v == null || isNaN(parseFloat(v)) ? null : parseFloat(v));
  const note = (s, sem, c) => num(c === "cc3" ? (s.notes?.[sem]?.cc3 || s.notes?.[sem]?.tp) : s.notes?.[sem]?.[c]);
  const donnes = (s, sem, c) => (s.distributions || []).filter((d) => d.sem === sem && (!c || d.ctrl === c)).reduce((t, d) => t + d.pts, 0);
  // points retirés : ceux choisis à chaque étoile (4 si non précisé), par semestre
  const retires = (s, sem) => Array.from({ length: Number(s.etoiles) || 0 }, (_, i) => s.perturbations?.[i] || {})
    .filter((p) => (p.sem || "S1") === sem).reduce((t, p) => t + (p.points ?? RETRAIT), 0);
  const preleves = (s, sem) => (s.perturbations || []).filter((p) => (p.sem || "S1") === sem)
    .flatMap((p) => p.prel || []).concat((s.prelevements || []).filter((x) => x.sem === sem))
    .reduce((t, x) => t + x.pts, 0);
  const mouvements = (s, sem) => preleves(s, sem) - retires(s, sem) - donnes(s, sem);
  // après la clôture de S1, le bonus repart de zéro
  const solde = (s, sem) => (num(s.notes?.[sem]?.cahier) || 0) + mouvements(s, sem)
    - ((s.clotures || []).filter((c) => c.sem === sem).pop()?.base || 0);
  const disponible = (s, sem) => Math.max(0, solde(s, sem));
  const RETRAIT_SUR = { activite: "Activité", cc3: "Contrôle 3", cc4: "Contrôle 4" };
  // remet sur la note un retrait enregistré (x.pts peut être rendu en partie)
  function remettre(s, x, pts) {
    const v = note(s, x.sem, x.ctrl);
    if (v !== null && !x.efface) ecrire(s, x.sem, x.ctrl, Math.min(20, v + pts));
    x.pts -= pts;
    if (x.pts <= 0) s.prelevements.splice(s.prelevements.indexOf(x), 1);
  }
  // étoile retirée : rend ce qui n'est plus dû
  function restituer(s, sem) {
    if (window.semestreVerrouille?.(sem)) return;
    [...(s.prelevements || [])].filter((x) => x.sem === sem).reverse().forEach((x) => {
      if (solde(s, sem) > 0) remettre(s, x, Math.min(x.pts, solde(s, sem)));
    });
  }
  const rendre = (s, p) => (p?.prel || []).forEach((x) => {
    const v = note(s, p.sem, x.ctrl);
    if (v !== null) ecrire(s, p.sem, x.ctrl, Math.min(20, v + x.pts));
  });
  const ecrire = (s, sem, c, v) => { v = Math.round(v * 100) / 100; s.notes[sem][c] = String(v); if (c === "cc3") s.notes[sem].tp = String(v); };
  const AUTRES = ["cc3", "cc4"]; // seuls contrôles touchés par le bonus négatif
  const POSITIF = ["cc1", "cc2", ...AUTRES]; // le bonus positif peut monter les 4 contrôles
  const PLANCHER = { activite: 10, cc3: 9, cc4: 9 };
  const quart = (v) => Math.floor(v * 4 + 1e-6) / 4;
  const REGLES = [["act", "Activité : limite", 16], ["ctrl", "Points max par contrôle", 3], ["gain", "Hausse max de la moyenne", 2],
    ["plafond", "Moyenne max avec bonus", 14], ["seuil", "Élève en difficulté : moyenne à atteindre", 10], ["ctrlFaible", "En difficulté : max par contrôle", 6],
    ["etoile", "Points retirés par nouvelle étoile (2, 3, 4…)", 4], ["noir", "Liste noire : bonus utilisable au maximum", 0]];
  const noir = (s) => !!s.listeNoire || (Number(s.etoiles) || 0) >= MAX;
  const COULEURS = ["", "#a16207", "#c2410c", "#7e22ce", "#dc2626"]; // 1 à 4 étoiles
  const regles = () => Object.fromEntries(REGLES.map(([k, , d]) => [k, window.app?.store?.state?.config?.regleBonus?.[k] ?? d]));
  // même formule que l'application (75 % contrôles, 25 % Activité), sans la colonne bonus
  const moyenne = (n) => {
    const c = POSITIF.filter((k) => k in n).map((k) => n[k]), m = c.reduce((a, b) => a + b, 0) / c.length;
    return !c.length ? n.activite ?? 0 : "activite" in n ? m * 0.75 + n.activite * 0.25 : m;
  };
  const notesDe = (s, sem) => Object.fromEntries(["activite", ...POSITIF].map((c) => [c, note(s, sem, c)]).filter(([, v]) => v !== null));
  // bonus positif, limité ; les limites comptent aussi les distributions déjà faites
  function ajouter(s, sem, lot) {
    const R = regles(), notes = notesDe(s, sem), gains = {};
    const origine = Object.fromEntries(Object.entries(notes).map(([c, v]) => [c, v - donnes(s, sem, c)]));
    const moy0 = moyenne(origine), faible = moy0 < R.seuil, fort = moy0 >= R.plafond;
    let max = Math.min(R.plafond, moy0 + R.gain);
    if (faible) max = Math.max(R.seuil, max);
    if (fort) max = 20;
    let reste = quart(Math.min(disponible(s, sem), noir(s) ? R.noir : Infinity));
    const peut = (c) => notes[c] <= 19.75 && moyenne({ ...notes, [c]: notes[c] + 0.25 }) <= max + 1e-9;
    const monter = (c) => { notes[c] += 0.25; gains[c] = (gains[c] || 0) + 0.25; reste -= 0.25; };
    while (reste >= 0.25 && "activite" in notes && notes.activite + 0.25 <= R.act && peut("activite")) monter("activite");
    const limite = faible ? R.ctrlFaible : R.ctrl;
    while (!fort && reste >= 0.25) {
      const c = POSITIF.filter((k) => k in notes && peut(k) && notes[k] - origine[k] + 0.25 <= limite).sort((a, b) => notes[a] - notes[b])[0];
      if (!c) break;
      monter(c);
    }
    Object.entries(gains).forEach(([c, pts]) => {
      ecrire(s, sem, c, notes[c]);
      (s.distributions = s.distributions || []).push({ sem, ctrl: c, pts, lot });
    });
    return Object.keys(gains).length > 0;
  }
  // bonus négatif : Activité jusqu'à 10, puis Contrôles 3 et 4 (la plus haute d'abord) jusqu'à 9
  function retirer(s, sem, lot) {
    let manque = -solde(s, sem), n = 0;
    const ordre = ["activite", ...[...AUTRES].sort((a, b) => (note(s, sem, b) ?? 0) - (note(s, sem, a) ?? 0))];
    ordre.forEach((c) => {
      const v = note(s, sem, c);
      const pts = v === null ? 0 : Math.round(Math.max(0, Math.min(manque, v - PLANCHER[c])) * 100) / 100;
      if (pts <= 0) return;
      ecrire(s, sem, c, v - pts);
      (s.prelevements = s.prelevements || []).push({ sem, ctrl: c, pts, lot });
      manque -= pts; n++;
    });
    return n > 0;
  }
  const bonusDe = (s, sem) => num(s.notes?.[sem]?.cahier) || 0;
  const ecrireBonus = (s, sem, v) => { (s.notes = s.notes || {})[sem] = s.notes[sem] || {}; s.notes[sem].cahier = String(Math.round(v * 100) / 100); };
  // fin de distribution S1 : bonus à zéro, le surplus passe en S2 (un solde négatif reste dû)
  function cloturer(s, lot) {
    const reste = Math.round(solde(s, "S1") * 100) / 100, cahier = bonusDe(s, "S1");
    if (reste < 0 || (!cahier && !reste)) return false;
    (s.clotures = s.clotures || []).push({ sem: "S1", cahier, reste, base: mouvements(s, "S1"), lot });
    ecrireBonus(s, "S1", 0);
    if (reste) ecrireBonus(s, "S2", bonusDe(s, "S2") + reste);
    return true;
  }
  const distribuer = (classe, sem, lot) => classe.filter((s) => {
    const change = solde(s, sem) < 0 ? retirer(s, sem, lot) : ajouter(s, sem, lot);
    return (sem === "S1" && cloturer(s, lot)) || change;
  }).length;
  // défait la dernière distribution (ajouts et retraits)
  function annuler(classe, sem) {
    const lots = classe.flatMap((s) => [...(s.distributions || []), ...(s.prelevements || []), ...(s.clotures || [])].filter((d) => d.sem === sem).map((d) => d.lot));
    const dernier = Math.max(0, ...lots);
    classe.forEach((s) => {
      (s.clotures || []).filter((c) => c.sem === sem && c.lot === dernier).forEach((c) => {
        ecrireBonus(s, sem, bonusDe(s, sem) + c.cahier);
        if (c.reste) ecrireBonus(s, "S2", bonusDe(s, "S2") - c.reste);
        s.clotures.splice(s.clotures.indexOf(c), 1);
      });
      (s.distributions || []).filter((d) => d.sem === sem && d.lot === dernier).forEach((d) => {
        const v = note(s, sem, d.ctrl);
        if (v !== null) ecrire(s, sem, d.ctrl, v - d.pts);
        s.distributions.splice(s.distributions.indexOf(d), 1);
      });
      (s.prelevements || []).filter((x) => x.sem === sem && x.lot === dernier).forEach((x) => remettre(s, x, x.pts));
    });
    return dernier > 0;
  }
  // « Activité : base » : note vide = base, sinon cumul plafonné à 20
  function cumulerBase(classe, sem, base) {
    let n = 0;
    classe.forEach((s) => {
      const v = note(s, sem, "activite"), total = Math.min(20, (v ?? 0) + base);
      if (total === v) return;
      (s.notes = s.notes || {})[sem] = s.notes[sem] || {};
      ecrire(s, sem, "activite", total); n++;
    });
    return n;
  }
  // met l'Activité à 0 ; le bonus ajouté sur l'Activité redevient disponible
  function zeroActivite(classe, sem) {
    classe.forEach((s) => {
      (s.notes = s.notes || {})[sem] = s.notes[sem] || {};
      ecrire(s, sem, "activite", 0);
      if (s.distributions) s.distributions = s.distributions.filter((d) => !(d.sem === sem && d.ctrl === "activite"));
      // un retrait déjà subi reste compté, mais ne sera plus rendu sur la note remise à 0
      (s.prelevements || []).filter((x) => x.sem === sem && x.ctrl === "activite").forEach((x) => { x.efface = true; });
    });
    return classe.length;
  }
  // fenêtre tableau ; « valider » ajoute un bouton de confirmation
  function tableau(titre, entetes, lignes, valider) {
    const fond = el("div", { style: "position:fixed;inset:0;background:#0008;z-index:9999;display:flex;align-items:center;justify-content:center" });
    const boite = el("div", { style: "background:#fff;color:#111;padding:16px;border-radius:8px;max-width:95vw;max-height:90vh;overflow:auto" });
    const tab = el("table", { style: "border-collapse:collapse" });
    [entetes, ...lignes].forEach((l, i) => {
      const tr = el("tr");
      l.forEach((v) => tr.append(el(i ? "td" : "th", { textContent: v, style: "border:1px solid #ccc;padding:4px 8px;white-space:nowrap" + (String(v).includes("→") ? ";background:#fef9c3;font-weight:600" : "") })));
      tab.append(tr);
    });
    boite.append(el("h3", { textContent: titre }), lignes.length ? tab : el("p", { textContent: "Aucune modification." }));
    if (valider && lignes.length) boite.append(el("button", { type: "button", textContent: "✅ Valider", onclick: () => {
      fond.remove();
      document.getElementById("btn-export-json")?.click(); // copie de sécurité avant de modifier
      valider();
    } }));
    if (valider && lignes.length && window.XLSX) boite.append(el("button", { type: "button", textContent: "📊 Exporter en Excel", onclick: () => {
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet([entetes, ...lignes]), "Apercu");
      window.XLSX.writeFile(wb, "apercu-bonus.xlsx");
    } }));
    boite.append(el("button", { type: "button", textContent: "Fermer", onclick: () => fond.remove() }));
    fond.append(boite); document.body.append(fond);
  }
  const NOMS = { activite: "Activité", cc1: "CC1", cc2: "CC2", cc3: "CC3", cc4: "CC4" };
  function apercu(classe, sem, valider, refaire) {
    const copie = JSON.parse(JSON.stringify(classe));
    if (refaire) annuler(copie, sem);
    distribuer(copie, sem, 0);
    // toute la classe : chaque note avant → après ; élèves étoilés en tête
    const avantApres = (a, b) => a === b ? (a ?? "—") : `${a} → ${b}`;
    const moy = (x) => Object.keys(notesDe(x, sem)).length ? moyenne(notesDe(x, sem)).toFixed(2) : null;
    const lignes = classe.map((s, i) => [s.nom, (noir(s) ? "⚫" : "") + "⭐".repeat(Number(s.etoiles) || 0), Math.round(solde(s, sem) * 100) / 100,
      ...Object.keys(NOMS).map((c) => avantApres(note(s, sem, c), note(copie[i], sem, c))),
      avantApres(moy(s), moy(copie[i])), avantApres(bonusDe(s, sem), bonusDe(copie[i], sem)),
      ...(sem === "S1" ? [avantApres(bonusDe(s, "S2"), bonusDe(copie[i], "S2"))] : [])]).sort((a, b) => b[1].length - a[1].length);
    tableau(`Aperçu avant validation (${sem}) : rien n’est encore modifié`,
      ["Élève", "Étoiles", "Solde", ...Object.values(NOMS), "Moyenne", `Bonus ${sem}`, ...(sem === "S1" ? ["Bonus S2"] : [])], lignes, valider);
  }
  const aide = () => tableau("Comment distribuer les bonus", ["Étapes"], [
    "1. Choisissez la classe et le semestre (S1 ou S2).",
    "2. Vérifiez les notes, les bonus et les étoiles.",
    "3. Si besoin, cliquez sur « Activité : base 12 » avant la distribution.",
    "4. Cliquez sur « Distribuer les bonus » : un aperçu s’affiche, rien n’est encore modifié.",
    "5. Solde = bonus − points bloqués par les étoiles + retraits appliqués − points distribués.",
    "6. Solde positif : l’Activité d’abord, puis les notes les plus basses, dans les limites de « ⚙️ Réglages ».",
    "7. Solde négatif : Activité jusqu’à 10, puis Contrôles 3 et 4 jusqu’à 9.",
    "8. Cliquez sur « Valider ». En cas d’erreur : « Annuler la distribution ».",
    "9. Après la distribution de S1, le bonus revient à 0 et le surplus passe en S2.",
  ].map((x) => [x]));
  function historique(classe, sem) {
    const lignes = classe.flatMap((s) => [["+", s.distributions], ["−", s.prelevements]].flatMap(([signe, liste]) =>
      (liste || []).filter((d) => d.sem === sem && d.pts > 0).map((d) => [d.lot, s.nom, NOMS[d.ctrl] || d.ctrl, signe + d.pts])));
    lignes.sort((a, b) => b[0] - a[0]);
    tableau(`Historique des bonus (${sem})`, ["Date", "Élève", "Note", "Points"],
      lignes.map(([lot, ...reste]) => [lot ? new Date(lot).toLocaleString("fr-FR") : "—", ...reste]));
  }
  const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  let autorise = false, depart = null, boite = null, semestre = "S1";

  function demarrer() {
    const app = window.app, section = document.getElementById("tab-plan");
    if (!app || !section) return;
    const trouver = (mat) => app.store.getClassStudents(document.getElementById("pp-cls").value).find((s) => s.matricule === mat);
    const fermer = () => { boite?.remove(); boite = null; };

    function badges() {
      section.querySelectorAll(".pp-el").forEach((j) => {
        const s = trouver(j.dataset.mat), n = Number(s?.etoiles) || 0, vu = j.querySelector(".pp-etoiles");
        j.style.background = s && noir(s) ? "#000" : COULEURS[n] || "";
        const texte = "★".repeat(n);
        if (vu && vu.textContent === texte) return;
        vu?.remove();
        if (n) j.append(el("span", { className: "pp-etoiles", textContent: texte, style: "display:block;color:#fde047;font-size:.7rem" }));
      });
    }

    function permis(mdp) {
      if (!autorise) autorise = mdp.value === String(app.store.state.config?.password_tp || "2412");
      if (!autorise) app.showToast("❌ Mot de passe TP incorrect.");
      return autorise;
    }

    // barre du plan : base d'Activité et distribution des bonus
    const barre = section.querySelector(".pp-bar");
    if (barre) {
      const sem = el("select");
      ["S1", "S2"].forEach((x) => sem.append(el("option", { value: x, textContent: x })));
      const classeActive = () => app.store.getClassStudents(document.getElementById("pp-cls").value);
      const autoriser = () => {
        if (window.semestreVerrouille?.(sem.value)) { app.showToast("🔒 Semestre verrouillé."); return false; }
        if (!autorise) autorise = window.prompt("Mot de passe TP :") === String(app.store.state.config?.password_tp || "2412");
        if (!autorise) app.showToast("❌ Mot de passe TP incorrect.");
        return autorise;
      };
      const zone = el("div", { hidden: true, style: "flex-basis:100%;display:none;gap:8px;align-items:center;flex-wrap:wrap" });
      const montrer = (oui) => { zone.hidden = !oui; zone.style.display = oui ? "flex" : "none"; };
      const valeur = el("input", { type: "number", min: 0.25, max: 20, step: 0.25, value: 12, style: "width:90px" });
      const appliquer = () => {
        const base = num(valeur.value), k = sem.value;
        if (base === null || base <= 0 || base > 20) return app.showToast("La valeur doit être entre 0,25 et 20.");
        if (!autoriser() || !window.confirm(`Ajouter ${base} à l’Activité (${k}) de toute la classe ? Maximum 20.`)) return;
        const r = cumulerBase(classeActive(), k, base);
        if (r) app.store.save();
        app.showToast(r ? `${r} note(s) d’Activité modifiée(s).` : "Aucune note à modifier.");
        montrer(false); fermer();
      };
      zone.append(el("label", { textContent: "Points d’Activité : " }), valeur,
        el("button", { type: "button", textContent: "Appliquer", onclick: appliquer }),
        el("button", { type: "button", textContent: "Fermer", onclick: () => montrer(false) }));
      const lancer = (defaire) => {
        const k = sem.value;
        if (!autoriser()) return;
        if (!defaire) return apercu(classeActive(), k, () => executer(false, k));
        if (window.confirm(`Annuler la dernière distribution (${k}) ?`)) executer(true, k);
      };
      const executer = (defaire, k) => {
        if (k === "S1" && window.semestreVerrouille?.("S2")) return app.showToast("🔒 Déverrouillez S2 : le surplus de bonus doit y être reporté.");
        const r = defaire ? annuler(classeActive(), k) : distribuer(classeActive(), k, Date.now());
        if (r) app.store.save();
        app.showToast(defaire ? (r ? "Distribution annulée." : "Rien à annuler.") : `${r} élève(s) : notes mises à jour.`);
        fermer();
      };
      const panneau = el("div", { style: "flex-basis:100%;display:none;gap:8px;flex-wrap:wrap;align-items:center" });
      const champs = REGLES.map(([k, texte]) => {
        const i = el("input", { type: "number", min: 0, max: 20, step: 0.25, style: "width:70px", onchange: () => {
          const v = num(i.value);
          if (v !== null && v >= 0 && v <= 20 && autoriser()) {
            app.store.state.config.regleBonus = { ...regles(), [k]: v };
            app.store.save();
          }
          i.value = regles()[k];
        } });
        panneau.append(el("label", { textContent: `${texte} ` }));
        panneau.lastChild.append(i);
        return [k, i];
      });
      const reglages = () => {
        champs.forEach(([k, i]) => { i.value = regles()[k]; });
        panneau.style.display = panneau.style.display === "none" ? "flex" : "none";
      };
      panneau.append(el("button", { type: "button", textContent: "🔁 Refaire la dernière distribution", onclick: () => {
        const k = sem.value, classe = classeActive();
        if (autoriser()) apercu(classe, k, () => { annuler(classe, k); executer(false, k); }, true);
      } }));
      const remiseZero = () => {
        const k = sem.value;
        if (!autoriser() || !window.confirm(`Mettre à 0 l’Activité (${k}) de TOUS les élèves de la classe ?`)) return;
        const r = zeroActivite(classeActive(), k);
        if (r) app.store.save();
        app.showToast(r ? `Activité à 0 pour ${r} élève(s).` : "Aucun élève dans cette classe.");
        montrer(false); fermer();
      };
      barre.append(sem,
        el("button", { type: "button", textContent: "Activité : base 12", onclick: () => montrer(zone.hidden) }),
        el("button", { type: "button", textContent: "0️⃣ Activité à zéro", onclick: remiseZero }),
        el("button", { type: "button", textContent: "🎁 Distribuer les bonus", onclick: () => lancer(false) }),
        el("button", { type: "button", textContent: "↩ Annuler la distribution", onclick: () => lancer(true) }),
        el("button", { type: "button", textContent: "⚙️ Réglages", onclick: reglages }),
        el("button", { type: "button", textContent: "❓ Aide", onclick: aide }),
        el("button", { type: "button", textContent: "📜 Historique", onclick: () => historique(classeActive(), sem.value) }),
        zone, panneau);
    }

    function ouvrir(mat) {
      fermer();
      const s = trouver(mat);
      if (!s) return;
      const sem = semestre, classe = app.store.getClassStudents(document.getElementById("pp-cls").value);
      const n = Number(s.etoiles) || 0, actuel = s.notes?.[sem]?.cahier ?? "", parEtoile = regles().etoile;
      boite = el("div", { style: "position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:9999;width:min(420px,94vw);background:#fff;color:#0f172a;border:2px solid #14324a;border-radius:12px;padding:12px;box-shadow:0 8px 30px #0005;text-align:center" });
      const mdp = el("input", { type: "password", placeholder: "Mot de passe TP", hidden: autorise });
      const motif = el("select");
      ["Bavardage", "Téléphone", "Déplacement sans autorisation", "Manque de respect", "Usage interdit du poste", "Autre"].forEach((m) => motif.append(el("option", { textContent: m, value: m })));
      const historique = el("ul", { style: "text-align:left;max-height:110px;overflow:auto;margin:6px 0" });
      (s.perturbations || []).forEach((p) => historique.append(el("li", { textContent: `${p.date} : ${p.motif} (−${p.points ?? RETRAIT}${(p.prel || []).map((x) => `, ${x.pts} pris sur ${RETRAIT_SUR[x.ctrl]}`).join("")})` })));
      const points = el("input", { type: "number", min: parEtoile, max: 20, step: 0.25, value: parEtoile, readOnly: n === 0, style: "width:80px" });
      const changer = (pas) => {
        if (!permis(mdp)) return;
        const nouveau = Math.min(MAX, Math.max(0, n + pas));
        if (nouveau === n) return;
        const retrait = n === 0 ? parEtoile : num(points.value);
        if (pas > 0 && (retrait === null || retrait < parEtoile || retrait > 20)) return app.showToast(`Points à retirer : de ${parEtoile} à 20.`);
        s.etoiles = nouveau;
        s.perturbations = s.perturbations || [];
        if (pas > 0) {
          (s.notes = s.notes || {})[sem] = s.notes[sem] || {};
          s.perturbations[n] = { date: new Date().toLocaleDateString("fr-FR"), motif: motif.value, points: retrait, sem };
        } else {
          rendre(s, s.perturbations[n - 1]); // rend les points pris sur les notes
          s.perturbations.length = n - 1;
          restituer(s, sem);
        }
        app.store.save(); ouvrir(mat); badges();
      };
      const ajout = el("input", { type: "number", min: 0, max: 20, step: 0.25, placeholder: "+ points", style: "width:90px" });
      const cumuler = () => {
        const v = num(ajout.value), total = (num(actuel) || 0) + (v || 0);
        if (v === null || v <= 0 || total > 20) return app.showToast("Le cumul des bonus doit rester entre 0 et 20.");
        if (!permis(mdp)) return;
        (s.notes[sem] = s.notes[sem] || {}).cahier = String(total);
        app.store.save(); ouvrir(mat);
      };
      const choixSem = el("select");
      ["S1", "S2"].forEach((x) => choixSem.append(el("option", { value: x, textContent: x })));
      choixSem.value = sem; choixSem.onchange = () => { semestre = choixSem.value; ouvrir(mat); };
      const liste = el("button", { type: "button", style: "display:block;margin:6px auto;padding:8px 14px;color:#fff;background:" + (noir(s) ? "#15803d" : "#000"),
        textContent: noir(s) ? "✅ Retirer de la liste noire" : "⚫ Mettre sur la liste noire", onclick: () => {
          if (!permis(mdp)) return;
          if (n >= MAX) return app.showToast("5 étoiles : retirez d’abord une étoile.");
          if (!window.confirm(`${s.listeNoire ? "Retirer" : "Mettre"} ${s.nom} ${s.listeNoire ? "de" : "sur"} la liste noire ?`)) return;
          s.listeNoire = !s.listeNoire;
          app.store.save(); ouvrir(mat); badges();
        } });
      boite.append(
        el("b", { textContent: s.nom }), liste,
        el("div", { textContent: "★".repeat(n) + "☆".repeat(MAX - n), style: "font-size:1.8rem;color:#d97706" }),
        el("div", { textContent: `${n} étoile(s) — retirés (${sem}) : ${retires(s, sem)} — bonus cumulé : ${num(actuel) || 0} — disponible : ${solde(s, sem)}` }),
        el("div", {}), 
        el("div", { textContent: "Motif : " }), motif, el("br"),
        el("div", { textContent: n === 0 ? "Points retirés par la 1re étoile :" : "Points retirés par cette étoile :" }), points, el("br"),
        el("div", { textContent: solde(s, sem) < 0 ? `À retirer après les bonus : ${solde(s, sem)}` : "", style: "color:#b91c1c;font-weight:700" }),
        el("button", { type: "button", textContent: "− étoile", onclick: () => changer(-1) }), " ",
        el("button", { type: "button", textContent: "+ étoile", onclick: () => changer(1) }), " ", mdp,
        historique,
        el("div", { textContent: "Semestre : " }), choixSem, " ", ajout, " ",
        el("button", { type: "button", textContent: "Cumuler le bonus", onclick: cumuler }), el("br"),
        el("button", { type: "button", textContent: "Fermer", onclick: fermer })
      );
      document.body.append(boite);
    }

    // le panneau ne doit pas rester ouvert sur une autre page
    document.addEventListener("click", (e) => { if (e.target.closest(".nav-btn")) fermer(); }, true);

    // en phase de capture : le plan redessine les jetons au relâchement
    section.addEventListener("pointerdown", (e) => {
      const j = e.target.closest(".pp-el");
      depart = j ? { mat: j.dataset.mat, x: e.clientX, y: e.clientY } : null;
    }, true);
    document.addEventListener("pointerup", (e) => {
      if (depart && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) <= 8) ouvrir(depart.mat);
      depart = null;
    }, true);
    new MutationObserver(badges).observe(section, { childList: true, subtree: true });
    badges();
  }
  // « Plan des postes » est construit au chargement complet de la page
  if (document.readyState === "complete") demarrer();
  else window.addEventListener("load", demarrer);
})();
