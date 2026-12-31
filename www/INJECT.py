#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
injecter_pont_quiz.py
=====================
Injecte automatiquement le pont postMessage (Correction n°2)
dans tous les fichiers HTML de quiz (Word, Excel, Système...).

Usage :
    python injecter_pont_quiz.py                  # applique les corrections
    python injecter_pont_quiz.py --dry-run        # simulation sans écriture
    python injecter_pont_quiz.py --backup         # crée un .bak avant écriture
    python injecter_pont_quiz.py --root ./www     # dossier racine personnalisé
"""

from __future__ import annotations

import argparse
import re
import shutil
import sys
from pathlib import Path

# ---------------------------------------------------------------------------
# Marqueur d'idempotence : si déjà présent, on ne réinjecte pas.
# ---------------------------------------------------------------------------
MARQUEUR = "<!-- QUIZ_BRIDGE_V1 -->"

# ---------------------------------------------------------------------------
# Bloc HTML/JS à injecter avant </body>
# ---------------------------------------------------------------------------
PONT_JS = r"""<!-- QUIZ_BRIDGE_V1 -->
<script>
(function () {
  "use strict";

  // Anti-doublon : évite d'envoyer deux fois la même note
  let dernierEnvoi = "";

  /**
   * Déduit automatiquement la clé du quiz à partir de l'URL courante.
   *   .../qcm-word/2/qcm2.html   -> "word-2"
   *   .../qcm-excel/4/qcm4.html  -> "excel-4"
   *   .../systeme/index.html     -> "systeme"
   */
  function devinerQuizKey() {
    const p = window.location.pathname.replace(/\\/g, "/");
    const m = p.match(/qcm-(word|excel)\/(\d+)\//i);
    if (m) return m[1].toLowerCase() + "-" + m[2];
    if (/systeme/i.test(p)) return "systeme";
    return "";
  }

  /**
   * Envoie la note au portail parent (eleve.html) via postMessage.
   * Toute note est ramenée sur /20.
   */
  function envoyerNote(note, maxScore) {
    let n = parseFloat(String(note).replace(",", "."));
    if (isNaN(n)) return;

    let max = parseFloat(String(maxScore !== undefined ? maxScore : 20).replace(",", "."));
    if (isNaN(max) || max <= 0) max = 20;

    // Ramène sur 20 si nécessaire
    n = (n / max) * 20;
    n = Math.max(0, Math.min(20, +n.toFixed(2)));

    const key = devinerQuizKey();
    const signature = key + "|" + n;
    if (signature === dernierEnvoi) return;   // anti-doublon
    dernierEnvoi = signature;

    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: "QUIZ_RESULT",
          quizKey: key,
          quizUrl: window.location.href,
          note: n,
          maxScore: 20
        },
        "*"
      );
      console.log("[QUIZ_BRIDGE] Note envoyée au portail :", n, "/ 20 (quiz=", key, ")");
    } else {
      console.log("[QUIZ_BRIDGE] Aucun parent détecté (ouverture autonome).");
    }
  }
  window.__quizBridgeEnvoyerNote = envoyerNote;

  /**
   * Détecte dans le DOM l'apparition de "Votre note: X / 20" ou "X / Y"
   * puis envoie automatiquement la note.
   */
  function verifierNoteDansDOM() {
    if (!document.body) return;
    const txt = document.body.innerText || "";

    // Motif 1 : "Votre note: 12 / 20"
    let m = txt.match(/Votre\s+note\s*:?\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/i);
    if (m) { envoyerNote(m[1], m[2]); return; }

    // Motif 2 : "Bilan: 12 / 20" ou "Score: 12 / 20"
    m = txt.match(/(?:Bilan|Score|Résultat|Resultat)\s*:?\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/i);
    if (m) { envoyerNote(m[1], m[2]); return; }
  }

  // ---------------------------------------------------------------------
  // 1) Observation DOM : on n'active la détection qu'après interaction
  //    de l'élève (clique ou touche) pour éviter les faux positifs.
  // ---------------------------------------------------------------------
  let interaction = false;
  document.addEventListener("click", () => { interaction = true; }, true);
  document.addEventListener("keydown", () => { interaction = true; }, true);

  const observer = new MutationObserver(() => {
    if (!interaction) return;
    verifierNoteDansDOM();
  });

  function demarrerObservation() {
    if (document.body) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", demarrerObservation);
  } else {
    demarrerObservation();
  }

  // ---------------------------------------------------------------------
  // 2) Interception des fonctions globales de calcul si elles existent
  //    (afficherResultat, calculerScore, afficherBilan, ...)
  // ---------------------------------------------------------------------
  ["afficherResultat", "calculerScore", "afficherBilan", "showResult", "showScore"]
    .forEach(function (fnName) {
      if (typeof window[fnName] === "function") {
        const orig = window[fnName];
        window[fnName] = function () {
          const res = orig.apply(this, arguments);
          setTimeout(verifierNoteDansDOM, 150);
          return res;
        };
      }
    });

  // ---------------------------------------------------------------------
  // 3) Interception des écritures dans localStorage (utile si le quiz
  //    stocke lui-même le score sous une clé type "score", "note"…)
  // ---------------------------------------------------------------------
  const origSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    origSetItem.apply(this, arguments);
    if (!key) return;
    if (/score|note|result|bilan/i.test(key)) {
      const v = parseFloat(String(value).replace(",", "."));
      if (!isNaN(v)) envoyerNote(v, 20);
    }
  };
})();
</script>
"""

# ---------------------------------------------------------------------------
# Regex tolérantes (insensibles à la casse, gèrent les espaces)
# ---------------------------------------------------------------------------
BODY_CLOSE_RE = re.compile(r"</\s*body\s*>", re.IGNORECASE)
HTML_CLOSE_RE = re.compile(r"</\s*html\s*>", re.IGNORECASE)

# Fichiers HTML cibles (chemins normalisés)
CIBLES_REGEX = re.compile(
    r"(?:^|/)(?:qcm-word|qcm-excel|systeme)/.*\.html?$",
    re.IGNORECASE,
)


def est_cible(chemin: Path) -> bool:
    """Retourne True si le fichier doit recevoir le pont."""
    return bool(CIBLES_REGEX.search(chemin.as_posix()))


def deja_injecte(contenu: str) -> bool:
    """Retourne True si le marqueur est déjà présent."""
    return MARQUEUR in contenu


def injecter(contenu: str) -> str:
    """Insère PONT_JS avant </body>, sinon avant </html>, sinon à la fin."""
    if BODY_CLOSE_RE.search(contenu):
        return BODY_CLOSE_RE.sub(PONT_JS + "\n</body>", contenu, count=1)
    if HTML_CLOSE_RE.search(contenu):
        return HTML_CLOSE_RE.sub(PONT_JS + "\n</html>", contenu, count=1)
    # Fallback : append
    return contenu + "\n" + PONT_JS


def traiter_fichier(chemin: Path, dry_run: bool, backup: bool) -> str:
    """Traite un fichier et retourne un statut textuel."""
    try:
        raw = chemin.read_bytes()
    except OSError as e:
        return f"ERR  {chemin} : lecture impossible ({e})"

    # Détection BOM UTF-8
    bom = ""
    if raw.startswith(b"\xef\xbb\xbf"):
        bom = "\ufeff"
        raw = raw[3:]

    try:
        contenu = raw.decode("utf-8")
    except UnicodeDecodeError:
        try:
            contenu = raw.decode("latin-1")
        except Exception as e:
            return f"ERR  {chemin} : décodage impossible ({e})"

    if deja_injecte(contenu):
        return f"SKIP {chemin} : pont déjà présent"

    nouveau = injecter(contenu)
    if nouveau == contenu:
        return f"SKIP {chemin} : aucun changement"

    if dry_run:
        return f"DRY  {chemin} : injection simulée"

    try:
        if backup:
            shutil.copy2(chemin, chemin.with_suffix(chemin.suffix + ".bak"))
        chemin.write_bytes((bom + nouveau).encode("utf-8"))
    except OSError as e:
        return f"ERR  {chemin} : écriture impossible ({e})"

    return f"OK   {chemin} : pont injecté"


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(
        description="Injecte le pont postMessage (Correction n°2) dans tous les quiz HTML."
    )
    parser.add_argument(
        "--root", default=".",
        help="Dossier racine à parcourir (par défaut : dossier courant).",
    )
    parser.add_argument(
        "--dry-run", action="store_true",
        help="Simulation : n'écrit aucun fichier.",
    )
    parser.add_argument(
        "--backup", action="store_true",
        help="Crée un fichier .bak avant chaque écriture.",
    )
    parser.add_argument(
        "--verbose", "-v", action="store_true",
        help="Affiche aussi les fichiers non ciblés.",
    )
    args = parser.parse_args(argv)

    racine = Path(args.root).resolve()
    if not racine.exists():
        print(f"❌ Dossier introuvable : {racine}", file=sys.stderr)
        return 2

    print(f"🔍 Racine analysée : {racine}")
    print(f"   Mode : {'DRY-RUN' if args.dry_run else 'ÉCRITURE'}"
          f"{' + BACKUP' if args.backup else ''}")
    print("-" * 70)

    total_ok = total_skip = total_err = total_ignore = 0

    for chemin in sorted(racine.rglob("*.html")):
        if not est_cible(chemin):
            total_ignore += 1
            if args.verbose:
                print(f"IGN  {chemin}")
            continue

        statut = traiter_fichier(chemin, args.dry_run, args.backup)
        print(statut)

        if statut.startswith("OK"):   total_ok += 1
        elif statut.startswith("SKIP"): total_skip += 1
        elif statut.startswith("DRY"): total_ok += 1
        else: total_err += 1

    print("-" * 70)
    print(f"✅ Injectés   : {total_ok}")
    print(f"⏭️  Ignorés    : {total_skip} (déjà présents)")
    print(f"❌ Erreurs    : {total_err}")
    print(f"📄 Non ciblés : {total_ignore}")

    return 1 if total_err else 0


if __name__ == "__main__":
    sys.exit(main())