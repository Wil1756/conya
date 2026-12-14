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

The generated report is always a draft for human review. Review facts, severity, and photo references before using or sharing it. Exports are Markdown downloads; there is no server-side persistence, authentication, team workflow, or PDF export.

## Report schema

The API answers with `{ report, meta }`. `meta` names the provider, the model and the time taken. The report shape is fixed by `schemaVersion` (`severity` is `low`, `medium`, `high`, or `unassessed`):

```ts
type DailyReport = {
  schemaVersion: 1;
  date: string;
  location: string;
  weather: string;
  activities: string[];
  defects: Array<{
    description: string;
    severity: "low" | "medium" | "high" | "unassessed";
    photoRefs: string[];
  }>;
  referencedPhotos: string[];
  recommendations: string[];
};
```
