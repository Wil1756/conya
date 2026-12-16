# Offline use and speed

_Working note. Date: 15 December 2026._

Conya is now an installable, offline-ready web app. It follows the quality bar of top sites: open fast, stay useful when the signal drops, keep the same clear look on every page, and never hide what happens to site data. This stage adds the offline app shell, repeat-load speed, one shared footer, and install support. The app is still one Next.js app with one origin, no backend, no accounts, and no paid service.

## 1. What changed

- **Installable app:** `public/manifest.webmanifest` gives the app name, colours, icons, start URL, and three shortcuts (Photo Report, Civil Checklist, RFI & Variation). Icons are in `public/icons/` at 192 px, 512 px, and a maskable 512 px icon, plus a 180 px Apple touch icon.
- **Service worker:** `public/sw.js` stores the public app shell on the device. It registers only in a production build. It does not run in `npm run dev`.
- **Offline page:** `public/offline.html` is a branded fallback for a page that was never stored.
- **Offline status:** `app/_components/pwa-client.tsx` shows a small banner when the device loses its connection. Local mode keeps working.
- **Install button:** the Settings menu shows **Install Conya** when the browser offers install. It is hidden when the browser does not offer it.
- **One shared footer:** `app/_components/site-footer.tsx` replaces the different old footers on all four routes. It uses the same logo, links, trust points, and colours in light and dark mode. It is hidden when printing.
- **Theme colour and icons:** all four layouts use the same manifest, icon links, Apple web app title, and light/dark browser theme colours through `app/_lib/pwa.ts`.
- **Headers:** `next.config.ts` sends `no-cache, no-store, must-revalidate` for `/sw.js`, `application/manifest+json` for the manifest, and revalidation for `/offline.html`.

## 2. Caching rules

| Request | Rule | Reason |
| --- | --- | --- |
| Page loads (HTML) | Serve the saved page first, then refresh it from the network for the next visit. If no saved page exists, try the network, then `/offline.html`. | Repeat opens are fast and offline pages load. Updates arrive on the next visit. |
| `/_next/static/*`, icons, logos, manifest | Cache first. Add new hashed files when first seen. | Hashed files never change; repeat visits use no data for them. |
| Client navigation payloads (`_rsc`) | Network first, saved copy as fallback. | Fresh data when online, still navigable offline. |
| API routes (`/photo-report/api/*`, `/rfi-drafter/api/*`) | Never cached. | AI requests need network and must not be replayed from cache. |
| Non-GET requests and other origins | Not handled by the worker. | No side effects or third-party data are cached. |

**What is stored:** only public app files: pages, scripts, styles, icons, the manifest, and the offline page. After install, Cache Storage held about 2.5 MB of decoded app files.

**What is not stored by the worker:** project records, local storage, IndexedDB evidence, form values, or API responses. Local-mode records stay in the browser as before. The service worker adds no upload and no account.

**Update rule:** bump `VERSION` in `public/sw.js` when the worker logic or the offline page changes. Old caches are then removed when the new worker activates.

## 3. Install and use

- Desktop Chrome, Edge, and Android Chrome show an install icon in the address bar and can use **Settings → Install Conya** when the browser offers it.
- iPhone and iPad use **Share → Add to Home Screen**.
- Open a page while online first. The worker then saves that page and the app files for offline use.
- Installed or offline, the app runs in its own window and keeps the local-first workflow. AI routes still need a connection.

## 4. Speed check

Measured on the production build (`npm run build && npm run start`) through the shared cloud preview proxy, on the same network path before and after this stage. These are single-run direction checks, not a lab audit. TTFB is time to first byte, FCP is first contentful paint.

| Page and case | Before this stage | After this stage |
| --- | --- | --- |
| Hub, cold load (cache disabled) | TTFB 590 ms, FCP 1,452 ms, 142 KB transferred | First visit still needs the network. Hub First Load JS is 135 kB (was 134 kB). |
| Hub, repeat load | TTFB 419 ms, FCP 492 ms (browser HTTP cache) | TTFB 6 ms, DOMContentLoaded 29 ms, FCP 76 ms, 0 KB network transfer (page refreshed in the background) |
| Hub, reload with network blocked | Not available | HTTP 200 from the service worker, FCP 68 ms |
| Photo Report, cold load | FCP 944 ms, 125 KB transferred | First visit still needs the network. First Load JS is 120 kB (was 117 kB). |

Tool routes gained about 1–4 kB of First Load JS for the shared footer, offline status, and install wiring. In exchange, repeat page opens and static files come from the device, and the four workflow pages open offline.

## 5. Checks done

- `npm run typecheck` passed. `npm test` passed: 27 tests, 0 failed. `npm run build` passed.
- `/sw.js` returned `Cache-Control: no-cache, no-store, must-revalidate` and `Service-Worker-Allowed: /`.
- `/manifest.webmanifest` returned `Content-Type: application/manifest+json`. Icons and `/offline.html` returned 200.
- The worker installed, activated, and controlled the page. Caches held 26 static files and 4 pages (plus the offline page after it was opened).
- With the network blocked, `/` and `/checklist` reloaded from the worker with status 200. Clicking **Photo Report** in the footer switched to the photo report while still offline.
- The offline banner appeared on the offline event and cleared on the online event. The preview browser did not change `navigator.onLine` when its offline switch was set, so the banner was checked with the browser's `offline` and `online` events.
- Footer check: one shared footer on Hub, Photo Report, Civil Checklist, and RFI Drafter; no old footers left. Footer aligns with the header on tool pages, fits at 390 px with no page overflow, and reads cleanly in light and dark mode.
- Install check: a simulated browser install event made **Install Conya** appear in Settings, and clicking it called the browser prompt. A real browser install prompt was not available in the test browser.
- WhatsApp sharing, review, sign-off, and the Project Hub record flow were not changed by this stage.

## 6. Limits and next steps

- The first visit still needs a connection. On a very slow link, the background cache fill takes time; the app stays usable while it runs.
- The service worker needs HTTPS (or localhost) and a production build. It is off in development on purpose.
- A new deployment is picked up in the background on a visit and shown on the next open of that page.
- Clearing site data removes the saved app shell, as it removes local project data.
- Next: compress photos before saving or exporting to cut data use further, add checklist sign-off so shared checklist text shows a reviewer, and test on a low-end Android phone.
