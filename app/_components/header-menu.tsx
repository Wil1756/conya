"use client";

import { useEffect, useId, useRef, useState } from "react";

const THEME_KEY = "conya-theme-preference";

type ThemeChoice = "system" | "light" | "dark";

type HeaderMenuProps = {
  backup?: {
    disabled?: boolean;
    onExport: () => void;
    onRestore: () => void;
  };
};

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const themeChoices: Array<{ value: ThemeChoice; label: string }> = [
  { value: "system", label: "Auto" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function isThemeChoice(value: string | null): value is ThemeChoice {
  return value === "light" || value === "dark";
}

function SettingsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h9" />
      <path d="M18 7h2" />
      <path d="M4 17h2" />
      <path d="M11 17h9" />
      <circle cx="15.5" cy="7" r="2.5" />
      <circle cx="8.5" cy="17" r="2.5" />
    </svg>
  );
}

export default function HeaderMenu({ backup }: HeaderMenuProps) {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [preference, setPreference] = useState<ThemeChoice>("system");
  const [storageNotice, setStorageNotice] = useState("");
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(THEME_KEY);
      setPreference(isThemeChoice(stored) ? stored : "system");
    } catch {
      setStorageNotice("Theme choice cannot be saved in this browser.");
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const systemPreference = window.matchMedia("(prefers-color-scheme: dark)");
    function applyTheme() {
      const theme = preference === "system" ? (systemPreference.matches ? "dark" : "light") : preference;
      document.documentElement.dataset.theme = theme;
    }
    applyTheme();
    systemPreference.addEventListener("change", applyTheme);
    return () => systemPreference.removeEventListener("change", applyTheme);
  }, [preference, ready]);

  useEffect(() => {
    function onStorageChange(event: StorageEvent) {
      if (event.key !== THEME_KEY && event.key !== null) return;
      setPreference(isThemeChoice(event.newValue) ? event.newValue : "system");
    }
    window.addEventListener("storage", onStorageChange);
    return () => window.removeEventListener("storage", onStorageChange);
  }, []);

  useEffect(() => {
    function onBeforeInstall(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    }
    function onInstalled() {
      setInstalled(true);
      setInstallPrompt(null);
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function chooseTheme(next: ThemeChoice) {
    setPreference(next);
    try {
      if (next === "system") window.localStorage.removeItem(THEME_KEY);
      else window.localStorage.setItem(THEME_KEY, next);
      setStorageNotice("");
    } catch {
      setStorageNotice("Theme changed for this visit, but the choice could not be saved.");
    }
  }

  async function installApp() {
    if (!installPrompt) return;
    const promptEvent = installPrompt;
    setInstallPrompt(null);
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
    } catch {
      // The browser declined the prompt or already handled it.
    }
  }

  return (
    <div className="cb-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        className="cb-menu-button"
        type="button"
        aria-label="Settings"
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        onClick={() => setOpen((current) => !current)}
      >
        <SettingsIcon />
        <span>Settings</span>
      </button>
      {open && (
        <div className="cb-menu-panel" id={panelId} role="dialog" aria-label="Workspace settings">
          <div className="cb-menu-head">
            <strong>Workspace settings</strong>
            <span>Saved in this browser</span>
          </div>

          <section className="cb-menu-section">
            <span className="cb-menu-label">Appearance</span>
            <div className="cb-segment" role="group" aria-label="Theme">
              {themeChoices.map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  className={preference === choice.value ? "is-active" : ""}
                  aria-pressed={preference === choice.value}
                  onClick={() => chooseTheme(choice.value)}
                >
                  {choice.label}
                </button>
              ))}
            </div>
            <p className="cb-menu-hint">Auto follows your device setting. Your choice is saved for Conya in this browser.</p>
            {storageNotice && <p className="cb-menu-notice" role="status">{storageNotice}</p>}
          </section>

          <section className="cb-menu-section">
            <span className="cb-menu-label">Color guide</span>
            <ul className="cb-legend">
              <li><span className="cb-swatch cb-swatch-accent" aria-hidden="true" /><strong>Yellow</strong><em>Main action and focus</em></li>
              <li><span className="cb-swatch cb-swatch-danger" aria-hidden="true" /><strong>Red</strong><em>Critical, error and remove</em></li>
              <li><span className="cb-swatch cb-swatch-ink" aria-hidden="true" /><strong>Black</strong><em>Complete and verified</em></li>
              <li><span className="cb-swatch cb-swatch-paper" aria-hidden="true" /><strong>White and grey</strong><em>Paper, panels and lines</em></li>
            </ul>
          </section>

          {installPrompt && !installed && (
            <section className="cb-menu-section">
              <span className="cb-menu-label">App</span>
              <div className="cb-menu-actions single">
                <button type="button" className="cb-menu-action" onClick={installApp}>Install Conya</button>
              </div>
              <p className="cb-menu-hint">Opens faster from your home screen and keeps pages you visited ready offline.</p>
            </section>
          )}

          {backup && (
            <section className="cb-menu-section">
              <span className="cb-menu-label">Project data</span>
              <div className="cb-menu-actions">
                <button
                  type="button"
                  className="cb-menu-action"
                  disabled={backup.disabled}
                  onClick={() => {
                    backup.onExport();
                    setOpen(false);
                  }}
                >
                  Download backup
                </button>
                <button
                  type="button"
                  className="cb-menu-action"
                  disabled={backup.disabled}
                  onClick={() => {
                    backup.onRestore();
                    setOpen(false);
                  }}
                >
                  Restore backup
                </button>
              </div>
              <p className="cb-menu-hint">Download saves every project and evidence file in this browser as one JSON file. Restore replaces them from a backup file.</p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
