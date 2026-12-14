# Phase 0 — Setup, stack, and free AI rules

Status: complete. No demo code changed in this phase. Limits checked 14 December 2026.

## 1. Product inspiration: Handoff

Conya takes its product idea from [Handoff](https://www.handoff.ai/), an AI assistant for residential builders and remodelers. Handoff does not sell "AI". It sells one assistant that does the paperwork around the job: estimates, proposals, change orders, daily logs, photos and files, invoices.

The parts we borrow:

| Handoff feature | Conya demo | What stays the same | What we drop |
| --- | --- | --- | --- |
| AI Daily Logs | 1. Photo Report | Photos plus rough notes become a clean daily record. | Crew scheduling, alerts, client portal. |
| AI Change Orders / AI Documents | 2. RFI and Variation Drafter | A document plus a question becomes a formal draft. | E-signature, billing, contract templates. |
| AI Estimates from files, site walkthroughs | 3. Checklist | Evidence is checked against a defined list and a summary is produced. | Pricing, takeoffs, CRM, financing. |
| Photo and file management | all three | Every claim keeps a link to its photo or page. | Cloud storage, client accounts. |

What we do not copy: CRM, pipeline, invoicing, scheduling, client portal, LiDAR, rendering, payments. Conya is a site supervisor's paperwork helper, not a business system. Handoff is a paid product for home builders. Conya is a free prototype for civil and construction site teams.

The lesson from Handoff that shapes every demo: the output must look like a document a supervisor can sign. A raw AI answer is not enough.

## 2. Folder structure

```
/demo
  /photo-report    Next.js app: photos + notes -> daily report and defect list
  /rfi-drafter     Next.js app: PDF or text -> RFI / variation draft
  /checklist       Next.js app: checklist + evidence -> compliance summary
  /project-hub     Next.js app: local project workspace, links the demos
/docs
  /case-studies    one short case study per demo
  free-stack.md    deployment paths and their limits
  weekly-report.md the weekly routine
  phase-0-setup.md this file
/shared            framework-neutral helpers (project store + tests)
/scripts           weekly-summary.mjs (local Markdown merge)
```

This structure already exists and each demo builds. Phase 0 adds no new folders. A monorepo tool (Turborepo, pnpm workspaces) is not used: each demo stays independent, so one broken app cannot block the others and each can deploy on its own.

## 3. Chosen stack and why

| Layer | Choice | Why this, under a $0 rule |
| --- | --- | --- |
| UI | Next.js 15 (App Router), TypeScript, React, Tailwind | One framework for page and API route. No extra server. Tailwind ships with the scaffold, no UI kit licence. |
| Hosting | Local first. Then Vercel Hobby, or Freebuff preview while developing | Vercel gives a free HTTPS URL for a Next.js app. Freebuff gives a live preview during the build. GitHub Pages cannot run API routes. |
| AI calls | Server route in the same Next.js app, provider chosen by one env var | The API key never reaches the browser. A route is simpler than a workflow tool for a single-step task. |
| Automation | n8n self-hosted in Docker, only for the weekly routine | Free, visual, and it has a schedule trigger. Not needed for the three demos. |
| Local models | Ollama | No key, no quota, no data leaves the machine. Runs a smaller model slower. |
| PDF text | pdfjs-dist | Already used by the RFI demo. Runs in the browser. No paid OCR. |
| Storage | Browser local storage, JSON files, optional GitHub repo for exports | No database bill. Demos hold state in the browser. Export is the backup. |
| Weekly report | Node script now, n8n later | The script already works with no install. n8n is the upgrade for a schedule. |

Changes from the stack you listed, and the reason:

1. **No SQLite in the demos.** Browser local storage and JSON export cover one supervisor with one device. SQLite adds a file to back up and a native module to install, for no visible gain in a demo. Add it only when a demo needs a server-side history.
2. **No separate backend.** Next.js route handlers replace a standalone API server. One deploy, one URL, fewer moving parts.
3. **n8n is Phase 4 only.** It is a large Docker service. The three demos run one request each, so a route handler is the smaller tool. n8n earns its place when the job is "every Friday at 17:00, collect the week and send a summary".
4. **GitHub is the file store, not the database.** Committing exports is fine for fake demo data. Do not commit real site records.

## 4. Free AI endpoints

Pick one. The app reads `AI_PROVIDER` and the matching key. If no key is set, the demo uses its local rules mode, so it always runs.

| Option | Free limits (14 Dec 2026) | Images | Key needed | Trade-off |
| --- | --- | --- | --- | --- |
| **Google Gemini API, free tier** (AI Studio) | Free tier on Flash and Flash-Lite class models. Google no longer prints one table; your project's requests per minute and per day appear in AI Studio. Reported values in late 2026: about 5 requests/min and 20/day on Flash, about 10–15/min and 500/day on Flash-Lite. | Yes, native multimodal | Yes, free, no card | Best image understanding. Free-tier prompts may be used to improve Google products. Low daily cap on Flash. |
| **OpenRouter `:free` models** | 20 requests/min. 50 requests/day with under $10 lifetime credit. 1,000/day after a one-time $10 purchase. | Some free models accept images | Yes, free | One API for many models, good for trying vision models. Daily cap is 50 without a purchase. Free variants can be withdrawn. |
| **Ollama, local** | No limit. Your hardware is the limit. A 7B vision model needs about 8 GB RAM; expect seconds per image on CPU. | Yes, with a vision model | No | Private and free forever. Slow, and quality is below hosted models. Good demo fallback. |

Backup options if the three above fail: **Groq** free tier (about 30 requests/min, 1,000/day, 200k tokens/day per model, text mainly) and **Cloudflare Workers AI** (10,000 neurons/day, includes vision models).

Sources: [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [OpenRouter limits](https://openrouter.ai/docs/api/reference/limits), [Ollama](https://ollama.com/). Limits change without notice. Check the provider page before a demo, and keep a local mode that needs no key.

Rule for this project: **one demo, one model call, one retry.** Do not spend the daily quota on a loop. Batch photos into one request.

## 5. Data and privacy rule

Free tiers are not private. Google states that free-tier content may be used to improve its products. OpenRouter free models may log prompts.

- Use fake or public demo data in every screenshot and case study.
- Do not put real site records, contract text, or faces into a free hosted model.
- Use Ollama when the data is real and the machine is approved.
- Keep the local rules mode as the default. The AI mode is opt-in, with a clear notice.

## 6. How to run

Each demo is its own app. Use one at a time on port 3000.

```sh
cd demo/photo-report && npm install && npm run dev
cd demo/rfi-drafter  && npm install && npm run dev
cd demo/checklist    && npm install && npm run dev
cd demo/project-hub  && npm install && npm run dev -- --port 3003
```

Check a demo before a deploy:

```sh
cd demo/photo-report && npm run build
```

## 7. Freebuff, GitHub, and deployment

- **Freebuff:** use it to edit the repo and to get a live preview. It is a coding environment, not a hosting product. Do not give it real site records or keys.
- **GitHub:** connect the repo, work on a branch, open a PR, review the diff. PRs give you a record of each phase. Never name a branch after the account owner.
- **Free URL, first choice:** Vercel Hobby, one project per demo, Root Directory set to `demo/photo-report` and so on. Free plan, usage limits.
- **Free URL, second choice:** run locally and show the Freebuff preview.
- **GitHub Pages:** static files only. The Photo Report API route cannot run there. Do not use it for these apps.

Full detail and caveats: [free-stack.md](free-stack.md).

## 8. Phase 1 next

Add the AI layer to the Photo Report:

1. Define `ReportSchema` in TypeScript, with a JSON example.
2. Add a provider adapter (Gemini first, OpenRouter second, Ollama third) behind one route.
3. Add the "Generate report" action with a clear free-tier notice.
4. Keep local mode as the fallback and write the case study.
