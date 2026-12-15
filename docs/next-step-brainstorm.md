# Conya field challenges and the next step

_Working note. Date: 15 December 2026._

## 1. Brainstorm: what blocks Ugandan site teams

Ranked by field impact and fit for a free, local-first tool.

| # | Challenge | What it looks like on site | What Conya has now | Gap |
| --- | --- | --- | --- | --- |
| 1 | Low data budgets and weak coverage | Supervisors avoid uploads and heavy pages; 1 GB cost about 11.5% of monthly GNI per capita in Q1 2025 (UCC) | Local mode sends nothing; pages are small; no account needed; installable offline app shell (see [offline and speed](offline-and-speed.md)) | Photo compression and a per-report data meter |
| 2 | Sharing with the team | A supervisor must send a record to a clerk, resident engineer, or contractor. In Uganda that often means WhatsApp (10M subscribers by Sep 2025, UCC) | PDF print, Markdown export, Project Hub record | A ready-to-send chat message with the key facts and review state |
| 3 | Paper-first records and sign-off | Records are checked, printed, signed, and filed for meetings or payments | Review state, reviewer sign-off, A4 letterhead | Numbered record files, checklist sign-off, audit history |
| 4 | Team handoff and roles | One supervisor drafts; another person reviews and signs. The two may use different phones | Review flow works in one browser session | Shared workspace or simple handoff link without paid accounts |
| 5 | Phone-first capture | Small screens, low-end Android, rough notes, voice-to-text, glare and dust | Mobile layout and photo picker; notes paste | Voice notes, camera-friendly capture, offline install |
| 6 | Compliance and traceability | PPDA 2023 rules and NBRB inspection guidance expect site reports, instructions, and records to be kept | Printable report with ref `DSR-YYYYMMDD`, checklist records | File naming, dates, and record history for public-works files |
| 7 | Trust in AI | Users fear data leaks and invented facts | Local rules mode is default; AI is opt-in, names the model, and free only | Clear, plain wording on every output; keep human review required |
| 8 | Evidence size and storage | Photos are large; browser storage is limited | 8 photos, 5 MB each, 12 MB total; files stay on device | Compressed photo export and clear backup reminders |
| 9 | Language and literacy | Notes may be in Luganda or mixed English; forms can feel official and hard | Simple English, plain labels, sample data | Test local-language prompts and voice-to-text later |
| 10 | Sustainability | Core must stay free; servers and SMS cost money | One static app, free tiers only, local storage | Non-core support or partner funding; never a paid key in the core flow |

## 2. Chosen next step: WhatsApp-friendly sharing

**Why this one:** It is the shortest path from a signed record to how site teams already talk. It costs nothing to run, needs no server or account, works with the existing review flow, and fits the marketing plan. It also gives the product a share loop that can bring new users in.

**Scope for this step:**
- Photo Report: share a short text summary of the daily report, including report ref, project, date, location, weather, preparer, activities, defects with severity and photo names, recommendations, photo references, review state, and reviewer sign-off.
- Civil Checklist: share a short text summary with status counts and the items that still need review or action.
- Two actions: **Share on WhatsApp** (opens `https://wa.me/?text=…` with the message ready) and **Copy message** (for any other chat or app).

## 3. System design and architecture

- **Pure text layer:** `shared/record-sharing.mjs` builds the messages and the `wa.me` URL. It has no DOM, network, storage, React, or side effects. Node tests import it directly.
- **Shared UI:** `app/_components/share-strip.tsx` renders the same Share strip for both routes. It handles the link, copy action, clipboard fallback, status message, and timer cleanup.
- **Route flow:** Each route owns its data and builds the share text with `useMemo`. It passes only a string to the shared strip. No state leaves the page and no new API route is added.
- **One origin and one app:** Links use the current origin for the "Prepared with Conya" footer. There is no hard-coded host and no service binding.
- **Privacy:** Text only. Photos are never embedded or uploaded. The message shows photo filenames as references. Opening WhatsApp shares only the text the user chooses to send, under WhatsApp's own terms. The share strip says "Photos stay on your device."
- **Trust:** The review state and sign-off are always included. Draft messages say `Status: Draft` and "Not signed off." Reviewed messages show the reviewer, role, decision, and date. Returned reports say "Returned for changes".
- **Size limits:** Message length is capped at 1,600 characters; activities at 8, defects at 8, recommendations at 4, checklist open items at 12, and each line at 220 characters. Extra items show `…and N more`. This keeps data use tiny and messages readable on a phone.
- **Format:** WhatsApp markup only: `*bold*` headings and `•` bullets. No Markdown `**` or HTML. Input is cleaned of extra whitespace, truncated safely, and missing fields become "Not provided" or are omitted.
- **No new cost or service:** `wa.me` is a public link that opens the WhatsApp app or WhatsApp Web. Copy uses the browser Clipboard API with a hidden-textarea fallback. No WhatsApp Business API, key, bot, or paid plan is used.

## 4. Data flow

```text
Photo Report state
  report (schema v2) + projectName + appOrigin
        │
        ▼ buildPhotoReportShareText()  [shared, pure]
  text (≤1600 chars)
        │
        ├── buildWhatsAppShareUrl(text) ──► wa.me link in ShareStrip
        └── copyPlainText(text) ─────────► clipboard in ShareStrip

Civil Checklist state
  checklistName + date + site + items + projectName + appOrigin
        │
        ▼ buildChecklistShareText()  [shared, pure]
  text (≤1600 chars)
        │
        └── same ShareStrip actions
```

Project Hub is unchanged. Saving to the Hub still uses the existing `postMessage` record contract.

## 5. Verification plan

- Unit tests for both text builders: full fields, sign-off states (draft, reviewed, returned), empty or missing input, long lists and the 1,600-character cap, checklist status counts, all-verified, no items, and URL encoding. Command: `npm test`.
- Type check: `npm run typecheck`.
- Production build: `npm run build`.
- Browser checks: report share text changes from Draft to Reviewed; sign-off appears; copy gives the same text after line-ending normalisation; WhatsApp opens with the encoded message; checklist counts and open items update when a status changes; layout is clean at desktop and mobile widths.
- Security and privacy: no HTML injection (plain text only), no secrets or new endpoints, no photo bytes in the message.

## 6. Next steps after this

1. ~~Installable offline use (PWA) and a measured low-data report flow.~~ Shipped in `feat/offline-pwa-polish`; see [offline and speed](offline-and-speed.md). Photo compression and an exact per-report data meter remain.
2. Checklist reviewer sign-off so shared checklist text can show a reviewer.
3. Voice notes to text using free browser speech or free AI tiers.
4. Team handoff without paid accounts.
5. Local-language test for labels and sample notes.

## 7. Follow-up stage: offline and speed polish

Added a manifest, app icons, a production-only service worker with an offline fallback page, an offline status banner, an install action in Settings, one shared footer on all routes, and shared theme colours.

Design rules:
- Cache only public app files. Never cache API routes, local storage, IndexedDB evidence, or form values.
- Serve saved pages first and refresh them in the background, so repeat loads are instant and updates arrive on the next visit.
- Register the worker only in production builds, so development stays uncached.
- Keep the worker versioned in `public/sw.js`; bump `VERSION` when worker logic or the offline page changes.

Measured repeat page load on the production build: TTFB 6 ms, FCP 76 ms, 0 KB network transfer. Offline reload: HTTP 200 from the service worker. Full numbers, checks, and limits are in [offline and speed](offline-and-speed.md).
