/* Salle TP : choisir la note affichée, la modifier par élève ou pour tous */
function demarrer() {
  const app = window.app, $ = (id) => document.getElementById(id);
  const station = document.querySelector("#tp-classe")?.closest(".tab-panel");
  if (!app || !station) return;
  const CHAMPS = { cc3: "Contrôle 3", cc1: "Contrôle 1", cc2: "Contrôle 2", cc4: "Contrôle 4", cahier: "Bonus", activite: "Activité", moy: "Moyenne (lecture seule)" };
  const barre = document.createElement("div");
  barre.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px;margin-bottom:8px;background:#e0f2fe;color:#0f172a;border-radius:8px";
  barre.innerHTML = `<label><b>Note affichée :</b> <select id="tpn-champ">${Object.entries(CHAMPS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
    <input id="tpn-val" type="number" min="0" max="20" step="0.25" placeholder="Note" style="width:80px">
    <input id="tpn-pin" type="password" placeholder="Mot de passe TP" style="width:130px">
    <label><input id="tpn-vides" type="checkbox" checked> Notes vides seulement</label>
    <button type="button" id="tpn-tous">Appliquer à tous les élèves affichés</button>
    <button type="button" id="tpn-annuler" hidden>↩ Annuler</button><span id="tpn-info"></span>`;
  station.prepend(barre);

  const champ = () => $("tpn-champ").value;
  const sem = () => `S${$("tp-semestre").value}`;
  const eleve = (mat) => app.store.getClassStudents($("tp-classe").value).find((s) => s.matricule === mat);
  const notes = (s, k) => ((s.notes = s.notes || {})[k] = s.notes[k] || {});
  const lire = (s, k = sem(), c = champ()) => {
    const n = notes(s, k);
    if (c === "moy") return DataStore.computeMoyenne(n, s.bonus) ?? "";
    if (c === "cc3") return n.cc3 !== "" && n.cc3 != null ? n.cc3 : n.tp ?? "";
    return n[c] ?? "";
  };
  const ecrire = (s, k, c, v) => { const n = notes(s, k); n[c] = v; if (c === "cc3") n.tp = v; };
  const valide = (v) => v === "" || (Number(v) >= 0 && Number(v) <= 20);
  const colorer = (i) => { i.style.background = i.value === "" ? "#fef9c3" : Number(i.value) < 10 ? "#fee2e2" : "#dcfce7"; i.style.color = "#0f172a"; };
  const cases = () => [...station.querySelectorAll(".py-tp-note-cell")].filter((i) => i.dataset.mat);

  function resume() {
    const v = cases().map((i) => i.value).filter((x) => x !== "").map(Number);
    $("tpn-info").textContent = `${v.length}/${cases().length} notes` + (v.length ? ` — moyenne ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)}` : "");
  }

  const dessiner = app.renderTpRoomGrid.bind(app);
  app.renderTpRoomGrid = function () {
    dessiner();
    cases().forEach((ancien) => {
      const i = ancien.cloneNode(true); // retire l'ancien enregistrement, limité à C3
      ancien.replaceWith(i);
      const s = eleve(i.dataset.mat), k = sem(), c = champ();
      if (!s) return;
      i.value = lire(s); i.readOnly = c === "moy"; i.title = `${s.nom} : ${CHAMPS[c]}`; colorer(i);
      i.addEventListener("input", () => {
        if (c === "moy" || i.validity.badInput || !valide(i.value)) { i.style.background = "#fca5a5"; return; }
        if (c === "cahier" && Number(i.value) > window.plafondBonus(s)) { i.style.background = "#fca5a5"; return app.showToast(`Bonus limité à ${window.plafondBonus(s)}/20 (étoiles).`); }
        ecrire(s, k, c, i.value); app.store.save(); colorer(i); resume();
      });
    });
    const lecture = champ() === "moy";
    $("tpn-tous").disabled = lecture;
    resume();
  };

  let avant = null;
  $("tpn-champ").onchange = () => app.renderTpRoomGrid();
  $("tpn-tous").onclick = () => {
    const v = $("tpn-val").value, c = champ(), k = sem();
    if (v === "" || !valide(v)) return app.showToast("Saisissez une note entre 0 et 20.");
    if ($("tpn-pin").value !== (app.appConfigService.getConfig().password_tp || "2412")) return app.showToast("❌ Mot de passe TP incorrect.");
    const cibles = cases().map((i) => eleve(i.dataset.mat)).filter((s) => s && (!$("tpn-vides").checked || lire(s) === ""));
    avant = cibles.map((s) => ({ s, k, c, cc: notes(s, k)[c] ?? "", tp: notes(s, k).tp ?? "" }));
    cibles.forEach((s) => ecrire(s, k, c, c === "cahier" ? String(Math.min(Number(v), window.plafondBonus(s))) : v));
    app.store.save(); $("tpn-pin").value = ""; $("tpn-annuler").hidden = !cibles.length;
    app.renderTpRoomGrid(); app.showToast(`${cibles.length} note(s) modifiée(s).`);
  };
  $("tpn-annuler").onclick = () => {
    (avant || []).forEach(({ s, k, c, cc, tp }) => { notes(s, k)[c] = cc; if (c === "cc3") notes(s, k).tp = tp; });
    app.store.save(); $("tpn-annuler").hidden = true; app.renderTpRoomGrid();
  };
  app.renderTpRoomGrid();
}
// app.js ne crée window.app qu’au DOMContentLoaded : on attend la fin du chargement
if (document.readyState === "complete") demarrer();
else window.addEventListener("load", demarrer);
