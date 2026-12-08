from pathlib import Path
import shutil
import sys


SUPABASE_SCRIPT_BLOCK = """  <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
  <script>
    (function () {
      const SUPABASE_URL = "https://jvmvzmexysifivrjmzfv.supabase.co";
      const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_dsf-6hXaFtJXB6eOC6EUsQ_uHxbYnB6";
      const ACCESS_CODE = "2412@#16M2026";

      if (window.supabase && typeof window.supabase.createClient === "function") {
        const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
        window.supabaseClient = client;
        window.supabaseAuthClient = client;
      }

      const authScreen = document.getElementById("auth-screen");
      const pwdInput = document.getElementById("pwd-input");
      const pwdBtn = document.getElementById("pwd-btn");
      const pwdError = document.getElementById("pwd-error");

      function unlockApp() {
        sessionStorage.setItem("site_unlocked", "1");
        if (authScreen) {
          authScreen.style.display = "none";
        }
      }

      function checkPassword() {
        if (!pwdInput) return;
        if (pwdInput.value === ACCESS_CODE) {
          unlockApp();
        } else if (pwdError) {
          pwdError.textContent = "Mot de passe incorrect.";
        }
      }

      if (sessionStorage.getItem("site_unlocked") === "1") {
        unlockApp();
      }

      if (pwdBtn) {
        pwdBtn.addEventListener("click", checkPassword);
      }

      if (pwdInput) {
        pwdInput.addEventListener("keydown", function (e) {
          if (e.key === "Enter") {
            e.preventDefault();
            checkPassword();
          }
        });
      }
    })();
  </script>
  <script src="js/supabase-client.js"></script>"""


DATA_CLOUD_METHODS = """
  async syncFromCloud() {
    if (!window.SupabaseDB || typeof window.SupabaseDB.fetchParametres !== "function") {
      return false;
    }
    try {
      const params = await window.SupabaseDB.fetchParametres();
      if (params && params.etat_gestion_notes) {
        const cloudState = JSON.parse(params.etat_gestion_notes);
        if (cloudState && cloudState.config) {
          this.state = {
            config: { ...DEFAULT_CONFIG, ...cloudState.config },
            dictionnaire_seances:
              Array.isArray(cloudState.dictionnaire_seances) && cloudState.dictionnaire_seances.length
                ? cloudState.dictionnaire_seances
                : [...DEFAULT_DICTIONNAIRE_SEANCES],
            students: cloudState.students || {},
            cahier_journal: cloudState.cahier_journal || [],
            massar_meta: cloudState.massar_meta || {}
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
          return true;
        }
      }
    } catch (err) {
      console.warn("Lecture Supabase impossible, cache local conservé :", err);
    }
    return false;
  }

  async _syncToCloud() {
    if (!window.SupabaseDB || typeof window.SupabaseDB.setParametre !== "function") {
      return;
    }
    try {
      await window.SupabaseDB.setParametre(
        "etat_gestion_notes",
        JSON.stringify(this.state),
        "État complet de l'application Gestion Notes"
      );
    } catch (err) {
      console.warn("Synchronisation Supabase différée :", err);
    }
  }
"""


def backup_file(path: Path) -> None:
    bak_path = path.with_name(path.name + ".bak")
    if not bak_path.exists():
        shutil.copy2(path, bak_path)


def patch_index_html(index_path: Path) -> bool:
    content = index_path.read_text(encoding="utf-8")
    start_marker = '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>'
    end_marker = "</body>"

    s_idx = content.find(start_marker)
    e_idx = content.rfind(end_marker)
    if s_idx == -1 or e_idx == -1 or s_idx >= e_idx:
        return False

    backup_file(index_path)
    updated = content[:s_idx] + SUPABASE_SCRIPT_BLOCK + "\n" + content[e_idx:]
    index_path.write_text(updated, encoding="utf-8")
    return True


def patch_data_js(data_path: Path) -> bool:
    content = data_path.read_text(encoding="utf-8")
    if "syncFromCloud()" in content:
        return True

    target_save = """  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {"""

    replacement_save = """  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      this._syncToCloud();
    } catch (e) {"""

    if target_save not in content:
        return False

    backup_file(data_path)
    updated = content.replace(target_save, replacement_save, 1)

    last_brace = updated.rfind("}")
    if last_brace == -1:
        return False

    updated = updated[:last_brace] + DATA_CLOUD_METHODS + "}\n"
    data_path.write_text(updated, encoding="utf-8")
    return True


def patch_app_js(app_path: Path) -> bool:
    content = app_path.read_text(encoding="utf-8")
    if "syncFromCloud()" in content:
        return True

    target_ctor = """    this.initDOM();
    this.bindEvents();
    this.refreshAllViews();
  }"""

    replacement_ctor = """    this.initDOM();
    this.bindEvents();
    this.refreshAllViews();
    this._initCloudSync();
  }

  async _initCloudSync() {
    if (this.store && typeof this.store.syncFromCloud === "function") {
      const synced = await this.store.syncFromCloud();
      if (synced) {
        this.refreshAllViews();
      }
    }
  }"""

    if target_ctor not in content:
        return False

    backup_file(app_path)
    updated = content.replace(target_ctor, replacement_ctor, 1)
    app_path.write_text(updated, encoding="utf-8")
    return True


def main() -> None:
    root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path.cwd()
    index_path = root / "index.html"
    data_path = root / "js" / "data.js"
    app_path = root / "js" / "app.js"

    missing = [str(p) for p in (index_path, data_path, app_path) if not p.exists()]
    if missing:
        print("Fichiers introuvables dans", root, ":", missing)
        sys.exit(1)

    print("index.html mis à jour :", patch_index_html(index_path))
    print("js/data.js mis à jour :", patch_data_js(data_path))
    print("js/app.js mis à jour  :", patch_app_js(app_path))


if __name__ == "__main__":
    main()