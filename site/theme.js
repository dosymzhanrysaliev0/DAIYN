(function () {
  const key = "daiyn-theme";
  const root = document.documentElement;
  const systemPreference = window.matchMedia?.("(prefers-color-scheme: dark)");
  const themes = ["system", "light", "dark"];

  function preferredTheme() {
    try {
      const saved = localStorage.getItem(key);
      if (themes.includes(saved)) return saved;
    } catch {}
    return "system";
  }

  function apply(theme, save = false) {
    const preference = themes.includes(theme) ? theme : "system";
    const next = preference === "system" ? (systemPreference?.matches ? "dark" : "light") : preference;
    root.dataset.theme = next;
    root.dataset.themePreference = preference;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = next === "dark" ? "#101114" : "#f5f6f8";
    document.querySelectorAll("[data-theme-select]").forEach((select) => {
      select.value = preference;
    });
    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
      const currentIndex = themes.indexOf(preference);
      const nextPreference = themes[(currentIndex + 1) % themes.length];
      button.setAttribute("aria-label", `Тақырыпты өзгерту. Қазір: ${preference}; келесі: ${nextPreference}`);
      const icon = button.querySelector(".theme-icon");
      const label = button.querySelector(".theme-label");
      if (icon) icon.textContent = preference === "dark" ? "☾" : preference === "light" ? "☀" : "◐";
      if (label) label.textContent = preference === "system" ? "Жүйелік" : preference === "dark" ? "Қараңғы" : "Жарық";
    });
    if (save) {
      try { localStorage.setItem(key, preference); } catch {}
    }
  }

  apply(preferredTheme());
  window.DaiynTheme = {
    toggle() {
      const currentIndex = themes.indexOf(root.dataset.themePreference || "system");
      apply(themes[(currentIndex + 1) % themes.length], true);
    },
    apply,
  };
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-theme-toggle]")) window.DaiynTheme.toggle();
  });
  document.addEventListener("change", (event) => {
    if (event.target.matches("[data-theme-select]")) apply(event.target.value, true);
  });
  systemPreference?.addEventListener?.("change", () => {
    if (root.dataset.themePreference === "system") apply("system");
  });
  document.addEventListener("DOMContentLoaded", () => apply(root.dataset.themePreference));
})();
