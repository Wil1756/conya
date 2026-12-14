import type { ReportInput } from "../schema";

export type ProviderId = "gemini" | "openrouter" | "ollama";

export type ProviderInfo = {
  id: ProviderId;
  label: string;
  model: string;
};

export type ProviderResult = {
  text: string;
  model: string;
};

export type Provider = {
  id: ProviderId;
  label: string;
  /** Current model name. Comes from an env var so a retired model is a config change. */
  readonly model: string;
  /** True when this server has what the provider needs to run. */
  available(): boolean;
  generate(input: ReportInput, signal: AbortSignal): Promise<ProviderResult>;
};

/** An error with the HTTP status the browser should see. */
export class ProviderError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "ProviderError";
    this.status = status;
  }
}

/** Stop a slow provider without waiting for the whole request. */
export function withTimeout(signal: AbortSignal, ms: number): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  return typeof AbortSignal.any === "function" ? AbortSignal.any([signal, timeout]) : timeout;
}

export function isAbort(error: unknown) {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}
