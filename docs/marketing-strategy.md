# Conya marketing, problem fit, and valuation brief

_Working note for the project team. Date: 15 December 2026. This is a planning estimate and brand guide, not a formal valuation, investment offer, legal opinion, or accounting advice._

## 1. Short answer

- **Indicative pre-money value:** **US$1.5M–US$3M** as an early-stage venture discussion range. This is a judgement for a pre-revenue product with a real working MVP, clear Uganda problem fit, and a free local-first position. It is not an appraisal.
- **Possible SAFE cap:** **US$2M–US$4M** post-money, depending on the amount raised and terms. Use the lower end while there is no field usage evidence.
- **Cost-to-rebuild view:** roughly **US$30k–US$80k** for the current code, four workflows, local-first storage, print letterhead, brand, and docs. This is the asset value of the work done, not the equity value of a company.
- **Does it grow and serve Uganda?** The direction fits the problem well. Free local-first use matches low data budgets and intermittent connectivity. Signed records and checklists match the paperwork that PPDA and NBRB require. But Conya is still an early MVP. It has no disclosed field users, no team sync, no WhatsApp export yet, and no offline install yet. The next growth step is a small Ugandan field pilot, not a bigger claim.

## 2. What Conya is today

Conya is a free, local-first, browser-based site-supervisor toolkit for civil and construction teams. It runs as one Next.js app with four routes:

1. **Photo Report** — daily log. Photos and field notes become a dated report and defect list. The current branch adds review state, reviewer sign-off, and a print-ready A4 PDF letterhead.
2. **Civil Checklist** — walkthrough. Evidence is checked against a defined list.
3. **RFI and Variation Drafter** — document step. A text or PDF instruction becomes an editable draft.
4. **Project Hub** — the workspace. It holds projects, records, timeline, evidence, estimates, costs, materials requests, and JSON backup/restore.

The product rules are part of the value:

- Local rules mode is the default and sends nothing.
- Optional AI mode is off until a user opts in, names the provider and model, and uses free tiers only (Gemini free tier, OpenRouter `:free`, or local Ollama).
- No paid keys, paid services, or payment methods are required.
- The core workflow is free.
- Every record shows that a qualified person must review it.
- The header **Settings** menu holds appearance (Light or Dark), the **Install Conya** action when the browser offers it, and, in the Hub, the backup download and restore actions.
- The brand promise is visible in the logo lockup: **conya. Site records you can sign.**

What is not there yet:

- No login, cloud sync, or shared team workspace.
- No WhatsApp sharing or WhatsApp-formatted export.
- No installable offline app (PWA). Local mode runs in the browser after the page loads.
- Local mode is rules-based, not an AI model. It does not read photo pixels.
- No public traction data yet: no active-user count, revenue, or retention data.
- No field pilot report yet.

## 3. Does it serve Ugandan construction challenges?

| Uganda challenge | Evidence | How Conya helps today | Gap to close |
| --- | --- | --- | --- |
| Construction is a large and growing sector | Construction value added was UGX 10.766tn (5.3% of GDP) in FY2023/24 and UGX 12.468tn (5.5% of GDP) with 11.2% real growth in FY2024/25 (UBOS) | A supervisor tool aimed at daily civil-site records, not a generic CRM | More civil-specific templates and sector examples |
| Housing and infrastructure demand is high | 2.4 million-unit housing deficit and about 300,000 units needed each year (MoFPED, FY2025/26); UGX 9,586bn in transport commitments for FY2026/27 | Free, low-cost entry for small and medium contractors who cannot buy per-seat global software | Partnership pilots with contractors and district teams |
| Cost overruns, delays, and claims | One local-government road programme had an 86% cost overrun and delays up to 135% of planned duration (6th Independent Report, 2025); a missing BoQ item caused a 37.8% overrun in a World Bank case study (2023); variation and document errors are common claim grounds (Alinaitwe, 2025) | Daily notes, defect lists, checklists, and RFI/variation drafts create evidence earlier, when an issue appears | Connect reports to RFIs and checklists; add clear dates and references for claims |
| Site records are expected by regulators | NBRB inspection guidance expects plans, supervision agreements, site instruction books, progress reports, inspection reports, and test certificates; PPDA 2023 regulations and Guideline 10 of 2024 require procurement and contract records to be kept and archived | Printable daily report letterhead, checklist statuses, review state, and reviewer sign-off give a traceable draft record | Audit trail; document numbering; export formats that fit public-works files |
| Data is costly and connectivity is uneven | 1 GB of mobile data cost about 11.5% of monthly GNI per capita in Q1 2025 (UCC); 15.7 million active mobile-data subscriptions in 2024; 10 million WhatsApp subscribers by September 2025 | Local mode sends nothing, so notes and photos do not use data; no account or upload is needed to draft a report | Installable offline app; compress and share reports over WhatsApp; keep pages light |
| Smartphones are common, but not every worker has a laptop | 15 million smartphones in use in 2023 (UCC) | Mobile-friendly layout; photo capture from the phone; one-row mobile header | Test on low-end Android devices and slow networks; voice notes to text |
| Global field software is priced out of reach for many local teams | Fieldwire Pro is US$39/user/month and Raken basic is US$23/user/month on annual billing; Handoff starts at US$119/month; Ugandan SiteMaaso starts at US$21/month; NaliSuite lists a UGX 6,120/month construction add-on; Kenya's SiteControl starts at KES 8,970 for the first month | Free core with no per-user fee; works in the browser; uses free AI tiers only when asked | Keep core free; find non-core support or partner funding later |

