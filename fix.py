from pathlib import Path

# Chemin vers votre fichier HTML principal (ex. index.html)
HTML_FILE = Path("index.html")

SUPABASE_URL = "https://jvmvzmexysifivrjmzfv.supabase.co"
SUPABASE_PUBLISHABLE_KEY = "VOTRE_CLE_PUBLISHABLE_ICI"
ACCESS_CODE = "2412@#16M2026"

INJECTION_BLOCK = f"""<!-- SUPABASE_AUTH_START -->
<div id="auth-screen" style="position:fixed;inset:0;background:#111827;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;z-index:9999;">
  <h3>Accès sécurisé</h3>
  <input id="pwd-input" type="password" placeholder="Mot de passe" style="padding:8px 12px;border-radius:6px;border:1px solid #4b5563;color:#111;" />
  <button id="pwd-btn" style="padding:8px 16px;border-radius:6px;background:#2563eb;color:#fff;border:none;cursor:pointer;">Entrer</button>
  <p id="pwd-error" style="color:#f87171;margin:0;"></p>
</div>

<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script>
  const SUPABASE_URL = "{SUPABASE_URL}";
  const SUPABASE_PUBLISHABLE_KEY = "{SUPABASE_PUBLISHABLE_KEY}";
  const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

  const ACCESS_CODE = "{ACCESS_CODE}";

  document.getElementById("pwd-btn").addEventListener("click", () => {{
    const val = document.getElementById("pwd-input").value;
    if (val === ACCESS_CODE) {{
      sessionStorage.setItem("site_unlocked", "1");
      document.getElementById("auth-screen").style.display = "none";
    }} else {{
      document.getElementById("pwd-error").textContent = "Mot de passe incorrect.";
    }}
  }});

  if (sessionStorage.getItem("site_unlocked") === "1") {{
    document.getElementById("auth-screen").style.display = "none";
  }}
</script>
<!-- SUPABASE_AUTH_END -->
"""


def inject_auth(html_path: Path) -> None:
    if not html_path.exists():
        raise FileNotFoundError(f"Fichier introuvable : {html_path.resolve()}")

    content = html_path.read_text(encoding="utf-8")

    if "SUPABASE_AUTH_START" in content:
        print("Le bloc d'authentification Supabase est déjà présent dans le fichier.")
        return

    if "</body>" in content:
        updated = content.replace("</body>", f"{INJECTION_BLOCK}\n</body>", 1)
    else:
        updated = content + "\n" + INJECTION_BLOCK

    html_path.write_text(updated, encoding="utf-8")
    print(f"Code injecté avec succès dans {html_path}.")


if __name__ == "__main__":
    inject_auth(HTML_FILE)