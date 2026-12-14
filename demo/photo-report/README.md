# Conya Photo Report

A mobile-friendly Phase 1 demo for turning site photos and rough field notes into an editable, structured daily report and defect list.

Part of the [Conya site-supervisor workflow](../../README.md): use the [Civil Checklist](../checklist) for item-by-item checks, the [RFI and Variation Drafter](../rfi-drafter) for document-backed questions, and the [weekly report routine](../../docs/weekly-report.md) to combine exported Markdown.

## Run locally

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No account, API key, database, or external service is required for the local demo mode.

## Modes and privacy

- **Local demo mode** is rules-based, not an AI model. It runs entirely in the browser, organizes supplied notes, flags only explicitly mentioned defect keywords, and never claims to have interpreted photo contents. Notes and images are not uploaded or stored.
- **Optional Gemini mode** is off unless `GEMINI_API_KEY` is configured and the user explicitly opts in. It sends selected images and notes to Google. Unpaid Gemini terms may allow submitted content to improve Google products and human review; do not use confidential site records. Free access, quotas, model availability, terms, and regional eligibility can change. This is not a guaranteed-free or tested provider integration.

Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` only if you choose to configure the optional provider. `GEMINI_MODEL` may select another model available to your account; it defaults to `gemini-2.5-flash`. Keys are read only by the server route and must never be exposed in client code or committed. Restart the dev server after changing environment variables.

The generated report is always a draft for human review. Review facts, severity, and photo references before using or sharing it. Exports are Markdown downloads; there is no server-side persistence, authentication, team workflow, or PDF export.

## Report schema

The API and editor use this structured report shape (`severity` is `low`, `medium`, `high`, or `unassessed`):

```ts
type DailyReport = {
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
