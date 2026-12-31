/* Gestion Notes : glisser une ligne sur une autre pour permuter leurs numeros.
   Aucun changement de poste, Massar, notes, absences, bonus, groupe ou identite. */
(() => {
  'use strict';
  let sourceMassar = null;
  let sourceClass = null;
  let saving = false;
  const table = () => document.getElementById('classes-tbody');
  const selectedClass = () => document.getElementById('classes-target-select')?.value || '';
  const massarOf = row => String(row?.children?.[2]?.textContent || '').trim().toUpperCase();
  const notify = msg => window.app?.showToast ? window.app.showToast(msg) : alert(msg);
  const getStudents = cls => window.app?.store?.getClassStudents(cls);
  const pin = () => String(window.app?.appConfigService?.getConfig?.()?.password_tp || '2412').trim();
  function resetDrag() {
    sourceMassar = sourceClass = null;
    table()?.querySelectorAll('tr').forEach(row => row.classList.remove('gn-dragging', 'gn-drop-target'));
  }
  function rowFrom(event) {
    const row = event.target.closest?.('#classes-tbody tr');
    return row && massarOf(row) ? row : null;
  }
  async function swap(sourceMat, targetMat, cls) {
    const app = window.app, store = app?.store;
    if (!store || typeof store.saveAndSync !== 'function') throw Error('Synchronisation Supabase indisponible.');
    const students = getStudents(cls);
    if (!Array.isArray(students)) throw Error('Classe introuvable.');
    const a = students.findIndex(s => String(s.matricule || '').trim().toUpperCase() === sourceMat);
    const b = students.findIndex(s => String(s.matricule || '').trim().toUpperCase() === targetMat);
    if (a < 0 || b < 0 || a === b) throw Error('Eleves introuvables ou identiques.');
    const oldState = structuredClone(store.state);
    try {
      // Permuter les objets entiers : les informations restent attachees a chaque eleve.
      [students[a], students[b]] = [students[b], students[a]];
      students.forEach((s, i) => {
        s.numero = i + 1;
        if (Object.prototype.hasOwnProperty.call(s, 'num')) s.num = i + 1;
      });
      // Le journal historique stocke des numeros, pas des Massar.
      for (const entry of store.state.cahier_journal || []) {
        if (entry.classe !== cls || !Array.isArray(entry.absents_nums)) continue;
        entry.absents_nums = entry.absents_nums.map(v => {
          const n = Number(v);
          const replacement = n === a + 1 ? b + 1 : n === b + 1 ? a + 1 : null;
          return replacement === null ? v : typeof v === 'string' ? String(replacement) : replacement;
        });
      }
      await store.saveAndSync();
      app.selectedCahierStudentNums?.clear();
      app.lastSelectedCahierNum = null;
      app.refreshAllViews();
      window.renderControleTpTable?.();
      notify('Permutation N°' + (a + 1) + ' / N°' + (b + 1) + ' enregistree sur Supabase.');
    } catch (err) {
      store.state = oldState;
      try { localStorage.setItem('gestion_notes_ibn_alyassamine_v8', JSON.stringify(oldState)); } catch (_) {}
      app.refreshAllViews();
      throw err;
    }
  }
  async function finish(targetMat) {
    if (saving || !sourceMassar || !targetMat || sourceMassar === targetMat || sourceClass !== selectedClass()) return;
    const students = getStudents(sourceClass) || [];
    const a = students.findIndex(s => String(s.matricule).toUpperCase() === sourceMassar);
    const b = students.findIndex(s => String(s.matricule).toUpperCase() === targetMat);
    if (a < 0 || b < 0) return;
    const pass = prompt('Mot de passe pour permuter N°' + (a + 1) + ' et N°' + (b + 1) + ' :');
    if (pass === null) return;
    if (pass.trim() !== pin()) { alert('Mot de passe incorrect.'); return; }
    if (!confirm('Permuter ' + students[a].nom + ' (N°' + (a + 1) + ') avec ' + students[b].nom + ' (N°' + (b + 1) + ') ?\nLeurs postes et toutes leurs informations seront conserves.')) return;
    saving = true;
    try { await swap(sourceMassar, targetMat, sourceClass); }
    catch (err) { console.error(err); alert('Permutation non confirmee : ' + err.message); }
    finally { saving = false; resetDrag(); }
  }
  function initialize() {
    const tbody = table();
    if (!tbody || tbody.dataset.gnDragInstalled === '1') return;
    tbody.dataset.gnDragInstalled = '1';
    const style = document.createElement('style');
    style.textContent = '#classes-tbody tr[draggable="true"]{cursor:grab}#classes-tbody tr.gn-dragging{opacity:.45}#classes-tbody tr.gn-drop-target{outline:3px solid #2563eb;outline-offset:-3px;background:#dbeafe!important}';
    document.head.appendChild(style);
    function decorate() {
      tbody.querySelectorAll('tr').forEach(row => {
        if (!massarOf(row)) return;
        row.draggable = true;
        row.title = 'Glisser cette ligne sur une autre pour permuter les numeros';
      });
    }
    decorate();
    new MutationObserver(decorate).observe(tbody, {childList:true});
    tbody.addEventListener('dragstart', e => {
      if (saving || e.target.closest?.('button, input, select, a')) { e.preventDefault(); return; }
      const row = rowFrom(e);
      if (!row) { e.preventDefault(); return; }
      sourceMassar = massarOf(row);
      sourceClass = selectedClass();
      row.classList.add('gn-dragging');
      if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', sourceMassar); }
    });
    tbody.addEventListener('dragover', e => {
      const row = rowFrom(e);
      if (!sourceMassar || !row || sourceClass !== selectedClass()) return;
      e.preventDefault();
      tbody.querySelectorAll('.gn-drop-target').forEach(r => r.classList.remove('gn-drop-target'));
      if (massarOf(row) !== sourceMassar) row.classList.add('gn-drop-target');
    });
    tbody.addEventListener('drop', e => {
      const row = rowFrom(e);
      if (!row || !sourceMassar) return;
      e.preventDefault();
      const targetMat = massarOf(row);
      // Conserver les valeurs avant que dragend ne les efface.
      void finish(targetMat);
    });
    tbody.addEventListener('dragend', () => { if (!saving) resetDrag(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize);
  else initialize();
})();
