# Phase 1 — Photo Report AI layer: design for review

Status: built. The code is in the app. All three providers are free. Only step 6 (case study) is left.

## 1. What already exists

`app/(photo-report)/photo-report` already has:

- A working local mode. It runs rules in the browser and makes no network call.
- An editable report panel and a Markdown export.
- One server route, `app/api/generate/route.ts`. It calls Gemini only, and it is hard-coded: the provider check is `data.provider !== "gemini"`.

So Phase 1 is not a new app. It is a refactor of that one route into a small adapter, plus two new providers.

## 2. Report JSON schema

The shape stays the same. The editor, the Markdown export, and the Project Hub already read it. A change would break them for no gain.

```json
{
  "schemaVersion": 1,
  "date": "2026-12-14",
  "location": "North retaining wall, grid C3",
  "weather": "Overcast, light rain",
  "activities": [
    "Poured west footing, four crew on site.",
    "Stripped formwork at grid B2."
  ],
  "defects": [
    {
      "description": "Rebar exposed at grid C3, about 300 mm of cover missing.",
      "severity": "high",
      "photoRefs": ["c3-rebar-01.jpg"]
    }
  ],
  "referencedPhotos": ["c3-rebar-01.jpg", "b2-formwork.jpg"],
  "recommendations": [
    "Ask the engineer to inspect grid C3 before the pour is closed."
  ]
}
```

Rules for each field:

| Field | Type | Rule |
| --- | --- | --- |
| `schemaVersion` | `1` | Fixed for now. Bump it only on a breaking change. |
| `date` | string, `YYYY-MM-DD` | Always copied from the user's input, never from the model. |
| `location` | string, max 120 | Copied from input. The model may not invent a place. |
| `weather` | string, max 120 | Copied from input. Empty if the user did not record it. |
| `activities` | string[], max 60, each max 1000 | Work done. One fact per item. |
| `defects` | object[], max 40 | See below. |
| `defects[].description` | string, max 1000 | Must be supported by a note or a visible photo. |
| `defects[].severity` | `"low" \| "medium" \| "high" \| "unassessed"` | `unassessed` is the default when the input does not say. |
| `defects[].photoRefs` | string[], max 8 | Exact uploaded filenames only. Unknown names are dropped. |
| `referencedPhotos` | string[], max 8 | Same filename rule. |
| `recommendations` | string[], max 40, each max 1000 | Next actions. No invented causes. |

Why `unassessed` exists: a model must not guess a severity. A civil supervisor signs the report, so a wrong "high" is worse than a blank.

### TypeScript form

```ts
export type Severity = "low" | "medium" | "high" | "unassessed";

export type Defect = {
  description: string;
  severity: Severity;
  photoRefs: string[];
};

export type DailyReport = {
  schemaVersion: 1;
  date: string;
  location: string;
  weather: string;
  activities: string[];
  defects: Defect[];
  referencedPhotos: string[];
  recommendations: string[];
};

export type PhotoInput = {
  name: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  base64: string;
};

export type ReportInput = {
  date: string;
  location: string;
  weather: string;
  notes: string;
  photos: PhotoInput[];
};
```

`ReportInput` is what the browser sends. `DailyReport` is what comes back. The server owns both.

### API envelope

The report stays clean. Provider details go beside it:

```json
{
  "report": { "schemaVersion": 1, "..." : "..." },
  "meta": { "provider": "gemini", "model": "gemini-2.5-flash", "durationMs": 4200 }
}
```

Error shape stays `{ "error": "message" }` with a correct HTTP status.

### Validation

One function, `normalizeReport(raw, input)`, runs on every provider output, before the response:

1. Drop any field the model invented.
2. Cut long strings and long arrays to the limits above.
3. Filter `photoRefs` and `referencedPhotos` to the filenames the user uploaded.
4. Force `date`, `location` and `weather` from the input.
5. Throw if the output is not an object.

This is the same guard the route has today. Keep it. A model is not trusted input.

## 3. Provider adapter design

### One interface, three files

```
app/api/generate/
  route.ts            input checks, provider choice, error mapping
  schema.ts           types, limits, normalizeReport, prompt builder
  providers/
    types.ts          the Provider interface
    gemini.ts
    openrouter.ts
    ollama.ts
```

```ts
// providers/types.ts
export type ProviderId = "gemini" | "openrouter" | "ollama";

export type ProviderResult = {
  text: string;          // raw model text, expected to be JSON
  model: string;
};

export type Provider = {
  id: ProviderId;
  label: string;
  available(): boolean;
  generate(input: ReportInput, signal: AbortSignal): Promise<ProviderResult>;
};
```

Each provider has one job: take `ReportInput`, return raw text. It does not parse, validate, or shape the answer. `route.ts` does that once, in the same way for all three.

Why this split: the three APIs differ in the request. They must not differ in the answer. If validation lives in each provider, the three will drift.

### Provider choice

```
AI_PROVIDER unset  ->  gemini, then openrouter, then ollama (first one with a key)
AI_PROVIDER=gemini ->  gemini only, fail with a clear message if no key
```

No silent fallback after a failed call. If Gemini returns 429, the user sees "quota reached, try later or use local mode". A silent switch to another provider would hide the cause and could send data to a service the user did not pick. The user picks, or the first available is used and named in `meta`.

### The three providers

