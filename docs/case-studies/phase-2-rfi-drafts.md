# Phase 2: From project documents to a reviewable RFI or variation response

## Problem

Civil site supervisors and project teams need to turn information scattered across drawings, contract excerpts, and site instructions into a clear question or response. Starting from a blank page takes time, while an unsupported clause reference or overconfident claim position can create risk.

## Approach

The Phase 2 demo lets a user import a PDF or plain-text project instruction, choose an RFI or variation-response workflow, add known site context, and review suggested source pages. It extracts document text in the browser, ranks pages with simple topic keywords, and lets the user confirm the source pages. A deterministic template then uses the user's input and exact text excerpts to prepare an editable draft with page references. The user can edit the subject, context, questions or response points, and wording, then export the result as Markdown.

An optional AI mode adds one model call behind an explicit consent tick. It reuses the Phase 1 free provider order: Gemini free tier, then OpenRouter `:free`, then local Ollama. The route sends only the selected pages, at most five pages and 24,000 characters. A hard check then drops any reference whose page was not sent or whose quote is not an exact substring of that page. Local template mode stays the default and the fallback.

Neither mode invents contract clauses or determines contractual entitlement, valuation, or time impact. Variation wording is deliberately noncommittal and leaves the authorised response position for human completion.

## Stack

- Next.js App Router, React, TypeScript, and Tailwind CSS
- PDF.js for in-browser PDF text extraction
- Client-side template drafting and Markdown download
- Optional server route with a free provider adapter (Gemini, OpenRouter, Ollama); no database or file persistence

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

AI mode is off unless a free provider key is set. With no key, the route reports no provider, the AI card stays hidden, and local mode works as before. The route rejects bad input with 400, a missing provider with 503, and a provider quota with 429.

## Limitations

- Scanned/image-only PDFs and drawing images are not OCR'd or interpreted; PDFs must contain extractable text. Unsupported, encrypted, or damaged PDFs return an error.
- Keyword matching does not understand document structure, project-specific terminology, or contractual meaning. Extracted excerpts may omit surrounding context, so check the original document.
- Drafts use fixed templates and user-supplied context, which is not independently verified. They are not legal advice, a final claim position, contractual assessment, or approved instruction.
- No DOCX support, backend, persistence, authentication, collaboration, audit history, or connection to construction management systems is included.
- This is a workflow prototype; no productivity or accuracy measurements are claimed.
