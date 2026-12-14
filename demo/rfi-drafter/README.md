# Conya RFI and Variation Drafter

Phase 2 prototype: use a PDF or plain-text project instruction to prepare an editable RFI or variation-response draft with quoted source excerpts and page references.

Part of the [Conya site-supervisor workflow](../../README.md): use the [Photo Report](../photo-report) for daily records, the [Civil Checklist](../checklist) for item-by-item checks, and the [weekly report routine](../../docs/weekly-report.md) to review manually exported records.

## Run locally

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Run the commands from this directory. The app uses no account, API key, database, external AI service, or telemetry.

## Workflow

1. Select **RFI draft** or **Variation response** and choose a PDF or `.txt` document.
2. The browser extracts text and suggests up to five relevant PDF pages using simple keyword matching. Confirm the selected pages and supply known project context and a question or response points.
3. Prepare the draft, review and edit its fields and suggested wording, then export Markdown.

## Limits, privacy, and review

- PDF limit: 15 MB and 30 pages. Plain-text limit: 15 MB and 80,000 extracted characters. The app also caps extracted PDF text at 80,000 characters.
- PDF text extraction runs locally in the browser with PDF.js. No source file or extracted content is uploaded or persisted; clearing or closing the page discards the in-memory session.
- Image-only/scanned PDFs are not OCR'd. The app gives an explicit error when it cannot find usable text. Drawings can be supplied as text-based PDFs; the demo does not interpret drawing images.
- Draft wording is deterministic template text, not model output or a contract analysis. Page references point to actual extracted PDF pages; quotations are snippets from those pages. No clauses, legal positions, or entitlements are inferred.
- User-entered context is included as supplied and is not fact-checked. Verify it and every excerpt against the original document. The draft is not legal advice, an approved instruction, or a final claim response; an authorised project professional must review it before issue.
- There is no OCR, DOCX support, collaboration, authentication, audit trail, storage, or integration with project systems.

The workflow is a prototype for review, not a measured productivity result or a customer case study.
