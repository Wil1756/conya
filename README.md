# Conya

**Live app:** [https://conya.vercel.app/](https://conya.vercel.app/)

Conya is one small, human-reviewed web app for civil and construction site teams. It follows one site-supervisor workflow: record what happened, check the work, draft the document, and keep the reviewed record in one project. It is a free web app, built to production standards.

## Vision and inspiration

Conya takes its idea from [Handoff](https://www.handoff.ai/): one AI assistant that turns site evidence into the paperwork a supervisor has to produce. Handoff does this for home builders, with estimates, change orders, daily logs and invoices. Conya does the same narrow job for civil site work, free and open, with no CRM or billing.

The workflow follows the order of a site day:

1. **Photo Report** is the daily log: photos plus rough notes become a clean record and defect list.
2. **Civil Checklist** is the walkthrough: evidence is checked against a defined list.
3. **RFI and Variation Drafter** is the document step: a PDF becomes a formal question or response.
4. **Project Hub** is the project workspace: it opens each tool, receives the reviewed record, and keeps the timeline, evidence, estimates, costs, and materials requests.

The rule that comes from Handoff: the output must look like a document a person can sign. A raw chat answer is not enough.

Start with [Phase 0: setup and free stack](docs/phase-0-setup.md). Read [Product direction](docs/product-direction.md) for the Handoff-style product rules and the next phase ideas. Read the [marketing, problem-fit, and valuation brief](docs/marketing-strategy.md) for the Uganda market evidence, value range, growth plan, and logo rules. Read the [field challenges and next-step note](docs/next-step-brainstorm.md) for the ranked field problems and the WhatsApp sharing design. Read the [social media and community plan](docs/social-media.md) for the channel strategy. Read the [offline and speed notes](docs/offline-and-speed.md) for the installable app, caching rules, and measured load times. See also the [Phase 0 audit](docs/audit-phase-0.md), the [Uganda and East Africa competitive scan](docs/competitive-scan.md), the [payments plan](docs/payments-plan.md), and the [GitHub achievements plan](docs/github-achievements.md).

Conya is installable and offline-ready. After the first online visit in a production build, the app shell and workflow pages are stored on the device. Repeat opens use local files, and the four tools open without a signal. Local-mode records stay in the browser. AI routes still need a connection.

## Project structure

One Next.js app serves all four routes. There are no separate services and no service bindings.

```text
/app
  /(hub)                  Project Hub at /
  /(photo-report)         Photo Report at /photo-report
  /(rfi-drafter)          RFI and Variation Drafter at /rfi-drafter
  /(checklist)            Civil Checklist at /checklist
/docs                     guides, case studies, and deployment notes
/shared                   framework-neutral helpers and their tests
/scripts                  weekly-summary.mjs (local Markdown merge)
```

The four route groups each have their own root layout and stylesheet, so the tools share one codebase without mixing styles. All tools share one origin. The Hub opens a tool with `window.open` and receives the reviewed record by `postMessage`.

## A practical site-supervisor routine

| When | Tool | Use it for | Keep / hand off |
| --- | --- | --- | --- |
| All day | [Project Hub](docs/project-hub.md) | Keep project records, follow-ups, selected evidence, estimates, costs, and materials requests in one browser-local workspace. | Export a backup to an approved local location; the Hub does not sync or upload. |
| During the shift or at end of day | [Photo Report](docs/photo-report.md) | Add rough notes and photo filenames; review the structured daily report and defect list. | Save the reviewed record to the Hub, then attach any selected source photos there if useful. |
| Before or after a defined inspection | [Civil Checklist](docs/checklist.md) | Choose a concrete, excavation, health and safety, or QA checklist; record item notes and local photo evidence; set statuses yourself. | Export the checklist summary; follow up on items still needing review/action. |
| When a site issue needs a formal question or response | [RFI and Variation Drafter](docs/rfi-drafter.md) | Load a selectable-text PDF or text instruction, check source excerpts/pages, and prepare an editable RFI or variation-response draft. | Export the draft and have an authorised person verify facts, references, contract terms, and approval before issue. |
| At the end of the week | [Weekly report routine](docs/weekly-report.md) | Put manually exported Markdown reports/checklists in a local folder and combine them into a dated weekly summary. | Review the generated summary and open actions; it does not collect browser state or decide whether actions are closed. |

### Start the app

From the repository root:

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the Hub, or:

- [http://localhost:3000/photo-report](http://localhost:3000/photo-report)
- [http://localhost:3000/checklist](http://localhost:3000/checklist)
- [http://localhost:3000/rfi-drafter](http://localhost:3000/rfi-drafter)

There is one port and one process. No account, API key, database, or external service is required for local mode.

Offline install and the service worker run only in a production build (`npm run build` then `npm run start`). They need HTTPS on a hosted site or `localhost` on your device. Use the browser install icon, or **Settings → Install Conya** when the browser offers it. On iPhone and iPad, use **Share → Add to Home Screen**.

## Privacy and free-stack summary

| Tool / mode | Processing and storage | Cost and privacy boundary |
| --- | --- | --- |
| Photo Report, local mode | Browser-only rules; no image interpretation, upload, or persistence. | No key or external AI service needed. Keep site facts and images local. |
| Photo Report, optional AI mode | Sends selected notes/images from a server route to the provider you set, after explicit opt-in. | $0 on a free tier, but not private: free-tier content may be used to improve the provider's products. Use fake data only, or use local Ollama for real records. |
| RFI / Variation Drafter, local mode | PDF/text extraction and deterministic templates run in the browser; no upload or persistence. | No API key, model, or external service. Verify every excerpt and draft before use. |
| RFI / Variation Drafter, optional AI mode | Sends only the selected pages (max 5, 24,000 characters) and your notes from a server route to the provider you set, after explicit consent. | $0 on a free tier, but not private: free-tier content may be used to improve the provider's products. Use fake documents in the hosted demo, or local Ollama for real records. |
| Civil Checklist | Notes, statuses, and local image previews stay in browser memory until the page closes or refreshes. | No API key or external service. Exported Markdown contains photo filenames, not image data. |
| Weekly summary script | Reads exported `.md` files from a local folder; writes a new Markdown report. No network, AI, telemetry, database, or file upload. | Zero third-party service/dependency; existing outputs are not overwritten. Source exports and generated reports may contain confidential information, so keep them on an approved device and out of Git. |

**Strict $0 operating mode:** use the tools' local/browser workflows and the local weekly script. Do not configure an AI provider, send API requests, add paid services, or enter a payment method for this routine. Free hosting plans and model access are subject to changing eligibility, quotas, account terms, and overage rules; no provider is guaranteed to remain free. See the [free-stack and deployment notes](docs/free-stack.md).

## Free AI mode

The app runs with local rules and needs no key. An optional AI mode adds one model call per report or draft. Three free choices, checked 14 December 2026:

| Option | Free limit | Images |
| --- | --- | --- |
| Google Gemini API, free tier | Per-project limits in AI Studio; about 5 requests/min and 20/day on Flash, about 500/day on Flash-Lite | Yes |
| OpenRouter `:free` models | 20 requests/min, 50/day (1,000/day after a one-time $10 credit purchase) | Some models |
| Ollama, local | No quota; limited by your hardware | Yes, with a vision model |

Free tiers may use your prompts to improve the provider's products. Use fake data in demos. Use Ollama for real records. See [the free stack rules](docs/phase-0-setup.md#4-free-ai-endpoints).

## Deploying the app

The app is deployed as **one Vercel project from the repository root** at [https://conya.vercel.app/](https://conya.vercel.app/). Vercel detects Next.js, so there are no split services, `vercel.json` entries, or Root Directory overrides. The current Hobby plan is advertised as $0 but has usage limits and terms; verify that your intended use qualifies and remains within the limits.

GitHub Pages serves static files only; this app is not configured as a static export, and the Photo Report and RFI drafter contain server API routes. The Vercel deployment is the supported hosted path. See the deployment steps, caveats, and official links in [docs/free-stack.md](docs/free-stack.md).

**Freebuff is the preferred coding environment, not a verified Conya hosting provider.** Its official public page describes a CLI and cloud development sessions, not a production site-hosting workflow. If you use it, run the coding agent on a copy of this repository, review its changes, and deploy with the documented Vercel path. Do not give an agent real site records, private documents, or secrets.

## Project phases and case studies

- [Phase 1 case study: Photo Report](docs/case-studies/phase-1-photo-report.md)
- [Phase 2 case study: RFI and Variation Drafts](docs/case-studies/phase-2-rfi-drafts.md)
- [Phase 3 case study: Civil Checklist](docs/case-studies/phase-3-checklist.md)

## Phase 7 Project evidence library

The [Project Hub](docs/project-hub.md) is a browser-local civil project workspace with project metadata, saved records, a chronological timeline, milestones, follow-up actions, and a project evidence library. Keep selected site photos and source PDFs or UTF-8 text files in the browser, link them to a saved report/RFI/variation/checklist or follow-up, and retrieve them later. Files are added to the Hub only when a user explicitly selects them.

### Phase 8 estimate drafts

The Hub can also create a project-linked estimate draft from contractor-entered quantities, units, and rates. It calculates line amounts with decimal-safe rounding, defaults to UGX, and lets the user choose a currency. No prices, taxes, markup, overhead, or other charges are inferred or added; any additional amount must be entered as its own line. Scope, exclusions, and assumptions are user-written. Drafts can be edited, saved to the project timeline, downloaded as Markdown, or printed/saved to PDF. They are never automatically sent, approved, signed, or submitted. Verify quantities, rates, tax treatment, scope, and contractual terms with authorised staff; the draft is not accounting or legal advice.

Estimate and cost data remain in the same browser-local project store and are included in JSON backups. Existing Phase 5–8 data migrates in place without dropping projects, records, estimates, timeline items, or evidence metadata. As with all Hub data, browser storage is not an archival system; export and protect a backup in an approved local location.

### Phase 9 actual project costs

The Hub records actual project costs entered by the user, including date, category, description, amount, currency, optional vendor/reference, and optional evidence. Entries can be corrected or archived; archived entries remain in project history but are excluded from active totals. Totals remain separate by currency. An estimate variance is shown only when a cost is explicitly linked to an unchanged estimate line and uses the same currency. Unlinked costs, changed scopes, removed estimate lines, and currency mismatches are labelled without a variance; no costs are allocated and no currency is converted.

Costs and evidence links stay in the Hub's existing browser-local store and backup/migration path. No taxes/VAT, overhead, retention, markup, margin, exchange rate, market price, or profit are inferred. Cost summaries are estimates/records, not accounting advice or verified financial statements.

### Phase 10 materials requests and deliveries

The Hub can keep a project-linked materials request log with the item, user-entered quantity and unit, optional needed-by date, purpose/site notes, and optional supplier/reference. Requests move through requested, ordered, partially received, received, or cancelled; received quantities and dated status history can be corrected. A request can be explicitly linked to an estimate line, evidence file, or actual cost. The Hub does not infer a supplier, purchase, quantity, or cost and does not create purchase orders or inventory.

Materials requests, their status history, and selected links stay in the existing browser-local store and JSON backup/restore flow. Data is not uploaded or synchronized. Browser storage can be cleared or limited, so export and protect a backup in an approved local location.

Start it with:

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Project and evidence metadata remain in browser local storage; file bytes use IndexedDB. Existing Phase 5 (`v1`), Phase 6 (`v2`), Phase 7 (`v3`), Phase 8 (`v4`), and Phase 9 (`v5`) data migrate in place to the current schema `v6` while preserving projects, records, estimates, costs, materials requests, timeline items, and evidence metadata. A backup includes selected evidence files as base64 data in JSON and restores them offline; backups are limited to 75 MB, and the evidence library is limited to 50 MB total, 10 MB per file, and 200 files. Only JPEG, PNG, WebP, PDF, and UTF-8 text files are accepted. Browser storage may be cleared, quota-limited, or unavailable, so keep an exported backup in an approved local location. The Hub does not upload, sync, authenticate, or interpret photos/files. It does not include OCR.

All four tools use one **Uganda Cranes** colour system, taken from the black, yellow, red, and white of the Uganda Airlines livery. Black is the ink and the complete/verified mark, yellow is the main action and focus, and red marks critical, error, or remove. All four routes share one footer and one header. The header **Settings** menu holds the appearance choice (Light or Dark; on first visit it follows the device preference until you save a choice), the **Install Conya** action when the browser offers install, and, in the Hub, the backup download and restore actions. These tools prepare drafts and work records for qualified human review; Conya does not provide or arrange construction services.

The existing GitHub Copilot issue automation is paused. It only triggers on issues a maintainer manually labels; this Phase 4 workflow does not enable or run it.
