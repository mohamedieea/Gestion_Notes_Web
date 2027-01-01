#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
corriger_chemins_quiz.py
Corrige les chemins relatifs vers les quiz (suppression du doublon www/www/),
vérifie la casse exacte des fichiers dans www/ et crée .nojekyll si nécessaire.
"""

from __future__ import annotations

import argparse
from pathlib import Path
import re
import shutil

EXTS = {".html", ".htm", ".js", ".json", ".css"}


def construire_index_fichiers(base_dir: Path) -> dict[str, str]:
    """Associe chaque chemin relatif en minuscules au chemin exact sur disque."""
    mapping: dict[str, str] = {}
    for p in base_dir.rglob("*"):
        if p.is_file():
            rel = p.relative_to(base_dir).as_posix()
            mapping[rel.lower()] = rel
    return mapping


def corriger_contenu(texte: str, www_dir: Path, file_map: dict[str, str]) -> tuple[str, int]:
    modifs = 0

    # 1. Supprime le préfixe redondant "www/" quand on est déjà dans www/
    def _fix_www_dup(match: re.Match) -> str:
        nonlocal modifs
        prefix, path = match.group(1), match.group(2)
        candidat = path.lstrip("./")
        if candidat.lower().startswith("www/"):
            corrige = candidat[4:]
            modifs += 1
            return f"{prefix}{corrige}{match.group(3)}"
        return match.group(0)

    texte = re.sub(
        r"""(["'])((?:\./)?www/[^"'<> \t\r\n]+)(["'])""",
        _fix_www_dup,
        texte,
        flags=re.I,
    )

    # 2. Aligne la casse des chemins qcm-word/... existants sur Linux / GitHub Pages
    def _fix_case(match: re.Match) -> str:
        nonlocal modifs
        prefix, raw, suffix = match.group(1), match.group(2), match.group(3)
        if raw.startswith(("http://", "https://", "//", "#", "mailto:", "javascript:")):
            return match.group(0)
        clean = raw.split("?", 1)[0].split("#", 1)[0].lstrip("./")
        exact = file_map.get(clean.lower())
        if exact and exact != clean:
            modifs += 1
            tail = raw[len(raw.split("?", 1)[0].split("#", 1)[0]) :]
            return f"{prefix}{exact}{tail}{suffix}"
        return match.group(0)

    texte = re.sub(
        r"""(["'])((\./)?qcm[-_a-z0-9/]+\.html(?:\?[^"']*)?)(["'])""",
        _fix_case,
        texte,
        flags=re.I,
    )

    return texte, modifs


def executer(repo_dir: Path, dry_run: bool = False) -> None:
    www_dir = repo_dir / "www"
    if not www_dir.exists():
        raise FileNotFoundError(f"Dossier www introuvable : {www_dir}")

    file_map = construire_index_fichiers(www_dir)
    total_modifs = 0

    for fichier in sorted(www_dir.rglob("*")):
        if not fichier.is_file() or fichier.suffix.lower() not in EXTS:
            continue
        avant = fichier.read_text(encoding="utf-8", errors="replace")
        apres, nb = corriger_contenu(avant, www_dir, file_map)
        if nb > 0 and apres != avant:
            total_modifs += nb
            print(f"[FIX] {fichier.relative_to(repo_dir)} ({nb} correction(s))")
            if not dry_run:
                backup = repo_dir / ".backups_quiz" / fichier.relative_to(repo_dir)
                backup.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(fichier, backup)
                fichier.write_text(apres, encoding="utf-8")

    # Vérifie la présence des quiz référencés
    for num in (1, 2, 3):
        cible = www_dir / f"qcm-word/{num}/qcm{num}.html"
        status = "OK" if cible.exists() else "MANQUANT"
        print(f"[{status}] {cible.relative_to(repo_dir)}")

    # Crée .nojekyll à la racine du dépôt si absent
    nojekyll = repo_dir / ".nojekyll"
    if not nojekyll.exists():
        print("[ADD] .nojekyll")
        if not dry_run:
            nojekyll.write_text("", encoding="utf-8")

    print(f"Terminé — {total_modifs} correction(s) appliquée(s).")


def main() -> None:
    parser = argparse.ArgumentParser(description="Corrige les chemins des quiz dans www/.")
    parser.add_argument("repo", nargs="?", default=".", help="Chemin du dépôt local")
    parser.add_argument("--dry-run", action="store_true", help="Simuler sans modifier les fichiers")
    args = parser.parse_args()
    executer(Path(args.repo).resolve(), dry_run=args.dry_run)


if __name__ == "__main__":
    main()