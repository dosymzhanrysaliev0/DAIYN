(function () {
  const key = "daiyn-theme";
  const root = document.documentElement;

  function preferredTheme() {
    try {
      const saved = localStorage.getItem(key);
      if (saved === "light" || saved === "dark") return saved;
    } catch {}
    return window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ? "dark" : "light";
  }

  function apply(theme, save = false) {
    const next = theme === "dark" ? "dark" : "light";
    root.dataset.theme = next;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = next === "dark" ? "#0d1823" : "#f5f7f8";
    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
      const dark = next === "dark";
      button.setAttribute("aria-label", dark ? "Жарық режимді қосу" : "Қараңғы режимді қосу");
      button.setAttribute("aria-pressed", String(dark));
      const icon = button.querySelector(".theme-icon");
      const label = button.querySelector(".theme-label");
      if (icon) icon.textContent = dark ? "☀" : "☾";
      if (label) label.textContent = dark ? "Жарық режим" : "Қараңғы режим";
    });
    if (save) {
      try { localStorage.setItem(key, next); } catch {}
    }
  }

  apply(preferredTheme());
  window.DaiynTheme = {
    toggle() { apply(root.dataset.theme === "dark" ? "light" : "dark", true); },
    apply,
  };
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-theme-toggle]")) window.DaiynTheme.toggle();
  });
  document.addEventListener("DOMContentLoaded", () => apply(root.dataset.theme));
})();
