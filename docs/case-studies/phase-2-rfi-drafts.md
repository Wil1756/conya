# Phase 2: From project documents to a reviewable RFI or variation response

## Problem

Civil site supervisors and project teams need to turn information scattered across drawings, contract excerpts, and site instructions into a clear question or response. Starting from a blank page takes time, while an unsupported clause reference or overconfident claim position can create risk.

## Approach

The Phase 2 demo lets a user import a PDF or plain-text project instruction, choose an RFI or variation-response workflow, add known site context, and review suggested source pages. It extracts document text in the browser, ranks pages with simple topic keywords, and lets the user confirm the source pages. A deterministic template then uses the user's input and exact text excerpts to prepare an editable draft with page references. The user can edit the subject, context, questions or response points, and wording, then export the result as Markdown.

No hosted or local model is used. The tool does not invent contract clauses or determine contractual entitlement, valuation, or time impact. Variation wording is deliberately noncommittal and leaves the authorised response position for human completion.

## Stack

- Next.js App Router, React, TypeScript, and Tailwind CSS
- PDF.js for in-browser PDF text extraction
- Client-side template drafting and Markdown download; no server API, database, or file persistence

## Run instructions

```sh
cd demo/rfi-drafter
npm install
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000). This demo is separate from the Phase 1 photo-report app; start it from its own directory.

## Demo results

The implemented workflow supports RFI and variation-response selection, PDF and `.txt` import, extracted page snippets, suggested and editable page references, user-entered context, editable draft fields and suggested wording, and Markdown export. Source documents and extracted text remain in browser memory and are not sent to an AI service or saved by the demo.

The tool accepts PDFs up to 15 MB and 30 pages, and text inputs up to 80,000 characters. PDF extraction is bounded to 80,000 characters. Keyword matching only suggests pages; the user controls the final reference selection.

## Limitations

- Scanned/image-only PDFs and drawing images are not OCR'd or interpreted; PDFs must contain extractable text. Unsupported, encrypted, or damaged PDFs return an error.
- Keyword matching does not understand document structure, project-specific terminology, or contractual meaning. Extracted excerpts may omit surrounding context, so check the original document.
- Drafts use fixed templates and user-supplied context, which is not independently verified. They are not legal advice, a final claim position, contractual assessment, or approved instruction.
- No DOCX support, backend, persistence, authentication, collaboration, audit history, or connection to construction management systems is included.
- This is a workflow prototype; no productivity or accuracy measurements are claimed.
