# Phase 0 audit — December 2026

This note records the current state of Conya, the decisions that keep it simple, and the next work. It is a working audit, not a certification.

## What is live

- Live app: [https://conya.vercel.app/](https://conya.vercel.app/)
- Repository: [https://github.com/Wil1756/conya](https://github.com/Wil1756/conya)
- Hosting: one Vercel project from the repository root. Vercel detects Next.js. There are no services, `basePath` overrides, or `vercel.json` entries.
- The live site returned HTTP 200 on 15 December 2026.

## Codebase

| Item | Current state |
| --- | --- |
| Framework | Next.js 15.5.29, App Router |
| UI | React 19.1, TypeScript 5.8.3 |
| Styling | Shared CSS tokens and `shared/app-shell.css`; route stylesheets. Tailwind is not installed. |
| Routes | `/` Project Hub, `/photo-report`, `/checklist`, `/rfi-drafter` |
| Storage | Browser local storage and IndexedDB; JSON backup and restore |
| AI | Local rules by default; optional Gemini free tier, OpenRouter `:free`, or local Ollama |
| Tests | `node:test` for shared store and evidence helpers |
| Deployment | Vercel free tier from `main` |

### Tailwind decision

The brief lists Tailwind, but the app already has a working design system in plain CSS: colour tokens, a shared shell, route styles, and a light/dark theme. Adding Tailwind now would add a build dependency and a second styling system without improving the user's work. Keep the current CSS system. Revisit Tailwind only if the team starts a separate component library.

### Layout decision

The brief suggests `/demo/photo-report`, `/demo/rfi-drafter`, `/demo/checklist`, `/docs/case-studies`, and `/shared`. The current layout is better for this product:

- One app and one deployment keep the free hosting path simple.
- The four tools share one origin, so the Hub can receive a reviewed record by `postMessage`.
- Route groups keep each tool's layout and styles separate without separate apps.
- `/docs/case-studies` and `/shared` already exist.

Do not split the tools into separate demos. That would add four deployments, four build pipelines, and cross-origin problems.

## Gaps found

1. **Repo About link is wrong.** GitHub shows the old `https://wil1756.github.io/conya-progress/` homepage, not the live Vercel URL. The repository `homepage` field needs an admin update.
2. **No shared footer.** Each route had a different small footer or none. This phase adds one footer with workflow, trust, and project links.
3. **No sector UI.** The landing page explained the workflow but did not show that the same tools fit roads, buildings, water, and safety work. This phase adds a sector strip.
4. **No PDF export.** Reports, checklists, RFIs, and variations export Markdown only. A print-ready letterhead is the next document step.
5. **No payment schedule.** The Hub tracks estimates, actual costs, and materials, but not interim payment certificates, retention, or a milestone payment plan.
6. **No reviewer sign-off block.** Records show open/closed state, but not who reviewed them, their role, or the review date.
7. **No offline install.** The app is browser-local, but it is not a PWA and has no explicit offline cache.
8. **No WhatsApp-friendly share.** Users can download Markdown, but there is no short share text or PDF for WhatsApp.
9. **No Luganda or Swahili labels.** The UI is English only.
10. **No project type.** A project does not record whether it is roads, buildings, water, or another sector.

## Free AI endpoints

Use these in this order. Keep local rules as the default.

| Provider | Free limit | Notes |
| --- | --- | --- |
| Google Gemini API free tier | Per-project limits in AI Studio; Google no longer publishes fixed RPM/RPD numbers in its docs. Daily quota resets at midnight Pacific. | Best free vision option. Free-tier content may be used to improve Google products. Use fake data in demos. |
| OpenRouter `:free` models | 20 requests/minute; 50 requests/day below $10 lifetime credit; 1,000/day after at least $10 lifetime credit. | Some free models accept images. Free models can disappear without notice. |
| Ollama, local | No quota; limited by the machine. | Best for real records. Needs a local install and a vision model for photos. |

No paid key, paid service, or payment method is required for the current product.

## Competitive summary

The full scan is in [competitive-scan.md](competitive-scan.md). The short version:

- Uganda has strong commercial platforms: SiteMaaso (AI verification and payment hold), Jeko Build (construction and real-estate OS), and BuildUp (marketplace).
- Kenya and Tanzania have Buildsasa, Jengo, Valdon, MjenziPro, JengaERP, and InfraHub.
- Most charge per project, per month, or per team, and most need an account and a connection.
- Conya's open space is the free, local-first, no-account site diary and paperwork desk. It should not try to become a full ERP.

## Next phase

Phase 1 should strengthen the Photo Report, because it is the daily habit and the Uganda market entry point:

1. Add a clear report schema and a visible review state.
2. Add camera-friendly capture and a voice-note path that works without a paid service.
3. Add a print-ready PDF letterhead for the daily report.
4. Add a project type and a sector template (roads, buildings, water, safety).
5. Add a reviewer sign-off block.
6. Add a WhatsApp share text and a short summary.

Do not add a payment checkout. The core product stays free.
