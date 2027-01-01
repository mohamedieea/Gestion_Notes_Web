(function () {
  'use strict';
  const CLOUD_KEY = 'quiz_multi_config_v1';
  const LOCAL_KEY = 'gn_quiz_multi_config_v1';
  const APP_STATE_KEY = 'gestion_notes_ibn_alyassamine_v8';

  const quizzes = [
    { id: 'systeme', name: 'Système d’exploitation', url: 'systeme/index.html' },
    ...Array.from({ length: 6 }, (_, i) => ({
      id: 'word-' + (i + 1),
      name: 'Word — Quiz ' + (i + 1),
      url: 'qcm-word/' + (i + 1) + '/qcm' + (i + 1) + '.html'
    })),
    ...Array.from({ length: 6 }, (_, i) => ({
      id: 'excel-' + (i + 1),
      name: 'Excel — Quiz ' + (i + 1),
      url: 'qcm-excel/' + (i + 1) + '/qcm' + (i + 1) + '.html'
    }))
  ];

  const quizMap = Object.fromEntries(quizzes.map(q => [q.id, q]));

  // quiz ajoutés par le professeur, classés par module
  const MODULES = [
    'Module 1 : Généralités sur les systèmes informatiques', 'Module 2 : Les logiciels',
    'Module 3 : Algorithmique et programmation', 'Module 4 : Réseaux et Internet'
  ];
  function inscrire(id, p) {
    if (!p?.perso || !p.lien) return;
    const q = { id, name: p.nom || p.titre || id, url: p.lien.replace(/^(\.?\/)?(www\/)+/i, ''), module: p.module || MODULES[1], perso: true };
    if (!quizMap[id]) quizzes.push(q);
    quizMap[id] = Object.assign(quizMap[id] || q, q);
  }
  const inscrireTous = config => Object.entries(config || {}).forEach(([id, p]) => inscrire(id, p));

  function ajouterBouton(q) {
    const list = el('qm-list');
    const module = q.module || MODULES[1];
    const nom = q.perso ? 'Autres' : q.id.startsWith('word') ? 'Word' : q.id.startsWith('excel') ? 'Excel' : 'Système';
    let bloc = list.querySelector('[data-module="' + MODULES.indexOf(module) + '"]');
    if (!bloc) return;
    let groupe = bloc.querySelector('[data-groupe="' + nom + '"]');
    if (!groupe) {
      bloc.insertAdjacentHTML('beforeend', '<div class="qm-groupe" data-groupe="' + nom + '"><strong>' + nom + '</strong></div>');
      groupe = bloc.lastElementChild;
    }
    if (list.querySelector('[data-qid="' + q.id + '"]')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.qid = q.id;
    b.textContent = !q.perso && nom !== 'Système' ? 'Quiz ' + q.id.split('-')[1] : q.name;
    b.title = q.name;
    b.addEventListener('click', () => select(q.id));
    groupe.appendChild(b);
  }

  function dessinerListe() {
    const list = el('qm-list');
    list.replaceChildren();
    MODULES.forEach((m, i) => list.insertAdjacentHTML('beforeend',
      '<div data-module="' + i + '" style="border:1px solid #cbd5e1;border-radius:10px;padding:8px;margin:8px 0"><h4 style="margin:0 0 6px">' + m + '</h4></div>'));
    quizzes.forEach(ajouterBouton);
    list.querySelector('[data-qid="' + current + '"]')?.classList.add('qm-selected');
  }

  function zoneAjout() {
    const zone = document.createElement('fieldset');
    zone.style.cssText = 'margin:10px 0;padding:10px;border:2px dashed #94a3b8;border-radius:10px';
    zone.innerHTML = '<legend>➕ Ajouter un quiz du dossier www</legend>' +
      '<input id="qm-nom" placeholder="Nom du quiz"> ' +
      '<select id="qm-module">' + MODULES.map(m => '<option>' + m + '</option>').join('') + '</select> ' +
      '<input id="qm-chemin" list="qm-chemins" placeholder="dossier/quiz.html" style="min-width:230px">' +
      '<datalist id="qm-chemins"><option value="jeux.html"><option value="systeme/data/domadd.html"></datalist> ' +
      '<button type="button" id="qm-ajouter" class="btn-outline">Ajouter</button> ' +
      '<button type="button" id="qm-retirer" class="btn-outline">Retirer le quiz ajouté sélectionné</button>';
    el('qm-list').before(zone);

    el('qm-ajouter').onclick = async () => {
      const nom = el('qm-nom').value.trim();
      const lien = el('qm-chemin').value.trim().replace(/^\/+/, '').replace(/^(\.?\/)?(www\/)+/i, '');
      if (!nom || !/^[^:?#]+\.html$/i.test(lien) || lien.includes('..')) {
        return alert('Saisissez un nom et un chemin du type dossier/quiz.html');
      }
      try {
        if (!(await fetch(lien, { method: 'HEAD' })).ok) throw new Error();
      } catch {
        return alert('Fichier introuvable sur le site : ' + lien);
      }
      const id = 'perso-' + Date.now();
      const p = { perso: true, nom, titre: nom, module: el('qm-module').value, lien };
      inscrire(id, p);
      state[id] = mergeProfile(quizMap[id], p);
      ajouterBouton(quizMap[id]);
      select(id);
      el('qm-nom').value = el('qm-chemin').value = '';
      alert('Quiz ajouté. Activez-le puis cliquez sur « Enregistrer les quiz ».');
    };

    el('qm-retirer').onclick = () => {
      const q = quizMap[current];
      if (!q.perso) return alert('Sélectionnez d’abord un quiz que vous avez ajouté.');
      if (!confirm('Retirer « ' + q.name + ' » de la liste ?')) return;
      delete state[q.id];
      delete quizMap[q.id];
      quizzes.splice(quizzes.indexOf(q), 1);
      current = 'systeme';
      fill(state[current]);
      persistLocal();
      dessinerListe();
      updateStatus();
      alert('Cliquez sur « Enregistrer les quiz » pour confirmer le retrait.');
    };
  }
  const fields = [
    'qa-active', 'qa-titre', 'qa-semestre', 'qa-colonne',
    'qa-date-debut', 'qa-date-fin', 'qa-max-essais', 'qa-lien-quiz'
  ];
  const el = id => document.getElementById(id);

  function cloneData(obj) {
    if (typeof structuredClone === 'function') return structuredClone(obj);
    return JSON.parse(JSON.stringify(obj));
  }

  function parseDeepObject(raw) {
    let cur = raw;
    for (let i = 0; i < 4; i++) {
      if (typeof cur !== 'string') break;
      const trimmed = cur.trim();
      if (!trimmed) return null;
      try {
        cur = JSON.parse(trimmed);
      } catch {
        return null;
      }
    }
    return cur && typeof cur === 'object' ? cur : null;
  }

  const defaults = q => ({
    active: false,
    titre: q.name,
    semestre: 'S1',
    colonne: 'activite',
    debut: '',
    fin: '',
    essais: 3,
    lien: q.url
  });

  function normalizeQuizUrl(id, rawUrl) {
    const def = quizMap[id]?.url || 'systeme/index.html';
    const val = String(rawUrl || '').trim().replace(/^(\.?\/)?(www\/)+/i, '');
    if (!val) return def;
    if (id !== 'systeme' && (/\/index\.html$/i.test(val) || val.includes('systeme/index.html'))) {
      return def;
    }
    return val;
  }

  function normalizeActive(val) {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') return val.trim().toLowerCase() === 'true';
    return Boolean(val);
  }

  function mergeProfile(q, raw) {
    const base = defaults(q);
    if (!raw || typeof raw !== 'object') return base;
    const titreClean = typeof raw.titre === 'string' && raw.titre.trim()
      ? raw.titre.trim()
      : base.titre;
    const essaisNum = Number(raw.essais);
    return {
      ...base,
      ...raw,
      active: normalizeActive(raw.active),
      titre: titreClean,
      semestre: raw.semestre || base.semestre,
      colonne: raw.colonne || base.colonne,
      debut: raw.debut ?? '',
      fin: raw.fin ?? '',
      essais: Number.isFinite(essaisNum) && essaisNum >= 1 && essaisNum <= 5 ? essaisNum : 3,
      lien: normalizeQuizUrl(q.id, raw.lien)
    };
  }

  let state = Object.fromEntries(quizzes.map(q => [q.id, defaults(q)]));
  let current = 'systeme';
  let loaded = false;

  function readLocal() {
    return parseDeepObject(localStorage.getItem(LOCAL_KEY));
  }

  function persistLocal() {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
    try {
      const appRaw = parseDeepObject(localStorage.getItem(APP_STATE_KEY)) || {};
      if (appRaw && typeof appRaw === 'object') {
        appRaw.quiz_profiles = Object.fromEntries(
          quizzes.map(q => {
            const p = mergeProfile(q, state[q.id]);
            return [q.id, {
              active: p.active,
              titre: p.titre,
              semestre: p.semestre,
              colonne: p.colonne,
              date_debut: p.debut || '',
              date_fin: p.fin || '',
              max_essais: p.essais,
              lien_quiz: p.lien
            }];
          })
        );
        localStorage.setItem(APP_STATE_KEY, JSON.stringify(appRaw));
      }
    } catch {}
  }

  function snapshot() {
    const q = quizMap[current];
    const rawTitre = (el('qa-titre')?.value ?? '').trim();
    const lien = normalizeQuizUrl(current, el('qa-lien-quiz')?.value);
    return {
      active: el('qa-active')?.value === 'true',
      titre: rawTitre || q.name,
      semestre: el('qa-semestre')?.value || 'S1',
      colonne: el('qa-colonne')?.value || 'activite',
      debut: el('qa-date-debut')?.value || '',
      fin: el('qa-date-fin')?.value || '',
      essais: Number(el('qa-max-essais')?.value) || 3,
      lien
    };
  }

  function fill(p) {
    const prof = mergeProfile(quizMap[current], p);
    if (el('qa-active')) el('qa-active').value = String(prof.active);
    if (el('qa-titre')) el('qa-titre').value = prof.titre;
    if (el('qa-semestre')) el('qa-semestre').value = prof.semestre;
    if (el('qa-colonne')) el('qa-colonne').value = prof.colonne;
    if (el('qa-date-debut')) el('qa-date-debut').value = prof.debut || '';
    if (el('qa-date-fin')) el('qa-date-fin').value = prof.fin || '';
    if (el('qa-max-essais')) el('qa-max-essais').value = prof.essais;
    if (el('qa-lien-quiz')) el('qa-lien-quiz').value = prof.lien;
  }

  function saveDraft() {
    state[current] = { ...state[current], ...snapshot() };
    persistLocal();
  }

  function updateStatus() {
    const p = mergeProfile(quizMap[current], state[current]);
    state[current] = p;
    document.querySelectorAll('#qm-list button[data-qid]').forEach(b =>
      b.classList.toggle('qm-on', state[b.dataset.qid]?.active === true)
    );
    const statusEl = el('qm-status');
    if (statusEl) {
      statusEl.textContent = 'Réglages de : ' + quizMap[current].name + (p.active ? ' — 🟢 activé' : ' — 🔴 masqué');
    }
    const sysBtn = document.querySelector('#qm-list button[data-qid="systeme"]');
    if (sysBtn && state.systeme?.titre) {
      sysBtn.title = state.systeme.titre;
    }
  }

  function select(id) {
    if (!quizMap[id]) return;
    saveDraft();
    current = id;
    fill(state[id]);
    document.querySelectorAll('#qm-list button[data-qid]').forEach(b =>
      b.classList.toggle('qm-selected', b.dataset.qid === id)
    );
    updateStatus();
  }

  function validate() {
    const p = snapshot();
    if (!p.lien) throw new Error('Le chemin du quiz est vide.');
    if (!Number.isInteger(p.essais) || p.essais < 1 || p.essais > 5) {
      throw new Error('Nombre d’essais entre 1 et 5.');
    }
    if (p.debut && p.fin && p.debut >= p.fin) {
      throw new Error('La fermeture doit être postérieure à l’ouverture.');
    }
    return p;
  }

  async function sync() {
    const btn = el('qm-save');
    try {
      state[current] = { ...state[current], ...validate() };
      state = Object.fromEntries(quizzes.map(q => [q.id, mergeProfile(q, state[q.id])]));
      persistLocal();

      if (!window.SupabaseDB?.setParametre) {
        throw new Error('SupabaseDB indisponible. Profil conservé localement uniquement.');
      }
      if (btn) btn.disabled = true;

      await window.SupabaseDB.setParametre(
        CLOUD_KEY,
        state,
        'Configurations indépendantes des quiz'
      );

      if (window.SupabaseDB?.fetchParametres) {
        const params = await window.SupabaseDB.fetchParametres();
        const remote = parseDeepObject(params?.[CLOUD_KEY]);
        if (remote && remote[current]) {
          const remoteActive = normalizeActive(remote[current].active);
          if (remoteActive !== state[current].active) {
            throw new Error('Supabase n’a pas confirmé l’état de ' + current + ' (vérifiez RLS).');
          }
          for (const q of quizzes) {
            if (remote[q.id]) state[q.id] = mergeProfile(q, remote[q.id]);
          }
          persistLocal();
          fill(state[current]);
        }
      }

      alert(quizzes.length + ' configurations enregistrées sur Supabase.');
    } catch (err) {
      alert('Synchronisation non confirmée : ' + (err?.message || err));
    } finally {
      if (btn) btn.disabled = false;
      updateStatus();
    }
  }

  async function cloudLoad() {
    try {
      if (!window.SupabaseDB?.fetchParametres) return;
      const params = await window.SupabaseDB.fetchParametres();
      const remote = parseDeepObject(params?.[CLOUD_KEY]);
      if (remote) {
        inscrireTous(remote);
        dessinerListe();
        for (const q of quizzes) {
          if (remote[q.id]) state[q.id] = mergeProfile(q, remote[q.id]);
        }
        persistLocal();
        fill(state[current]);
        updateStatus();
      }
    } catch (e) {
      console.warn('Quiz : cache local conservé', e);
    }
  }

  function build() {
    if (loaded || !el('form-quiz-admin')) return;
    loaded = true;
    const form = el('form-quiz-admin');
    const card = form.closest('.card') || form.parentNode;
    const box = document.createElement('div');
    box.id = 'qm-box';
    box.innerHTML =
      '<h3>📚 Choisissez un quiz</h3><p class="qm-note">Point vert : quiz activé. Modifiez ses réglages, puis enregistrez.</p><div id="qm-list"></div><p id="qm-status"></p>' +
      '<div class="qm-actions">' +
      '<button type="button" id="qm-save" class="btn-primary">🔒 💾 Enregistrer les quiz (Supabase)</button>' +
      '<button type="button" id="qm-preview" class="btn-outline">👁️ Ouvrir le quiz sélectionné</button>' +
      '</div>';
    card.insertBefore(box, form);
    card.appendChild(box.querySelector('.qm-actions'));

    zoneAjout();

    const old = form.querySelector('button[type="submit"]');
    if (old) { old.style.display = 'none'; old.disabled = true; }
    const oldPreview = form.querySelector('a[href="eleve.html"]');
    if (oldPreview) oldPreview.style.display = 'none';

    form.addEventListener('submit', e => {
      e.preventDefault();
      e.stopImmediatePropagation();
      sync();
    }, true);

    fields.forEach(id => {
      el(id)?.addEventListener('change', () => { saveDraft(); updateStatus(); });
      el(id)?.addEventListener('input', saveDraft);
    });

    el('qm-save').addEventListener('click', sync);
    el('qm-preview').addEventListener('click', () => {
      saveDraft();
      const rawUrl = (state[current].lien || '').trim();
      const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : rawUrl.replace(/^\/+/, '');
      window.open(url, '_blank', 'noopener');
    });

    const local = readLocal();
    if (local) {
      inscrireTous(local);
      for (const q of quizzes) {
        if (local[q.id]) state[q.id] = mergeProfile(q, local[q.id]);
      }
    }

    fill(state[current]);
    dessinerListe();
    updateStatus();
    cloudLoad();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();

  window.GestionQuizMulti = {
    getConfigurations: () => cloneData(state),
    getQuizList: () => cloneData(quizzes)
  };
})();