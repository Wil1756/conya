# Conya

Conya is an AI assistant for civil and construction contractors: practical tools that reduce paperwork and help field teams turn jobsite information into clear, usable records.

## Who it is for

- Small and midsize general contractors and specialty subcontractors
- Project managers, site supervisors, and field engineers
- Office teams coordinating RFIs, inspections, and photo documentation

The product should fit construction workflows, work well on mobile, and keep a human in control of anything sent or recorded.

## Phase 1 demo: Photo Report

The first working demo turns site photos and rough field notes into an editable, structured daily report and defect list. It lives in [`demo/photo-report`](demo/photo-report), is intentionally small, and does not include storage, authentication, team workflows, or Phase 2/3 features.

```sh
cd demo/photo-report
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Local demo mode works without credentials, runs entirely in the browser, organizes note lines using simple rules, and references photos by filename without analyzing their visual contents. An optional Gemini integration is server-side and requires an explicit in-app opt-in. Before configuring it, read the [mode and privacy notes](demo/photo-report/README.md): provider eligibility and quotas can change, and unpaid terms may allow submitted data to be used to improve Google's products or reviewed by humans. Do not send confidential site records.

All generated reports are drafts for human review and can be exported as Markdown. The demo does not save submitted notes or images. See the [Phase 1 case study](docs/case-studies/phase-1-photo-report.md) for the workflow, implementation, and limitations.

## Phase 2 demo: RFI and Variation Drafts

The Phase 2 demo in [`demo/rfi-drafter`](demo/rfi-drafter) extracts selectable text from local PDFs or plain-text project instructions, then prepares an editable RFI or variation-response draft with quoted source excerpts and PDF page references. Drafts are template-based, not AI-generated, and export to Markdown.

```sh
cd demo/rfi-drafter
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Documents are processed in the browser and are not uploaded or saved. The prototype accepts PDFs up to 15 MB and 30 pages, and text files up to 80,000 characters. Scanned/image-only PDFs are not OCR'd. Generated language does not interpret contract terms or determine entitlement; verify facts, clauses, approvals, and references with an authorised person before issue. See the [Phase 2 case study](docs/case-studies/phase-2-rfi-drafts.md) for approach and limitations.

## Phase 3 demo: Civil Checklist

The Phase 3 demo in [`demo/checklist`](demo/checklist) provides built-in concrete pour, excavation, health and safety, and quality assurance checklists, plus a minimal custom list. Users add notes and local photo evidence to each item, review explicit note-based status suggestions, set statuses themselves, and export a Markdown summary for human review.

```sh
cd demo/checklist
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The helper is deterministic phrase matching, not AI; ambiguous notes do not change status, and photos are not interpreted or uploaded. Notes and images stay in browser memory and are discarded when the page is closed or refreshed. Markdown references photo filenames but does not embed image files. The summary is a draft working record, not a regulatory or legal compliance determination. See the [Phase 3 case study](docs/case-studies/phase-3-checklist.md).

## Phase boundary and stack

Phase 0 established the documentation foundation. The Phase 1 demo uses Next.js, React, TypeScript, and Tailwind CSS. Prefer free/open-source tooling and free service tiers; do not introduce paid services, paid dependencies, API credentials, or provider SDK calls without a later explicit implementation decision. See [the free-stack notes](docs/free-stack.md); provider quotas and terms must be rechecked before use.

The Phase 2 demo uses Next.js, React, TypeScript, Tailwind CSS, and the open-source PDF.js library. The Phase 3 demo uses the same Next.js/React/TypeScript/Tailwind stack and browser-only processing. Keep demos independently understandable. Add shared code only when there is a concrete reuse case; avoid building a framework in advance. Weekly-routine workflow remains future-phase work.

## Using Freebuff Code

Freebuff's [official Code page](https://freebuff.com/code) describes its coding agent as a CLI that can run in any repository. Clone the repo using the setup commands above, then run this from its root:

```sh
npm install -g freebuff
freebuff
```

This documented flow runs the agent against a local working copy; the official pages reviewed do not document a separate GitHub repository import, OAuth connection, or organization-permission flow. Do not assume one exists without checking Freebuff's current product documentation or interface. Freebuff advertises remote sessions and cloud VMs, but their exact setup and access requirements were not documented on the reviewed page.

The [Freebuff homepage](https://freebuff.com/) and [free-service explanation](https://freebuff.com/free) advertise free, ad-supported use. The reviewed public pages do not specify model-by-model limits, data-retention details, or a full security policy. Check the current terms and privacy details before sending private source code, API keys, or real contractor records.

## Deployment guidance

No hosted deployment is configured. The Phase 1 app can be deployed as a Next.js project with `demo/photo-report` as the root directory, but review the host's current plan, quotas, and data-processing terms first. The optional Gemini integration needs a server-side environment variable and cannot be deployed as a static-only site. GitHub Pages is suitable only if a later implementation can run fully in the browser without request-time API routes.

Never commit secrets: keep any optional API keys in local environment variables and the deployment provider's secret settings, and document required variable names without values.
