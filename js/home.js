const tabButtons = document.querySelectorAll(".tab-btn");
const toolCards = document.querySelectorAll(".tool-card");
const recentSection = document.getElementById("recentSection");
const recentGrid = document.getElementById("recentGrid");
const clearRecentBtn = document.getElementById("clearRecentBtn");

const RECENT_KEY = "vijay_recent_tools";

function getRecentTools() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRecentTool(title, href) {
  const current = getRecentTools().filter((item) => item.href !== href);
  current.unshift({ title, href });
  localStorage.setItem(RECENT_KEY, JSON.stringify(current.slice(0, 4)));
}

function renderRecentTools() {
  if (!recentSection || !recentGrid) return;
  const items = getRecentTools();

  if (!items.length) {
    recentSection.hidden = true;
    recentGrid.innerHTML = "";
    return;
  }

  recentGrid.innerHTML = items
    .map(
      (item) =>
        `<a href="${item.href}" class="recent-item">${item.title}<span>Open</span></a>`
    )
    .join("");
  recentSection.hidden = false;
}

toolCards.forEach((card) => {
  card.addEventListener("click", () => {
    const title = card.dataset.toolTitle || card.querySelector("h3")?.textContent?.trim() || "Tool";
    const href = card.getAttribute("href") || "#";
    saveRecentTool(title, href);
  });
});

if (clearRecentBtn) {
  clearRecentBtn.addEventListener("click", () => {
    localStorage.removeItem(RECENT_KEY);
    renderRecentTools();
  });
}

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const category = btn.dataset.category || "all";

    tabButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    toolCards.forEach((card) => {
      const matches = category === "all" || card.dataset.category === category;
      card.style.display = matches ? "flex" : "none";
    });
  });
});

renderRecentTools();