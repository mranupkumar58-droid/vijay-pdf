const dropzone = document.getElementById("dropzone");
const pdfInput = document.getElementById("pdfInput");
const selectFileBtn = document.getElementById("selectFileBtn");
const replaceFileBtn = document.getElementById("replaceFileBtn");
const clearFileBtn = document.getElementById("clearFileBtn");
const fileInfoBar = document.getElementById("fileInfoBar");
const fileMetaText = document.getElementById("fileMetaText");
const splitControls = document.getElementById("splitControls");
const rangeField = document.getElementById("rangeField");
const pageRangesInput = document.getElementById("pageRanges");
const outputPrefixInput = document.getElementById("outputPrefix");
const splitBtn = document.getElementById("splitBtn");
const statusMsg = document.getElementById("statusMsg");
const modeRadios = document.querySelectorAll('input[name="splitMode"]');

let currentFile = null;
let currentBytes = null;
let totalPages = 0;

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

function getSplitMode() {
  return document.querySelector('input[name="splitMode"]:checked')?.value || "range";
}

function syncModeUI() {
  const isRange = getSplitMode() === "range";
  if (rangeField) rangeField.hidden = !isRange;
}

function parsePageRanges(input, maxPages) {
  const parts = input.split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return [];

  const pages = new Set();
  for (const part of parts) {
    if (part.includes("-")) {
      const [startStr, endStr] = part.split("-").map((s) => s.trim());
      const start = Number(startStr);
      const end = Number(endStr);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start || end > maxPages) {
        return null;
      }
      for (let i = start; i <= end; i += 1) pages.add(i - 1);
    } else {
      const pageNum = Number(part);
      if (!Number.isInteger(pageNum) || pageNum < 1 || pageNum > maxPages) {
        return null;
      }
      pages.add(pageNum - 1);
    }
  }
  return Array.from(pages).sort((a, b) => a - b);
}

function triggerDownload(bytes, filename) {
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function loadPdfFile(file) {
  if (!file || !(file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"))) {
    setStatus("Please select a valid PDF file.");
    return;
  }

  if (!window.PDFLib) {
    setStatus("PDF library could not load. Check your connection and retry.");
    return;
  }

  clearStatus();
  try {
    const bytes = await file.arrayBuffer();
    const { PDFDocument } = window.PDFLib;
    const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
    totalPages = pdf.getPageCount();
    currentFile = file;
    currentBytes = bytes;

    fileInfoBar.hidden = false;
    splitControls.hidden = false;
    fileMetaText.textContent = `${file.name} (${formatSize(file.size)}) — ${totalPages} pages`;
    syncModeUI();
  } catch {
    setStatus("Could not read this PDF. It may be corrupted or restricted.");
  }
}

function resetWorkspace() {
  currentFile = null;
  currentBytes = null;
  totalPages = 0;
  pdfInput.value = "";
  fileInfoBar.hidden = true;
  splitControls.hidden = true;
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
  if (file) loadPdfFile(file);
});

pdfInput.addEventListener("change", () => {
  const file = pdfInput.files?.[0];
  if (file) loadPdfFile(file);
});

if (selectFileBtn) selectFileBtn.addEventListener("click", (e) => { e.stopPropagation(); pdfInput.click(); });
if (replaceFileBtn) replaceFileBtn.addEventListener("click", () => pdfInput.click());
if (clearFileBtn) clearFileBtn.addEventListener("click", resetWorkspace);

modeRadios.forEach((radio) => radio.addEventListener("change", syncModeUI));

splitBtn.addEventListener("click", async () => {
  if (!currentBytes || !totalPages) {
    setStatus("Please choose a PDF file first.");
    return;
  }

  const { PDFDocument } = window.PDFLib;
  const sourcePdf = await PDFDocument.load(currentBytes, { ignoreEncryption: true });
  const prefix = (outputPrefixInput.value || "split-document").trim().replace(/\.pdf$/i, "") || "split-document";
  const mode = getSplitMode();

  splitBtn.disabled = true;
  splitBtn.textContent = "Splitting...";
  clearStatus();

  try {
    if (mode === "range") {
      const indices = parsePageRanges(pageRangesInput.value || "", totalPages);
      if (!indices || !indices.length) {
        setStatus(`Enter valid page numbers between 1 and ${totalPages} (e.g. 1-2, 4).`);
        return;
      }
      const outPdf = await PDFDocument.create();
      const copied = await outPdf.copyPages(sourcePdf, indices);
      copied.forEach((p) => outPdf.addPage(p));
      const outBytes = await outPdf.save();
      triggerDownload(outBytes, `${prefix}-extracted.pdf`);
      setStatus(`Extracted ${indices.length} page(s) and downloaded.`, true);
    } else {
      for (let i = 0; i < totalPages; i += 1) {
        const singlePdf = await PDFDocument.create();
        const [page] = await singlePdf.copyPages(sourcePdf, [i]);
        singlePdf.addPage(page);
        const bytes = await singlePdf.save();
        triggerDownload(bytes, `${prefix}-page-${i + 1}.pdf`);
      }
      setStatus(`Downloaded all ${totalPages} pages as separate PDFs.`, true);
    }
  } catch {
    setStatus("Could not split this PDF file.");
  } finally {
    splitBtn.disabled = false;
    splitBtn.textContent = "Split PDF";
  }
});