# Phase 2 — RFI and Variation Drafter AI layer: design for review

Status: built in `app/(rfi-drafter)/rfi-drafter`. See [As built](#as-built) for the small
differences from this plan. This follows Phase 1 in
[`phase-1-ai-layer.md`](phase-1-ai-layer.md) and reuses its free provider order:
Gemini free tier, then OpenRouter `:free`, then local Ollama. Local mode stays the
default and the fallback.

## 1. What already exists

`app/(rfi-drafter)/rfi-drafter` is a browser-only app today:

- PDF.js extracts page text in the browser. Limits: 15 MB, 30 pages, 80,000 characters.
- Keyword matching suggests up to five pages. The user confirms the selection.
- `createDraft()` builds the wording with fixed templates. No network call, no key.
- The editor lets the user change every field, then exports Markdown.

So Phase 2 does not change the document reading or the editor. It adds one server
route that writes a first draft from the same inputs, behind explicit consent.

## 2. Draft JSON schema

The model returns one object. It has the same field names as the current `Draft`,
so the editor, the Markdown export, and the Project Hub keep working.

```json
{
  "schemaVersion": 1,
  "kind": "rfi",
  "subject": "Confirm wall base cover at grid C3",
  "matter": "The detail on page 4 shows a 20 mm shadow gap at the wall base. Site has a flush base.",
  "questions": "Please confirm the specified detail at the wall-to-base junction and the required cover.",
  "responsePoints": "",
  "wording": "Please review the issue below and respond to this query: ...",
  "references": [
    { "page": 4, "quote": "20 mm shadow gap at wall base, see detail 3/C3" }
  ]
}
```

| Field | Type | Rule |
| --- | --- | --- |
| `schemaVersion` | `1` | Fixed for now. |
| `kind` | `"rfi" \| "variation"` | Copied from the user's choice, never from the model. |
| `subject` | string, max 100 | Cleaned version of the user's subject. |
| `matter` | string, max 2,000 | The issue, from the user's facts and the selected pages. No invented facts. |
| `questions` | string, max 1,000 | RFI only. One clear question set. Empty for a variation. |
| `responsePoints` | string, max 2,000 | Variation only. Empty for an RFI. |
| `wording` | string, max 6,000 | The draft text to send. Plain, short sentences. No legal position. |
| `references` | object[], max 5 | `page` must exist in the document. `quote` must be an exact substring of that page. |

Rules the prompt and the validator enforce:

- No clause numbers, contract references, entitlement, cost, delay, or time impact.
  The draft records facts and asks for a response. It does not decide anything.
- No invented measurements, dates, names, or standards. If the source does not
  say it, the draft leaves it out.
- `references` are checked against the real extracted text. A quote that is not
  found is dropped. A page that was not uploaded is dropped. This is a hard guard,
  not a request to the model.
- `sourceName` is always the uploaded file name from the browser, never from the model.

### Request and response

```ts
export type DraftKind = "rfi" | "variation";

export type DraftPage = { page: number; text: string };

export type DraftInput = {
  kind: DraftKind;
  sourceName: string;
  subject: string;
  issue: string;
  questions: string;
  responsePoints: string;
  pages: DraftPage[];   // selected pages only
};
```

```json
{
  "draft": { "schemaVersion": 1, "...": "..." },
  "meta": { "provider": "gemini", "model": "gemini-2.5-flash", "durationMs": 3100 }
}
```

Errors stay `{ "error": "message" }` with the right status, as in Phase 1.

### Validation: `normalizeDraft(raw, input)`

1. Throw if the answer is not an object.
2. Force `schemaVersion`, `kind`, and `subject` from the input.
3. Cut `matter`, `questions`, `responsePoints`, and `wording` to their limits.
4. Drop a field that the kind does not use: `questions` for a variation,
   `responsePoints` for an RFI.
5. For each reference: keep only a page number that exists in `input.pages`, and
   only a quote that appears in that page's text after whitespace is collapsed.
   Quote length max 300. Drop the rest. Maximum five references.
6. Drop every other field the model added.

One function serves all three providers, as in Phase 1.

## 3. Adapter plan

The route is text only. No images, so the provider code is smaller than Phase 1.

```
app/(rfi-drafter)/rfi-drafter/api/draft/
  route.ts            input checks, provider choice, normalize, error map
  schema.ts           types, LIMITS, buildPrompt, geminiResponseSchema,
                      normalizeDraft, parseDraftText, stripCodeFence
  providers/
    types.ts          Provider, ProviderInfo, ProviderError, withTimeout
    index.ts          PROVIDER_ORDER, listProviders, defaultProviderId, resolveProvider
    gemini.ts
    openrouter.ts
    ollama.ts
```

### Copy the adapter, do not share a package

Phase 1 lives in `app/(photo-report)/photo-report`. This one lives in `app/(rfi-drafter)/rfi-drafter`. Each
demo is its own Next.js app and its own deploy root, so a shared workspace package
would add a build step and a path that breaks on a simple Vercel root-directory
deploy. The adapter is about 200 lines. Copy it and keep one rule: the two copies
must differ only in the prompt and the validator. A third demo that needs it is
the point to extract a package.

### Provider order and choice

Same as Phase 1, unchanged:

```
requested provider -> AI_PROVIDER -> gemini, then openrouter, then ollama (first with a key)
```

No silent fallback. A 429 shows its reason and the user presses again. `available()`
for Ollama is `Boolean(process.env.OLLAMA_BASE_URL)`, so a deployed demo never
calls a laptop.

### Provider differences that matter here

| | Gemini | OpenRouter | Ollama |
| --- | --- | --- | --- |
| Content | one `text` part | one `user` message | one `user` message |
| JSON control | `responseMimeType` + `responseSchema` | prompt asks for JSON, fence stripped | `format: "json"` |
| Default model | `gemini-2.5-flash` | `google/gemma-4-26b-a4b-it:free` | `qwen2.5:7b` (text, no vision needed) |
| Timeout | 60 s | 60 s | 120 s |

`qwen2.5:7b` replaces the Phase 1 vision model because this route sends text only.
A smaller text model is faster on a laptop.

### Input limits for the route

| Check | Limit | Status |
| --- | --- | --- |
| Pages sent | 1 to 5, must be in the document | 400 |
| Text sent | 24,000 characters total, each page cut at 6,000 | 400 if nothing is left |
| Subject | 1 to 100 characters | 400 |
| `kind` | `rfi` or `variation` | 400 |
| RFI without a question | reject, as the page does today | 400 |

Only the selected pages are sent. The whole document never leaves the browser.
The page shows the character count of what will be sent, before consent.

### Error mapping

Same table as Phase 1: 400 bad input, 503 no provider, 429 quota, 502 for a
rejected key, a timeout, or unreadable model output. No retry in the route.

### Consent and privacy

- Local mode stays the default. It is the current template draft and needs no key.
- The AI button appears only when `GET /api/draft` reports a provider.
- A checkbox names the provider and model, for example "Send the selected pages
  and my notes to Gemini (gemini-2.5-flash) for this draft".
- Keys are read with `process.env` in the route only.
- Free tiers may use prompts to improve their products. Use fake documents in the
  hosted demo; use Ollama for real records.

### Config

`.env.example` at the repository root, same names as Phase 1:

```sh
AI_PROVIDER=

GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash

OPENROUTER_API_KEY=
OPENROUTER_MODEL=google/gemma-4-26b-a4b-it:free

OLLAMA_BASE_URL=
OLLAMA_MODEL=qwen2.5:7b
```

## 4. What changes in the demo, and what does not

Changes:

- New route, `schema.ts`, and four provider files.
- The page gets an "AI draft" button with a consent checkbox, a provider note, and
  a mode label on the draft. Fields stay editable.
- The draft gains `schemaVersion: 1` and `meta`, and keeps its current shape.
- `.env.example`, the demo README, the case study, and the free-stack table.

Does not change:

- PDF extraction, page scoring, page selection, the editor, the Markdown export.
- Local template wording, which stays the default and the fallback.
- No database, no history, no accounts, no upload of the whole document.

## 5. Order of work, after your OK

1. `schema.ts`: types, limits, prompt, Gemini schema, `normalizeDraft`, quote check.
2. `providers/types.ts`, `index.ts`, `gemini.ts`. Typecheck.
3. `openrouter.ts`, `ollama.ts`.
4. `route.ts`. Typecheck, then `curl` checks with no key.
5. Page change: AI button, consent, provider note, mode label.
6. Browser check in local mode and in the no-key error path.
7. Docs and case study update.

Commit after each step that passes a check, in the repo style: one focused commit,
Conventional Commit subject, why in the body. Push the branch and open one pull
request for Phase 2 when the code is ready.

## As built

- The draft field is `issue`, not `matter`. The existing editor, Markdown export,
  and Project Hub already use `issue`, and the plan's first rule is that the
  field names do not change.
- The route returns `references` as `{ page, quote }`. The page maps `quote` to
  the editor's `text` field, so the source list and export need no change.
- The quote check is exact after whitespace is collapsed, and case-sensitive.
  One page is cited once. A quote over 300 characters is dropped.
- The route enforces the page count, the 6,000 characters per page, and the
  24,000 characters in total. The browser shows the same count before consent.
- Checks run: `npm run typecheck` and `npm run build` pass. `GET /api/draft`
  returns `{"providers":[],"defaultProvider":null}` with no key. `POST` returns
  503 with no provider, 400 for bad input, and 400 for an unknown provider.
- Not checked: a real Gemini, OpenRouter, or Ollama call. No free key is set on
  the build server.

## 6. Not in this phase

- OCR for scanned drawings and image-only PDFs.
- Clause lookup or contract interpretation.
- DOCX, spreadsheets, or email sending.
- Saving drafts, accounts, or an audit trail.
