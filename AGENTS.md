# Conya project brief

This file is the working prompt for anyone who changes Conya. Read it before you edit code, docs, or the deployment.

## Product

Conya is a free, human-reviewed site-supervisor tool set for civil and construction teams, live at [https://conya.vercel.app/](https://conya.vercel.app/). It takes its inspiration from [Handoff](https://www.handoff.ai/): one assistant that turns site evidence into the paperwork a supervisor has to produce.

Keep the product promise visible on every screen: **site evidence in, paperwork you can sign out**. A new visitor must see what Conya does, the workflow order, and a clear way to start (sample project or create project).

The workflow is one route at a time, in the order of a site day:

1. **Photo Report** — daily log. Photos and field notes become a dated record and defect list.
2. **Civil Checklist** — walkthrough. Evidence is checked against a defined list.
3. **RFI and Variation Drafter** — document step. A PDF or text instruction becomes an editable question or variation-response draft.
4. **Project Hub** — the workspace. It opens the tools, receives reviewed records, and keeps the timeline, evidence, estimates, costs, and materials requests.

The output must look like a document a person can sign. A raw chat answer is not enough. Conya prepares drafts and work records only. It does not provide or arrange construction services, and a qualified person must review every record.

## Cost and privacy

- Everything must stay free. Use the Gemini free tier first, then OpenRouter `:free`, then Ollama. Keep local rules mode as the default and the fallback.
- Never add a paid key, a paid service, or a payment method. If a feature needs a paid key, stop and propose a free alternative.
- Local mode sends nothing. Optional AI mode is opt-in, names the provider and model, and must not send more than the documented pages or photos.
- Free tiers may use prompts to improve their products. Use fake data in demos. Use local Ollama for real records.
- Do not commit `.env` files, keys, real site records, or private documents.

## Architecture

- **One Next.js app, one folder, one deployment.** Do not split the tools into separate apps or Vercel services. Do not add `vercel.json` services, service bindings, or `basePath` overrides.
- One app at the repository root serves four routes:
  - `/` — Project Hub, in `app/(hub)`
  - `/photo-report` — Photo Report, in `app/(photo-report)`
  - `/rfi-drafter` — RFI and Variation Drafter, in `app/(rfi-drafter)`
  - `/checklist` — Civil Checklist, in `app/(checklist)`
- Each route group has its own root layout and stylesheet so the tools share one codebase without mixing styles.
- Shared, framework-neutral helpers live in `shared/`. Keep browser storage and UI in the route that owns them.
- The tools share one origin. The Hub opens a tool with `window.open` and receives the reviewed record by `postMessage`. Do not add cross-service URLs, ports, or hostnames.
- The Photo Report and RFI drafter keep their server API routes inside their route groups.

## Design and colour

Use the **Uganda Cranes** palette, taken from the black, yellow, red, and white of the Uganda Airlines livery. Do not introduce other brand colours.

- **Black** — ink and the complete/verified mark.
- **Yellow** — the main action and keyboard focus.
- **Red** — critical, error, or remove.
- **White / neutral greys** — paper, panels, lines, and muted text.
- Dark mode uses black/near-black surfaces with the same yellow and red accents.
- Use the tokens in `shared/theme-tokens.css`. Do not hard-code new hex values in route styles.
- Every page keeps the light/dark toggle. The choice follows the device preference until the user saves one.
- The in-app **Color guide** must match the tokens.

## Git and GitHub

- Work on a short, professional branch name: `type/short-description`, for example `refactor/conya-workflow`, `feat/photo-report-ai-providers`, `fix/checklist-width`. Do not name a branch after the account owner or a chat session.
- Write commits in the imperative, conventional style: `feat(scope): ...`, `fix(scope): ...`, `refactor: ...`, `docs: ...`, `style: ...`, `chore: ...`.
- Commit messages describe the change and the reason. Use the repository's GitHub identity (`Wil1756` / `Wil <100162128+Wil1756@users.noreply.github.com>`). Do not add AI-tool names, signatures, or co-author trailers.
- Keep changes together by topic. Do not commit generated build output, `node_modules`, `.next`, or scratch images.
- Never force-push or rewrite a shared branch unless the user asks.
- **Daily routine:** run the daily commit and push routine in `docs/daily-commit-and-push.md` every day. Commit with a detailed message (Why, What, Checked, Risk) and push the branch to GitHub. The same routine is saved as the personal skill `daily-commit-and-push`.
- **GitHub checks:** `.github/workflows/ci.yml` runs typecheck, tests, and build on every pull request to `main`. Keep `main` protected in GitHub settings so this check must pass before a merge.

## Product direction

- Read `docs/product-direction.md` before adding features. It records the Handoff-style rules and the next phase ideas.
- Prefer a clean editable document preview with a visible review state over a chat reply or raw form output.
- Provide sample data, example notes, and example instructions so a new user can try a tool in one click.
- The Hub keeps one landing screen, three workflow cards, and tabbed sections (Overview, Timeline, Evidence, Estimates, Costs, Materials). Do not turn it back into one long form.
- All four routes share `shared/app-shell.css` for the header, fonts, and canvas. Use its `cb-*` classes for new headers.

## Checks

Run the smallest check that covers the change:

- `npm run typecheck` — TypeScript.
- `npm run build` — production build and route check.
- `npm test` — shared store and evidence tests.
- `npm run dev` — open `http://localhost:3000` and check the changed route.

Do not claim a UI change looks right unless you viewed it in a browser. Say what you checked and what you did not.
