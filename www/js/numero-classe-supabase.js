/* N° Classe indépendant du N° App. Décalage automatique + infobulles TP.
   Remplace le fichier numero-classe-supabase.js existant. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const students = cls => window.app?.store?.getClassStudents(cls) || [];
  const toast = m => window.app?.showToast ? window.app.showToast(m) : alert(m);
  const norm = x => String(x ?? '').trim().toUpperCase();
  const numClasse = (s, i) => s && s.numero_classe !== null && s.numero_classe !== undefined && s.numero_classe !== '' && Number.isInteger(Number(s.numero_classe)) && Number(s.numero_classe) > 0 ? Number(s.numero_classe) : i + 1;
  let current = null, saving = false;

  function field() {
    let input = $('edit-stu-num-classe');
    if (input) return input;
    const anchor = $('edit-stu-num')?.closest('.form-row');
    if (!anchor) return null;
    const row = document.createElement('div'); row.className = 'form-row';
    const label = document.createElement('label'); label.htmlFor = 'edit-stu-num-classe';
    label.textContent = 'N° élève dans la classe (liste officielle) :';
    input = document.createElement('input'); input.id = 'edit-stu-num-classe';
    input.type = 'number'; input.min = '1'; input.step = '1'; input.className = 'ctk-input';
    row.append(label, input); anchor.after(row); return input;
  }
  function openFromRow(row) {
    const cls = $('classes-target-select')?.value;
    const mat = norm(row?.children?.[2]?.textContent);
    const list = students(cls);
    const i = list.findIndex(s => norm(s.matricule) === mat);
    if (i < 0) { current = null; return; }
    current = { cls, mat, index: i };
    const input = field(); if (input) input.value = numClasse(list[i], i);
  }
  function updateTable() {
    const head = document.querySelector('#classes-table thead tr');
    const body = $('classes-tbody');
    if (!head || !body) return;
    if (!head.querySelector('[data-num-classe-head]')) {
      const th = document.createElement('th'); th.dataset.numClasseHead = '1';
      th.textContent = 'N° Classe'; head.insertBefore(th, head.lastElementChild);
    }
    const list = students($('classes-target-select')?.value);
    [...body.rows].forEach((tr, i) => {
      if (!list[i]) return;
      let td = tr.querySelector('[data-num-classe-cell]');
      if (!td) { td = document.createElement('td'); td.dataset.numClasseCell = '1'; tr.insertBefore(td, tr.lastElementChild); }
      td.textContent = numClasse(list[i], i);
    });
  }
  function updateAbsences() {
    const cls = $('cahier-classe')?.value;
    const list = students(cls);
    document.querySelectorAll('#py-cahier-students-grid .py-student-slot').forEach(slot => {
      const bar = slot.querySelector('.py-student-bar');
      const label = slot.querySelector('.py-slot-num');
      if (!bar || !label) return;
      const i = Number(bar.dataset.num) - 1;
      if (list[i]) label.textContent = String(numClasse(list[i], i)).padStart(2, '0');
    });
    const zone = $('py-absents-nums-zone'), date = $('py-cahier-date')?.value;
    if (zone) {
      const absent = list.map((s, i) => s && (s.absences || []).includes(date) ? numClasse(s, i) : null).filter(n => n !== null);
      zone.replaceChildren();
      if (!absent.length) zone.textContent = 'Aucun absent';
      absent.forEach(n => { const span = document.createElement('span'); span.className = 'py-abs-num-pill'; span.textContent = 'N°' + String(n).padStart(2, '0'); zone.appendChild(span); });
    }
    const entries = window.app?.store?.state?.cahier_journal?.filter(x => !cls || x.classe === cls) || [];
    document.querySelectorAll('#cahier-journal-tbody tr').forEach((tr, i) => {
      const entry = entries[i]; if (!entry || !tr.children[5]) return;
      const listEntry = students(entry.classe);
      const labels = (entry.absents_nums || []).map(n => {
        const index = Number(n) - 1;
        return 'N°' + String(numClasse(listEntry[index], index)).padStart(2, '0');
      });
      tr.children[5].textContent = labels.length ? labels.join(', ') : 'Aucun';
    });
  }
  function updateTpTooltips() {
    const list = students($('tp-classe')?.value);
    document.querySelectorAll('#py-tp-room-grid .py-tp-student-cell, #py-tp-extra-container .py-tp-student-cell').forEach(cell => {
      const mat = norm(cell.dataset.mat);
      if (!mat) return;
      const i = list.findIndex(s => norm(s.matricule) === mat);
      if (i < 0) return;
      cell.title = list[i].nom + ' | N° Classe : ' + numClasse(list[i], i) + ' | N° App : ' + (i + 1);
    });
  }
  function install() {
    const app = window.app;
    if (!app || app.__numClasseInstalled) return;
    app.__numClasseInstalled = true;
    field();
    for (const [method, after] of [
      ['renderClassesTable', updateTable],
      ['renderCahierStudentsGrid', updateAbsences],
      ['renderCahierJournalTable', updateAbsences],
      ['renderTpRoomGrid', updateTpTooltips]
    ]) {
      if (typeof app[method] !== 'function') continue;
      const original = app[method].bind(app);
      app[method] = (...args) => { const result = original(...args); after(); return result; };
    }
    updateTable(); updateAbsences(); updateTpTooltips();
  }
  window.addEventListener('click', e => {
    const btn = e.target.closest?.('#classes-tbody .btn-edit-eleve-pin');
    if (btn) openFromRow(btn.closest('tr'));
  }, true);

  // Le submit historique est intercepté avant son exécution pour éviter un double enregistrement.
  window.addEventListener('submit', async e => {
    if (e.target?.id !== 'form-edit-student') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!current || saving) return;
    const app = window.app, store = app?.store;
    if (!store?.saveAndSync) { toast('Supabase indisponible.'); return; }
    const list = students(current.cls);
    const i = current.index, stu = list[i];
    if (!stu || norm(stu.matricule) !== current.mat) { toast('Élève modifié entre-temps. Rouvrez la fiche.'); return; }
    const raw = field()?.value.trim() || '';
    const value = Number(raw);
    const oldNumber = numClasse(stu, i);
    const delta = value - oldNumber;
    const newAppNum = Number($('edit-stu-num')?.value);
    const newMat = norm($('edit-stu-massar')?.value);
    const newName = String($('edit-stu-nom')?.value || '').trim();
    if (!raw || !Number.isInteger(value) || value < 1) { toast('N° Classe invalide.'); return; }
    if (!Number.isInteger(newAppNum) || newAppNum < 1 || newAppNum > list.length) { toast('N° App invalide.'); return; }
    if (!newMat || !newName || list.some((s, j) => j !== i && norm(s.matricule) === newMat)) {
      toast('Code Massar ou nom invalide ou dupliqué.'); return;
    }
    // N° App changé : on échange les deux élèves (N° App et N° Classe), sans toucher aux autres.
    // Seul le N° Classe changé : décalage des suivants, comme avant.
    const permute = newAppNum - 1 !== i;
    let proposed;
    if (permute) {
      proposed = list.map((s, j) => numClasse(s, j));
      if (value === oldNumber) {
        [proposed[i], proposed[newAppNum - 1]] = [proposed[newAppNum - 1], proposed[i]];
      } else {
        // nouveau N° Classe saisi en même temps : échange avec l'élève qui le porte
        const porteur = proposed.indexOf(value);
        if (porteur >= 0) proposed[porteur] = oldNumber;
        proposed[i] = value;
      }
    } else {
      proposed = list.map((s, j) => j < i ? numClasse(s, j) : j === i ? value : numClasse(s, j) + delta);
    }
    if (proposed.some(n => !Number.isInteger(n) || n < 1) || new Set(proposed).size !== proposed.length) {
      toast('Décalage impossible : des numéros en double ou invalides subsisteraient.'); return;
    }
    const newPoste = $('edit-stu-poste')?.value ?? stu.poste ?? '';
    const newSeat = Number($('edit-stu-seat')?.value || stu.seat || 1);
    if (![1, 2].includes(newSeat) || (newPoste && !/^P(?:[1-9]|1\d|2[0-2])$/.test(newPoste))) {
      toast('Poste ou position TP invalide.'); return;
    }
    if (newPoste && list.some((s, j) => j !== i && s.poste === newPoste && Number(s.seat || 1) === newSeat)) {
      toast('Place TP déjà occupée.'); return;
    }
    const entered = prompt('Mot de passe requis (Modifier élève) :');
    if (entered === null) return;
    const pin = String(app.appConfigService?.getConfig?.()?.password_tp || '2412').trim();
    if (entered.trim() !== pin) { toast('Mot de passe incorrect.'); return; }
    const autre = list[newAppNum - 1];
    const question = permute
      ? 'Permuter ' + stu.nom + ' (N° App ' + (i + 1) + ', N° Classe ' + oldNumber + ') avec ' + autre.nom + ' (N° App ' + newAppNum + ', N° Classe ' + numClasse(autre, newAppNum - 1) + ') ?\nLes autres numéros ne changent pas.'
      : 'N° Classe ' + oldNumber + ' → ' + value + '.\nDécaler tous les numéros suivants de ' + (delta >= 0 ? '+' : '') + delta + ' et enregistrer sur Supabase ?';
    if (!confirm(question)) return;
    const backup = structuredClone(store.state);
    saving = true;
    const button = e.target.querySelector('[type=submit]'); if (button) button.disabled = true;
    try {
      list.forEach((s, j) => { s.numero_classe = proposed[j]; });
      const target = newAppNum - 1;
      [list[i], list[target]] = [list[target], list[i]];
      list.forEach((s, j) => { s.numero = j + 1; if ('num' in s) s.num = j + 1; });
      if (i !== target) {
        for (const entry of store.state.cahier_journal || []) {
          if (entry.classe !== current.cls || !Array.isArray(entry.absents_nums)) continue;
          entry.absents_nums = entry.absents_nums.map(n => Number(n) === i + 1 ? target + 1 : Number(n) === target + 1 ? i + 1 : n);
        }
      }
      stu.matricule = newMat; stu.nom = newName;
      stu.date_naiss = $('edit-stu-date')?.value || '';
      stu.groupe = $('edit-stu-groupe')?.value || stu.groupe;
      stu.poste = newPoste; stu.seat = newSeat;
      await store.saveAndSync();
      app.selectedCahierStudentNums?.clear(); app.lastSelectedCahierNum = null;
      const modal = $('modal-edit-student');
      if (modal) { modal.classList.add('hidden'); modal.style.display = 'none'; }
      current = null;
      app.refreshAllViews(); window.renderControleTpTable?.();
      toast(permute ? 'Permutation enregistrée sur Supabase.' : 'N° Classe enregistrés sur Supabase.');
    } catch (err) {
      store.state = backup;
      try { localStorage.setItem('gestion_notes_ibn_alyassamine_v8', JSON.stringify(backup)); } catch (_) {}
      app.refreshAllViews();
      toast('Enregistrement non confirmé : ' + err.message);
    } finally { saving = false; if (button) button.disabled = false; }
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(install, 0));
  else setTimeout(install, 0);
})();
