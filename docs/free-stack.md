# Free-stack candidates

**Sources checked: 2026-12-09.** The details below are from official provider documentation available on that date. Plans, supported models, quotas, eligibility, and data terms change; recheck the linked sources before implementation. Nothing here is integrated in Phase 0.

| Candidate endpoint | Free-tier eligibility and verified limits | Important caveats / not verified |
| --- | --- | --- |
| [Google Gemini Developer API](https://ai.google.dev/gemini-api/docs) | Google lists a free tier with free input/output tokens and limited access to certain models. Exact model quotas vary by project/account; the official rate-limit guide directs developers to AI Studio for their active limits. The Phase 1 photo-report demo includes an optional, server-side integration, but it is not configured or tested by default. | The public pricing page does not provide one stable quota applicable to every free account/model. On unpaid service, submitted content may be used to improve Google products and may be reviewed by humans; do not send sensitive or confidential contractor information. Current terms also restrict API clients in the EEA, Switzerland, and UK to paid services. See [pricing](https://ai.google.dev/gemini-api/docs/pricing), [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), and [additional terms](https://ai.google.dev/gemini-api/docs/terms). |
| [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/) | Workers AI documents **10,000 Neurons per day** at no charge on Workers Free, resetting at 00:00 UTC. | This is compute-based, not a fixed number of requests. The official page says further operations fail after the free allocation unless using Workers Paid, and some models require a paid billing method. Check the selected model's neuron rate and account requirements in the [pricing details](https://developers.cloudflare.com/workers-ai/platform/pricing/). |
| [GroqCloud API](https://console.groq.com/docs/models) | **Free eligibility not verified.** Its official model catalog publishes per-token prices and Developer-plan rate limits, but the reviewed official pages do not establish an ongoing no-cost API tier. | Do not treat this as a free endpoint unless the current account and official pricing/terms explicitly confirm free access. Exact account rate limits can vary; see [models and prices](https://console.groq.com/docs/models) and [rate limits](https://console.groq.com/docs/rate-limits). |

## Guardrails

- Only the Google and Cloudflare rows above have a free option confirmed by the sources checked; their actual limits still depend on model, account, region, and changing provider policy.
- Recheck the provider's official pricing, terms, region availability, and model list immediately before configuring or deploying the optional Phase 1 integration. Treat Groq as ineligible for a strict free-only build unless its no-cost API access is independently confirmed.
- Keep credentials out of source control. Add a documented `.env.example` only when a demo actually needs configuration; never put real keys there.
- The Phase 1 Gemini integration uses a direct server-side HTTP request without a provider SDK and remains disabled until configured with a server-side key and explicitly selected by the user.
- Keep AI-generated construction records as drafts for a qualified person to review.
