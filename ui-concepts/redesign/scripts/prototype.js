/* ==========================================================================
   Finance Dashboard Redesign — Lightweight Prototype Interactivity
   Persisted Light/Dark theme, mobile drawer, tabs, pills, checklist toggles.
   ========================================================================== */

(function () {
  const THEME_KEY = "fd-redesign-theme";
  const CURRENCY_KEY = "fd-redesign-currency";
  const root = document.documentElement;

  function applyTheme(theme) {
    root.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (_) {}
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
      btn.setAttribute("aria-label", label);
      btn.setAttribute("title", label);
      btn.dataset.currentTheme = theme;
    });
    document.querySelectorAll("[data-theme-choice]").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.themeChoice === theme);
    });
  }

  let initialTheme = "light";
  try {
    initialTheme = localStorage.getItem(THEME_KEY) || initialTheme;
  } catch (_) {}
  applyTheme(initialTheme);

  document.addEventListener("click", (e) => {
    const themeBtn = e.target.closest("[data-theme-toggle]");
    if (themeBtn) {
      applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
      return;
    }

    const themeChoice = e.target.closest("[data-theme-choice]");
    if (themeChoice) {
      applyTheme(themeChoice.dataset.themeChoice);
      return;
    }

    const menuBtn = e.target.closest("[data-menu-toggle]");
    if (menuBtn) {
      document.body.classList.toggle("nav-open");
      return;
    }

    if (e.target.closest(".sidebar-backdrop")) {
      document.body.classList.remove("nav-open");
      return;
    }

    const currencyBtn = e.target.closest("[data-currency-btn]");
    if (currencyBtn) {
      const group = currencyBtn.closest(".currency-switch");
      if (group) {
        group.querySelectorAll("button").forEach((b) => b.classList.remove("is-active"));
        currencyBtn.classList.add("is-active");
        try {
          localStorage.setItem(CURRENCY_KEY, currencyBtn.dataset.currencyBtn);
        } catch (_) {}
      }
      return;
    }

    const tabBtn = e.target.closest("[data-tab-target]");
    if (tabBtn) {
      const group = tabBtn.dataset.tabGroup;
      const target = tabBtn.dataset.tabTarget;
      document
        .querySelectorAll(`[data-tab-group="${group}"][data-tab-target]`)
        .forEach((b) => b.classList.toggle("is-active", b === tabBtn));
      document
        .querySelectorAll(`[data-tab-group="${group}"][data-tab-panel]`)
        .forEach((p) => p.classList.toggle("is-active", p.dataset.tabPanel === target));
      return;
    }

    const pillBtn = e.target.closest("[data-pill-group] .pill");
    if (pillBtn) {
      const wrap = pillBtn.closest("[data-pill-group]");
      wrap.querySelectorAll(".pill").forEach((p) => p.classList.remove("is-active"));
      pillBtn.classList.add("is-active");
      return;
    }

    const toggleEl = e.target.closest("[data-toggle-target]");
    if (toggleEl) {
      const target = document.getElementById(toggleEl.dataset.toggleTarget);
      if (target) target.hidden = !target.hidden;
    }
  });

  document.addEventListener("change", (e) => {
    const check = e.target.closest("[data-checklist-toggle]");
    if (check) {
      const row = check.closest(".checklist-item");
      if (row) row.classList.toggle("is-done", check.checked);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.body.classList.remove("nav-open");
    }
  });

  try {
    const savedCur = localStorage.getItem(CURRENCY_KEY);
    if (savedCur) {
      document.querySelectorAll("[data-currency-btn]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.currencyBtn === savedCur);
      });
    }
  } catch (_) {}
})();
