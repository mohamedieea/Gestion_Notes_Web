/* Plan des 22 postes : glisser-déposer (ou toucher l'élève puis la place) */
window.addEventListener("load", () => {
  const app = window.app, nav = document.querySelector(".sidebar-nav"), main = document.querySelector(".main-content");
  if (!app || !nav || !main) return;
  const $ = (id) => document.getElementById(id);
  const h = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const POS = { 1:[9,5], 2:[9,4], 3:[9,3], 4:[9,2], 5:[9,1], 6:[8,1], 7:[7,1], 8:[7,2], 9:[7,3], 10:[7,4], 11:[6,4],
    12:[6,3], 13:[6,2], 14:[6,1], 15:[5,1], 16:[4,1], 17:[3,1], 18:[3,2], 19:[3,3], 20:[3,4], 21:[1,1], 22:[2,1] };
  const base = () => JSON.stringify(window.DISPOSITION_POSTES || null);
  Object.assign(POS, window.DISPOSITION_POSTES || {});
  try {
    const l = JSON.parse(localStorage.getItem("pp_disposition"));
    if (l && l.base === base()) Object.assign(POS, l.pos);
  } catch (e) {}
  let edition = false, poste = null;
  let cls = "", plan = {}, choisi = null, modifie = false;
  const eleves = () => app.store.getClassStudents(cls);

  document.head.insertAdjacentHTML("beforeend", `<style>
  .pp-bar{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}.pp-bar>*{padding:9px 14px;border-radius:7px;border:1px solid #9fb1c1}
  #pp-save{background:#1b7f5a;color:#fff;font-weight:700}
  #pp-pool{position:sticky;top:0;z-index:5;background:#fff4d1;border:2px dashed #e0a100;border-radius:10px;padding:8px;display:flex;flex-wrap:wrap;gap:6px;min-height:58px;max-height:30vh;overflow:auto;margin-bottom:12px}
  #pp-salle{overflow-x:auto;padding-bottom:8px}#pp-grid{display:grid;grid-template-columns:repeat(9,minmax(112px,1fr));gap:8px;min-width:1070px;align-items:start}
  .pp-poste{background:#fff;border:2px solid #14324a;border-radius:10px;padding:4px;text-align:center}
  .pp-poste b{display:block;color:#14324a}.pp-zones{display:grid;grid-template-columns:1fr 1fr;gap:3px}
  .pp-zone{min-height:66px;border:2px dashed #9fb1c1;border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#eaf3f8;font-size:.7rem;cursor:pointer}
  .pp-el{touch-action:none;cursor:grab;user-select:none;background:#0b6e99;color:#fff;border-radius:8px;padding:3px 4px;text-align:center;max-width:100%;min-width:0}
  .pp-el strong{display:block;font-size:1.15rem}.pp-el small{display:block;max-width:44px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  #pp-pool .pp-el{padding:5px 8px}#pp-pool .pp-el small{max-width:90px}.pp-el.sel{outline:4px solid #e0a100}  #pp-grid{grid-template-columns:repeat(9,minmax(0,1fr));gap:6px;min-width:760px}
  .pp-poste{min-width:0;box-sizing:border-box;padding:3px}.pp-zones{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2px}
  .pp-zone{min-width:0;overflow:hidden;box-sizing:border-box}
  #pp-grid .pp-el{box-sizing:border-box;width:100%;padding:3px 1px}
  #pp-grid .pp-el small{max-width:100%;white-space:normal;overflow:hidden;height:2.4em;line-height:1.2;font-size:.68rem;text-overflow:clip;overflow-wrap:anywhere}
  </style>`);
  nav.insertAdjacentHTML("beforeend", `<button type="button" class="nav-btn" data-tab="plan"><span class="nav-icon">🗺️</span><span>Plan des postes</span></button>`);
  main.insertAdjacentHTML("beforeend", `<section id="tab-plan" class="tab-panel"><h2>Plan des postes (1 à 22)</h2>
    <p>Glissez le numéro de l’élève vers Gauche ou Droite. Sur une place occupée, les deux élèves échangent.</p>
    <div class="pp-bar"><select id="pp-cls"></select><button type="button" id="pp-vider">🔄 Remise à zéro</button>
    <button type="button" id="pp-annuler">Annuler les changements</button><button type="button" id="pp-save">💾 Enregistrer</button><button type="button" id="pp-edit">✥ Déplacer les postes</button><button type="button" id="pp-export">⬇️ Exporter la disposition</button><span id="pp-etat"></span></div>
    <div id="pp-pool" data-zone="pool"></div><div id="pp-salle"><div id="pp-grid"></div></div></section>`);

  function charger() {
    plan = {}; choisi = null; modifie = false;
    const pris = new Set();
    eleves().forEach((s) => {
      const n = parseInt(String(s.poste || "").replace(/\D/g, ""), 10), z = n + "-" + (Number(s.seat) === 2 ? 2 : 1);
      if (n >= 1 && n <= 22 && !pris.has(z)) { plan[s.matricule] = z; pris.add(z); }
    });
    dessiner();
  }
  function dessiner() {
    const jeton = (s, i) => `<div class="pp-el ${choisi === s.matricule ? "sel" : ""}" data-mat="${h(s.matricule)}" title="${h(s.nom)}"><strong>${i + 1}</strong><small>${h(s.nom)}</small></div>`;
    const liste = eleves();
    $("pp-pool").innerHTML = liste.map((s, i) => plan[s.matricule] ? "" : jeton(s, i)).join("") || "Tous les élèves sont placés.";
    $("pp-grid").innerHTML = Array.from({ length: 22 }, (_, k) => k + 1).map((p) => `<div class="pp-poste" data-num="${p}" data-cell="${POS[p].join("-")}" style="grid-column:${POS[p][0]};grid-row:${POS[p][1]}"><b>🖥️ P${p}</b><div class="pp-zones">${[1, 2].map((c) => {
      const i = liste.findIndex((s) => plan[s.matricule] === p + "-" + c);
      return `<div class="pp-zone" data-zone="${p}-${c}">${c === 1 ? "G" : "D"}${i < 0 ? "" : jeton(liste[i], i)}</div>`;
    }).join("")}</div></div>`).join("");
    if (edition) {
      const pris = new Set(Object.values(POS).map((v) => v.join("-")));
      let vides = "";
      for (let r = 1; r <= 6; r++) for (let c = 1; c <= 9; c++)
        if (!pris.has(c + "-" + r)) vides += `<div class="pp-vide" data-cell="${c}-${r}" style="grid-column:${c};grid-row:${r}"></div>`;
      $("pp-grid").insertAdjacentHTML("beforeend", vides);
    }
    $("pp-grid").classList.toggle("pp-mode", edition);
    $("pp-etat").textContent = modifie ? "⚠️ Modifications non enregistrées" : "";
  }
  function placer(mat, zone) {
    if (zone === "pool") delete plan[mat];
    else {
      const autre = Object.keys(plan).find((m) => plan[m] === zone && m !== mat);
      if (autre) { if (plan[mat]) plan[autre] = plan[mat]; else delete plan[autre]; }
      plan[mat] = zone;
    }
    choisi = null; modifie = true; dessiner();
  }

  const section = $("tab-plan");
  document.head.insertAdjacentHTML("beforeend", `<style>.pp-vide{min-height:90px;border:2px dashed #b6c4d0;border-radius:10px}
    .pp-mode .pp-poste{cursor:move;touch-action:none;user-select:none;border-color:#e0a100}.pp-mode .pp-poste *{pointer-events:none}.pp-mode .pp-vide{touch-action:none}</style>`);
  section.addEventListener("pointerdown", (e) => {
    const el = edition && e.target.closest(".pp-poste");
    if (el) { poste = el.dataset.num; e.preventDefault(); }
  });
  document.addEventListener("pointerup", (e) => {
    if (!poste) return;
    const n = poste; poste = null;
    const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest("#pp-grid [data-cell]")?.dataset.cell;
    if (!cell) return;
    const autre = Object.keys(POS).find((k) => POS[k].join("-") === cell);
    if (autre) POS[autre] = POS[n];
    POS[n] = cell.split("-").map(Number);
    localStorage.setItem("pp_disposition", JSON.stringify({ base: base(), pos: POS }));
    dessiner();
  });
  $("pp-edit").onclick = () => {
    edition = !edition; choisi = null;
    $("pp-edit").textContent = edition ? "✔ Terminer le déplacement" : "✥ Déplacer les postes";
    dessiner();
  };
  $("pp-export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["window.DISPOSITION_POSTES = " + JSON.stringify(POS) + ";\n"], { type: "text/javascript" }));
    a.download = "disposition-postes.js"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  let depart = null;
  section.addEventListener("pointerdown", (e) => {
    const el = !edition && e.target.closest(".pp-el");
    if (el) { depart = { mat: el.dataset.mat, x: e.clientX, y: e.clientY }; e.preventDefault(); }
  });
  document.addEventListener("pointerup", (e) => {
    if (edition || !section.classList.contains("active")) return;
    const d = depart; depart = null;
    const dessous = document.elementFromPoint(e.clientX, e.clientY);
    const zone = dessous?.closest("#tab-plan [data-zone]")?.dataset.zone;
    if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) { if (zone) placer(d.mat, zone); }
    else if (choisi && zone && d?.mat !== choisi) placer(choisi, zone);
    else if (d) { choisi = choisi === d.mat ? null : d.mat; dessiner(); }
  });
  document.addEventListener("pointercancel", () => { depart = null; });

  $("pp-cls").onchange = (e) => {
    if (modifie && !confirm("Abandonner les changements non enregistrés ?")) { e.target.value = cls; return; }
    cls = e.target.value; charger();
  };
  $("pp-vider").onclick = () => { if (confirm("Remise à zéro : vider tous les postes de cette classe ?")) { plan = {}; choisi = null; modifie = true; dessiner(); } };
  $("pp-annuler").onclick = charger;
  $("pp-save").onclick = async () => {
    if (eleves().filter((s) => !plan[s.matricule]).length && eleves().length <= 44) return alert("Placez tous les élèves avant d’enregistrer (sinon l’application les replace automatiquement).");
    const pin = prompt("Mot de passe TP :");
    if (pin === null) return;
    if (pin.trim() !== String(app.store.state.config.password_tp || "2412")) return alert("Mot de passe incorrect.");
    if (!confirm(`Confirmer l’enregistrement du plan de ${cls} ?`)) return;
    $("pp-save").disabled = true;
    try {
      // on relit d'abord la base pour ne pas écraser les notes récentes
      if (!(await app.store.syncFromCloud())) throw new Error("base en ligne inaccessible");
      eleves().forEach((s) => {
        const z = plan[s.matricule];
        if (z) { const [p, c] = z.split("-"); s.poste = "P" + p; s.seat = Number(c); }
      });
      await app.store.saveAndSync();
      app.refreshAllViews(); charger();
      alert("✅ Plan enregistré.");
    } catch (err) { alert("Non enregistré : " + err.message); }
    finally { $("pp-save").disabled = false; }
  };
  nav.querySelector('[data-tab="plan"]').onclick = () => {
    const liste = app.store.state.config.classes;
    $("pp-cls").innerHTML = liste.map((c) => `<option>${h(c)}</option>`).join("");
    if (!modifie) cls = liste.includes(cls) ? cls : liste[0];
    $("pp-cls").value = cls;
    app.switchTab("plan");
    modifie ? dessiner() : charger();
  };
});
