# Free stack and deployment

**Checked against official public pages: 2026-12-14.** Provider plans, features, terms, quotas, and eligibility can change; recheck the linked sources before publishing. "Free" below means the provider currently advertises a no-charge tier, not a promise of permanent free use or production suitability.

## Practical stack and privacy matrix

| Component | Free/local path | Data handling | Boundary |
| --- | --- | --- | --- |
| Photo Report | Run `npm run dev` in `demo/photo-report`; use local demo mode. | Rules run in the browser; notes/images are not uploaded or saved. | The optional AI route sends selected notes/images to one provider after explicit opt-in and a server-side free key: Gemini free tier, an OpenRouter `:free` vision model, or Ollama on your own machine. It is not part of the $0 no-network routine. Free-plan terms may allow submitted data to improve vendor products or be reviewed by humans. |
| RFI and Variation Drafter | Run `npm run dev` in `demo/rfi-drafter`; local template mode needs no key. | PDF/text extraction and deterministic draft templates run in the browser; no file persistence. | Optional AI mode sends only the selected pages (max 5, 24,000 characters) to one free provider after consent: Gemini free tier, an OpenRouter `:free` text model, or Ollama on your own machine. Selectable-text PDFs only; review quoted excerpts in the original document. |
| Civil Checklist | Run `npm run dev` in `demo/checklist`. | Checklist notes and photo previews remain in browser memory; no upload or persistence. | Exports reference image filenames, not image bytes. |
| Weekly summary | Use the built-in Node.js script; no package installation or n8n required. | Reads only manually exported Markdown files on the local machine and writes a new Markdown report. | No browser-state access, AI, network, telemetry, database, or automatic issue-closure detection. Protect the input/output files as site records. |
| Development agent | Freebuff's public pages currently advertise a free coding CLI and remote/cloud development features. | A remote session may process repository contents; the reviewed public pages do not establish a detailed data-retention/security policy for real site records. | Freebuff is a coding environment, not a verified Conya web host. Confirm current sign-in, terms, model availability, and any usage requirements; do not send confidential records or secrets. |
| Hosted demo | Vercel currently advertises a $0 Hobby plan; GitHub Pages serves static sites. | A deployed demo and its visitor traffic are outside the local-only privacy boundary. GitHub says Pages visitor IPs are logged for security. | Limits/eligibility change; public demos must contain no real project records, and neither provider makes the apps production-ready. |

### Hard $0 operating mode

For a no-charge routine with predictable data handling:

1. Use only the local/browser workflows described above.
2. Leave the optional Photo Report AI provider unconfigured; do not provide a key or opt into remote generation.
3. Generate weekly summaries locally from Markdown exports. Keep those exports and generated reports on an approved device and out of Git.
4. Do not connect a paid API, enter billing details, or rely on promotional API credits. No external AI service is needed for Phase 4.

Free provider tiers are not a guarantee: usage can be capped, paused, made ineligible, or changed. The host may require an account even when a plan is advertised as $0. Recheck the provider's current terms and usage page before deployment.

## Freebuff-first development

Freebuff's [Code page](https://freebuff.com/code) describes a CLI used inside a local repository and advertises remote sessions/cloud VMs. It does not document a static-site publishing service or a supported Conya deployment flow. Treat it as a development assistant only:

```sh
npm install -g freebuff
cd /path/to/conya
freebuff
```

The public [free-service page](https://freebuff.com/free) currently says ads fund the service. That is a current product claim, not a permanent guarantee. Review what code is shared with any remote session and the current terms/privacy information before use. Do not give it `.env` files, API keys, private project documents, or real construction records. Review and test generated changes locally. Deploy only through a hosting path below.

## Vercel (simplest hosted option for these Next.js demos)

Vercel's [pricing page](https://vercel.com/pricing) currently lists Hobby at $0/month, and its [Hobby-plan docs](https://vercel.com/docs/plans/hobby) document monthly usage limits and pauses after some limits are exceeded. The [limits page](https://vercel.com/docs/limits) lists further account caps. This does not make Vercel permanently free or suitable for every account/use; check the current terms, quotas, and intended use before connecting a repository. Usage-limit pauses can interrupt access, and paid plans/add-ons exist.

The repository deploys as **one Vercel project with four services**. The root [`vercel.json`](../vercel.json) defines the services and the public paths:

| Path | Service | App |
| --- | --- | --- |
| `/` | `project-hub` | [Project Hub](../demo/project-hub) |
| `/photo-report` | `photo-report` | [Photo Report](../demo/photo-report) |
| `/rfi-drafter` | `rfi-drafter` | [RFI and Variation Drafter](../demo/rfi-drafter) |
| `/checklist` | `checklist` | [Civil Checklist](../demo/checklist) |

To try a public prototype:

1. Run the apps locally first and confirm each build works with `npm run build`.
2. In Vercel, import the GitHub repository. Keep the repository root as the project root so Vercel reads `vercel.json`; no Root Directory override and no environment variables are needed for the documented browser/local mode.
3. Deploy the project, then open each path above and check the public URL and current usage/terms.

Each demo reads its own service URL from [`shared/service-urls.mjs`](../shared/service-urls.mjs): locally from the tool's port, and on the deployment from the shared domain and path. The tools and the Hub talk to each other only in the browser, through `postMessage` on that origin. Set `NEXT_PUBLIC_PROJECT_HUB_URL`, `NEXT_PUBLIC_PHOTO_REPORT_URL`, `NEXT_PUBLIC_RFI_DRAFTER_URL`, or `NEXT_PUBLIC_CHECKLIST_URL` to point a tool at a different host.

For the strict $0 mode, do not set `GEMINI_API_KEY`. Without it, the optional Photo Report provider route is not configured; use local mode only. A deployment is externally hosted and should use fictional/demo data only. Do not treat it as a secure private site-record store or a production service.

## GitHub Pages (static-only alternative)

[GitHub Pages](https://docs.github.com/pages/getting-started-with-github-pages/what-is-github-pages) publishes static HTML, CSS, and JavaScript from a repository; it does not run Next.js request-time server routes. It also logs visitor IP addresses for security. The three apps are **not currently configured as static exports**, so simply pointing Pages at this repository will not deploy them.

To pursue this route, first make and test a separate static-export change: configure Next.js static export, resolve any unsupported dynamic/server features, account for the repository subpath when building assets, and publish the resulting static output. Photo Report's `app/api/generate` route cannot run on Pages and must remain disabled/removed from the static build; do not expose an API key in client JavaScript. If the static build cannot meet those conditions, use a Next.js-capable host or run locally instead.

## Sources and status

- [Freebuff Code](https://freebuff.com/code) and [Freebuff free-service explanation](https://freebuff.com/free), checked 2026-12-14.
- [Vercel pricing](https://vercel.com/pricing), [Hobby plan](https://vercel.com/docs/plans/hobby), and [limits](https://vercel.com/docs/limits), checked 2026-12-14.
- [GitHub Pages overview](https://docs.github.com/pages/getting-started-with-github-pages/what-is-github-pages), checked 2026-12-14.
- No production deployment is configured, and no demo is represented as production-ready.
