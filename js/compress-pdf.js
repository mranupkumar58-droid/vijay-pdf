const dropzone = document.getElementById("dropzone");
const pdfInput = document.getElementById("pdfInput");
const selectFileBtn = document.getElementById("selectFileBtn");
const replaceFileBtn = document.getElementById("replaceFileBtn");
const clearFileBtn = document.getElementById("clearFileBtn");
const fileInfoBar = document.getElementById("fileInfoBar");
const fileMetaText = document.getElementById("fileMetaText");
const optionsRow = document.getElementById("optionsRow");
const compressionLevelSelect = document.getElementById("compressionLevel");
const outputNameInput = document.getElementById("outputName");
const compressBtn = document.getElementById("compressBtn");
const sizeSummary = document.getElementById("sizeSummary");
const originalSizeText = document.getElementById("originalSizeText");
const compressedSizeText = document.getElementById("compressedSizeText");
const savingsText = document.getElementById("savingsText");
const statusMsg = document.getElementById("statusMsg");

let currentFile = null;

if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function setStatus(message, isSuccess = false) {
  if (!statusMsg) return;
  statusMsg.hidden = false;
  statusMsg.textContent = message;
  statusMsg.classList.toggle("success", isSuccess);
}

function clearStatus() {
  if (!statusMsg) return;
  statusMsg.hidden = true;
  statusMsg.textContent = "";
  statusMsg.classList.remove("success");
}

function getCompressionPreset(level) {
  if (level === "light") return { scale: 1.45, quality: 0.82 };
  if (level === "high") return { scale: 0.95, quality: 0.52 };
  return { scale: 1.2, quality: 0.68 };
}

function loadFile(file) {
  if (!file || !(file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"))) {
    setStatus("Please select a valid PDF file.");
    return;
  }
  currentFile = file;
  fileInfoBar.hidden = false;
  optionsRow.hidden = false;
  sizeSummary.hidden = true;
  fileMetaText.textContent = `${file.name} (${formatSize(file.size)})`;
  clearStatus();
}

function resetWorkspace() {
  currentFile = null;
  pdfInput.value = "";
  fileInfoBar.hidden = true;
  optionsRow.hidden = true;
  sizeSummary.hidden = true;
  clearStatus();
}

dropzone.addEventListener("click", () => pdfInput.click());
dropzone.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    pdfInput.click();
  }
});

["dragenter", "dragover"].forEach((ev) => {
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach((ev) => {
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
  });
});

dropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (file) loadFile(file);
});

pdfInput.addEventListener("change", () => {
  const file = pdfInput.files?.[0];
  if (file) loadFile(file);
});

if (selectFileBtn) selectFileBtn.addEventListener("click", (e) => { e.stopPropagation(); pdfInput.click(); });
if (replaceFileBtn) replaceFileBtn.addEventListener("click", () => pdfInput.click());
if (clearFileBtn) clearFileBtn.addEventListener("click", resetWorkspace);

compressBtn.addEventListener("click", async () => {
  if (!currentFile) {
    setStatus("Please select a PDF file first.");
    return;
  }
  if (!window.pdfjsLib || !window.PDFLib) {
    setStatus("Required PDF libraries could not load. Check your connection and retry.");
    return;
  }

  compressBtn.disabled = true;
  compressBtn.textContent = "Compressing...";
  clearStatus();

  try {
    const originalBytes = await currentFile.arrayBuffer();
    const loadingTask = window.pdfjsLib.getDocument({ data: originalBytes });
    const pdfjsDoc = await loadingTask.promise;
    const { PDFDocument } = window.PDFLib;
    const outPdf = await PDFDocument.create();
    const { scale, quality } = getCompressionPreset(compressionLevelSelect.value || "medium");

    for (let pageNum = 1; pageNum <= pdfjsDoc.numPages; pageNum += 1) {
      setStatus(`Compressing page ${pageNum} of ${pdfjsDoc.numPages}...`);
      const page = await pdfjsDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport }).promise;

      const jpgDataUrl = canvas.toDataURL("image/jpeg", quality);
      const base64 = jpgDataUrl.split(",")[1];
      const binary = atob(base64);
      const jpgBytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) jpgBytes[i] = binary.charCodeAt(i);

      const embeddedJpg = await outPdf.embedJpg(jpgBytes);
      const baseViewport = page.getViewport({ scale: 1 });
      const outPage = outPdf.addPage([baseViewport.width, baseViewport.height]);
      outPage.drawImage(embeddedJpg, { x: 0, y: 0, width: baseViewport.width, height: baseViewport.height });
    }

    const outBytes = await outPdf.save();
    const blob = new Blob([outBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const rawName = (outputNameInput.value || "compressed-document").trim().replace(/\.pdf$/i, "") || "compressed-document";

    const link = document.createElement("a");
    link.href = url;
    link.download = `${rawName}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    const origSize = currentFile.size;
    const compSize = blob.size;
    const diffPct = origSize > 0 ? (((origSize - compSize) / origSize) * 100).toFixed(1) : "0.0";

    originalSizeText.textContent = formatSize(origSize);
    compressedSizeText.textContent = formatSize(compSize);
    savingsText.textContent = compSize < origSize ? `${diffPct}% smaller` : "No reduction";
    sizeSummary.hidden = false;

    setStatus("Compressed PDF is ready and downloaded.", true);
  } catch {
    setStatus("Could not compress this PDF. It may be encrypted or corrupted.");
  } finally {
    compressBtn.disabled = false;
    compressBtn.textContent = "Compress PDF";
  }
});