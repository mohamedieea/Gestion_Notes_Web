import argparse
import re
import shutil
from pathlib import Path

HTML_MARKER_START = "<!-- QUIZ_BRIDGE_START -->"
HTML_MARKER_END = "<!-- QUIZ_BRIDGE_END -->"

JS_MARKER_START = "/* QUIZ_SCORM_BRIDGE_START */"
JS_MARKER_END = "/* QUIZ_SCORM_BRIDGE_END */"

HTML_BRIDGE = """
<!-- QUIZ_BRIDGE_START -->
<script>
(function () {
  if (window.__quizBridgeInstalled) return;
  window.__quizBridgeInstalled = true;

  let lastSignature = "";

  function getQuizId() {
    const parts = window.location.pathname.split("/").filter(Boolean);
    const idx = parts.findIndex((p) => p.startsWith("qcm-"));
    if (idx !== -1) return parts.slice(idx, idx + 2).join("/");
    return parts.slice(-2).join("/") || document.title || "quiz";
  }

  function sendCompleted(score, maxScore = 20, extra = {}) {
    const payload = {
      type: "QUIZ_COMPLETED",
      quizId: getQuizId(),
      score: Number(score),
      maxScore: Number(maxScore),
      completedAt: new Date().toISOString(),
      ...extra,
    };
    const sig = JSON.stringify(payload);
    if (sig === lastSignature) return;
    lastSignature = sig;

    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(payload, "*");
      }
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(payload, "*");
      }
    } catch (e) {
      console.warn("Bridge postMessage error:", e);
    }
  }

  window.__sendQuizCompleted = sendCompleted;

  function scanScore() {
    const text = (document.body && document.body.innerText) || "";
    if (!/score|note|résultat|bilan|terminé/i.test(text)) return;
    const m = text.match(/(\\d+(?:[.,]\\d+)?)\\s*\\/\\s*(\\d+(?:[.,]\\d+)?)/);
    if (m) {
      sendCompleted(
        parseFloat(m[1].replace(",", ".")),
        parseFloat(m[2].replace(",", ".")) || 20,
        { source: "dom" }
      );
    }
  }

  window.addEventListener("DOMContentLoaded", function () {
    if (!document.body) return;
    const obs = new MutationObserver(scanScore);
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
})();
</script>
<!-- QUIZ_BRIDGE_END -->
""".strip()

JS_BRIDGE = """
/* QUIZ_SCORM_BRIDGE_START */
(function () {
  if (typeof window === "undefined" || window.__scormBridgeHooked) return;
  window.__scormBridgeHooked = true;

  function hookScormFn(name) {
    const fn = window[name];
    if (typeof fn !== "function") return;
    window[name] = function () {
      const res = fn.apply(this, arguments);
      try {
        const rawScore =
          (window.API && window.API.GetValue && window.API.GetValue("cmi.core.score.raw")) ??
          window.score ??
          null;
        if (rawScore !== null && rawScore !== "" && typeof window.__sendQuizCompleted === "function") {
          window.__sendQuizCompleted(rawScore, 20, { source: name });
        }
      } catch (e) {}
      return res;
    };
  }

  window.addEventListener("load", function () {
    ["LMSFinish", "Commit", "LMSCommit", "doLMSFinish", "doLMSCommit"].forEach(hookScormFn);
  });
})();
/* QUIZ_SCORM_BRIDGE_END */
""".strip()


def backup_once(path: Path) -> None:
    bak = path.with_suffix(path.suffix + ".bak")
    if not bak.exists():
        shutil.copy2(path, bak)


def patch_block(content: str, start: str, end: str, snippet: str, place_before_body: bool) -> tuple[str, str]:
    if start in content and end in content:
        pattern = re.compile(re.escape(start) + r".*?" + re.escape(end), re.DOTALL)
        updated = pattern.sub(snippet, content, count=1)
        return updated, "updated"

    if place_before_body:
        m = re.search(r"</body\s*>", content, re.IGNORECASE)
        if m:
            updated = content[: m.start()] + snippet + "\n" + content[m.start() :]
        else:
            updated = content + "\n" + snippet + "\n"
    else:
        updated = content + "\n" + snippet + "\n"
    return updated, "injected"


def main() -> None:
    parser = argparse.ArgumentParser(description="Applique le pont QUIZ_COMPLETED sur tous les quiz de www.")
    parser.add_argument("www_dir", nargs="?", default="www", help="Chemin du dossier www")
    parser.add_argument("--dry-run", action="store_true", help="Simuler sans modifier les fichiers")
    parser.add_argument("--no-backup", action="store_true", help="Ne pas créer de fichiers .bak")
    args = parser.parse_args()

    root = Path(args.www_dir)
    if not root.exists():
        print(f"Dossier introuvable : {root}")
        return

    stats = {"html_injected": 0, "html_updated": 0, "js_injected": 0, "js_updated": 0}

    # 1. Pages HTML des quiz (ex. qcm1.html, qcm2.html...)
    for html_file in sorted(root.rglob("*.html")):
        if ".bak" in html_file.name:
            continue
        original = html_file.read_text(encoding="utf-8", errors="replace")
        updated, action = patch_block(original, HTML_MARKER_START, HTML_MARKER_END, HTML_BRIDGE, True)
        if updated != original:
            if not args.dry_run:
                if not args.no_backup:
                    backup_once(html_file)
                html_file.write_text(updated, encoding="utf-8")
            stats[f"html_{action}"] += 1
            print(f"[HTML:{action.upper()}] {html_file}")

    # 2. Scripts scorm.js locaux dans chaque quiz
    for js_file in sorted(root.rglob("scorm.js")):
        if ".bak" in js_file.name:
            continue
        original = js_file.read_text(encoding="utf-8", errors="replace")
        updated, action = patch_block(original, JS_MARKER_START, JS_MARKER_END, JS_BRIDGE, False)
        if updated != original:
            if not args.dry_run:
                if not args.no_backup:
                    backup_once(js_file)
                js_file.write_text(updated, encoding="utf-8")
            stats[f"js_{action}"] += 1
            print(f"[SCORM:{action.upper()}] {js_file}")

    print("\nRésumé :", stats)


if __name__ == "__main__":
    main()