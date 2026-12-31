/* Connexion enseignant (la vraie protection est la règle RLS de securite.sql) */
(async function () {
  const box = document.getElementById("auth-screen"), sb = window.supabaseClient;
  if (!box || !sb) return;
  const { data } = await sb.auth.getSession();
  if (data.session) {
    box.style.display = "none";
    const b = document.createElement("button");
    b.type = "button"; b.className = "nav-btn"; b.textContent = "⎋ Se déconnecter";
    b.onclick = async () => { await sb.auth.signOut(); localStorage.removeItem("gestion_notes_ibn_alyassamine_v8"); sessionStorage.clear(); location.reload(); };
    document.querySelector(".sidebar-nav")?.appendChild(b);
    return;
  }
  box.style.display = "flex";
  box.innerHTML = `<h3>Connexion enseignant</h3>
    <form style="display:flex;flex-direction:column;gap:8px;width:280px">
    <input type="email" placeholder="E-mail" required style="padding:10px;color:#111">
    <input type="password" placeholder="Mot de passe" required style="padding:10px;color:#111">
    <button style="padding:10px;background:#0b6e99;color:#fff;border:0">Se connecter</button><p style="color:#f87171"></p></form>
    <a href="eleve.html" style="color:#6ee7b7">Espace Élève</a>`;
  const f = box.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.signInWithPassword({ email: f[0].value, password: f[1].value });
    if (error) f.querySelector("p").textContent = "E-mail ou mot de passe incorrect.";
    else location.reload();
  };
})();
