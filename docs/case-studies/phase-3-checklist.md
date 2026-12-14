# Phase 3: From field checks to a reviewable civil checklist

## Problem

Civil site teams often record checks, observations, and photos separately. A short checklist can make open actions visible, but an unsupported tick or an untraceable photo can imply a level of verification the record does not support.

## Solution and approach

The Phase 3 demo lets a user choose a concrete pour, excavation, health and safety, or quality assurance checklist, or build a small custom list. Each item has its own notes and local photo evidence. A deterministic, explicitly labeled helper looks for clear completion or issue phrases in that item's notes and can suggest a status; ambiguous notes do not change the status. Users can review and set the status themselves.

The live summary counts verified, suggested, needs-action, and not-checked items, and surfaces every item not marked verified for review. Markdown export records the notes, status, date, site, and photo filenames with a draft caveat. Photos are not interpreted, and the export does not embed image data.

## Stack

- Next.js App Router, React, TypeScript, and Tailwind CSS
- Browser-held state, local object-URL previews, and deterministic phrase matching
- Client-generated Markdown download; no server API, AI provider, database, or paid dependency

## Run instructions

```sh
npm install
npm run dev
```

Visit [http://localhost:3000/checklist](http://localhost:3000/checklist). The tool runs without credentials or network-backed processing.

## Results

The implemented prototype supports four built-in checklists, custom checklist items, per-item notes and photo previews, explicit rule-based status suggestions, user-editable statuses, a review/action summary, and Markdown export. A suggestion requires an explicit matching phrase in that item's note; no status is inferred from a photo.

## Limitations

- Phrase matching is intentionally simple and can miss or misread context, negation, or project-specific wording. Review every suggestion and status.
- Photos and notes remain only in page memory. Exports refer to image filenames, not the image bytes; retain and associate the original files separately.
- The app does not decide whether legal, regulatory, contract, engineering, or project-specific requirements have been met. Its output is a draft working record, not a compliance certificate, formal inspection, or substitute for qualified judgment.
- There is no persistence, sign-in, audit history, collaboration, offline file management, OCR, image analysis, or integration with project systems. No productivity or accuracy measurements are claimed.
