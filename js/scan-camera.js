/* Scan par caméra + vérification des élèves reconnus avant injection */
window.addEventListener("load", () => {
  const $ = (id) => document.getElementById(id);
  const input = $("input-scan-image"), zone = $("scan-extracted-textarea"), statut = $("scan-status-bar");
  if (!input || !zone) return;
  input.insertAdjacentHTML("beforebegin", `<button type="button" id="sc-ouvrir" class="btn-primary" style="margin-bottom:8px">📷 Utiliser la caméra</button>
    <div id="sc-zone" style="display:none;margin-bottom:8px"><video id="sc-video" autoplay playsinline muted style="width:100%;max-height:40vh;background:#000"></video>
    <button type="button" id="sc-photo" class="btn-primary">📸 Prendre la photo</button> <button type="button" id="sc-stop" class="btn-outline">Arrêter</button></div>`);
  zone.insertAdjacentHTML("afterend", '<div id="sc-verif" style="white-space:pre-line;max-height:18vh;overflow:auto;font-size:.85rem;margin-bottom:8px"></div>');
  input.closest("#modal-scan-ocr > div").style.cssText += ";max-height:92vh;overflow:auto";

  let flux = null;
  const arreter = () => {
    flux?.getTracks().forEach((t) => t.stop()); flux = null;
    $("sc-zone").style.display = "none";
  };
  const secours = () => {
    // pas d'accès direct : sur téléphone, ouvre l'appareil photo
    input.setAttribute("capture", "environment"); input.click(); input.removeAttribute("capture");
  };
  $("sc-ouvrir").onclick = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return secours();
    arreter();
    try {
      flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } } });
      $("sc-video").srcObject = flux; $("sc-zone").style.display = "block";
    } catch (e) { statut.textContent = "⚠️ Caméra refusée ou indisponible. Choisissez une image."; }
  };
  $("sc-stop").onclick = arreter;
  $("btn-close-scan-modal").addEventListener("click", arreter);
  $("sc-photo").onclick = () => {
    const v = $("sc-video"), c = document.createElement("canvas");
    if (!v.videoWidth) return;
    c.width = v.videoWidth; c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    ctx.filter = "grayscale(1) contrast(1.4)";
    ctx.drawImage(v, 0, 0);
    c.toBlob((blob) => {
      const dt = new DataTransfer();
      dt.items.add(new File([blob], "scan.jpg", { type: "image/jpeg" }));
      input.files = dt.files;
      input.dispatchEvent(new Event("change"));
      arreter();
    }, "image/jpeg", 0.95);
  };

  function verifier() {
    const eleves = window.app.store.getClassStudents($("scan-target-class").value);
    $("sc-verif").textContent = zone.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const p = l.split(/[\s;|,]+/).filter(Boolean), cle = (p[0] || "").toUpperCase();
      // virgule décimale : on relit la fin de ligne entière
      const fin = l.match(/(\d+(?:[.,]\d+)?)\s*$/);
      const s = eleves.find((e, i) => String(e.numero || i + 1) === cle || String(e.matricule).toUpperCase() === cle);
      return s && fin && +fin[1].replace(",", ".") <= 20 ? `✅ ${s.nom} : ${fin[1]}` : `❌ Ligne non reconnue : ${l}`;
    }).join("\n");
  }
  // écrire 15.5 (avec un point), sinon la virgule est lue comme un séparateur
  const corriger = () => { zone.value = zone.value.replace(/(\d),(\d)/g, "$1.$2"); verifier(); };
  zone.addEventListener("change", corriger);
  zone.addEventListener("input", verifier);
  $("scan-target-class").addEventListener("change", verifier);
  new MutationObserver(() => /terminé/i.test(statut.textContent) && corriger()).observe(statut, { childList: true });
});
