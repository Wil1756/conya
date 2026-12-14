# Phase 1: From site photos and rough notes to a reviewable daily report

## Problem

Civil site supervisors often capture progress and defects across several photos, quick notes, and voice-to-text fragments. Turning that material into a consistent daily record takes time, and details need to remain attributable and reviewable.

## Approach

Conya's Phase 1 demo brings photo selection, report date, optional site/weather fields, and free-form notes into one mobile-friendly page. The user generates a draft, reviews and edits its activities, defects, severity, and photo references, then exports Markdown. The report schema is explicit and includes the date, location, weather, activities, defects with severity and photo references, referenced photos, and recommendations.

The default local demo mode works without credentials and runs entirely in the browser. It organizes note lines with simple rules and detects a small set of explicit defect keywords; it never claims to interpret pixels. It is intentionally labeled as rules-based rather than AI.

An optional AI mode sits behind one small adapter. Three free providers are supported, in this order: Gemini free tier, an OpenRouter `:free` vision model, and Ollama on the operator's own machine. Only the provider with a key on the server is offered. The page names the provider and model before the user opts in, and no provider is tried after another fails. Every answer passes one shared check: the date, site and weather come from the user, unknown photo names are dropped, severity defaults to `unassessed`, and long fields are cut. The report carries `schemaVersion: 1`, and the answer names the provider, model and time taken beside the report. Provider quotas, eligibility, and terms vary, and confidential records should not be sent to a hosted provider.

## Stack

- Next.js App Router, React, and TypeScript
- Tailwind CSS with focused responsive styles for the demo UI
- Browser-side local report shaping and one server route with a provider adapter (`schema.ts`, `providers/gemini.ts`, `providers/openrouter.ts`, `providers/ollama.ts`)
- Browser-held image previews and a client-generated Markdown download; no database or storage

## Run instructions

```sh
cd demo/photo-report
npm install
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000). Provider keys, privacy caveats, free limits, and the report shape are documented in [`demo/photo-report/README.md`](../../demo/photo-report/README.md) and [`docs/phase-1-ai-layer.md`](../phase-1-ai-layer.md).

## Demo results

The completed workflow accepts multiple JPEG, PNG, or WebP photos and field notes; creates a structured draft; exposes report fields for review and editing; and downloads Markdown. In local mode, provided note lines containing the demo's explicit defect terms are listed as defects, with severity left unassessed unless the note contains an explicit severity cue. Other note lines become activities. This describes the demo's rules, not a measured productivity result or a model-accuracy claim.

## Limitations

- Local mode is heuristic and may misclassify, omit, or poorly format notes; it does not inspect image contents.
- Optional AI image interpretation can be incorrect and is not guaranteed to stay free, available, or eligible in every region. Free plans may train on submitted content. Review all generated details.
- Every provider fails with a clear message when it is over quota or not configured, but the demo does not retry, queue, or save a failed report.
- Reports are not saved and there is no authentication, collaboration, audit history, server-side PDF export, or field-data privacy guarantee.
- The demo is not a substitute for inspection, engineering judgment, or formal construction records.
