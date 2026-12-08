from pathlib import Path
import shutil


def backup_file(path: Path) -> None:
    bak_path = path.with_suffix(path.suffix + ".bak")
    shutil.copy2(path, bak_path)
    print(f"Sauvegarde créée : {bak_path}")


def fix_data_js(base_dir: Path) -> None:
    path = base_dir / "data.js"
    if not path.exists():
        print("data.js introuvable, ignoré.")
        return

    backup_file(path)
    content = path.read_text(encoding="utf-8")

    # 1. Corriger la clé 'connexe' -> 'contenu' sur M2-EV-S1
    old_line = '{ id: "M2-EV-S1", module: "Module 2 : Les logiciels", titre: "Évaluation sommative — Module 2 (1h)", connexe: "Épreuve pratique." },'
    new_line = '{ id: "M2-EV-S1", module: "Module 2 : Les logiciels", titre: "Évaluation sommative — Module 2 (1h)", contenu: "Épreuve pratique." },'
    if old_line in content:
        content = content.replace(old_line, new_line, 1)
        print("Corrigé : M2-EV-S1 (connexe -> contenu) dans data.js")

    # 2. Sauvegarder l'état après syncFromCloud() pour garder le cache cohérent
    old_sync = '          localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));\n          return true;'
    new_sync = '          this.save();\n          return true;'
    if old_sync in content:
        content = content.replace(old_sync, new_sync, 1)
        print("Corrigé : syncFromCloud appelle this.save() dans data.js")

    path.write_text(content, encoding="utf-8")


def fix_app_js(base_dir: Path) -> None:
    path = base_dir / "app.js"
    if not path.exists():
        print("app.js introuvable, ignoré.")
        return

    backup_file(path)
    content = path.read_text(encoding="utf-8")

    # Supprimer la seconde définition en double de _applyTpMoveOrSwap
    method_signature = "  _applyTpMoveOrSwap(allStudents, sourceMat, targetCell) {"
    first_idx = content.find(method_signature)
    second_idx = content.find(method_signature, first_idx + 1) if first_idx != -1 else -1

    if first_idx != -1 and second_idx != -1:
        # Trouver la fin de la seconde méthode juste avant bindTpInteractions
        next_method_idx = content.find("  bindTpInteractions(allStudents, semKey) {", second_idx)
        if next_method_idx != -1:
            content = content[:second_idx] + content[next_method_idx:]
            print("Supprimé : doublon de _applyTpMoveOrSwap dans app.js")

    path.write_text(content, encoding="utf-8")


def main() -> None:
    base_dir = Path(__file__).resolve().parent
    fix_data_js(base_dir)
    fix_app_js(base_dir)
    print("\nTerminé. Rechargez la page avec Ctrl + F5 et vérifiez la Console.")


if __name__ == "__main__":
    main()