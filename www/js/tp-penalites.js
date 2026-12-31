(() => {
  'use strict';

  const DEFAULT_PIN = '2412';
  const $ = (id) => document.getElementById(id);
  const app = () => window.app;
  const context = () => ({
    cls: $('tp-classe')?.value || '',
    sem: 'S' + ($('tp-semestre')?.value || '1')
  });
  const list = () => {
    const c = context();
    return app()?.store?.getClassStudents(c.cls) || [];
  };
  const chosen = () => list().find((s) => s.matricule === $('tp-pen-eleve')?.value);
  const setStatus = (s) => {
    const el = $('tp-pen-status');
    if (el) el.textContent = s;
  };

  function getExpectedPin() {
    const fromConfig = app()?.appConfigService?.getConfig?.()?.password_tp;
    const fromInput = $('param-password')?.value;
    return String(fromConfig || fromInput || DEFAULT_PIN).trim() || DEFAULT_PIN;
  }

  function verifyPin(label) {
    const entered = window.prompt(`Mot de passe requis (${label}) :`);
    if (entered === null) return false;
    if (entered.trim() !== getExpectedPin()) {
      window.alert('Mot de passe incorrect.');
      setStatus('Confirmation refusée : mot de passe incorrect.');
      return false;
    }
    return true;
  }

  const ALLOWED_ADJUSTMENTS = new Set([
    -3, -2.5, -2.25, -2, -1.5, -1.25, -1, -0.75, -0.5,
    0,
    0.5, 0.75, 1, 1.25, 1.5, 2, 2.25, 2.5, 3
  ]);

  function getTargetMode() {
    return $('tp-pen-target')?.value || 'cc3_tp';
  }

  function getAdjustmentValue() {
    const sel = $('tp-pen-deduction');
    const customInput = $('tp-pen-custom-adj');
    if (!sel) return 0;
    if (sel.value === 'custom') {
      if (customInput) customInput.style.display = 'inline-block';
      const v = Number(customInput?.value);
      return Number.isFinite(v) ? v : NaN;
    }
    if (customInput) customInput.style.display = 'none';
    return Number(sel.value);
  }

  function readNoteValue(notes, target) {
    if (!notes) return '';
    if (target === 'cc1') return notes.cc1 ?? '';
    if (target === 'cc2') return notes.cc2 ?? '';
    if (target === 'cc3') return notes.cc3 ?? '';
    if (target === 'tp') return notes.tp ?? '';
    return notes.cc3 ?? notes.tp ?? '';
  }

  function writeNoteValue(notes, target, valStr) {
    if (target === 'cc1') {
      notes.cc1 = valStr;
    } else if (target === 'cc2') {
      notes.cc2 = valStr;
    } else if (target === 'cc3') {
      notes.cc3 = valStr;
    } else if (target === 'tp') {
      notes.tp = valStr;
    } else if (target === 'all') {
      notes.cc1 = valStr;
      notes.cc2 = valStr;
      notes.cc3 = valStr;
      notes.tp = valStr;
    } else {
      notes.cc3 = valStr;
      notes.tp = valStr;
    }
  }

  function updateFinal() {
    const baseRaw = ($('tp-pen-base')?.value ?? '').trim();
    const adj = getAdjustmentValue();
    const baseNum = Number(baseRaw);
    const validBase = baseRaw !== '' && Number.isFinite(baseNum) && baseNum >= 0 && baseNum <= 20;
    const selVal = $('tp-pen-deduction')?.value;
    const validAdj = Number.isFinite(adj) && (selVal === 'custom' || ALLOWED_ADJUSTMENTS.has(adj));
    if (!validBase || !validAdj) {
      if ($('tp-pen-final')) $('tp-pen-final').textContent = '—';
      return null;
    }
    const finalNote = Math.max(0, Math.min(20, Number((baseNum + adj).toFixed(2))));
    if ($('tp-pen-final')) $('tp-pen-final').textContent = finalNote.toFixed(2);
    return finalNote;
  }

  function loadStudent() {
    const s = chosen();
    const sem = context().sem;
    const target = getTargetMode();
    const details = s?.tp_penalites?.[sem];
    const existing = readNoteValue(s?.notes?.[sem], target);
    if ($('tp-pen-base')) $('tp-pen-base').value = details?.base ?? existing;
    const adj = details?.ajustement ?? details?.retrait;
    const sel = $('tp-pen-deduction');
    if (sel && adj !== undefined) {
      const numAdj = Number(adj);
      const signedAdj =
        numAdj > 0 && !String(adj).startsWith('-')
          ? numAdj
          : details?.retrait && numAdj > 0
          ? -numAdj
          : numAdj;
      const optExists = [...sel.options].some((o) => Number(o.value) === signedAdj);
      if (optExists) {
        sel.value = String(signedAdj);
        if ($('tp-pen-custom-adj')) $('tp-pen-custom-adj').style.display = 'none';
      } else {
        sel.value = 'custom';
        if ($('tp-pen-custom-adj')) {
          $('tp-pen-custom-adj').style.display = 'inline-block';
          $('tp-pen-custom-adj').value = String(signedAdj);
        }
      }
    }
    updateFinal();
    setStatus(s ? `Modification limitée à ${s.nom} (${target.toUpperCase()}).` : 'Aucun élève sélectionné.');
  }

  function refresh() {
    const sel = $('tp-pen-eleve');
    if (!sel) return;
    const old = sel.value;
    const students = list();
    sel.replaceChildren(...students.map((s) => new Option(`${s.nom} (${s.matricule})`, s.matricule)));
    if (students.some((s) => s.matricule === old)) sel.value = old;
    loadStudent();
  }

  async function save() {
    const s = chosen();
    const c = context();
    const finalNote = updateFinal();
    if (!s || finalNote === null) {
      setStatus('Sélectionnez un élève, une note initiale (0–20) et un ajustement valide.');
      return;
    }
    const base = Number($('tp-pen-base').value);
    const adj = getAdjustmentValue();
    const target = getTargetMode();
    const n = s.notes?.[c.sem];
    if (!n) {
      setStatus('Notes du semestre introuvables.');
      return;
    }

    const previous = {
      cc1: n.cc1,
      cc2: n.cc2,
      cc3: n.cc3,
      tp: n.tp,
      detail: s.tp_penalites?.[c.sem] ? JSON.parse(JSON.stringify(s.tp_penalites[c.sem])) : undefined
    };
    const oldVal = readNoteValue(n, target) || 'vide';
    const adjLabel = adj >= 0 ? `+${adj}` : `${adj}`;
    const isConfirmedBefore = Boolean(previous.detail?.confirmed);
    const promptTitle = isConfirmedBefore
      ? 'MODIFICATION APRÈS CONFIRMATION — Confirmer uniquement pour cet élève ?'
      : 'Confirmer uniquement pour cet élève ?';

    if (
      !confirm(
        `Élève : ${s.nom}\n` +
          `Classe : ${c.cls} / ${c.sem}\n` +
          `Cible : ${target.toUpperCase()}\n` +
          `Ancienne note : ${oldVal}\n` +
          `Note initiale : ${base}/20\n` +
          `Ajustement : ${adjLabel}\n` +
          `Nouvelle note : ${finalNote}/20\n\n` +
          promptTitle
      )
    ) {
      return;
    }

    const guardLabel = isConfirmedBefore
      ? 'Modifier note après confirmation'
      : 'Confirmer la note de cet élève';
    if (!verifyPin(guardLabel)) return;

    const btn = $('tp-pen-save');
    if (btn) btn.disabled = true;
    try {
      s.tp_penalites ??= {};
      const prevHistory = Array.isArray(previous.detail?.history) ? previous.detail.history : [];
      const entry = {
        date: new Date().toISOString(),
        target,
        ancienneNote: oldVal,
        base,
        ajustement: adj,
        finale: finalNote,
        postConfirmationEdit: isConfirmedBefore,
        pinVerified: true
      };
      s.tp_penalites[c.sem] = {
        base,
        ajustement: adj,
        retrait: adj < 0 ? Math.abs(adj) : 0,
        target,
        finale: finalNote,
        confirmed: true,
        history: [...prevHistory, entry]
      };
      writeNoteValue(n, target, String(finalNote));
      if (typeof app()?.store?.saveAndSync === 'function') await app().store.saveAndSync();
      else app()?.store?.save?.();
      app()?.refreshAllViews?.();
      setStatus(`Note enregistrée (${target.toUpperCase()}) pour ${s.nom} : ${finalNote}/20 (${adjLabel}) [PIN OK].`);
    } catch (e) {
      n.cc1 = previous.cc1;
      n.cc2 = previous.cc2;
      n.cc3 = previous.cc3;
      n.tp = previous.tp;
      if (previous.detail === undefined) delete s.tp_penalites?.[c.sem];
      else s.tp_penalites[c.sem] = previous.detail;
      setStatus('Échec de sauvegarde : ' + e.message);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!$('tp-pen-eleve')) return;
    refresh();
    $('tp-classe')?.addEventListener('change', refresh);
    $('tp-semestre')?.addEventListener('change', refresh);
    $('tp-pen-eleve')?.addEventListener('change', loadStudent);
    $('tp-pen-target')?.addEventListener('change', loadStudent);
    $('tp-pen-base')?.addEventListener('input', updateFinal);
    $('tp-pen-deduction')?.addEventListener('change', updateFinal);
    $('tp-pen-custom-adj')?.addEventListener('input', updateFinal);
    $('tp-pen-save')?.addEventListener('click', save);
    document.querySelector('.nav-btn[data-tab="tp"]')?.addEventListener('click', refresh);
  });
})();