### Honest assessment

- **Strong fit:** The problem is real. Costly paperwork, weak records, and limited budgets are documented in Uganda. A free local-first tool with signed output is a clear answer to price and data-cost barriers.
- **Early stage:** Conya has not yet proved that supervisors will use it every site day. The code and design are ahead of the evidence.
- **Next feature that would grow use fastest:** WhatsApp-friendly share/export (a compact message plus PDF or image) and installable offline use. Both fit the way Ugandan site teams already share information.
- **Trust rules that must stay:** local mode sends nothing; AI is opt-in; every record says a qualified person must review it; no promise that the tool replaces an engineer or a regulator's record system.

## 4. Valuation

### Why no revenue multiple applies

Conya has no revenue, no paid plan, and no disclosed active-user count. Revenue multiples therefore cannot be used. For context only:

- **Procore** is public, with revenue of US$1.152B in FY2024 and US$1.323B in FY2025. Customers pay annual fees linked to construction volume, not a simple seat price.
- **Fieldwire** was acquired by Hilti for about US$300M in 2021. It had raised about US$40.4M before the deal and was reported to have thousands of paying companies. It is a scale and exit comparison, not an early-stage benchmark.
- **GoCanvas**, the parent of SiteDocs, was acquired by Nemetschek in 2024 at about 11.5× its US$67M 2023 ARR. That is a multiple for a scaled, profitable software business.
- **Handoff.ai** raised a US$5.8M strategic round in 2025. **Raken** raised a US$10M Series A in 2018. Their funding does not disclose their valuations.
- **African construction tech:** Jumba (Kenya) raised US$1M pre-seed in 2022 and US$4.5M seed in 2023; CutStruct (Nigeria) raised US$600k pre-seed in 2022 and US$1.5M seed in 2025. These show investor interest in the region, but the rounds do not disclose valuations.
- **General benchmark:** Carta reports a median US pre-seed SAFE cap of about US$10M in 2024 and US seed pre-money medians of about US$15M–US$21M in 2024–2025. Those are US levels and do not transfer directly to a Uganda pre-revenue app. Equidam reports an average Africa pre-seed founder-entered valuation of about US$2.99M in H1 2026, against US$5.16M for the US. Those are founder estimates entered into a tool, not closed-deal prices.

### Working value range for Conya

| Basis | Low | High | Notes |
| --- | ---: | ---: | --- |
| Rebuild / asset cost | US$30k | US$80k | Cost to recreate the current app, four tools, local-first store, print letterhead, brand, and docs. Not an equity value. |
| Pre-revenue venture discussion (pre-money) | US$1.5M | US$3M | A working MVP with Uganda problem fit, free local-first position, and clean IP. Use a smaller number if no pilot or usage data exists. |
| Possible SAFE cap (post-money) | US$2M | US$4M | Depends on the amount raised and investor terms. The upper end needs credible field usage. |

### What moves Conya to the upper end

1. **Field pilot:** 10–25 sites in Kampala, Wakiso, or a district works programme. Track weekly active supervisors, not sign-ups.
2. **Repeat use:** a supervisor opens Conya on several days per week and creates a report or checklist without help.
3. **Signed records:** signed-off daily reports and checklists that a manager accepts for site meetings or payment files.
4. **Share loop:** a report is shared with a resident engineer or contractor and that person opens Conya.
5. **Low-data proof:** a measured report flow on a mid-range Android phone over a slow connection.
6. **Trust proof:** clear local-mode privacy and clear review rules.
7. **Partner validation:** one contractor, engineering firm, district office, or training institution agrees to a structured pilot.

Each of these is evidence. Evidence raises value more than extra features do.

## 5. Brand and logo

### What the new logo says

The mark is a bold yellow rounded tile with a heavy black "C", a red dot at the opening, and the wordmark **conya.** with the line **Site records you can sign**.

