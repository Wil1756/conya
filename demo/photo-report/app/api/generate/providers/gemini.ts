import { buildPrompt, geminiResponseSchema, type ReportInput } from "../schema";
import { ProviderError, isAbort, withTimeout, type Provider, type ProviderResult } from "./types";

const DEFAULT_MODEL = "gemini-2.5-flash";
const label = "Google Gemini";

export const geminiProvider: Provider = {
  id: "gemini",
  label,
  get model() {
    return process.env.GEMINI_MODEL || DEFAULT_MODEL;
  },
  available() {
    return Boolean(process.env.GEMINI_API_KEY);
  },
  async generate(input: ReportInput, signal: AbortSignal): Promise<ProviderResult> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new ProviderError(`${label} is not configured on this server. Use local mode.`, 503);
    const model = this.model;

    const parts: Array<Record<string, unknown>> = [{ text: buildPrompt(input) }];
    for (const photo of input.photos) {
      if (photo.base64 && photo.mimeType) {
        parts.push({ inline_data: { mime_type: photo.mimeType, data: photo.base64 } });
      }
    }

    let response: Response;
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { responseMimeType: "application/json", responseSchema: geminiResponseSchema, temperature: 0.2 },
          }),
          signal: withTimeout(signal, 60000),
        },
      );
    } catch (error) {
      if (isAbort(error)) throw new ProviderError(`${label} took too long to answer. Try again or use local mode.`, 504);
      throw new ProviderError(`Could not reach ${label}. Check the server connection, then try local mode.`);
    }

    if (!response.ok) {
      if (response.status === 429) throw new ProviderError(`${label} free-tier limit reached. Try later or use local mode.`, 429);
      if (response.status === 401 || response.status === 403) {
        throw new ProviderError(`${label} rejected the configured key. Check the server key or use local mode.`);
      }
      throw new ProviderError(`${label} request failed (${response.status}). Try again or use local mode.`);
    }

    const result = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = result.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim() || "";
    if (!text) throw new ProviderError(`${label} did not return a report. Try again or use local mode.`);
    return { text, model };
  },
};
