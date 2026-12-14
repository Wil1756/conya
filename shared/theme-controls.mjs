const THEME_KEY = "conya-theme-preference";

function isTheme(value) {
  return value === "light" || value === "dark";
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

export function mountThemeControls() {
  const root = document.documentElement;
  const systemPreference = window.matchMedia("(prefers-color-scheme: dark)");
  let preference = null;
  let storageNotice = "";
  const removers = [];

  function showStorageNotice() {
    for (const slot of document.querySelectorAll(".theme-controls-slot")) {
      let note = slot.querySelector(".theme-storage-note");
      if (!storageNotice) {
        note?.remove();
        continue;
      }
      if (!note) {
        note = makeElement("span", "theme-storage-note");
        note.setAttribute("role", "status");
        slot.querySelector(".theme-controls")?.append(note);
      }
      note.textContent = storageNotice;
    }
  }

  function applyTheme() {
    const theme = preference ?? (systemPreference.matches ? "dark" : "light");
    root.dataset.theme = theme;
    for (const slot of document.querySelectorAll(".theme-controls-slot")) {
      const toggle = slot.querySelector(".theme-toggle");
      if (!toggle) continue;
      const isDark = theme === "dark";
      toggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
      toggle.setAttribute("aria-pressed", String(isDark));
      toggle.replaceChildren();
      const icon = makeElement("span", "", isDark ? "☀" : "◐");
      icon.setAttribute("aria-hidden", "true");
      toggle.append(icon, makeElement("span", "", `${isDark ? "Light" : "Dark"} theme`));
    }
  }

  function storeTheme(theme) {
    preference = theme;
    applyTheme();
    try {
      window.localStorage.setItem(THEME_KEY, theme);
      storageNotice = "";
    } catch {
      storageNotice = "Theme changed for this visit, but the choice could not be saved.";
    }
    showStorageNotice();
  }

  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    preference = isTheme(stored) ? stored : null;
  } catch {
    storageNotice = "Theme choice cannot be saved in this browser.";
  }

  for (const slot of document.querySelectorAll(".theme-controls-slot")) {
    slot.replaceChildren();
    const controls = makeElement("div", "theme-controls");
    const toggle = makeElement("button", "theme-toggle");
    toggle.type = "button";
    toggle.addEventListener("click", () => {
      storeTheme((root.dataset.theme ?? "light") === "dark" ? "light" : "dark");
    });

    const legend = makeElement("details", "color-legend");
    legend.append(makeElement("summary", "", "Color guide"));
    legend.append(makeElement(
      "p",
      "",
      "Yellow marks the main action and keyboard focus. Red means critical, error, or remove. Green marks complete or verified. The theme follows your system until you choose one; that choice is saved for this app in this browser.",
    ));
    controls.append(toggle, legend);
    slot.append(controls);
  }

  showStorageNotice();
  applyTheme();

  function onSystemChange() {
    if (!preference) applyTheme();
  }
  function onStorageChange(event) {
    if (event.key !== THEME_KEY && event.key !== null) return;
    preference = isTheme(event.newValue) ? event.newValue : null;
    applyTheme();
  }
  systemPreference.addEventListener("change", onSystemChange);
  window.addEventListener("storage", onStorageChange);
  removers.push(() => systemPreference.removeEventListener("change", onSystemChange));
  removers.push(() => window.removeEventListener("storage", onStorageChange));

  return () => {
    for (const remove of removers) remove();
  };
}
