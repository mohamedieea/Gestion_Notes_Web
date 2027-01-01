#!/usr/bin/env python3
"""Retire les fichiers inutiles avant la construction de l'APK sur GitHub.

Placez ce script à la racine du projet, puis : python nettoyer_apk.py
Rien n'est effacé : les éléments sont déplacés à côté du projet.
"""
import shutil
import sys
from datetime import datetime
from pathlib import Path

PROJET = Path(__file__).resolve().parent

INUTILES = [
    "index.html.avant-annee",
    "analyser_projet.py",
    "nettoyer.py",
    "corriger_chemins.py",
    "corriger_quiz.py",
    "www/INJECT.py",
    "www/systeme.zip",
    "www/injecter possibilite quiz not changer aux eleves",
    "www/qcm-word/2/Nouveau dossier",
]

# Sans ces fichiers, l'APK ne peut pas être construit ou l'application ne marche pas
OBLIGATOIRES = [
    "package.json",
    "capacitor.config.json",
    ".github/workflows/build-apk.yml",
    "www/index.html",
    "www/eleve.html",
]


def main():
    manquants = [f for f in OBLIGATOIRES if not (PROJET / f).is_file()]
    if manquants:
        print("Arrêt, fichiers obligatoires introuvables :", ", ".join(manquants))
        return 1

    cibles = [PROJET / nom for nom in INUTILES]
    # Dans .github, seul le dossier workflows sert (le reste est une copie du projet)
    cibles += [p for p in (PROJET / ".github").iterdir() if p.name != "workflows"]
    cibles += [p for p in (PROJET / "www").rglob("*.bak")]
    cibles = [p for p in cibles if p.exists()]

    if not cibles:
        print("Le projet est déjà propre.")
        return 0

    print("Éléments à retirer :")
    for p in cibles:
        print("  -", p.relative_to(PROJET).as_posix())
    if input("\nContinuer ? (oui/non) : ").strip().lower() != "oui":
        print("Annulé, rien n'a été modifié.")
        return 0

    sauvegarde = PROJET.parent / f"{PROJET.name}_retires_{datetime.now():%Y%m%d_%H%M%S}"
    for p in cibles:
        if not p.exists():
            continue
        destination = sauvegarde / p.relative_to(PROJET)
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(p), str(destination))
    print("\nTerminé. Sauvegarde :", sauvegarde)
    return 0


if __name__ == "__main__":
    sys.exit(main())
