# Conya Photo Report

A mobile-friendly Phase 1 demo for turning site photos and rough field notes into an editable, structured daily report and defect list.

Part of the [Conya site-supervisor workflow](../README.md): use the [Civil Checklist](checklist.md) for item-by-item checks, the [RFI and Variation Drafter](rfi-drafter.md) for document-backed questions, and the [weekly report routine](weekly-report.md) to combine exported Markdown.

## Run locally

From the repository root:

```sh
npm install
npm run dev
```

Open [http://localhost:3000/photo-report](http://localhost:3000/photo-report). No account, API key, database, or external service is required for the local demo mode.

## Modes and privacy

- **Local demo mode** is rules-based, not an AI model. It runs entirely in the browser, organizes supplied notes, flags only explicitly mentioned defect keywords, and never claims to have interpreted photo contents. Notes and images are not uploaded or stored. This is the default.
- **Optional AI mode** uses one provider. It is off until a free key is set on the server and the user explicitly opts in. The checkbox names the provider and model that will receive the notes and photos. Free plans may use submitted content to improve their products or review it by hand, so do not send confidential site records. Free access, quotas, model availability, terms, and regional eligibility can change.

All three providers are free to use:

| Provider | Env vars | Free limit, roughly |
| --- | --- | --- |
| Gemini free tier | `GEMINI_API_KEY`, `GEMINI_MODEL` | Per-project daily limit in Google AI Studio |
| OpenRouter free model | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | 20 requests a minute, 50 a day |
| Ollama on your machine | `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | No limit; needs a local install |

Copy `.env.example` to `.env.local` and set one provider. Leave `AI_PROVIDER` empty to use the first provider that has a key, in this order: Gemini, OpenRouter, Ollama. The route does not switch provider after a failed call: you see the reason and can press again or use local mode. Keys are read only by the server route and must never be exposed in client code or committed. Restart the dev server after changing environment variables.

The generated report starts as a draft for human review. Review facts, severity, and photo references before using or sharing it. Exports are a Markdown download and a browser print/save-to-PDF letterhead; there is no server-side persistence, authentication, or team workflow.

## Report schema

The API answers with `{ report, meta }`. `meta` names the provider, the model and the time taken. The report shape is fixed by `schemaVersion` (`severity` is `low`, `medium`, `high`, or `unassessed`):

```ts
type ReviewState = "draft" | "in-review" | "reviewed";

type SignOff = {
  reviewerName: string;
  reviewerRole: string;
  decision: "approved" | "approved-with-comments" | "returned";
  comment: string;
  reviewedOn: string;
};

type DailyReport = {
  schemaVersion: 2;
  date: string;
  location: string;
  weather: string;
  preparedBy: string;
  activities: string[];
  defects: Array<{
    description: string;
    severity: "low" | "medium" | "high" | "unassessed";
    photoRefs: string[];
  }>;
  referencedPhotos: string[];
  recommendations: string[];
  review: { state: ReviewState; signOff: SignOff | null };
};
```

## Review state and sign-off

Every generated report starts in `draft`. The review state is visible on the report, in the Markdown export, in the printable letterhead, and in the record sent to the Project Hub.

1. **Draft** — the report is not reviewed. Edit any field, then choose **Mark ready for review**.
2. **In review** — the sign-off block opens. The reviewer adds their name, role, review date, decision, and an optional comment. A returned report needs a comment and goes back to `draft`.
3. **Reviewed** — the sign-off is recorded and the report is marked reviewed. Editing a signed report reopens it as `in-review` and clears the sign-off.

Reviewed means a person checked the report. It does not confirm that the work is complete. The report panel and the printable letterhead both show the current state.

## Share on WhatsApp

When a report exists, the **Share on WhatsApp** strip creates a short text summary: report reference, project, date, location, weather, preparer, activities, defects with severity and photo references, recommendations, review state, and reviewer sign-off. **Share on WhatsApp** opens `https://wa.me/?text=…` with the message ready to send. **Copy message** copies the same text for any chat or app. The text is built fully in the browser by `shared/record-sharing.mjs`; it has a 1,600-character cap and lists stop at 8 activities, 8 defects, and 4 recommendations. Photos stay on the device; only filenames are listed. No WhatsApp account, API, key, or paid service is used. When the user opens WhatsApp, the text leaves through WhatsApp under its own terms.

## Print-ready PDF letterhead

When a report exists, **Print / Save PDF** opens the browser print dialog with a clean A4 letterhead: Conya mark, report reference (`DSR-YYYYMMDD`), project name, review state, report fields, activities, defects table, photo references, recommendations, and a reviewer sign-off block with a signature line. Printing always uses the light paper colours, even when the screen is in dark mode. Choose "Save as PDF" in the browser print dialog to keep a PDF file. This runs fully in the browser and needs no PDF service or paid key. Photo files are listed by filename only and are not embedded.