- **C** is the first letter of Conya and the shape of a stamp or open record.
- **The red dot** is the full stop after "conya." and the sign-off mark. Red is also the Uganda Cranes critical accent.
- **Yellow tile and black ink** use the Uganda Cranes palette: yellow for action, black for ink and verified marks.
- **Tagline** tells a new visitor what the tool sells in one line. It matches the product promise on the Hub: "Site evidence in. Paperwork you can sign out."

This is a design direction, not a claim that a logo alone increases sales.

### Ideas taken from leading North American and European B2B brands

| Brand | Idea used |
| --- | --- |
| Notion | A simple geometric block works as an app icon, while the wordmark carries first-time recognition. Conya uses the mark for favicon and the full lockup in the header. |
| Linear | The wordmark is the main identifier; the small mark is for tight spaces. Conya keeps the wordmark next to the mark wherever space allows. |
| Stripe | A strong wordmark with strict colour control can carry a brand. Conya uses only the four palette colours and no extra brand hues. |
| Autodesk | One abstract shape can point to progress and movement. Conya's open "C" with the sign-off dot gives one simple idea. |
| Buildertrend | A construction metaphor inside a letterform is stronger than adding extra pictures. Conya embeds the "signed record" idea in the C and dot. |
| Paystack | A monogram can tie the name and the promise together in a simple form. Conya's C plus red full stop does this. |
| Fieldwire / Raken | Field tools must survive mobile and app-icon use. Conya's mark stays readable at 20px and in one row on a 390px screen. |

### Brand assets

- `public/conya-logo.svg` — horizontal lockup, light background.
- `public/conya-mark.svg` — square mark for favicon and app icons.
- `app/_components/conya-logo.tsx` — live header and print letterhead lockup.

### Logo rules

- Keep clear space around the lockup equal to the width of the tile on all sides.
- Use the tile mark at 20px or larger. Use the full lockup in headers and first-time marketing.
- Use the yellow tile, black C, and red dot together. Do not recolour the C yellow on the yellow tile or place the red dot on a red surface.
- In dark mode the tile stays yellow and the C stays black. The wordmark becomes white through the theme ink token.
- Do not stretch, add shadows, gradients, outlines, or extra letters. Do not place the tagline on a busy photo.
- Keep the product promise phrase exactly: **Site records you can sign**. It is shorter and clearer than a long slogan.

## 6. Positioning and message

- **Category:** free site records for civil and construction supervisors.
- **One line:** Conya turns site photos and rough notes into reports, checklists, and RFI drafts you can review, sign, and keep.
- **For Uganda:** Built for how sites work here: one phone, low data, free local mode, and a PDF you can print or share.
- **Proof points:** four connected tools, one project workspace, signed review block, A4 letterhead, no account or API key needed, local mode sends nothing.
- **Not this:** Conya is not a project-management CRM, not an accounting system, not a design tool, and not a replacement for a qualified engineer. It prepares drafts and work records only.

### Objection answers

- **"Is my site data safe?"** Local mode runs in the browser and sends nothing. AI mode is off until the user ticks the box, and it names the provider and model first.
- **"Do I need internet?"** You need a browser to open Conya once. Local mode then runs on the device; optional AI needs a connection. Installable offline use is a planned improvement.
- **"Is it really free?"** Yes. The core workflow has no account, no card, and no paid key. Optional AI uses free tiers or local Ollama.
- **"Can I share it with the engineer?"** Today you can print or save a PDF and export Markdown. WhatsApp-ready sharing is the next growth feature.

## 7. Growth plan for 90 days

1. **Weeks 1–2 — Prove the core loop.** Recruit 5–10 supervisors in Kampala or a district works team. Run one site day together. Watch where they get stuck on a phone. Record only fake or approved demo data outside the pilot.
2. **Weeks 3–4 — Fix the field blockers.** Add WhatsApp-friendly share or compact export. Test the print letterhead and checklist on a real Android browser. Fix mobile labels and data use.
3. **Weeks 5–8 — Grow through site networks.** Share a one-page PDF guide and a short phone demo in contractor and site WhatsApp groups. Ask partner organisations for a lunch-hour demo or CPD session. Publish short demo clips: rough notes to signed daily report.
4. **Weeks 9–12 — Turn use into proof.** Collect 3 short case studies with permission: what changed on a site, time saved in report writing, and how a signed record was used. Ask 3 partners to confirm the pilot.

### Metrics that matter

- Active supervisors per week, not total sign-ups.
- Reports or checklists per active supervisor per week.
- Signed-off records per week.
- Week-4 return rate.
- Shared records opened by another person.
- Time from notes to a printable report.
- Data used per report in local mode (should be near zero).

## 8. Sources

