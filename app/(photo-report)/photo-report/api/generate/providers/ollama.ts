import { buildPrompt, type ReportInput } from "../schema";
import { ProviderError, isAbort, withTimeout, type Provider, type ProviderResult } from "./types";

const DEFAULT_MODEL = "qwen2.5vl:7b";
const label = "Ollama";

export const ollamaProvider: Provider = {
  id: "ollama",
  label,
  get model() {
    return process.env.OLLAMA_MODEL || DEFAULT_MODEL;
  },
  available() {
    // Only a machine that set the address on purpose can use this. A public
    // demo leaves it unset, so it never points at someone's laptop.
    return Boolean(process.env.OLLAMA_BASE_URL);
  },
  async generate(input: ReportInput, signal: AbortSignal): Promise<ProviderResult> {
    const baseUrl = (process.env.OLLAMA_BASE_URL || "").replace(/\/+$/, "");
    if (!baseUrl) throw new ProviderError(`${label} is not configured on this server. Use local mode.`, 503);
    const model = this.model;

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: false,
          format: "json",
          messages: [
            {
              role: "user",
              content: buildPrompt(input),
              images: input.photos.filter((photo) => photo.base64).map((photo) => photo.base64),
            },
          ],
          options: { temperature: 0.2 },
        }),
        signal: withTimeout(signal, 120000),
      });
    } catch (error) {
      if (isAbort(error)) throw new ProviderError(`${label} took too long to answer. Try again or use local mode.`, 504);
      throw new ProviderError(`Could not reach ${label} at ${baseUrl}. Is it running?`, 503);
    }

    if (!response.ok) {
      if (response.status === 404) {
        throw new ProviderError(`${label} does not have the model "${model}". Run: ollama pull ${model}`);
      }
      throw new ProviderError(`${label} request failed (${response.status}). Try again or use local mode.`);
    }

    const result = (await response.json()) as { message?: { content?: string } };
    const text = (result.message?.content || "").trim();
    if (!text) throw new ProviderError(`${label} did not return a report. Try again or use local mode.`);
    return { text, model };
  },
};
