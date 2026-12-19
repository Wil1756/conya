"use client";

import { useEffect, useId, useRef, useState } from "react";

const THEME_KEY = "conya-theme-preference";

type ThemeChoice = "light" | "dark";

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
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function isThemeChoice(value: string | null): value is ThemeChoice {
  return value === "light" || value === "dark";
}

function deviceTheme(): ThemeChoice {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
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
  const [preference, setPreference] = useState<ThemeChoice>("light");
  const [storageNotice, setStorageNotice] = useState("");
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(THEME_KEY);
      setPreference(isThemeChoice(stored) ? stored : deviceTheme());
    } catch {
      setPreference(deviceTheme());
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = preference;
  }, [preference, ready]);

  useEffect(() => {
    function onStorageChange(event: StorageEvent) {
      if (event.key !== THEME_KEY && event.key !== null) return;
      setPreference(isThemeChoice(event.newValue) ? event.newValue : deviceTheme());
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
      window.localStorage.setItem(THEME_KEY, next);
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
        <div className="cb-menu-panel" id={panelId} role="dialog" aria-label="Settings">
          <div className="cb-menu-head">
            <strong>Settings</strong>
          </div>

          <section className="cb-menu-section">
            <span className="cb-menu-label">Appearance</span>
            <div className="cb-segment two" role="group" aria-label="Theme">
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
            {storageNotice && <p className="cb-menu-notice" role="status">{storageNotice}</p>}
          </section>

          {installPrompt && !installed && (
            <section className="cb-menu-section">
              <span className="cb-menu-label">Install Conya</span>
              <p className="cb-menu-hint">Opens faster from your home screen and keeps pages you visited ready offline.</p>
              <div className="cb-menu-actions single">
                <button type="button" className="cb-menu-action" onClick={installApp}>Install app</button>
              </div>
            </section>
          )}

          {backup && (
            <section className="cb-menu-section">
              <span className="cb-menu-label">Project data</span>
              <p className="cb-menu-hint">Download saves every project and evidence file in this browser as one JSON file. Restore replaces them from a backup file. Browser storage can be cleared, so keep a backup.</p>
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
            </section>
          )}
        </div>
      )}
    </div>
  );
}
