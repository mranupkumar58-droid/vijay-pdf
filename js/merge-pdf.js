const dropzone = document.getElementById("dropzone");
const pdfInput = document.getElementById("pdfInput");
const selectFilesBtn = document.getElementById("selectFilesBtn");
const addMoreBtn = document.getElementById("addMoreBtn");
const clearFilesBtn = document.getElementById("clearFilesBtn");
const fileToolbar = document.getElementById("fileToolbar");
const fileCount = document.getElementById("fileCount");
const fileList = document.getElementById("fileList");
const optionsRow = document.getElementById("optionsRow");
const outputNameInput = document.getElementById("outputName");
const mergeBtn = document.getElementById("mergeBtn");
const statusMsg = document.getElementById("statusMsg");

let selectedFiles = [];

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

function addFiles(fileListObj) {
  const incoming = Array.from(fileListObj || []).filter(
    (file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
  );

  if (!incoming.length) {
    setStatus("Please select valid PDF files.");
    return;
  }

  selectedFiles = selectedFiles.concat(incoming);
  clearStatus();
  renderFiles();
}

function renderFiles() {
  const count = selectedFiles.length;
  fileToolbar.hidden = count === 0;
  optionsRow.hidden = count === 0;
  fileCount.textContent = `${count} ${count === 1 ? "file" : "files"} selected`;
  mergeBtn.disabled = count < 2;

  fileList.innerHTML = selectedFiles
    .map(
      (file, index) => `
      <li class="file-item">
        <div class="file-meta">
          <span class="file-name">${index + 1}. ${escapeHtml(file.name)}</span>
          <span class="file-size">${formatSize(file.size)}</span>
        </div>
        <div class="file-actions">
          <button type="button" class="icon-btn" data-move="up" data-index="${index}" ${index === 0 ? "disabled" : ""} title="Move up">&uarr;</button>
          <button type="button" class="icon-btn" data-move="down" data-index="${index}" ${index === count - 1 ? "disabled" : ""} title="Move down">&darr;</button>
          <button type="button" class="icon-btn remove" data-remove="${index}" title="Remove">&times;</button>
        </div>
      </li>`
    )
    .join("");
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

dropzone.addEventListener("click", (e) => {
  if (e.target === selectFilesBtn || e.target.closest("#selectFilesBtn") || e.target === dropzone || e.target.closest(".dropzone")) {
    pdfInput.click();
  }
});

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
  addFiles(e.dataTransfer?.files);
});

pdfInput.addEventListener("change", () => {
  addFiles(pdfInput.files);
  pdfInput.value = "";
});

addMoreBtn.addEventListener("click", () => pdfInput.click());

clearFilesBtn.addEventListener("click", () => {
  selectedFiles = [];
  clearStatus();
  renderFiles();
});

fileList.addEventListener("click", (e) => {
  const moveBtn = e.target.closest("[data-move]");
  if (moveBtn) {
    const idx = Number(moveBtn.dataset.index);
    const dir = moveBtn.dataset.move;
    const target = dir === "up" ? idx - 1 : idx + 1;
    if (target < 0 || target >= selectedFiles.length) return;
    [selectedFiles[idx], selectedFiles[target]] = [selectedFiles[target], selectedFiles[idx]];
    renderFiles();
    return;
  }

  const removeBtn = e.target.closest("[data-remove]");
  if (removeBtn) {
    const idx = Number(removeBtn.dataset.remove);
    selectedFiles.splice(idx, 1);
    renderFiles();
  }
});

mergeBtn.addEventListener("click", async () => {
  if (selectedFiles.length < 2) {
    setStatus("Select at least 2 PDF files to merge.");
    return;
  }

  if (!window.PDFLib) {
    setStatus("PDF library could not load. Check your connection and retry.");
    return;
  }

  mergeBtn.disabled = true;
  mergeBtn.textContent = "Merging...";
  clearStatus();

  try {
    const { PDFDocument } = window.PDFLib;
    const mergedPdf = await PDFDocument.create();

    for (const file of selectedFiles) {
      const bytes = await file.arrayBuffer();
      const sourcePdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = await mergedPdf.copyPages(sourcePdf, sourcePdf.getPageIndices());
      pages.forEach((page) => mergedPdf.addPage(page));
    }

    const mergedBytes = await mergedPdf.save();
    const blob = new Blob([mergedBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);

    const rawName = (outputNameInput.value || "merged-document").trim().replace(/\.pdf$/i, "") || "merged-document";
    const link = document.createElement("a");
    link.href = url;
    link.download = `${rawName}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    setStatus("Merged PDF is ready and downloaded.", true);
  } catch (err) {
    setStatus("Could not merge one of the PDFs. It may be corrupted or restricted.");
  } finally {
    mergeBtn.disabled = selectedFiles.length < 2;
    mergeBtn.textContent = "Merge PDFs";
  }
});