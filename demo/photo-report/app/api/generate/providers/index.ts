import { geminiProvider } from "./gemini";
import { ollamaProvider } from "./ollama";
import { openrouterProvider } from "./openrouter";
import { ProviderError, type Provider, type ProviderId, type ProviderInfo } from "./types";

/** Order matters: Gemini free tier first, then OpenRouter, then local Ollama. */
const providers: Provider[] = [geminiProvider, openrouterProvider, ollamaProvider];

export { ProviderError };
export type { Provider, ProviderId, ProviderInfo };

export function listProviders(): ProviderInfo[] {
  return providers
    .filter((provider) => provider.available())
    .map((provider) => ({ id: provider.id, label: provider.label, model: provider.model }));
}

export function defaultProviderId(): ProviderId | null {
  return listProviders()[0]?.id ?? null;
}

/**
 * The browser may ask for a provider. Without a request or AI_PROVIDER, use the
 * first one this server can run. Never fall back after a failed call: that would
 * hide the cause and could send data somewhere the user did not pick.
 */
export function resolveProvider(requested?: string): Provider {
  const wanted = (requested || process.env.AI_PROVIDER || "").trim().toLowerCase();
  if (wanted) {
    const match = providers.find((provider) => provider.id === wanted);
    if (!match) {
      throw new ProviderError(`"${wanted}" is not a known provider. Use gemini, openrouter, ollama, or local mode.`, 400);
    }
    if (!match.available()) {
      throw new ProviderError(`${match.label} is not configured on this server. Add its key or use local mode.`, 503);
    }
    return match;
  }
  const found = providers.find((provider) => provider.available());
  if (!found) throw new ProviderError("AI mode is not configured on this server. Use local mode.", 503);
  return found;
}
