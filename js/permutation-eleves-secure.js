/* Gestion Notes - permutation securisee des numeros d'ordre.
   Charger APRES le bloc MODIFIER_ELEVE_PERMUTE_PIN_END de index.html.
   Ne modifie pas les autres scripts. */
(function () {
  'use strict';
  let current = null;
  let busy = false;
  const $ = id => document.getElementById(id);
  const clean = x => String(x ?? '').trim();
  const key = x => clean(x).toUpperCase();
  const number = x => Number(x);
  const app = () => window.app;
  function getPin() {
    return clean(app()?.appConfigService?.getConfig?.()?.password_tp || $('param-password')?.value || '2412');
  }
  function authorized() {
    const entered = prompt('Mot de passe requis (Modifier / permuter un eleve) :');
    if (entered === null) return false;
    if (entered !== getPin()) { alert('Mot de passe incorrect.'); return false; }
    return true;
  }
  function toast(message) { if (app()?.showToast) app().showToast(message); else alert(message); }
  function selectedClass() { return $('classes-target-select')?.value || ''; }
  function studentsOf(cls) { return app()?.store?.getClassStudents(cls); }
  function hide() {
    const m = $('modal-edit-student');
    if (m) { m.classList.add('hidden'); m.style.display = 'none'; }
    current = null;
  }
  function setValue(id, value) { if ($(id)) $(id).value = value ?? ''; }
  function ensureTpFields() {
    const group = $('edit-stu-groupe')?.closest('.form-row');
    if (!group || $('edit-stu-poste')) return;
    const posteRow = document.createElement('div');
    posteRow.className = 'form-row';
    const posteLabel = document.createElement('label');
    posteLabel.htmlFor = 'edit-stu-poste';
    posteLabel.textContent = 'Poste TP :';
    const poste = document.createElement('select');
    poste.id = 'edit-stu-poste';
    poste.className = 'ctk-select';
    poste.add(new Option('Aucun poste', ''));
    for (let i = 1; i <= 22; i++) poste.add(new Option('P' + i, 'P' + i));
    posteRow.append(posteLabel, poste);
    const seatRow = document.createElement('div');
    seatRow.className = 'form-row';
    const seatLabel = document.createElement('label');
    seatLabel.htmlFor = 'edit-stu-seat';
    seatLabel.textContent = 'Position TP :';
    const seat = document.createElement('select');
    seat.id = 'edit-stu-seat';
    seat.className = 'ctk-select';
    seat.add(new Option('Haut', '1'));
    seat.add(new Option('Bas', '2'));
    seatRow.append(seatLabel, seat);
    group.after(posteRow, seatRow);
  }
  function formatDate(raw) {
    if (raw === null || raw === undefined || raw === '') return '';
    // Dates Excel en nombre de jours depuis 1899-12-30.
    if ((typeof raw === 'number' || /^\d{5}(?:\.\d+)?$/.test(String(raw).trim())) && Number(raw) > 20000 && Number(raw) < 100000) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(raw)) * 86400000);
      return d.toISOString().slice(0, 10);
    }
    const text = String(raw).trim();
    let m = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
    m = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    return '';
  }
  function readBirthDate(s, row) {
    const keys = ['date_naiss', 'dateNaissance', 'date_naissance', 'date', 'naissance', 'birth_date', 'dateNaiss'];
    for (const k of keys) {
      const raw = s[k];
      if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
        const formatted = formatDate(raw);
        if (formatted) return formatted;
        console.warn('[Modifier eleve] Date presente mais format non reconnu:', k, raw);
      }
    }
    // La colonne date dans Gestion des Classes est un recours si le champ est absent.
    const rawCell = row?.children?.[4]?.textContent?.trim();
    return formatDate(rawCell);
  }
  function open(row) {
    const cls = selectedClass();
    const students = studentsOf(cls);
    if (!Array.isArray(students)) { toast('Donnees des eleves indisponibles.'); return; }
    const mat = key(row.children[2]?.textContent);
    const matches = students.map((s, i) => ({s, i})).filter(({s}) => key(s.matricule) === mat);
    if (!mat || matches.length !== 1) { toast('Code Massar absent ou ambigu : modification annulee.'); return; }
    const {s, i} = matches[0];
    current = {cls, matricule: mat, oldIndex: i};
    setValue('edit-stu-num', i + 1);
    setValue('edit-stu-massar', s.matricule);
    setValue('edit-stu-nom', s.nom);
    setValue('edit-stu-date', readBirthDate(s, row));
    setValue('edit-stu-groupe', s.groupe || (i % 2 ? 'G2' : 'G1'));
    ensureTpFields();
    setValue('edit-stu-poste', s.poste || '');
    setValue('edit-stu-seat', Number(s.seat) === 2 ? '2' : '1');
    const m = $('modal-edit-student');
    if (m) { m.classList.remove('hidden'); m.style.display = 'flex'; }
    hint();
  }
  function hint() {
    const box = $('edit-stu-conflict-msg');
    if (!box || !current) return;
    const list = studentsOf(current.cls);
    const target = number($('edit-stu-num')?.value);
    if (!Number.isInteger(target) || target < 1 || target > list.length) {
      box.textContent = 'Numero invalide : choisissez un numero entre 1 et ' + list.length + '.';
      box.style.display = 'block'; return;
    }
    if (target !== current.oldIndex + 1) {
      box.textContent = 'Permutation : N°' + (current.oldIndex + 1) + ' et N°' + target + ' (' + list[target - 1].nom + ').';
      box.style.display = 'block';
    } else box.style.display = 'none';
  }
  async function submit() {
    if (busy || !current) return;
    const controller = app();
    const store = controller?.store;
    if (!store || typeof store.saveAndSync !== 'function') { toast('DataStore ou synchronisation indisponible.'); return; }
    const cls = current.cls;
    const list = studentsOf(cls);
    const oldIdx = current.oldIndex;
    const newNum = number($('edit-stu-num')?.value);
    const newMat = key($('edit-stu-massar')?.value);
    const newName = clean($('edit-stu-nom')?.value);
    if (!Number.isInteger(newNum) || newNum < 1 || newNum > list.length) { toast('Numero hors limites.'); return; }
    if (!newMat || !newName) { toast('Code Massar et nom obligatoires.'); return; }
    if (key(list[oldIdx]?.matricule) !== current.matricule) { toast('Liste modifiee entre-temps. Rouvrez la fiche.'); hide(); return; }
    if (list.some((s, i) => i !== oldIdx && key(s.matricule) === newMat)) { toast('Ce code Massar appartient deja a un autre eleve.'); return; }
    const newPoste = $('edit-stu-poste')?.value ?? list[oldIdx].poste ?? '';
    const newSeat = Number($('edit-stu-seat')?.value || 1);
    if (![1, 2].includes(newSeat)) { toast('Position TP invalide.'); return; }
    if (newPoste && !/^P(?:[1-9]|1\d|2[0-2])$/.test(newPoste)) { toast('Poste TP invalide.'); return; }
    const occupied = list.find((s, i) => i !== oldIdx && s.poste === newPoste && Number(s.seat || 1) === newSeat);
    if (newPoste && occupied) { toast('Place TP deja occupee par ' + occupied.nom + '. Choisissez une autre place.'); return; }
    if (!authorized()) return;
    const targetIdx = newNum - 1;
    const other = list[targetIdx];
    const stu = list[oldIdx];
    const msg = targetIdx === oldIdx
      ? 'Enregistrer les modifications de ' + stu.nom + ' ?'
      : 'Permuter N°' + (oldIdx + 1) + ' (' + stu.nom + ') et N°' + newNum + ' (' + other.nom + ') ?';
    if (!confirm(msg + '\nLes notes, absences et postes TP restent lies aux codes Massar.')) return;
    const backup = structuredClone(store.state);
    busy = true;
    const btn = $('form-edit-student')?.querySelector('[type=submit]');
    if (btn) btn.disabled = true;
    try {
      // Echanger les objets entiers, sans dissocier notes, absences, bonus et postes.
      [list[oldIdx], list[targetIdx]] = [list[targetIdx], list[oldIdx]];
      list.forEach((s, i) => { s.numero = i + 1; if (Object.prototype.hasOwnProperty.call(s, 'num')) s.num = i + 1; });
      stu.matricule = newMat;
      stu.nom = newName;
      stu.date_naiss = $('edit-stu-date')?.value || '';
      stu.groupe = $('edit-stu-groupe')?.value || stu.groupe;
      stu.poste = newPoste;
      stu.seat = newSeat;
      if (oldIdx !== targetIdx) {
        for (const seance of store.state.cahier_journal || []) {
          if (seance.classe !== cls || !Array.isArray(seance.absents_nums)) continue;
          seance.absents_nums = seance.absents_nums.map(n => {
            const v = number(n);
            if (v === oldIdx + 1) return typeof n === 'string' ? String(newNum) : newNum;
            if (v === newNum) return typeof n === 'string' ? String(oldIdx + 1) : oldIdx + 1;
            return n;
          });
        }
      }
      await store.saveAndSync();
      controller.selectedCahierStudentNums?.clear();
      controller.lastSelectedCahierNum = null;
      hide();
      controller.refreshAllViews();
      if (typeof window.renderControleTpTable === 'function') window.renderControleTpTable();
      toast(oldIdx === targetIdx ? 'Eleve modifie et synchronise.' : 'Permutation enregistree sur Supabase.');
    } catch (err) {
      store.state = backup;
      try { localStorage.setItem('gestion_notes_ibn_alyassamine_v8', JSON.stringify(backup)); } catch (_) {}
      console.error('Permutation annulee :', err);
      toast('Enregistrement non confirme : ' + (err.message || err));
    } finally {
      busy = false;
      if (btn) btn.disabled = false;
    }
  }
  // Capture avant les gestionnaires historiques : neutralise uniquement leurs actions Modifier.
  document.addEventListener('click', e => {
    const btn = e.target.closest?.('.btn-edit-eleve-pin');
    if (btn && btn.closest('#classes-tbody')) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (authorized()) open(btn.closest('tr'));
      return;
    }
    if (e.target.closest?.('#btn-close-edit-student, #btn-cancel-edit-student')) {
      e.preventDefault(); e.stopImmediatePropagation(); hide();
    }
  }, true);
  document.addEventListener('submit', e => {
    if (e.target?.id !== 'form-edit-student') return;
    e.preventDefault(); e.stopImmediatePropagation();
    submit();
  }, true);
  document.addEventListener('input', e => {
    if (e.target?.id === 'edit-stu-num') hint();
  }, true);
})();