| | Gemini | OpenRouter | Ollama |
| --- | --- | --- | --- |
| Endpoint | `generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` | `openrouter.ai/api/v1/chat/completions` | `{OLLAMA_BASE_URL}/api/chat` |
| Key | `GEMINI_API_KEY` (query param) | `OPENROUTER_API_KEY` (Bearer) | none |
| Images | `inline_data` parts | `image_url` content parts, data URL | `images: [base64]` on the message |
| JSON control | `responseMimeType` + `responseSchema` | prompt asks for JSON, fence is stripped (no `response_format`: free models reject it) | `format: "json"` |
| Default model | `gemini-2.5-flash` | `google/gemma-4-26b-a4b-it:free` | `qwen2.5vl:7b` |
| Timeout | 60 s | 60 s | 120 s (local CPU is slow) |

Notes that shape the code:

- **Gemini** is the only one with a real schema flag, so it needs the least retry logic. Keep the existing `responseSchema` object and move it into `schema.ts`.
- **OpenRouter** free models often reject `response_format`, so the request leaves it out. The prompt says "return one JSON object only", and the parser strips a markdown fence if one appears. That fence strip is one small helper in `schema.ts`, used by all providers.
- **Ollama** runs on the developer's machine. In a deployed demo it is not reachable, so `available()` checks `OLLAMA_BASE_URL` and the route reports "not configured" when the host is a server. Never point a public demo at someone's laptop.
- **Model names change.** All three come from env vars with a default. Do not hard-code a model version in a way that breaks when the provider retires it.

### Request flow

```
browser                route.ts                     provider
  |  POST /api/generate    |                            |
  |  {input, provider?} -> |                            |
  |                        | 1. validate size, type,    |
  |                        |    photo count, notes      |
  |                        | 2. pick provider           |
  |                        | 3. build prompt            |
  |                        | ---- generate() ---------> |
  |                        | <--- raw JSON text -------- |
  |                        | 4. strip fence, JSON.parse |
  |                        | 5. normalizeReport         |
  | <-- {report, meta} --- |                            |
```

Steps 4 and 5 are shared. A provider that returns prose fails at step 4 with one readable message.

### Error mapping

| Case | Status | Message the user sees |
| --- | --- | --- |
| Bad input, too many photos, wrong type, too large | 400 | The exact reason, with the file name |
| No provider configured | 503 | "AI mode is not configured. Use local mode." |
| Provider says 429 | 429 | "Quota reached. Try later or use local mode." |
| Provider says 401/403 | 502 | "The key or account was rejected." (never echo the key) |
| Provider timeout or network | 502 | "Could not reach the provider. Try again or use local mode." |
| Model returns no text or bad JSON | 502 | "The model returned an unreadable report. Try again." |

No retry inside the route. A retry spends a second request from a small daily quota and hides the cause. The user presses the button again.

### Consent and privacy

Local mode stays the default and needs no change. When a hosted provider is used:

- The browser shows which provider and model will receive the data, before the request.
- The privacy line names the provider, not "an AI service".
- Ollama is the only option for real records.
- Keys are read with `process.env` in the route only. Never `NEXT_PUBLIC_`.
- The `GET` handler returns `{ provider, label }` only. It must not return the key.

### Config

`.env.example` becomes:

```sh
# Pick one provider. Unset = first available: gemini, openrouter, ollama.
AI_PROVIDER=

GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash

OPENROUTER_API_KEY=
OPENROUTER_MODEL=google/gemma-4-26b-a4b-it:free

# Local only. Leave empty on a server: it would point at someone's laptop.
OLLAMA_BASE_URL=
OLLAMA_MODEL=qwen2.5vl:7b
```

## 4. What changes in the demo, and what does not

Changes:

- `route.ts` becomes thin: input checks, provider pick, normalize, errors.
- New `schema.ts` and three provider files.
- The page gets a provider selector instead of one Gemini checkbox, and a notice that names the provider. That is the only UI change, and it is small.
- The report gains `schemaVersion: 1`.
- `.env.example` and the demo README.

Does not change:

- Local mode logic and its result shape.
- The edit panel, the severity levels, the Markdown export.
- Photo limits: 8 photos, 5 MB each, 12 MB total.
- No database, no history, no accounts.

## 5. Order of work, after your OK

1. `schema.ts`: types, limits, prompt, normalize, fence strip. One file, no UI.
2. `providers/types.ts` and `gemini.ts`: move the current call, no behaviour change. Typecheck.
3. `openrouter.ts` and `ollama.ts`.
4. `route.ts` rewrite. Typecheck, then one real Gemini call if you have a key.
5. Small UI change: provider picker and consent text.
6. Case study update.

Steps 1–4 were tested with `curl` and no UI before the page change.

## 6. What was built

```
app/api/generate/
  route.ts            input checks, provider pick, normalize, error map
  schema.ts           types, limits, prompt, geminiResponseSchema, normalizeReport, parseReportText
  providers/
    types.ts          Provider, ProviderInfo, ProviderError, withTimeout
    index.ts          order, listProviders, defaultProviderId, resolveProvider
    gemini.ts
    openrouter.ts
    ollama.ts
```

Checked without any key and without a provider:

- `GET /api/generate` returns `{"providers":[],"defaultProvider":null}` with status 200.
- A request for a provider that has no key returns 503 with a message that names it.
- A request for an unknown provider returns 400.
- Input with no note and no photo returns 400.
- `npm run typecheck` and `npm run build` pass.
- Local browser mode still makes a report in the browser, and it now carries `schemaVersion: 1`.

Not checked: a real call to Gemini or OpenRouter, because this server has no key.
