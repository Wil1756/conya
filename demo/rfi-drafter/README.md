# Conya RFI and Variation Drafter

Phase 2 prototype: use a PDF or plain-text project instruction to prepare an editable RFI or variation-response draft with quoted source excerpts and page references.

Part of the [Conya site-supervisor workflow](../../README.md): use the [Photo Report](../photo-report) for daily records, the [Civil Checklist](../checklist) for item-by-item checks, and the [weekly report routine](../../docs/weekly-report.md) to review manually exported records.

## Run locally

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Run the commands from this directory. Local mode needs no account, API key, database, or external service. The optional AI mode needs one free provider key; see [Optional AI mode](#optional-ai-mode).

## Workflow

1. Select **RFI draft** or **Variation response** and choose a PDF or `.txt` document.
2. The browser extracts text and suggests up to five relevant PDF pages using simple keyword matching. Confirm the selected pages and supply known project context and a question or response points.
3. Prepare the draft, review and edit its fields and suggested wording, then export Markdown.

## Optional AI mode

Local mode writes the draft from fixed templates and sends nothing. AI mode adds
one model call that writes the first draft from the pages you tick and your notes.

1. Copy `.env.example` to `.env.local` and set one free provider: `GEMINI_API_KEY`,
   `OPENROUTER_API_KEY`, or `OLLAMA_BASE_URL` for a local Ollama.
2. Restart `npm run dev`. The AI card appears only when the route reports a provider.
3. Tick the consent box, then press **AI draft**. The card names the provider and
   model, and shows how many characters will be sent.

The order is Gemini free tier, then OpenRouter `:free`, then Ollama. `AI_PROVIDER`
forces one. There is no silent fallback: a quota error shows its reason and you
press again. Only the selected pages leave the browser, at most five pages and
24,000 characters. The draft's references must quote the sent pages exactly, or
they are dropped.

## Limits, privacy, and review

- PDF limit: 15 MB and 30 pages. Plain-text limit: 15 MB and 80,000 extracted characters. The app also caps extracted PDF text at 80,000 characters.
- PDF text extraction runs locally in the browser with PDF.js. No source file or extracted content is uploaded or persisted; clearing or closing the page discards the in-memory session.
- Image-only/scanned PDFs are not OCR'd. The app gives an explicit error when it cannot find usable text. Drawings can be supplied as text-based PDFs; the demo does not interpret drawing images.
- Local mode wording is deterministic template text. AI mode wording is model output and can be wrong; check every sentence. Page references point to actual extracted PDF pages, and AI references must quote the sent text exactly or they are dropped. No clauses, legal positions, or entitlements are inferred.
- In AI mode, the selected pages and your notes go to the provider you configured, once, after you tick the consent box. Free tiers may use prompts to improve their products. Use fake documents in a hosted demo, and use Ollama for real records.
- User-entered context is included as supplied and is not fact-checked. Verify it and every excerpt against the original document. The draft is not legal advice, an approved instruction, or a final claim response; an authorised project professional must review it before issue.
- There is no OCR, DOCX support, collaboration, authentication, audit trail, storage, or integration with project systems.

The workflow is a prototype for review, not a measured productivity result or a customer case study.
