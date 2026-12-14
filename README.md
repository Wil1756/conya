# Conya

Conya is a set of small, human-reviewed tools for civil and construction site teams. The demos connect three common handoffs: record what happened, check work against a list, and raise a question or draft a response from project documents. They are separate prototypes, not a production system.

## Vision and inspiration

Conya takes its idea from [Handoff](https://www.handoff.ai/): one AI assistant that turns site evidence into the paperwork a supervisor has to produce. Handoff does this for home builders, with estimates, change orders, daily logs and invoices. Conya does the same narrow job for civil site work, free and open, with no CRM or billing.

- **Photo Report** is the daily log: photos plus rough notes become a clean record and defect list.
- **RFI and Variation Drafter** is the document step: a PDF becomes a formal question or response.
- **Civil Checklist** is the walkthrough: evidence is checked against a defined list.

The rule that comes from Handoff: the output must look like a document a person can sign. A raw chat answer is not enough.

Start with [Phase 0: setup and free stack](docs/phase-0-setup.md).

## A practical site-supervisor routine

| When | Demo | Use it for | Keep / hand off |
| --- | --- | --- | --- |
| During the shift or at end of day | [Photo Report](demo/photo-report) | Add rough notes and photo filenames; review the structured daily report and defect list. | Export the reviewed Markdown draft and retain the original photos separately. |
| Before or after a defined inspection | [Civil Checklist](demo/checklist) | Choose a concrete, excavation, health and safety, or QA checklist; record item notes and local photo evidence; set statuses yourself. | Export the checklist summary; follow up on items still needing review/action. |
| When a site issue needs a formal question or response | [RFI and Variation Drafter](demo/rfi-drafter) | Load a selectable-text PDF or text instruction, check source excerpts/pages, and prepare an editable RFI or variation-response draft. | Export the draft and have an authorised person verify facts, references, contract terms, and approval before issue. |
| At the end of the week | [Weekly report routine](docs/weekly-report.md) | Put manually exported Markdown reports/checklists in a local folder and combine them into a dated weekly summary. | Review the generated summary and open actions; it does not collect browser state or decide whether actions are closed. |

### Start a demo

Each demo is an independent Next.js app. Open a terminal in its directory:

```sh
cd demo/photo-report
npm install
npm run dev
```

Use the corresponding directory (`demo/checklist` or `demo/rfi-drafter`) to run another demo. Each app opens at [http://localhost:3000](http://localhost:3000); stop one before starting another on that port.

## Privacy and free-stack summary

| Tool / mode | Processing and storage | Cost and privacy boundary |
| --- | --- | --- |
| Photo Report, local mode | Browser-only rules; no image interpretation, upload, or persistence. | No key or external AI service needed. Keep site facts and images local. |
| Photo Report, optional AI mode | Sends selected notes/images from a server route to the provider you set, after explicit opt-in. | $0 on a free tier, but not private: free-tier content may be used to improve the provider's products. Use fake data only, or use local Ollama for real records. |
| RFI / Variation Drafter, local mode | PDF/text extraction and deterministic templates run in the browser; no upload or persistence. | No API key, model, or external service. Verify every excerpt and draft before use. |
| RFI / Variation Drafter, optional AI mode | Sends only the selected pages (max 5, 24,000 characters) and your notes from a server route to the provider you set, after explicit consent. | $0 on a free tier, but not private: free-tier content may be used to improve the provider's products. Use fake documents in the hosted demo, or local Ollama for real records. |
| Civil Checklist | Notes, statuses, and local image previews stay in browser memory until the page closes or refreshes. | No API key or external service. Exported Markdown contains photo filenames, not image data. |
| Weekly summary script | Reads exported `.md` files from a local folder; writes a new Markdown report. No network, AI, telemetry, database, or file upload. | Zero third-party service/dependency; existing outputs are not overwritten. Source exports and generated reports may contain confidential information, so keep them on an approved device and out of Git. |

**Strict $0 operating mode:** use the three demos' local/browser workflows and the local weekly script. Do not configure an AI provider, send API requests, add paid services, or enter a payment method for this routine. Free hosting plans and model access are subject to changing eligibility, quotas, account terms, and overage rules; no provider is guaranteed to remain free. See the [free-stack and deployment notes](docs/free-stack.md).

## Free AI mode

The demos run with local rules and need no key. An optional AI mode adds one model call per report. Three free choices, checked 14 December 2026:

| Option | Free limit | Images |
| --- | --- | --- |
| Google Gemini API, free tier | Per-project limits in AI Studio; about 5 requests/min and 20/day on Flash, about 500/day on Flash-Lite | Yes |
| OpenRouter `:free` models | 20 requests/min, 50/day (1,000/day after a one-time $10 credit purchase) | Some models |
| Ollama, local | No quota; limited by your hardware | Yes, with a vision model |

Free tiers may use your prompts to improve the provider's products. Use fake data in demos. Use Ollama for real records. See [the free stack rules](docs/phase-0-setup.md#4-free-ai-endpoints).

## Deploying a demo

No hosted deployment is configured. **Freebuff is the preferred coding environment, not a verified Conya hosting provider.** Its official public page describes a CLI and cloud development sessions, not a production site-hosting workflow. If you use it, run the coding agent on a copy of this repository, review its changes, and use one of the hosting paths in the [deployment guide](docs/free-stack.md). Do not give an agent real site records, private documents, or secrets.

The simplest documented hosted path is to deploy each app as its own Vercel project with the relevant `demo/...` directory as its root. The current Hobby plan is advertised as $0 but has usage limits and terms; verify that your intended use qualifies and remains within the limits. GitHub Pages serves static files only; these Next.js apps are not currently configured as static exports, and the Photo Report also contains a server API route. Do not claim a GitHub Pages deployment works without first making and validating a browser-only static build.

See the deployment steps, caveats, and official links in [docs/free-stack.md](docs/free-stack.md).

## Project phases and case studies

- [Phase 1 case study: Photo Report](docs/case-studies/phase-1-photo-report.md)
- [Phase 2 case study: RFI and Variation Drafts](docs/case-studies/phase-2-rfi-drafts.md)
- [Phase 3 case study: Civil Checklist](docs/case-studies/phase-3-checklist.md)

## Phase 5 Project Hub

The [Project Hub](demo/project-hub) is a browser-local civil project workspace with project metadata, recent records, open follow-up items, and JSON export/import backup. It links the existing Photo Report, RFI/Variation Drafter, and Civil Checklist demos and carries the selected project name into each workflow.

Start it with:

```sh
cd demo/project-hub
npm install
npm run dev -- --port 3003
```

Open [http://localhost:3003](http://localhost:3003). Hub project and record metadata remains in browser local storage. It does not upload or synchronize records. Save a concise reviewed result from an existing demo into the Hub manually; source PDFs and original images remain in their separate demo sessions or approved local file storage.

The existing GitHub Copilot issue automation is paused. It only triggers on issues a maintainer manually labels; this Phase 4 workflow does not enable or run it.
