# Conya product direction

Conya takes its product shape from [Handoff](https://www.handoff.ai/): a site supervisor sends raw site evidence, and the app returns a document that looks ready to review and sign. This note records the design rules and the next improvements.

## The one-sentence promise

**Drop in site evidence. Get back paperwork you can review and sign.**

Conya should never look like a generic database or a wall of forms. A first-time visitor must see three things in the first screen:

1. What the app does (site evidence becomes signed-ready records).
2. How the work flows (capture, check, document, keep the record).
3. Where to start (explore a sample project, or create a project).

## Product rules

- **Document first.** Each tool must end with a clean, editable document view, not a chat reply.
- **One workflow, three steps, one home.** Photo Report (capture) -> Civil Checklist (check) -> RFI and Variation Drafter (document) -> Project Hub (records).
- **Human review is part of the product.** Every draft carries a visible review state and a clear owner action.
- **Local and free by default.** Local rules mode sends nothing. Optional AI mode is opt-in, names its provider and model, and uses free tiers only (Gemini free tier -> OpenRouter `:free` -> local Ollama).
- **Uganda Cranes colour only.** Black ink, yellow action, red critical, white and grey paper. No other brand colours.
- **Show, then ask.** Sample data, example notes, and a filled sample project teach faster than help text.

## What changed in this phase

- The Hub now opens with a clear landing screen: a headline, a workflow strip, an "Explore the sample project" action, and a project form.
- A clearly labelled sample project (drainage package) loads in one click with records, an open follow-up, an overdue action, an estimate draft, one actual cost, and a materials request.
- The Hub workspace is split into tabs (Overview, Timeline, Evidence, Estimates, Costs, Materials) so the page stops feeling like one long form.
- All four routes share one header, one type system, one card style, and one step label.
- Photo Report has a one-click example notes button. RFI and variation drafter has a one-click example instruction.

## Next phase ideas

1. **One-click document export to PDF** for the daily report, checklist, RFI, and variation, with a consistent letterhead that uses the signed-ready document style.
2. **Voice notes to draft** in Photo Report: record a voice memo, transcribe in the browser where free, then feed the text to local or optional AI mode.
3. **Project switcher in every tool** so a user does not have to return to the Hub to change project context.
4. **Draft-to-draft links.** A daily report observation should be able to open a pre-filled RFI or checklist item, keeping the two records connected.
5. **Reviewer sign-off block** on saved records: reviewer name, role, date, and a visible "reviewed" state that is not the same as "verified complete".
6. **Offline install and share** as a progressive web app, with local-only storage and explicit backup reminders.
7. **Site-day timeline view.** Group a day's photos, checklist items, and RFIs in one chronological strip.
8. **Optional vision model for photo triage** using free providers only, with the same opt-in and privacy warning used by the text tools.
9. **Contract clause library** for the RFI and variation drafter: user-supplied clause text stored locally, never fetched from a paid service.
10. **Guided demo tour** that walks a new visitor through one photo report -> checklist -> RFI -> Hub save loop on fake data.
