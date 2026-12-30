const preloader = document.getElementById("preloader");
const header = document.querySelector(".site-header");
const hamburgerBtn = document.getElementById("hamburgerBtn");
const navLinks = document.getElementById("navLinks");
const navBackdrop = document.getElementById("navBackdrop");
const yearEl = document.getElementById("year");

const authModal = document.getElementById("authModal");
const authBackdrop = document.getElementById("authBackdrop");
const authClose = document.getElementById("authClose");
const authTabs = document.querySelectorAll(".auth-tab");
const authTitle = document.getElementById("authTitle");
const authSub = document.getElementById("authSub");

const loginForm = document.getElementById("loginForm");
const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const loginMessage = document.getElementById("loginMessage");

const signupForm = document.getElementById("signupForm");
const signupName = document.getElementById("signupName");
const signupEmail = document.getElementById("signupEmail");
const signupPassword = document.getElementById("signupPassword");
const signupConfirmPassword = document.getElementById("signupConfirmPassword");
const signupMessage = document.getElementById("signupMessage");

if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

window.addEventListener("load", () => {
  if (preloader) preloader.classList.add("hide");
});

window.addEventListener("scroll", () => {
  if (header) header.classList.toggle("scrolled", window.scrollY > 10);
});

function setMobileMenu(open) {
  if (!navLinks || !hamburgerBtn) return;
  navLinks.hidden = false;
  navLinks.classList.toggle("open", open);
  hamburgerBtn.classList.toggle("active", open);
  hamburgerBtn.setAttribute("aria-expanded", String(open));
  document.body.style.overflow = open ? "hidden" : "";

  if (navBackdrop) {
    if (open) {
      navBackdrop.hidden = false;
      requestAnimationFrame(() => navBackdrop.classList.add("show"));
    } else {
      navBackdrop.classList.remove("show");
      setTimeout(() => {
        if (!navBackdrop.classList.contains("show")) {
          navBackdrop.hidden = true;
        }
      }, 240);
    }
  }
}

if (hamburgerBtn && navLinks) {
  hamburgerBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const isOpen = !navLinks.classList.contains("open");
    setMobileMenu(isOpen);
  });

  navLinks.addEventListener("click", (e) => {
    e.stopPropagation();
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setMobileMenu(false));
  });

  if (navBackdrop) {
    navBackdrop.addEventListener("click", () => setMobileMenu(false));
  }

  document.addEventListener("click", (e) => {
    if (!navLinks.classList.contains("open")) return;
    if (!navLinks.contains(e.target) && !hamburgerBtn.contains(e.target)) {
      setMobileMenu(false);
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 768 && navLinks.classList.contains("open")) {
      setMobileMenu(false);
    }
  });
}

function setAuthMode(mode) {
  const isSignup = mode === "signup";
  authTabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.authMode === mode));

  if (loginForm) loginForm.hidden = isSignup;
  if (signupForm) signupForm.hidden = !isSignup;

  if (authTitle) {
    authTitle.textContent = isSignup ? "Create an Account" : "Login to Vijay PDF";
  }
  if (authSub) {
    authSub.textContent = isSignup
      ? "Fill in your details to register your account."
      : "Enter your email address and password to continue.";
  }

  [loginMessage, signupMessage].forEach((msg) => {
    if (msg) {
      msg.hidden = true;
      msg.textContent = "";
      msg.classList.remove("success");
    }
  });
}

function openAuthModal(mode = "login") {
  if (!authModal) return;
  setMobileMenu(false);
  setAuthMode(mode);
  authModal.hidden = false;
  authModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => authModal.classList.add("open"));
}

function closeAuthModal() {
  if (!authModal) return;
  authModal.classList.remove("open");
  authModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  setTimeout(() => {
    if (!authModal.classList.contains("open")) {
      authModal.hidden = true;
    }
  }, 240);
}

document.querySelectorAll("[data-auth-open]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    openAuthModal(btn.dataset.authOpen || "login");
  });
});

authTabs.forEach((tab) => {
  tab.addEventListener("click", () => setAuthMode(tab.dataset.authMode || "login"));
});

if (authClose) authClose.addEventListener("click", closeAuthModal);
if (authBackdrop) authBackdrop.addEventListener("click", closeAuthModal);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (authModal && !authModal.hidden) closeAuthModal();
    if (navLinks && navLinks.classList.contains("open")) setMobileMenu(false);
  }
});

if (loginForm) {
  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const emailVal = loginEmail?.value.trim() || "";
    const passVal = loginPassword?.value || "";

    if (!loginMessage) return;
    loginMessage.hidden = false;
    loginMessage.classList.remove("success");

    if (!emailVal || !passVal) {
      loginMessage.textContent = "Please enter both email address and password.";
      return;
    }

    loginMessage.classList.add("success");
    loginMessage.textContent = "Login details validated. Connect backend auth when ready.";
  });
}

if (signupForm) {
  signupForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const nameVal = signupName?.value.trim() || "";
    const emailVal = signupEmail?.value.trim() || "";
    const passVal = signupPassword?.value || "";
    const confirmVal = signupConfirmPassword?.value || "";

    if (!signupMessage) return;
    signupMessage.hidden = false;
    signupMessage.classList.remove("success");

    if (!nameVal || !emailVal || !passVal || !confirmVal) {
      signupMessage.textContent = "Please fill in all sign up fields.";
      return;
    }
    if (passVal.length < 6) {
      signupMessage.textContent = "Password must be at least 6 characters.";
      return;
    }
    if (passVal !== confirmVal) {
      signupMessage.textContent = "Create Password and Confirm Password do not match.";
      return;
    }

    signupMessage.classList.add("success");
    signupMessage.textContent = "Sign up details validated. Connect backend auth when ready.";
  });
}