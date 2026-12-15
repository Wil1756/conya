# Shared code

Framework-neutral helpers genuinely shared by the Conya routes:

- `project-hub-store.mjs` — versioned project store, estimate, cost, and materials logic with tests.
- `project-hub-evidence.mjs` — evidence file validation, limits, and IndexedDB helpers with tests.
- `theme-tokens.css` — the Uganda Cranes palette (black, yellow, red, white) and dark theme.
- `app-shell.css` — shared header, settings menu, and footer styles.
- `service-urls.mjs` — route paths for the one app.

Browser storage and app UI stay in the route that owns them. See [`AGENTS.md`](../AGENTS.md) for the project rules.
