/* L'élève ne reçoit que ses propres données et ne touche pas au cache du professeur */
(function () {
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (k !== "gestion_notes_ibn_alyassamine_v8") set.call(this, k, v);
  };
  window.chargerBaseDonnees = async function () {
    const code = document.getElementById("massar-input").value.trim();
    const { data, error } = await window.supabaseClient.rpc("connexion_eleve", { p_matricule: code });
    if (error) console.error(error);
    appState = data || { students: {} };
  };
})();
