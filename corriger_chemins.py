#!/usr/bin/env python3
"""Enlève le préfixe « www/ » en double dans les liens des fichiers du dossier www.

Usage (à la racine du dépôt Gestion-Notes-2027) :
    python corriger_chemins.py              # aperçu, rien n'est modifié
    python corriger_chemins.py --appliquer  # corrige (copies .bak créées)
"""
import re
import shutil
import sys
from pathlib import Path

WWW = Path("www")
# Chaîne entre guillemets : "www/....html" (aussi ./www/...)
MOTIF = re.compile(r"""(?P<q>["'`])(?:\./)?www/(?P<chemin>[^"'`\n]*?\.html)""")


def existe_exactement(chemin):
    """Vrai si le fichier existe avec la même casse (comme sur GitHub Pages)."""
    dossier = WWW
    for partie in Path(chemin).parts:
        if not dossier.is_dir() or partie not in [p.name for p in dossier.iterdir()]:
            return False
        dossier = dossier / partie
    return dossier.is_file()


def main():
    appliquer = "--appliquer" in sys.argv
    if not WWW.is_dir():
        sys.exit("Dossier www introuvable : lancez le script à la racine du dépôt.")

    total = 0
    for fichier in sorted(WWW.rglob("*")):
        if fichier.suffix.lower() not in {".html", ".js", ".json"}:
            continue
        try:
            texte = fichier.read_bytes().decode("utf-8")
        except UnicodeDecodeError:
            print(f"Ignoré (pas en UTF-8) : {fichier}")
            continue

        trouves = [m["chemin"] for m in MOTIF.finditer(texte)]
        if not trouves:
            continue

        print(f"\n{fichier}")
        for chemin in trouves:
            etat = "OK" if existe_exactement(chemin) else "FICHIER ABSENT ou casse différente"
            print(f"  www/{chemin} -> {chemin}   [{etat}]")
        total += len(trouves)

        if appliquer:
            shutil.copy2(fichier, fichier.with_name(fichier.name + ".bak"))
            nouveau = MOTIF.sub(lambda m: m["q"] + m["chemin"], texte)
            fichier.write_bytes(nouveau.encode("utf-8"))

    print(f"\n{total} lien(s) {'corrigé(s)' if appliquer else 'à corriger'}.")


if __name__ == "__main__":
    main()