- UBOS, _The Annual Statistical Abstract 2024_ and _2025_ — construction value added and growth: https://www.ubos.org/wp-content/uploads/publications/The-Annual-Statistical-Abstract-2024.pdf and https://www.ubos.org/wp-content/uploads/publications/10_2026Statistical_Abstract_2025_October_2026.pdf
- MoFPED, _Background to the Budget FY2025/26_ — housing deficit: https://finance.go.ug/sites/default/files/reports/Background%20to%20the%20Budget%20for%20FY2025-26.pdf
- MoFPED, _Multi-Year Commitment Statement FY2026/27_ — transport commitments: https://www.finance.go.ug/sites/default/files/reports/Multi-Year%20Commitment%20Statement%20FY%202026-27.pdf
- 6th Independent Report 2025 — road programme overruns and delays: https://www.cost.or.ug/wp-content/uploads/2025/07/The-Final-6th-Independent-Report-2025_.pdf
- World Bank study, 2023 — BoQ gap case: https://documents1.worldbank.org/curated/en/099051123102020145/pdf/P176008041f7180508dc80d21bac20aa58.pdf
- Alinaitwe, _Analysis of Claims in the Uganda Construction Industry_, 2025: https://www.davidpublisher.com/Public/uploads/Contribute/678debca3615e.pdf
- NBRB, _Building Inspection Booklet_, 2020: https://nbrb.go.ug/wp-content/uploads/2020/08/Building-Inspection-Booklet.pdf
- PPDA, 2023 Regulations and Guideline 10 of 2024: https://www.ppda.go.ug/what-the-2023-ppda-regulations-signify-for-businesses-and-for-the-country and https://www.ppda.go.ug/wp-content/uploads/2026/05/GUIDELINE-10-OF-2024-ON-PROCUREMENT-AND-DISPOSAL-RECORDS-TO-BE-KEPT-BY-AN-ENTITY.pdf
- UCC, _Annual Communications Sector Report 2023_ and _2024_, and WhatsApp subscriber release, 15 Dec 2025: https://www.ucc.co.ug/wp-content/uploads/2024/11/UCC-Annual-Communications-Sector-Report-2023_Online-Version.pdf, https://www.ucc.co.ug/wp-content/uploads/2025/12/UCC-Annual-Communications-Sector-Report-2024.pdf, https://www.ucc.co.ug/new-communications-sector-report-highlights-efforts-to-bridge-access-and-usage-gaps
- UCC, investment assessment — 1GB affordability: https://www.ucc.co.ug/wp-content/uploads/2026/06/Opportunities-and-Barriers-to-Investment-in-the-Comms-Sector-in-Uganda.pdf
- SiteMaaso: http://sitemaaso.ai/ · NaliSuite: https://hostnali.co.ug/nalisuite/apps/construction-management · SiteControl: https://www.sitecontrol.site/
- Procore FY2024 and FY2025 10-K filings: https://www.sec.gov/Archives/edgar/data/1611052/000162828025008121/pcor-20241231.htm and https://www.sec.gov/Archives/edgar/data/1611052/000162828026011055/pcor-20251231.htm
- Hilti Fieldwire acquisition: https://www.hilti.group/content/hilti/CP/XX/en/company/media-relations/media-releases/Hilti_Fieldwire.html · Fieldwire pricing: https://www.fieldwire.com/pricing/
- Raken pricing: https://www.rakenapp.com/pricing/ · Handoff.ai pricing and 2025 round: https://www.handoff.ai/pricing and https://www.handoff.ai/blog/handoff-raises-5-8m-for-residential-construction
- Nemetschek GoCanvas acquisition (11.5× ARR): https://www.nemetschek.com/en/news-media/nemetschek-group-acquire-gocanvas-further-accelerate-digitalization-construction
- Jumba funding: https://techcrunch.com/2022/06/14/kenyas-jumba-bags-1m-to-help-operators-of-hardware-stores-restock-seamlessly/ and https://techcrunch.com/2023/02/19/jumba-a-kenyan-startup-simplifying-sourcing-of-construction-supplies-raises-4-5m · CutStruct: https://disruptafrica.com/2022/11/10/nigerias-cutstruct-raises-600k-pre-seed-funding-round/ and https://disruptafrica.com/2025/05/29/nigerian-construction-tech-startup-cutstruct-raises-1-5m-seed-round
- Carta pre-seed and seed data: https://carta.com/data/state-of-pre-seed-2024/ and https://carta.com/data/state-of-private-markets-q4-2025-full-report/ · Equidam H1 2026: https://www.equidam.com/startup-valuation-delta-h1-2026
- Brand references: Notion logo guidance, Linear brand guidelines (https://linear.app/brand), Stripe newsroom assets (https://stripe.com/newsroom/information), Autodesk logo guidance (https://brand.autodesk.com/visual-system/logo), Buildertrend rebrand (https://buildertrend.com/press-releases/company-rebrand-2023), Paystack identity story (https://paystack.com/blog/product/the-new-paystack)
