const dropzone = document.getElementById("dropzone");
const imgInput = document.getElementById("imgInput");
const selectFilesBtn = document.getElementById("selectFilesBtn");
const addMoreBtn = document.getElementById("addMoreBtn");
const clearFilesBtn = document.getElementById("clearFilesBtn");
const fileToolbar = document.getElementById("fileToolbar");
const fileCount = document.getElementById("fileCount");
const fileList = document.getElementById("fileList");
const optionsRow = document.getElementById("optionsRow");
const pageSizeSelect = document.getElementById("pageSize");
const outputNameInput = document.getElementById("outputName");
const convertBtn = document.getElementById("convertBtn");
const statusMsg = document.getElementById("statusMsg");

let selectedImages = [];

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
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

function isSupportedImage(file) {
  const name = file.name.toLowerCase();
  return (
    ["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".png") ||
    name.endsWith(".webp")
  );
}

function addImages(fileListObj) {
  const incoming = Array.from(fileListObj || []).filter(isSupportedImage);
  if (!incoming.length) {
    setStatus("Please select JPG, PNG, or WebP images.");
    return;
  }
  selectedImages = selectedImages.concat(incoming);
  clearStatus();
  renderImages();
}

function renderImages() {
  const count = selectedImages.length;
  fileToolbar.hidden = count === 0;
  optionsRow.hidden = count === 0;
  fileCount.textContent = `${count} ${count === 1 ? "image" : "images"} selected`;
  convertBtn.disabled = count === 0;

  fileList.innerHTML = selectedImages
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

function fileToPngBytes(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
        if (!blob) return reject(new Error("Canvas export failed"));
        const buf = await blob.arrayBuffer();
        resolve({ bytes: new Uint8Array(buf), width: canvas.width, height: canvas.height, isPng: true });
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image load failed"));
    };
    img.src = url;
  });
}

dropzone.addEventListener("click", () => imgInput.click());
dropzone.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    imgInput.click();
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

dropzone.addEventListener("drop", (e) => addImages(e.dataTransfer?.files));
imgInput.addEventListener("change", () => {
  addImages(imgInput.files);
  imgInput.value = "";
});

if (selectFilesBtn) selectFilesBtn.addEventListener("click", (e) => { e.stopPropagation(); imgInput.click(); });
if (addMoreBtn) addMoreBtn.addEventListener("click", () => imgInput.click());
if (clearFilesBtn) {
  clearFilesBtn.addEventListener("click", () => {
    selectedImages = [];
    clearStatus();
    renderImages();
  });
}

fileList.addEventListener("click", (e) => {
  const moveBtn = e.target.closest("[data-move]");
  if (moveBtn) {
    const idx = Number(moveBtn.dataset.index);
    const target = moveBtn.dataset.move === "up" ? idx - 1 : idx + 1;
    if (target < 0 || target >= selectedImages.length) return;
    [selectedImages[idx], selectedImages[target]] = [selectedImages[target], selectedImages[idx]];
    renderImages();
    return;
  }

  const removeBtn = e.target.closest("[data-remove]");
  if (removeBtn) {
    selectedImages.splice(Number(removeBtn.dataset.remove), 1);
    renderImages();
  }
});

convertBtn.addEventListener("click", async () => {
  if (!selectedImages.length) {
    setStatus("Select at least one image.");
    return;
  }

  if (!window.PDFLib) {
    setStatus("PDF library could not load. Check your connection and retry.");
    return;
  }

  convertBtn.disabled = true;
  convertBtn.textContent = "Creating PDF...";
  clearStatus();

  try {
    const { PDFDocument } = window.PDFLib;
    const pdfDoc = await PDFDocument.create();
    const pageSize = pageSizeSelect.value || "auto";

    for (const file of selectedImages) {
      const rawBytes = new Uint8Array(await file.arrayBuffer());
      let embedded;
      let imgW;
      let imgH;

      if (file.type === "image/jpeg" || file.name.toLowerCase().endsWith(".jpg") || file.name.toLowerCase().endsWith(".jpeg")) {
        embedded = await pdfDoc.embedJpg(rawBytes);
        imgW = embedded.width;
        imgH = embedded.height;
      } else if (file.type === "image/png" || file.name.toLowerCase().endsWith(".png")) {
        embedded = await pdfDoc.embedPng(rawBytes);
        imgW = embedded.width;
        imgH = embedded.height;
      } else {
        const converted = await fileToPngBytes(file);
        embedded = await pdfDoc.embedPng(converted.bytes);
        imgW = converted.width;
        imgH = converted.height;
      }

      if (pageSize === "auto") {
        const page = pdfDoc.addPage([imgW, imgH]);
        page.drawImage(embedded, { x: 0, y: 0, width: imgW, height: imgH });
      } else {
        const dims = pageSize === "letter" ? [612, 792] : [595.28, 841.89];
        const [pw, ph] = dims;
        const margin = 24;
        const scale = Math.min((pw - margin * 2) / imgW, (ph - margin * 2) / imgH);
        const drawW = imgW * scale;
        const drawH = imgH * scale;
        const x = (pw - drawW) / 2;
        const y = (ph - drawH) / 2;
        const page = pdfDoc.addPage([pw, ph]);
        page.drawImage(embedded, { x, y, width: drawW, height: drawH });
      }
    }

    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const rawName = (outputNameInput.value || "images-to-pdf").trim().replace(/\.pdf$/i, "") || "images-to-pdf";
    const link = document.createElement("a");
    link.href = url;
    link.download = `${rawName}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    setStatus("PDF created and downloaded.", true);
  } catch {
    setStatus("Could not convert one of the images. Try another file.");
  } finally {
    convertBtn.disabled = selectedImages.length === 0;
    convertBtn.textContent = "Create PDF";
  }
});