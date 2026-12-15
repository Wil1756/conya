export type ConyaService = "hub" | "photo-report" | "rfi-drafter" | "checklist";

/** Full URL of a tool route, without a trailing slash. */
export function serviceBaseUrl(name: ConyaService): string;

/** Origin used for `postMessage` target and event origin checks. */
export function serviceOrigin(name?: ConyaService): string;

/** Route prefix for API calls, or "" at the root. */
export function appBasePath(name: ConyaService): string;
