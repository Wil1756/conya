import { buildPrompt, type ReportInput } from "../schema";
import { ProviderError, isAbort, withTimeout, type Provider, type ProviderResult } from "./types";

const DEFAULT_MODEL = "google/gemma-4-26b-a4b-it:free";
const label = "OpenRouter";

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export const openrouterProvider: Provider = {
  id: "openrouter",
  label,
  get model() {
    return process.env.OPENROUTER_MODEL || DEFAULT_MODEL;
  },
  available() {
    return Boolean(process.env.OPENROUTER_API_KEY);
  },
  async generate(input: ReportInput, signal: AbortSignal): Promise<ProviderResult> {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) throw new ProviderError(`${label} is not configured on this server. Use local mode.`, 503);
    const model = this.model;

    const content: ContentPart[] = [{ type: "text", text: buildPrompt(input) }];
    for (const photo of input.photos) {
      if (photo.base64 && photo.mimeType) {
        content.push({ type: "image_url", image_url: { url: `data:${photo.mimeType};base64,${photo.base64}` } });
      }
    }

    let response: Response;
    try {
      response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          "X-Title": "Conya photo report",
        },
        // No response_format: many free models reject it. The prompt asks for JSON
        // and parseReportText removes a fence if the model adds one.
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content }],
          temperature: 0.2,
        }),
        signal: withTimeout(signal, 60000),
      });
    } catch (error) {
      if (isAbort(error)) throw new ProviderError(`${label} took too long to answer. Try again or use local mode.`, 504);
      throw new ProviderError(`Could not reach ${label}. Check the server connection, then try local mode.`);
    }

    if (!response.ok) {
      if (response.status === 429) {
        throw new ProviderError(`${label} free-model limit reached (about 20 requests a minute, 50 a day). Try later or use local mode.`, 429);
      }
      if (response.status === 401 || response.status === 403) {
        throw new ProviderError(`${label} rejected the configured key. Check the server key or use local mode.`);
      }
      if (response.status === 404) {
        throw new ProviderError(`${label} does not serve the model "${model}". Set OPENROUTER_MODEL to a free model that reads images.`);
      }
      throw new ProviderError(`${label} request failed (${response.status}). Try again or use local mode.`);
    }

    const result = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = (result.choices?.[0]?.message?.content || "").trim();
    if (!text) throw new ProviderError(`${label} did not return a report. Try again or use local mode.`);
    return { text, model };
  },
};
