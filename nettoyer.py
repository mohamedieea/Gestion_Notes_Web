"""Nettoie le projet Gestion_Notes_Web.

Les fichiers ne sont pas effacés : ils sont déplacés dans un dossier de
sauvegarde, à côté du projet. Placez ce script à la racine du projet.
"""
import shutil
import sys
from datetime import datetime
from pathlib import Path

PROJET = Path(__file__).resolve().parent

A_RETIRER = [
    "index.html.avant-annee",
    "analyser_projet.py",
    "www/systeme.zip",
    "www/INJECT.py",
    "www/injecter possibilite quiz not changer aux eleves",
    "www/formation/exemple.html",
]


def main():
    if not (PROJET / "www" / "eleve.html").is_file():
        print("Erreur : placez nettoyer.py à la racine du projet (à côté du dossier www).")
        return 1

    cibles = [PROJET / nom for nom in A_RETIRER]

    # Dans .github, on garde uniquement le dossier workflows (construction de l'APK)
    github = PROJET / ".github"
    if (github / "workflows").is_dir():
        cibles += [p for p in github.iterdir() if p.name != "workflows"]

    cibles = [p for p in cibles if p.exists()]
    if not cibles:
        print("Le projet est déjà propre.")
        return 0

    print("Éléments à retirer du projet :")
    for p in cibles:
        print("  -", p.relative_to(PROJET).as_posix())

    if input("\nContinuer ? (oui/non) : ").strip().lower() != "oui":
        print("Annulé, rien n'a été modifié.")
        return 0

    sauvegarde = PROJET.parent / f"{PROJET.name}_sauvegarde_{datetime.now():%Y%m%d_%H%M%S}"
    for p in cibles:
        destination = sauvegarde / p.relative_to(PROJET)
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(p), str(destination))

    print(f"\nTerminé. Sauvegarde : {sauvegarde}")
    return 0


if __name__ == "__main__":
    code = main()
    input("Appuyez sur Entrée pour fermer...")
    sys.exit(code)
