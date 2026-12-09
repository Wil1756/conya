# Conya

Conya is an AI assistant for civil and construction contractors: practical tools that reduce paperwork and help field teams turn jobsite information into clear, usable records.

## Who it is for

- Small and midsize general contractors and specialty subcontractors
- Project managers, site supervisors, and field engineers
- Office teams coordinating RFIs, inspections, and photo documentation

The product should fit construction workflows, work well on mobile, and keep a human in control of anything sent or recorded.

## Phase 0 and stack constraints

This repository is currently a documentation and structure foundation. There is no application runtime yet, so there is nothing to install or launch in this phase. Demo implementations are intentionally deferred.

The planned lightweight stack is Next.js 14 or 15, React, TypeScript, and Tailwind CSS. Prefer free/open-source tooling and free service tiers; do not introduce paid services, paid dependencies, API credentials, or provider SDK calls without a later explicit implementation decision. See [the free-stack notes](docs/free-stack.md); provider quotas and terms must be rechecked before use.

## Repository structure

```text
.
├── README.md                 # Project overview, setup, and deployment guidance
├── demo/
│   ├── checklist/            # Future checklist demo placeholder
│   ├── photo-report/         # Future photo-report demo placeholder
│   └── rfi-drafter/          # Future RFI-drafter demo placeholder
├── docs/
│   ├── case-studies/         # Future customer stories
│   └── free-stack.md         # Candidate free AI endpoints and caveats
└── shared/                   # Reserved for small, reusable, framework-neutral code
```

Keep demos independently understandable. Add shared code only when there is a concrete reuse case; avoid building a framework in advance.

## Setup and run

Clone the repository and inspect the Phase 0 files:

```sh
git clone https://github.com/Wil1756/conya.git
cd conya
git status --short
```

There is no `package.json` or runnable app in Phase 0, so `npm install` and `npm run dev` do not apply yet. When a later phase creates a demo app, its README should document the actual commands. The expected local workflow for a Next.js demo will be along these lines:

```sh
cd demo/photo-report
npm install
npm run dev
```

Those app commands are prospective and will work only after that demo is scaffolded.

## Using Freebuff Code

Freebuff's [official Code page](https://freebuff.com/code) describes its coding agent as a CLI that can run in any repository. Clone the repo using the setup commands above, then run this from its root:

```sh
npm install -g freebuff
freebuff
```

This documented flow runs the agent against a local working copy; the official pages reviewed do not document a separate GitHub repository import, OAuth connection, or organization-permission flow. Do not assume one exists without checking Freebuff's current product documentation or interface. Freebuff advertises remote sessions and cloud VMs, but their exact setup and access requirements were not documented on the reviewed page.

The [Freebuff homepage](https://freebuff.com/) and [free-service explanation](https://freebuff.com/free) advertise free, ad-supported use. The reviewed public pages do not specify model-by-model limits, data-retention details, or a full security policy. Check the current terms and privacy details before sending private source code, API keys, or real contractor records. Ask the agent to read this README and follow the requested phase boundary, then inspect its changes before committing or pushing.

## Deployment guidance

No deployable application exists yet. The demo folders contain placeholders, not Next.js applications.

For a later Next.js demo, the Vercel [Git deployment guide](https://vercel.com/docs/git) documents importing a GitHub repository from **New Project**, selecting the repository, and configuring its root directory. For this monorepo, set the root directory to the implemented demo (for example, `demo/photo-report`) after that folder contains the app, then deploy. Vercel lists its Hobby plan as free, but quotas and terms apply; see its [Hobby plan details](https://vercel.com/docs/plans/hobby) and check that your use is eligible before deployment. The exact dashboard labels may change.

GitHub Pages is a fallback only for a static-export version of the demo. Next.js documents `output: 'export'` and the generated `out/` directory in its [static export guide](https://nextjs.org/docs/app/guides/static-exports); GitHub documents publishing a site from a repository in its [Pages guide](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site). On GitHub Free, the Pages repository must be public. Static Pages cannot host a Next.js server for request-time API routes, Server Actions, or server-side secrets, so use it only if the later demo can run entirely as static files. Any exact GitHub Actions workflow or Vercel configuration should be written and checked when the app is actually scaffolded.

Never commit secrets: keep any later API keys in local environment variables and the deployment provider's secret settings, and document required variable names without values.
