import os
import re
import shutil
from pathlib import Path

# ==========================================
# 1. PARAMÈTRES À REMPLACER AVEC VOS INFOS
# ==========================================
SUPABASE_URL = "https://VOTRE-PROJECT-REF.supabase.co"
SUPABASE_ANON_KEY = "VOTRE_CLE_ANON_PUBLIQUE"

PROJECT_DIR = Path(".")  # Dossier racine du projet (ex: Gestion_Notes_Web)
HTML_FILE = PROJECT_DIR / "index.html"
JS_DIR = PROJECT_DIR / "js"
CLIENT_JS_FILE = JS_DIR / "supabase-client.js"


def backup_file(file_path: Path) -> None:
    if file_path.exists():
        bak_path = file_path.with_name(file_path.name + ".bak_supabase")
        shutil.copy2(file_path, bak_path)
        print(f"[OK] Sauvegarde créée : {bak_path}")


def update_index_html(html_path: Path) -> None:
    if not html_path.exists():
        print(f"[WARN] Fichier introuvable : {html_path}")
        return

    backup_file(html_path)
    content = html_path.read_text(encoding="utf-8")

    supabase_block = f"""<!-- Supabase SDK & Configuration -->
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script>
  window.SUPABASE_CONFIG = {{
    url: "{SUPABASE_URL}",
    anonKey: "{SUPABASE_ANON_KEY}"
  }};
  window.supabaseClient = window.supabase.createClient(
    window.SUPABASE_CONFIG.url,
    window.SUPABASE_CONFIG.anonKey
  );
</script>
<script src="js/supabase-client.js"></script>
"""

    if "supabase-client.js" not in content:
        if "</body>" in content:
            content = content.replace("</body>", f"{supabase_block}\n</body>", 1)
        else:
            content += "\n" + supabase_block

    html_path.write_text(content, encoding="utf-8")
    print(f"[OK] Mis à jour : {html_path}")


def create_supabase_client_js(js_path: Path) -> None:
    js_path.parent.mkdir(parents=True, exist_ok=True)
    backup_file(js_path)

    js_code = """// Module d'accès Supabase pour : classes, parametres, cahier_de_texte
(function () {
  const getClient = () => {
    if (!window.supabaseClient) {
      throw new Error("supabaseClient n'est pas initialisé. Vérifiez index.html.");
    }
    return window.supabaseClient;
  };

  // --- CLASSES ---
  async function fetchClasses() {
    const { data, error } = await getClient()
      .from("classes")
      .select("*")
      .order("name", { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function upsertClasse(classeObj) {
    const { data, error } = await getClient()
      .from("classes")
      .upsert(classeObj, { onConflict: "name" })
      .select();
    if (error) throw error;
    return data;
  }

  async function deleteClasse(id) {
    const { error } = await getClient()
      .from("classes")
      .delete()
      .eq("id", id);
    if (error) throw error;
  }

  // --- PARAMÈTRES ---
  async function fetchParametres() {
    const { data, error } = await getClient()
      .from("parametres")
      .select("*");
    if (error) throw error;

    // Convertit [{ key, value }] en objet clé -> valeur
    const map = {};
    for (const row of data || []) {
      map[row.key] = row.value;
    }
    return map;
  }

  async function setParametre(key, value, description = null) {
    const payload = { key, value, updated_at: new Date().toISOString() };
    if (description !== null) payload.description = description;

    const { data, error } = await getClient()
      .from("parametres")
      .upsert(payload, { onConflict: "key" })
      .select();
    if (error) throw error;
    return data;
  }

  // --- CAHIER DE TEXTE ---
  async function fetchCahierDeTexte(classId = null) {
    let query = getClient()
      .from("cahier_de_texte")
      .select("*, classes(name, level)")
      .order("session_date", { ascending: false });

    if (classId) {
      query = query.eq("class_id", classId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async function addEntreeCahier(entryObj) {
    const { data, error } = await getClient()
      .from("cahier_de_texte")
      .insert(entryObj)
      .select();
    if (error) throw error;
    return data;
  }

  async function updateEntreeCahier(id, patchObj) {
    const payload = { ...patchObj, updated_at: new Date().toISOString() };
    const { data, error } = await getClient()
      .from("cahier_de_texte")
      .update(payload)
      .eq("id", id)
      .select();
    if (error) throw error;
    return data;
  }

  async function deleteEntreeCahier(id) {
    const { error } = await getClient()
      .from("cahier_de_texte")
      .delete()
      .eq("id", id);
    if (error) throw error;
  }

  // Exposition globale pour vos scripts existants
  window.SupabaseDB = {
    fetchClasses,
    upsertClasse,
    deleteClasse,
    fetchParametres,
    setParametre,
    fetchCahierDeTexte,
    addEntreeCahier,
    updateEntreeCahier,
    deleteEntreeCahier,
  };
})();
"""
    js_path.write_text(js_code, encoding="utf-8")
    print(f"[OK] Créé : {js_path}")


def scan_js_files(js_dir: Path) -> None:
    if not js_dir.exists():
        print(f"[INFO] Dossier JS non trouvé : {js_dir}")
        return

    patterns = [r"fetch\(", r"localStorage", r"\.json", r"XMLHttpRequest"]
    for file in sorted(js_dir.glob("*.js")):
        if file.name == "supabase-client.js":
            continue
        text = file.read_text(encoding="utf-8", errors="ignore")
        matches = [p for p in patterns if re.search(p, text)]
        if matches:
            print(f"[CANDIDAT À REVOIR] {file} -> détecté : {', '.join(matches)}")


if __name__ == "__main__":
    update_index_html(HTML_FILE)
    create_supabase_client_js(CLIENT_JS_FILE)
    scan_js_files(JS_DIR)
    print("\nTerminé. Vérifiez les fichiers .bak_supabase avant de pousser sur GitHub.")